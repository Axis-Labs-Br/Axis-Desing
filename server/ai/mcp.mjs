import { segmentReconstruction } from './objectSegmentation.mjs';
import { reconstructImage } from './reconstruction.mjs';
import { prepareReconstructionSource, materializeReconstruction } from './reconstructionMaterialize.mjs';
import { editableCompositionSchema, composeEditableDesign } from './editableComposition.mjs';
import { renderPreview } from './preview.mjs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getCatalog, searchElements, projectRoot } from './catalog.mjs';
import { fontPairs, palettes, requestSchema, planSchema, composeDesign } from './composer.mjs';
import { generateDesigns, getAiStatus } from './service.mjs';
const server = new McpServer({ name: 'axis-design', version: '0.1.0' });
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
    files.push({ title: document.title, file });
  }
  return {
    files,
    instructions:
      'Importe o arquivo .axis no AxisDesign. Não contém dados de contas. Todos os elementos permanecem editáveis.',
  };
}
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
  'axis_ai_status',
  { description: 'Verificar disponibilidade do Gemma no Ollama local.', inputSchema: {} },
  wrap(() => getAiStatus()),
);
server.registerTool(
  'axis_generate_designs',
  {
    description:
      'Criar três designs editáveis usando Gemma no Ollama. Exporta arquivos .axis locais, sem publicar nem acessar contas.',
    inputSchema: requestSchema.shape,
  },
  wrap(async (input, extra) =>
    exportDesigns((await generateDesigns(input, { signal: extra.signal })).designs),
  ),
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
    const preview = exported.files[0].file.replace(/\.axis$/, '.svg');
    await writeFile(preview, await renderPreview(doc), {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600,
    });
    return { ...exported, preview };
  }),
);
server.registerTool('axis_create_editable_design', {
  description: 'Criar um projeto .axis por camadas posicionadas (textos, formas e imagens PNG/JPEG base64 ou catálogo), sem Ollama. Ideal para um cliente de IA montar uma composição editável. Não extrai texto nem camadas de uma imagem achatada. Gera prévias SVG de cada página. Não publica nem acessa contas.',
  inputSchema: editableCompositionSchema.shape,
}, wrap(async input => {
  const catalog = await getCatalog();
  const doc = composeEditableDesign(input, catalog);
  const exported = await exportDesigns([doc]);
  const previews = [];
  for(let index=0; index<doc.pages.length; index++) {
    const file = exported.files[0].file.replace(/\.axis$/, `-page-${index+1}.svg`);
    await writeFile(file,await renderPreview({...doc,pages:[doc.pages[index]]}),{encoding:'utf8',flag:'wx',mode:0o600});
    previews.push(file);
  }
  return {...exported,previews,layers:doc.pages.map(page=>page.elements.length),instructions:'Importe o .axis no AxisDesign. Textos, formas e imagens são camadas independentes. Imagens raster continuam editáveis como imagens; seu texto interno não é convertido em caixas de texto.'};
}));
let reconstructionBusy = false;
server.registerTool('axis_reconstruct_image', {
  description: 'Interpretar uma imagem pronta com modelo de visão local e reconstruir uma aproximação editável em .axis: textos, formas e recortes de imagem. Não recupera todas as camadas originais, não separa objetos dentro de fotografias e requer revisão. Sem URLs, caminhos fornecidos pelo cliente ou publicação.',
  inputSchema:{image:z.string().max(14_000_000),title:z.string().trim().min(1).max(200).default('Imagem reconstruída'),segmentObjects:z.boolean().default(false)},
},wrap(async (input,extra) => {
  if (reconstructionBusy) throw new Error('Já existe uma reconstrução MCP em andamento. Aguarde e tente novamente.');
  if (extra.signal?.aborted) throw new Error('Reconstrução cancelada.');
  reconstructionBusy = true;
  try {
  const source=await prepareReconstructionSource(input.image,input.title);
  const plan=await reconstructImage(source.input,{signal:extra.signal,owner:'mcp-reconstruct'});
  if(input.segmentObjects){
    const segmentation=await segmentReconstruction(source.input,plan.layers,{signal:extra.signal});
    for(const result of segmentation.masks)plan.layers[result.layerIndex].alphaMask=result.mask;
    plan.notes.push(...segmentation.notes);
  }
  const {document,report}=await materializeReconstruction(source,plan,await getCatalog());
  const exported=await exportDesigns([document]);
  const preview=exported.files[0].file.replace(/\.axis$/,'.svg');
  const reportFile=exported.files[0].file.replace(/\.axis$/,'.report.json');
  await writeFile(preview,await renderPreview(document),{encoding:'utf8',flag:'wx',mode:0o600});
  await writeFile(reportFile,JSON.stringify(report,null,2),{encoding:'utf8',flag:'wx',mode:0o600});
  return {...exported,preview,report:reportFile,coverage:'partial',notes:report.notes,layers:report.layers,instructions:'Importe o .axis e revise a reconstrução. Textos e formas são elementos nativos; recortes raster continuam sendo imagens. A imagem original não é modificada.'};
  } finally { reconstructionBusy = false; }
}));
await server.connect(new StdioServerTransport());
