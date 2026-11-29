import {expect,test} from '@playwright/test';

test('imports a home image normally without layer separation',async({page})=>{
 await page.goto('/');
 const before=(await(await page.request.get('/api/designs')).json()).designs.map((item:{id:string})=>item.id);
 const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=900;canvas.height=450;canvas.getContext('2d')!.fillRect(0,0,900,450);return canvas.toDataURL('image/png').split(',')[1];});
 await page.getByRole('button',{name:'Importar documento',exact:true}).click();
 const importer=page.getByRole('dialog',{name:'Importar documento',exact:true});
 await importer.locator('input[type=file]').setInputFiles({name:'home.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await importer.getByRole('button',{name:'Preparar importação',exact:true}).click();
 await expect(importer.getByRole('button',{name:'Abrir no editor',exact:true})).toBeVisible();
 await expect(importer.getByRole('button',{name:'Separar em camadas',exact:true})).toHaveCount(0);
 await importer.getByRole('button',{name:'Abrir no editor',exact:true}).click();
 await expect(page.getByTestId('design-canvas')).toBeVisible();
 const listing=(await(await page.request.get('/api/designs')).json()).designs;
 const created=listing.filter((item:{id:string})=>!before.includes(item.id));
 expect(created).toHaveLength(1);
 const doc=(await(await page.request.get(`/api/designs/${created[0].id}`)).json()).document;
 expect([doc.width,doc.height]).toEqual([900,450]);
 expect(doc.pages[0].elements.map((layer:{kind:string})=>layer.kind)).toEqual(['image']);
});
