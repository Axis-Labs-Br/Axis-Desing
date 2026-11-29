import { expect, test } from '@playwright/test';

test('JPEG XL worker round trip preserves visible RGBA pixels and rejects oversized headers before decoding', async ({page}) => {
  test.skip(!process.env.AXIS_CODEC_DEV_TEST, 'Direct helper inspection runs only against Vite; the UI round trip below also validates production assets.');
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const {encodeJxl,normalizeJxlFile,isJxlFile} = await import('/src/jpegXL.ts');
    const width=32,height=24;
    const pixels=new Uint8ClampedArray(width*height*4);
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const at=(y*width+x)*4;
      pixels.set([x*7,y*9,(x+y)*4,x<8?0:x<16?128:255],at);
    }
    const original=new ImageData(pixels,width,height);
    const encoded=await encodeJxl(original);
    const jxl=new File([encoded],'fixture.JXL',{type:'image/jxl'});
    const normalized=await normalizeJxlFile(jxl);
    const image=await createImageBitmap(normalized);
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    const context=c.getContext('2d')!;context.drawImage(image,0,0);image.close();
    const decoded=context.getImageData(0,0,width,height).data;
    let alphaErrors=0,maxColorError=0;
    for(let i=0;i<pixels.length;i+=4) {
      if(decoded[i+3]!==pixels[i+3]) alphaErrors++;
      if(pixels[i+3]) for(let j=0;j<3;j++) maxColorError=Math.max(maxColorError,Math.abs(decoded[i+j]-pixels[i+j]));
    }
    const invalidError=await normalizeJxlFile(new File([new Uint8Array([1,2,3,4])],'broken.jxl')).then(()=>'',e=>e.message);
    const source=new File(['x'],'plain.png',{type:'image/png'});
    return {mime:encoded.type,name:normalized.name,type:normalized.type,width:c.width,height:c.height,alphaErrors,maxColorError,invalidError,unchanged:await normalizeJxlFile(source)===source,sourceIntact:original.data.length===pixels.length,detected:isJxlFile(jxl),bytes:Array.from(new Uint8Array(await encoded.arrayBuffer()))};
  });
  expect(result.mime).toBe('image/jxl');expect(result.name).toBe('fixture.png');expect(result.type).toBe('image/png');
  expect(result.width).toBe(32);expect(result.height).toBe(24);expect(result.alphaErrors).toBe(0);
  // Canvas unpremultiplication can round translucent RGB by one, independently of the lossless codec.
  expect(result.maxColorError).toBeLessThanOrEqual(1);
  expect(result.invalidError).toMatch(/inválido|incompleto/);
  expect(result.unchanged).toBe(true);expect(result.sourceIntact).toBe(true);expect(result.detected).toBe(true);
});


test('exports a real JPEG XL and imports it again with matching color and transparency',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Criar um design',exact:true}).click();
  let dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:/Usar tamanho personalizado/}).click();
  await dialog.getByRole('textbox',{name:'Nome do design'}).fill('JPEG XL round trip');
  await dialog.getByRole('spinbutton',{name:'Largura do design'}).fill('200');
  await dialog.getByRole('spinbutton',{name:'Altura do design'}).fill('200');
  await dialog.getByRole('button',{name:'Criar design',exact:true}).click();
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=32;c.height=24;const x=c.getContext('2d')!;x.fillStyle='#f13070';x.fillRect(8,0,24,24);x.clearRect(16,0,8,24);x.fillStyle='rgba(40,180,120,0.5)';x.fillRect(16,0,8,24);return c.toDataURL('image/png').split(',')[1];});
  await page.getByRole('button',{name:'Uploads',exact:true}).click();
  const panel=page.getByRole('complementary',{name:'Uploads',exact:true});
  await panel.locator('input[type=file]').setInputFiles({name:'source.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await panel.getByTitle('Adicionar source.png',{exact:true}).click();
  const files:Record<string,Buffer>={};
  for(const format of ['png','jxl']) {
    await page.getByRole('button',{name:'Exportar',exact:true}).click();dialog=page.getByRole('dialog');
    await dialog.getByLabel('Formato do arquivo').selectOption(format);
    await dialog.getByLabel('Fundo transparente',{exact:true}).check();
    const pending=page.waitForEvent('download');await dialog.getByRole('button',{name:'Baixar arquivo',exact:true}).click();
    const stream=await(await pending).createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream!)chunks.push(Buffer.from(chunk));files[format]=Buffer.concat(chunks);
  }
  expect(files.jxl.length).toBeGreaterThan(20);
  await panel.locator('input[type=file]').setInputFiles({name:'exported.jxl',mimeType:'image/jxl',buffer:files.jxl});
  const thumbnail=panel.getByTitle('Adicionar exported.jxl',{exact:true}).locator('img');
  await expect(thumbnail).toHaveAttribute('src',/^data:image\/png/,{timeout:30000});
  const result=await page.evaluate(async ({png,normalized})=>{
    const read=async(src:string)=>{const image=new Image();image.src=src;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const x=c.getContext('2d')!;x.drawImage(image,0,0);return {width:image.width,height:image.height,pixels:x.getImageData(0,0,c.width,c.height).data};};
    const a=await read(png),b=await read(normalized);let alphaErrors=0,maxColorError=0,partial=0;
    for(let i=0;i<a.pixels.length;i+=4) {if(a.pixels[i+3]!==b.pixels[i+3])alphaErrors++;if(a.pixels[i+3]>0&&a.pixels[i+3]<255)partial++;if(a.pixels[i+3])for(let j=0;j<3;j++)maxColorError=Math.max(maxColorError,Math.abs(a.pixels[i+j]-b.pixels[i+j]));}
    return {width:b.width,height:b.height,alphaErrors,maxColorError,partial};
  },{png:`data:image/png;base64,${files.png.toString('base64')}`,normalized:(await thumbnail.getAttribute('src'))!});
  expect(result.width).toBe(200);expect(result.height).toBe(200);expect(result.alphaErrors).toBe(0);expect(result.maxColorError).toBeLessThanOrEqual(1);expect(result.partial).toBeGreaterThan(0);
});
