import {resolveDesignImages} from './remoteImages.mjs';
import { editableCompositionSchema, composeEditableDesign } from './editableComposition.mjs';
import { renderPreview } from './preview.mjs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import { getCatalog, searchElements, projectRoot } from './catalog.mjs';
import { fontPairs, palettes, planSchema, composeDesign } from './composer.mjs';
export function createAxisMcp({onExport} = {}) {
const server = new McpServer({ name: 'axis-design', version: '0.1.0' }, {instructions: 'Você é um diretor de arte no Axis. Antes de criar, consulte axis_design_guide, axis_catalog e axis_search_elements. Crie textos curtos e hierarquia clara; use margens generosas e grid consistente. Não reduza todo briefing a cartões numerados: use imagem principal relevante, ícones vetoriais, formas de apoio e ritmo visual. Use axis_create_editable_design para composição livre e multipágina. Imagens podem usar url HTTPS pública direta: o servidor incorpora os pixels. Confira as prévias e revise legibilidade e sobreposições antes de entregar. Não prometa direitos autorais: registre a origem e licença no conteúdo da resposta ao usuário.'});
const result = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });
const wrap =
  (fn) =>
  async (...args) => {
    try {
      return result(await fn(...args));
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  };
async function exportDesigns(designs) {
  const folder = path.join(projectRoot, '.axis-data', 'ai-exports');
  await mkdir(folder, { recursive: true });
  const files = [];
  for (const document of designs) {
    const file = path.join(folder, `${document.id}.axis`);
    await writeFile(file, JSON.stringify(document), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    files.push(onExport ? await onExport(document, file) : { title: document.title, file });
  }
  return {
    files,
    instructions:
      'Importe o arquivo .axis no AxisDesign. Não contém dados de contas. Todos os elementos permanecem editáveis.',
  };
}
server.registerTool('axis_design_guide', {description:'Consultar direção de arte, grids, tipografia e critérios de qualidade antes de criar um design.',inputSchema:{}}, wrap(async()=>({
 workflow:['Defina objetivo, público e formato.','Consulte catálogo e busque imagens relevantes.','Escolha um sistema visual único e componha em camadas.','Renderize e revise hierarquia, contraste, cortes e leitura.'],
 principles:['Margens externas de 6–9% e espaçamentos múltiplos de 8.','No máximo duas famílias tipográficas e três pesos; títulos expressivos, corpo legível.','Paleta com fundo, texto e uma cor de destaque; contraste de texto pelo menos 4,5:1.','Uma imagem principal com ponto focal preservado. Evite mosaicos de fotos sem propósito.','Reserve 25–40% de espaço negativo. Agrupe elementos relacionados.','Nunca cubra rosto, produto ou texto da fotografia com títulos.','Use retângulos para fundos e divisores discretos; evite decoração aleatória.'],
 layouts:[{name:'Editorial premium',grid:'Texto 42%, imagem 50%, intervalo 8%. Título forte alinhado à esquerda, legenda pequena e CTA discreto.',fonts:'Serif editorial para título + sans para corpo.'},{name:'Marca contemporânea',grid:'Imagem principal em 60% da página, título curto no espaço restante, um único acento.'},{name:'Apresentação',grid:'Uma mensagem por slide; capa com título de até 8 palavras; alternar imagem/texto, dados e síntese; manter margens, rodapé e tipografia entre páginas.'}],
 visualResources:'Para ícones reais use kind vector com assetId de axis_search_elements. Para curvas, ondas, selos e símbolos, use kind vector com paths SVG seguros e viewBox. Imagens ficam em kind image, com url/src/assetId. Não substitua imagem principal pedida por um ponto de exclamação ou texto gigante. Retângulos e elipses aceitam stroke e strokeWidth para contornos.',
 referenceDirection:'Para cartaz informativo com foto: fundo claro, título em duas escalas, foto principal ocupando 35–45%, símbolo temático em vetor sobre a foto, bloco de ações com ícones coerentes, bloco de apoio compacto e rodapé com chamada. Evite três cartões numerados genéricos como único recurso visual. Adapte ao briefing sem copiar mecanicamente.',
 internetImages:'Use image.url com HTTPS direto PNG/JPEG/WebP. Prefira fontes com licença conhecida. Não use página HTML como imagem. A imagem será incorporada no .axis; fonte e licença devem ser informadas ao usuário.',
 review:['Título compreensível em miniatura','Corpo cabe na caixa sem ficar pequeno','Alinhamentos e margens consistentes','Imagem relacionada ao tema','Sem sobreposição acidental','Todas as páginas com identidade consistente']
})));
server.registerTool(
  'axis_catalog',
  {
    description:
      'Consultar fontes locais, combinações tipográficas, paletas e formatos disponíveis.',
    inputSchema: {},
  },
  wrap(async () => ({
    ...(await getCatalog()),
    elements: undefined,
    fontPairs,
    palettes,
    formats: ['post', 'story', 'landscape'],
  })),
);
server.registerTool(
  'axis_search_elements',
  {
    description: 'Buscar ilustrações e elementos locais licenciados por nome e categoria.',
    inputSchema: { query: z.string().max(200), limit: z.number().int().min(1).max(24).default(12) },
  },
  wrap(({ query, limit }) => searchElements(query, limit)),
);
server.registerTool(
  'axis_compose_design',
  {
    description:
      'Montar um design editável com conteúdo, fontes e paletas validados, sem precisar do Ollama.',
    inputSchema: {
      plan: planSchema,
      format: z.enum(['post', 'story', 'landscape']).default('post'),
    },
  },
  wrap(async ({ plan, format }) => {
    const catalog = await getCatalog();
    return exportDesigns([composeDesign(plan, format, catalog.elements, catalog.fonts)]);
  }),
);
server.registerTool(
  'axis_render_preview',
  {
    description:
      'Renderizar uma prévia SVG local com fontes e ilustrações incorporadas, a partir de um plano validado.',
    inputSchema: {
      plan: planSchema,
      format: z.enum(['post', 'story', 'landscape']).default('post'),
    },
  },
  wrap(async ({ plan, format }) => {
    const catalog = await getCatalog();
    const doc = composeDesign(plan, format, catalog.elements, catalog.fonts);
    const exported = await exportDesigns([doc]);
    const preview = path.join(projectRoot,'.axis-data','ai-exports',`${doc.id}.svg`);
    await writeFile(preview, await renderPreview(doc), {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600,
    });
    return { ...exported, preview: onExport ? await readFile(preview,'utf8') : preview };
  }),
);
server.registerTool('axis_create_editable_design', {
  description: 'Criar um projeto .axis por camadas posicionadas (textos, formas com contornos, vetores do catálogo ou paths SVG seguros e imagens PNG/JPEG base64, catálogo ou URL HTTPS pública direta), sem Ollama. Ideal para um cliente de IA montar uma composição editável. Não extrai texto nem camadas de uma imagem achatada. Gera prévias SVG de cada página. Não publica nem acessa contas.',
  inputSchema: editableCompositionSchema.shape,
}, wrap(async input => {
  const catalog = await getCatalog();
  const validated=editableCompositionSchema.parse(input);
  const doc = composeEditableDesign(await resolveDesignImages(validated), catalog);
  const exported = await exportDesigns([doc]);
  const previews = [];
  for(let index=0; index<doc.pages.length; index++) {
    const file = path.join(projectRoot,'.axis-data','ai-exports',`${doc.id}-page-${index+1}.svg`);
    await writeFile(file,await renderPreview({...doc,pages:[doc.pages[index]]}),{encoding:'utf8',flag:'wx',mode:0o600});
    previews.push(onExport ? await readFile(file,'utf8') : file);
  }
  return {...exported,previews,layers:doc.pages.map(page=>page.elements.length),instructions:'Importe o .axis no AxisDesign. Textos, formas e imagens são camadas independentes. Imagens raster continuam editáveis como imagens; seu texto interno não é convertido em caixas de texto.'};
}));
return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await createAxisMcp().connect(new StdioServerTransport());
