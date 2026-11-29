import {expect,test} from '@playwright/test';

test('imports a home image into a new custom size layered document',async({page})=>{
 await page.route('**/api/ai/segmentation/status',route=>route.fulfill({json:{available:false}}));
 await page.route('**/api/ai/reconstruct',async route=>{
  const input=route.request().postDataJSON();
  expect([input.width,input.height]).toEqual([900,450]);
  await route.fulfill({json:{model:'test',title:'Home layers',width:900,height:450,background:'#ffffff',coverage:'partial',notes:[],layers:[{kind:'rect',name:'Painel',x:100,y:100,width:800,height:800,fill:'#4455aa'}]}});
 });
 await page.goto('/');
 const before=(await(await page.request.get('/api/designs')).json()).designs.map((item:{id:string})=>item.id);
 const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=900;canvas.height=450;canvas.getContext('2d')!.fillRect(0,0,900,450);return canvas.toDataURL('image/png').split(',')[1];});
 await page.getByRole('button',{name:'Importar documento',exact:true}).click();
 const importer=page.getByRole('dialog',{name:'Importar documento',exact:true});
 await importer.locator('input[type=file]').setInputFiles({name:'home.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await importer.getByRole('button',{name:'Preparar importação',exact:true}).click();
 await expect(importer.getByRole('button',{name:'Abrir no editor',exact:true})).toBeVisible();
 await importer.getByRole('button',{name:'Separar em camadas',exact:true}).click();
 const reconstruction=page.getByRole('dialog',{name:'Transformar imagem em camadas',exact:true});
 await reconstruction.getByRole('button',{name:'Analisar imagem',exact:true}).click();
 await expect(reconstruction.getByText('1 camadas reconstruídas',{exact:true})).toBeVisible();
 await reconstruction.getByRole('button',{name:'Criar projeto editável',exact:true}).click();
 await expect(reconstruction).toBeHidden();
 const listing=(await(await page.request.get('/api/designs')).json()).designs;
 const created=listing.filter((item:{id:string})=>!before.includes(item.id));
 expect(created).toHaveLength(1);
 const doc=(await(await page.request.get(`/api/designs/${created[0].id}`)).json()).document;
 expect([doc.width,doc.height]).toEqual([900,450]);
 expect(doc.pages[0].elements.map((layer:{kind:string})=>layer.kind)).toEqual(['rect']);
});
