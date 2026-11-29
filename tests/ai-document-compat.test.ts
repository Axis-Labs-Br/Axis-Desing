import { composeEditableDesign } from '../server/ai/editableComposition.mjs';
import { describe, expect, it } from 'vitest';
import { parseDocument } from '../src/model';
import { composeDesign, composeCollection } from '../server/ai/composer.mjs';
import { getCatalog } from '../server/ai/catalog.mjs';
const plan = {
  title: 'Café de bairro',
  eyebrow: 'Casa do Grão',
  headline: 'Uma pausa bem feita',
  body: 'Café artesanal para os seus encontros.',
  cta: 'Conheça a casa',
  footer: '',
  palette: 'coffee',
  fontPair: 'editorial',
  layout: 'split',
  assetId: '',
};
describe('AI generation remains compatible with the editable document format', () => {
  it('accepts catalog vector icons through the same parser used on the frontend', async () => {
    const catalog = await getCatalog();
    const icon = catalog.elements.find((item) => item.id === 'lucide-coffee');
    expect(icon).toBeDefined();
    const doc = composeDesign(
      { ...plan, assetId: icon!.id },
      'post',
      catalog.elements,
      catalog.fonts,
    );
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)));
    expect(parsed.pages[0].elements.some((e) => e.kind === 'vector')).toBe(true);
  });
  it('keeps all pages and identifiers when opening a multi-page project', async () => {
    const catalog = await getCatalog();
    const docs = composeCollection(
      [
        plan,
        { ...plan, title: 'Nossa história', headline: 'Feito com tempo' },
        { ...plan, title: 'Visite a casa', headline: 'Seu próximo encontro' },
      ],
      'landscape',
      catalog.elements,
      catalog.fonts,
    );
    for (const doc of docs) {
      const parsed = parseDocument(doc);
      expect(parsed.pages).toHaveLength(3);
      expect(new Set(parsed.pages.map((p) => p.id)).size).toBe(3);
    }
  });
});

it('imports layered external MCP compositions as native editable Axis projects', async () => {
 const catalog = await getCatalog();
 const doc=composeEditableDesign({title:'Camadas externas',width:1080,height:1080,pages:[{layers:[
  {kind:'rect',name:'Fundo',x:0,y:0,width:1080,height:1080,fill:'#ffffff'},
  {kind:'text',name:'Título',x:60,y:80,width:900,height:160,text:'Texto editável',fontFamily:'Inter',fontSize:64,fill:'#222222'},
  {kind:'image',name:'Imagem gerada',x:60,y:300,width:500,height:500,src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='},
 ]}]},catalog);
 const imported = parseDocument(doc);
 expect(imported.pages[0].elements.map(item=>item.kind)).toEqual(['rect','text','image']);
 expect(imported.pages[0].elements[1].text).toBe('Texto editável');
});
