const endpoint = new URL(process.env.AXIS_OLLAMA_URL || 'http://127.0.0.1:11434');
if (!['http:', 'https:'].includes(endpoint.protocol) || endpoint.username || endpoint.password)
  throw new Error('AXIS_OLLAMA_URL inválida.');
export const model = process.env.AXIS_AI_MODEL || 'gemma3:1b';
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
    if (signal?.aborted) throw new AiError('Edição cancelada.', 499);
    throw new AiError(
      'Ollama indisponível ou tempo esgotado. Verifique se está iniciado e tente novamente.',
    );
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new AiError(
      response.status === 404
        ? `Instale o modelo no servidor: ollama pull ${model}`
        : 'O Ollama não conseguiu processar o texto. Tente novamente.',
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
