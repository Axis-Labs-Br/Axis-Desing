import {safeVectorPaths} from './catalog.mjs';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { fitText } from './composer.mjs';
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const box = {name:z.string().max(80).default('Camada'),x:z.number().min(0).max(8000),y:z.number().min(0).max(8000),width:z.number().min(1).max(8000),height:z.number().min(1).max(8000),opacity:z.number().min(0).max(1).default(1)};
const text = z.object({...box,kind:z.literal('text'),text:z.string().min(1).max(3000),fontFamily:z.string().max(80),fontSize:z.number().min(8).max(400),fontWeight:z.enum(['400','500','600','700','800','900']).default('400'),fill:color,textAlign:z.enum(['left','center','right']).default('left')}).strict();
const shape = kind => z.object({...box,kind:z.literal(kind),fill:color,stroke:color.optional(),strokeWidth:z.number().min(0).max(100).default(0),radius:z.number().min(0).max(4000).default(0)}).strict();
const image = z.object({...box,kind:z.literal('image'),src:z.string().max(14_000_000).optional(),assetId:z.string().max(100).optional(),url:z.string().url().max(2048).optional().describe('URL HTTPS direta de PNG/JPEG/WebP público. O servidor baixa e incorpora a imagem.'),imageFit:z.enum(['cover','stretch']).default('cover')}).strict();
const vector=z.object({...box,kind:z.literal('vector'),assetId:z.string().max(100).optional(),paths:z.array(z.object({tag:z.string(),attrs:z.record(z.string(),z.union([z.string(),z.number()]))})).max(1000).refine(safeVectorPaths,'Use apenas paths SVG seguros.').optional(),viewBox:z.tuple([z.number().positive().max(8000),z.number().positive().max(8000)]).default([24,24]),fill:color,style:z.enum(['solid','outline']).default('outline'),strokeWidth:z.number().min(0).max(100).default(2)}).strict();
export const editableCompositionSchema = z.object({title:z.string().trim().min(1).max(200),width:z.number().int().min(100).max(8000),height:z.number().int().min(100).max(8000),printFormat:z.literal('a4').optional(),pages:z.array(z.object({name:z.string().max(80).default('Página'),background:color.default('#ffffff'),layers:z.array(z.discriminatedUnion('kind',[text,shape('rect'),shape('ellipse'),image,vector])).max(80)}).strict()).min(1).max(8)}).strict();
export function validatedRasterDataUri(src) {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src || '');
  if(!match || match[2].length % 4 !== 0) throw new Error('Use uma imagem PNG ou JPEG incorporada em base64.');
  const data = Buffer.from(match[2],'base64');
  if(data.length > 10_000_000 || data.toString('base64') !== match[2]) throw new Error('A imagem deve ter até 10 MB em base64 válido.');
  let width=0,height=0;
  if(match[1]==='png') {
    if(data.length<33 || !data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || data.readUInt32BE(8)!==13 || data.toString('ascii',12,16)!=='IHDR') throw new Error('PNG inválido.');
    width=data.readUInt32BE(16);height=data.readUInt32BE(20);
  } else {
    if(data[0]!==255 || data[1]!==216) throw new Error('JPEG inválido.');
    let offset=2;
    while(offset+4<=data.length){
      if(data[offset++]!==255)break;
      while(data[offset]===255)offset++;
      const marker=data[offset++];
      if(marker===217 || marker===218)break;
      const length=data.readUInt16BE(offset);
      if(length<2 || offset+length>data.length)break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker) && length>=8){height=data.readUInt16BE(offset+3);width=data.readUInt16BE(offset+5);break;}
      offset+=length;
    }
  }
  if(width<1 || height<1 || width>32767 || height>32767 || width*height>40_000_000) throw new Error('Imagem inválida ou maior que 40 megapixels.');
  return src;
}
export function composeEditableDesign(raw,catalog) {
  const input=editableCompositionSchema.parse(raw);
  if(Buffer.byteLength(JSON.stringify(input))>30_000_000)throw new Error('A composição deve ter até 30 MB.');
  if(input.printFormat && input.width/input.height !== 2100/2970) throw new Error('A impressão A4 exige proporção de 21 × 29,7 cm.');
  const assets=new Map(catalog.elements.map(asset=>[asset.id,asset]));
  const pages=input.pages.map(page=>({id:randomUUID(),name:page.name,background:page.background,elements:page.layers.map(layer=>{
    if(layer.x+layer.width>input.width || layer.y+layer.height>input.height)throw new Error('Uma camada ultrapassa a página.');
    const {assetId,...item}=layer;
    const result={...item,id:randomUUID(),rotation:0,locked:false,hidden:false,fill:layer.fill || '#ffffff'};
    if(layer.kind==='text'){
      if(!catalog.fonts.includes(layer.fontFamily))throw new Error('Escolha uma fonte disponível em axis_catalog.');
      Object.assign(result,fitText(layer.text,layer.width,layer.height,layer.fontSize,Math.min(12,layer.fontSize)),{fontWeight:Number(layer.fontWeight),lineHeight:1.2,letterSpacing:0});
    }
    if(layer.kind==='vector'){
      if(Boolean(assetId)===Boolean(layer.paths))throw new Error('Para vetores, informe assetId ou paths, somente um.');
      const asset=assetId?assets.get(assetId):null;
      if(assetId&&!asset?.paths)throw new Error('Escolha um recurso vetorial retornado por axis_search_elements.');
      result.vectorPaths=asset?.paths||layer.paths;
      result.vectorViewBox=asset?.viewBox||layer.viewBox;
      result.vectorStyle=asset?.style||layer.style;
      delete result.paths;delete result.viewBox;delete result.style;
    }
    if(layer.kind==='image'){
      if(layer.url)throw new Error('Resolva a imagem remota antes de compor o documento.');
      if(Boolean(layer.src)===Boolean(assetId))throw new Error('Informe src ou assetId, somente um deles.');
      if(layer.src)result.src=validatedRasterDataUri(layer.src);
      else {const asset=assets.get(assetId);if(!asset?.src)throw new Error('Use kind vector para ícones e ilustrações vetoriais.');result.src=asset.src;}
    }
    return result;
  })}));
  return {id:randomUUID(),version:1,title:input.title,width:input.width,height:input.height,...(input.printFormat?{printFormat:input.printFormat}:{}),pages,createdAt:Date.now(),updatedAt:Date.now(),favorite:false,visibility:'private'};
}
