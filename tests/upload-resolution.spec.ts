import {expect,test} from '@playwright/test';

test('keeps original high resolution image pixels in uploads and the saved design',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
 const png=await page.evaluate(()=>{
   const canvas=document.createElement('canvas');canvas.width=4000;canvas.height=2000;
   const context=canvas.getContext('2d')!;context.fillStyle='#e64462';context.fillRect(0,0,4000,2000);
   context.fillStyle='#20a78d';context.fillRect(2000,0,2000,2000);
   return canvas.toDataURL('image/png').split(',')[1];
 });
 await page.getByRole('button',{name:'Uploads',exact:true}).click();
 const panel=page.getByRole('complementary',{name:'Uploads',exact:true});
 await panel.locator('input[type="file"]').setInputFiles({name:'foto-4000px.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 const item=panel.getByTitle('Adicionar foto-4000px.png',{exact:true});
 await expect(item).toBeVisible();
 const size=()=>item.locator('img').evaluate(img=>({width:(img as HTMLImageElement).naturalWidth,height:(img as HTMLImageElement).naturalHeight}));
 // The gallery uses a small preview; the inserted/saved source remains full resolution.
 await expect.poll(size).toEqual({width:256,height:128});
 await item.click();
 const id=await page.evaluate(()=>sessionStorage.getItem('axis-active-design'));
 await expect.poll(async()=>{
   const response=await page.request.get(`/api/designs/${id}`);
   const doc=(await response.json()).document;
   const image=doc.pages[0].elements.find((item:{kind:string})=>item.kind==='image');
   return image?.src;
 }).toBe(`data:image/png;base64,${png}`);
 await page.reload();
 await expect(page.getByTestId('design-canvas').locator('[data-kind="image"]')).toHaveCount(1);
});
