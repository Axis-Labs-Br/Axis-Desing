import sharp from 'sharp';
import { composeEditableDesign, validatedRasterDataUri } from './editableComposition.mjs';

/** Raster input is embedded, bounded and decoded locally; never fetch caller URLs or paths. */
export async function prepareReconstructionSource(image, title = 'Imagem reconstruída') {
  validatedRasterDataUri(image);
  const bytes = Buffer.from(image.split(',')[1], 'base64');
  const decoder = sharp(bytes, {limitInputPixels:40_000_000, failOn:'error'});
  const metadata = await decoder.metadata();
  if (!metadata.width || !metadata.height || !['png','jpeg'].includes(metadata.format))
    throw new Error('Use uma imagem PNG ou JPEG válida.');
  // Orient once so the vision preview, crops and visible composition share the same coordinates.
  const original = await decoder.rotate().png().toBuffer();
  const source = await sharp(original).metadata();
  let preview = await sharp(original).resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).png().toBuffer();
  let mime='png';
  if (preview.length > 2_800_000) {
    preview = await sharp(original).resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:90}).toBuffer();
    mime='jpeg';
  }
  const size = await sharp(preview).metadata();
  return {original,width:source.width,height:source.height,input:{image:`data:image/${mime};base64,${preview.toString('base64')}`,width:size.width,height:size.height,title}};
}

/** Native text and shapes are editable; image regions remain rectangular raster crops. */
export async function materializeReconstruction(source, plan, catalog) {
  const factor = Math.min(8000/source.width,8000/source.height,Math.max(1,100/source.width,100/source.height));
  const width = Math.max(100,Math.round(source.width*factor));
  const height = Math.max(100,Math.round(source.height*factor));
  const layers=[];
  for (const layer of plan.layers) {
    const x = Math.max(0,Math.min(width-1,layer.x/1000*width));
    const y = Math.max(0,Math.min(height-1,layer.y/1000*height));
    const w = Math.max(1,Math.min(width-x,layer.width/1000*width));
    const h = Math.max(1,Math.min(height-y,layer.height/1000*height));
    const box = {kind:layer.kind,name:layer.name || 'Camada reconstruída',x,y,width:w,height:h};
    if (layer.kind === 'image') {
      const left = Math.max(0,Math.min(source.width-1,Math.floor(layer.x/1000*source.width)));
      const top = Math.max(0,Math.min(source.height-1,Math.floor(layer.y/1000*source.height)));
      const right = Math.min(source.width,Math.max(left+1,Math.ceil((layer.x+layer.width)/1000*source.width)));
      const bottom = Math.min(source.height,Math.max(top+1,Math.ceil((layer.y+layer.height)/1000*source.height)));
      let crop = sharp(source.original,{limitInputPixels:40_000_000}).extract({left,top,width:right-left,height:bottom-top});
      if(layer.alphaMask){
        validatedRasterDataUri(layer.alphaMask);
        const alpha=await sharp(Buffer.from(layer.alphaMask.split(',')[1],'base64'),{limitInputPixels:40_000_000}).resize(right-left,bottom-top,{fit:'fill'}).png().toBuffer();
        crop=crop.composite([{input:alpha,blend:'dest-in'}]);
      }
      const cropped = await crop.png({compressionLevel:9}).toBuffer();
      layers.push({...box,src:`data:image/png;base64,${cropped.toString('base64')}`,imageFit:'stretch'});
    } else if (layer.kind === 'text') {
      layers.push({...box,text:layer.text,fontFamily:layer.fontFamily,fontSize:Math.min(400,Math.max(8,layer.fontSize/1000*height)),fontWeight:String(layer.fontWeight ?? 400),fill:layer.fill,textAlign:layer.textAlign || 'left'});
    } else {
      layers.push({...box,fill:layer.fill,radius:Math.min(4000,Math.max(0,(layer.radius || 0)/1000*height))});
    }
  }
  const doc = composeEditableDesign({title:plan.title || source.input.title,width,height,pages:[{name:'Reconstrução para revisão',background:plan.background,layers}]},catalog);
  return {document:doc,report:{model:plan.model,coverage:'partial',notes:[...new Set([...(plan.notes || []),'Reconstrução aproximada: confira textos, posições, fontes e cores antes de usar.','Regiões de imagem são recortes raster. Sem SAM 2 são retangulares; com SAM 2 podem receber transparência aproximada. Objetos agrupados, sombras e textos dentro do mesmo recorte não se tornam automaticamente camadas independentes.'])],layers:layers.map(layer=>({kind:layer.kind,name:layer.name})),source:{width:source.width,height:source.height}}};
}
