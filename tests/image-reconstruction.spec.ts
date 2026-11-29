import {expect,test} from '@playwright/test';
const plan={model:'vision-test',title:'Estúdio',width:800,height:500,background:'#ffffff',coverage:'partial',notes:['Fonte e posição aproximadas.','O recorte continua sendo uma imagem.'],layers:[
 {kind:'image',name:'Foto separada',x:0,y:0,width:500,height:1000},
 {kind:'rect',name:'Painel claro',x:500,y:0,width:500,height:1000,fill:'#ffffff',radius:0},
 {kind:'text',name:'Título reconhecido',x:550,y:100,width:400,height:200,text:'ESTÚDIO',fontFamily:'Inter',fontSize:80,fontWeight:700,fill:'#222222',textAlign:'left'},
]};
async function openImage(page:any){
 await page.goto('/');await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
 const source=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=800;c.height=500;const x=c.getContext('2d')!;x.fillStyle='#ffffff';x.fillRect(0,0,800,500);x.fillStyle='#9f5c32';x.fillRect(0,0,400,500);x.fillStyle='#222222';x.font='40px Arial';x.fillText('ESTÚDIO',440,140);return c.toDataURL('image/png');});
 await page.getByRole('button',{name:'Uploads',exact:true}).click();
 const panel=page.getByRole('complementary',{name:'Uploads',exact:true});
 await panel.locator('input[type=file]').setInputFiles({name:'estudio.png',mimeType:'image/png',buffer:Buffer.from(source.split(',')[1],'base64')});
 await panel.getByTitle('Adicionar estudio.png',{exact:true}).click();
 const id=await page.evaluate(()=>sessionStorage.getItem('axis-active-design'));
 await expect.poll(async()=>{const r=await page.request.get(`/api/designs/${id}`);return (await r.json()).document.pages[0].elements.length;}).toBe(1);
 await page.getByRole('button',{name:'Tornar editável',exact:true}).click();
 return {source,id};
}
test('reconstructs reviewed text, shapes and crops into a separate project while preserving the original',async({page})=>{
 await page.route('**/api/ai/reconstruct',async route=>{
  const body=route.request().postDataJSON();expect(body.width).toBe(800);expect(body.height).toBe(500);expect(body.image).toMatch(/^data:image\/png;base64,/);
  await route.fulfill({json:plan});
 });
 await page.route('**/api/ai/segmentation/status',route=>route.fulfill({json:{available:false,message:'SAM 2 não instalado.'}}));
 const {source,id}=await openImage(page);
 const dialog=page.getByRole('dialog',{name:'Transformar imagem em camadas'});
 await dialog.getByRole('button',{name:'Analisar imagem',exact:true}).click();
 await expect(dialog.getByText('3 camadas reconstruídas',{exact:true})).toBeVisible();
 await expect(dialog.getByText('1 texto',{exact:true})).toBeVisible();
 await expect(dialog.getByText('1 forma',{exact:true})).toBeVisible();
 await expect(dialog.getByText('1 recorte de imagem',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'Criar projeto editável',exact:true}).click();
 await expect(dialog).toBeHidden();
 const response=await page.request.get('/api/designs');const listing=await response.json();
 const summary=listing.designs.find((item:any)=>item.title==='Estúdio · Reconstrução');
 expect(summary).toBeTruthy();expect(summary.id).not.toBe(id);
 const imported=(await(await page.request.get(`/api/designs/${summary.id}`)).json()).document;
 expect([imported.width,imported.height]).toEqual([800,500]);
 expect(imported.pages[0].elements.map((item:any)=>item.kind)).toEqual(['image','rect','text']);
 expect(imported.pages[0].elements[2].text).toBe('ESTÚDIO');expect(imported.pages[0].elements[2].fontSize).toBe(40);
 const crop=imported.pages[0].elements[0];expect(crop.src).not.toBe(source);
 const dimensions=await page.evaluate(async src=>{const image=new Image();image.src=src;await image.decode();return [image.width,image.height];},crop.src);
 expect(dimensions).toEqual([400,500]);
 const original=(await(await page.request.get(`/api/designs/${id}`)).json()).document;
 expect(original.pages[0].elements).toHaveLength(1);expect(original.pages[0].elements[0].src).toBe(source);
});
test('shows vision errors without creating a reconstruction',async({page})=>{
 await page.route('**/api/ai/reconstruct',route=>route.fulfill({status:503,json:{error:'Nenhum modelo visual disponível.'}}));
 await page.route('**/api/ai/segmentation/status',route=>route.fulfill({json:{available:false,message:'SAM 2 não instalado.'}}));
 await openImage(page);const dialog=page.getByRole('dialog',{name:'Transformar imagem em camadas'});
 await dialog.getByRole('button',{name:'Analisar imagem',exact:true}).click();
 await expect(dialog.getByRole('alert')).toHaveText('Nenhum modelo visual disponível.');
 await expect(dialog.getByRole('button',{name:'Criar projeto editável',exact:true})).toHaveCount(0);
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(dialog).toBeHidden();
});


test('uses optional SAM masks to create separate transparent raster objects',async({page})=>{
 await page.route('**/api/ai/segmentation/status',route=>route.fulfill({json:{available:true,message:'SAM 2 disponível.'}}));
 await page.route('**/api/ai/reconstruct',route=>route.fulfill({json:{...plan,title:'Objeto segmentado'}}));
 await openImage(page);
 const mask=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=400;canvas.height=500;const x=canvas.getContext('2d')!;x.fillStyle='#fff';x.fillRect(0,0,200,500);return canvas.toDataURL('image/png');});
 await page.route('**/api/ai/segment-image',async route=>{
  const input=route.request().postDataJSON();expect(input.width).toBe(800);expect(input.layers[0].kind).toBe('image');
  await route.fulfill({json:{masks:[{layerIndex:0,mask}],notes:['Confira o objeto segmentado.']}});
 });
 const dialog=page.getByRole('dialog',{name:'Transformar imagem em camadas'});
 await expect(dialog.getByText('SAM 2 ativo · separação automática de objetos',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'Analisar imagem',exact:true}).click();
 await expect(dialog.getByText('1 objeto recebeu máscara de transparência. Confira bordas e detalhes antes de aplicar.',{exact:true})).toBeVisible();
 await dialog.getByRole('button',{name:'Criar projeto editável',exact:true}).click();await expect(dialog).toBeHidden();
 const listing=await(await page.request.get('/api/designs')).json();
 const summary=listing.designs.find((item:any)=>item.title==='Objeto segmentado · Reconstrução');
 expect(summary).toBeTruthy();
 const doc=(await(await page.request.get(`/api/designs/${summary.id}`)).json()).document;
 const object=doc.pages[0].elements.find((item:any)=>item.kind==='image');
 const alpha=await page.evaluate(async src=>{const image=new Image();image.src=src;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const x=canvas.getContext('2d')!;x.drawImage(image,0,0);return {width:image.width,height:image.height,left:x.getImageData(100,250,1,1).data[3],right:x.getImageData(300,250,1,1).data[3]};},object.src);
 expect(alpha).toEqual({width:400,height:500,left:255,right:0});
});


test('fits oversized recognized typography into its editable box before applying',async({page})=>{
 await page.route('**/api/ai/segmentation/status',route=>route.fulfill({json:{available:false,message:'SAM 2 não instalado.'}}));
 await page.route('**/api/ai/reconstruct',route=>route.fulfill({json:{...plan,title:'Texto ajustado',layers:[{...plan.layers[2],fontSize:300,width:150,height:80}]}}));
 await openImage(page);const dialog=page.getByRole('dialog',{name:'Transformar imagem em camadas'});
 await dialog.getByRole('button',{name:'Analisar imagem',exact:true}).click();
 await expect(dialog.getByText(/O tamanho de 1 texto foi ajustado/)).toBeVisible();
 await dialog.getByRole('button',{name:'Criar projeto editável',exact:true}).click();await expect(dialog).toBeHidden();
 const listing=await(await page.request.get('/api/designs')).json();const summary=listing.designs.find((item:any)=>item.title==='Texto ajustado · Reconstrução');
 const doc=(await(await page.request.get(`/api/designs/${summary.id}`)).json()).document;
 const text=doc.pages[0].elements[0];expect(text.kind).toBe('text');expect(text.fontSize).toBeLessThan(150);expect(text.fontSize*text.lineHeight).toBeLessThanOrEqual(text.height);
});
