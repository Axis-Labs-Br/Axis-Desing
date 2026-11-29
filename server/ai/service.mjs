import { buildDesignSystemPrompt, designContextSize } from './designPrompt.mjs';
import { z } from 'zod';
import { multiPageResponseSchema, composeCollection } from './composer.mjs';
import {
  requestSchema,
  responseSchema,
  planJsonSchema,
  composeDesign,
  fontPairs,
  palettes,
} from './composer.mjs';
import { getCatalog, searchElements } from './catalog.mjs';
const endpoint = new URL(process.env.AXIS_OLLAMA_URL || 'http://127.0.0.1:11434');
if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password)
  throw new Error('AXIS_OLLAMA_URL inválida.');
export const model = process.env.AXIS_AI_MODEL || 'gemma4:e2b';
export class AiError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.status = status;
  }
}
export async function ollama(route, options = {}, signal, timeout = 180000) {
  const combined = AbortSignal.any([AbortSignal.timeout(timeout), ...(signal ? [signal] : [])]);
  let response;
  try {
    response = await fetch(new URL(route, endpoint), {
      ...options,
      signal: combined,
      redirect: 'error',
    });
  } catch {
    if (signal?.aborted) throw new AiError('Criação cancelada.', 499);
    throw new AiError(
      'Ollama indisponível ou tempo esgotado. Verifique se está iniciado e tente novamente.',
    );
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new AiError(
      response.status === 404
        ? `Instale o modelo no servidor: ollama pull ${model}`
        : 'O Ollama não conseguiu processar a criação. Tente novamente.',
    );
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 512000) throw new AiError('Resposta do modelo excedeu o limite.', 502);
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    if (error instanceof AiError) throw error;
    throw new AiError('Resposta incompleta do Ollama. Tente novamente.', 502);
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export async function getAiStatus(signal) {
  try {
    const result = await ollama(
      '/api/tags',
      {},
      AbortSignal.any([AbortSignal.timeout(5000), ...(signal ? [signal] : [])]),
    );
    const installed =
      Array.isArray(result.models) &&
      result.models.some((item) => item.name === model || item.model === model);
    return {
      available: installed,
      model,
      message: installed ? 'Tudo pronto para criar.' : `Instale no servidor: ollama pull ${model}`,
    };
  } catch {
    return {
      available: false,
      model,
      message: 'Inicie o Ollama na máquina que executa o AxisDesign.',
    };
  }
}
const active = new Set();
export async function generateDesigns(raw, { signal, owner = 'local' } = {}) {
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success)
    throw new AiError(parsed.error.issues[0]?.message || 'Pedido inválido.', 400);
  if (active.has(owner) || active.size >= 2)
    throw new AiError('Já existe uma criação em andamento. Aguarde e tente novamente.', 429);
  active.add(owner);
  try {
    const input = parsed.data;
    const titleMatch = input.prompt.match(
      /t[ií]tulo\s*:\s*(?:"([^"\n]+)"|“([^”\n]+)”|([^\n.!?]+))/i,
    );
    const requiredHeadline = titleMatch
      ? (titleMatch[1] || titleMatch[2] || titleMatch[3]).trim()
      : '';
    if (requiredHeadline.length > 56)
      throw new AiError('Use até 56 caracteres no título informado.', 400);
    const schema = input.pages > 1 ? multiPageResponseSchema(input.pages) : responseSchema;
    const outputSchema = input.pages > 1 ? z.toJSONSchema(schema) : planJsonSchema;
    const catalog = await getCatalog();
    const assets = await searchElements(input.prompt, 24);
    const retrieved = {
      summary: catalog.summary,
      fonts: catalog.fonts,
      assets: assets.map(({ id, name, category, kind, relevance }) => ({
        id,
        name,
        category,
        kind,
        relevance,
      })),
    };
    const system = buildDesignSystemPrompt({
      input,
      retrieved,
      outputSchema,
      fontPairs,
      palettes,
      requiredHeadline,
    });
    const maxOutputTokens = Math.max(2800, input.pages * 900);
    const contextSize = designContextSize(system, input.prompt, maxOutputTokens);
    const messages = [
      { role: 'system', content: system },
      { role: 'user', content: input.prompt },
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await ollama(
        '/api/chat',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: false,
            format: outputSchema,
            messages,
            options: { num_predict: maxOutputTokens, num_ctx: contextSize },
          }),
        },
        signal,
        Math.max(180000, input.pages * 45000),
      );
      if (signal?.aborted) throw new AiError('Criação cancelada.', 499);
      const content = result.message?.content;
      if (typeof content !== 'string')
        throw new AiError('O modelo não retornou uma composição válida.', 502);
      try {
        const parsedResponse = schema.parse(JSON.parse(content));
        if (requiredHeadline) {
          if (input.pages > 1) parsedResponse.pages[0].headline = requiredHeadline;
          else for (const plan of parsedResponse.designs) plan.headline = requiredHeadline;
        }
        if (input.pages > 1)
          return {
            model,
            designs: composeCollection(
              parsedResponse.pages,
              input.format,
              assets,
              catalog.fonts,
              input.style,
            ),
          };
        const plans = parsedResponse.designs;
        const layouts = ['editorial', 'poster', 'split'];
        const distinctLayouts = new Set(plans.map((plan) => plan.layout)).size;
        const designs = plans.map((plan, i) => {
          if (input.style !== 'auto') plan.fontPair = input.style;
          if (distinctLayouts === 1) plan.layout = layouts[i];
          return composeDesign(plan, input.format, assets, catalog.fonts);
        });
        return { model, designs };
      } catch {
        if (attempt)
          throw new AiError(
            'Não foi possível montar uma composição válida. Tente uma descrição mais curta.',
            502,
          );
        messages.push(
          { role: 'assistant', content },
          {
            role: 'user',
            content:
              'Corrija a resposta seguindo exatamente o schema e o número de itens solicitado, com textos curtos e todos os campos obrigatórios.',
          },
        );
      }
    }
  } finally {
    active.delete(owner);
  }
}
