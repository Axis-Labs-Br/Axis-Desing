import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

test('uploads a real JPEG XL without MIME, preserves the name and stores a portable PNG in the design',async({page})=>{
 const bytes=await readFile(path.resolve('tests/fixtures/jpeg-xl-small.jxl'));
 await page.goto('/');
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
 await page.getByRole('button',{name:'Uploads',exact:true}).click();
 const panel=page.getByRole('complementary',{name:'Uploads',exact:true});
 const input=panel.locator('input[type="file"]');
 await expect(input).toHaveAttribute('accept',/\.jxl/);
 await input.setInputFiles({name:'foto-original.JXL',mimeType:'',buffer:bytes});
 const item=panel.getByTitle('Adicionar foto-original.JXL',{exact:true});
 await expect(item).toBeVisible({timeout:30000});
 const thumbnail=item.locator('img');
 await expect(thumbnail).toHaveAttribute('src',/^data:image\/png;base64,/);
 await expect.poll(()=>thumbnail.evaluate(image=>(image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 await item.click();
 const images=page.getByTestId('design-canvas').locator('[data-kind="image"]');
 await expect(images).toHaveCount(1);
 const id=await page.evaluate(()=>sessionStorage.getItem('axis-active-design'));
 await expect.poll(async()=>{
   const response=await page.request.get(`/api/designs/${id}`);
   const saved=(await response.json()).document;
   const image=saved.pages[0].elements.find((element:{kind:string})=>element.kind==='image');
   return {name:image?.name,png:image?.src?.startsWith('data:image/png;base64,')};
 }).toEqual({name:'foto-original.JXL',png:true});
 await page.reload();
 await expect(images).toHaveCount(1);
 await page.screenshot({path:'.tools/jpeg-xl-import.png'});
});


test('inserts JPEG XL images in a spreadsheet and a rich text document',async({page})=>{
 const bytes=await readFile(path.resolve('tests/fixtures/jpeg-xl-small.jxl'));
 await page.goto('/');
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Criar planilha',exact:true}).click();
 const app=page.locator('.spreadsheet-app.embedded');
 await app.locator('input[accept^="image/png"]').setInputFiles({name:'produto.jxl',mimeType:'image/jxl',buffer:bytes});
 const photo=app.getByRole('group',{name:'Imagem produto.jxl',exact:true});
 await expect(photo).toBeVisible({timeout:30000});
 await expect(photo.locator('img')).toHaveAttribute('src',/^data:image\/png;base64,/);
 await page.getByRole('button',{name:'Voltar ao início',exact:true}).click();
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Criar documento',exact:true}).click();
 await expect(page.getByLabel('Conteúdo da página 1')).toBeVisible();
 await page.locator('input[type="file"][accept^="image/png"]').setInputFiles({name:'foto-documento.jxl',mimeType:'',buffer:bytes});
 const image=page.locator('.document-prosemirror img');
 await expect(image).toHaveCount(1,{timeout:30000});
 await expect(image).toHaveAttribute('src',/^data:image\/png;base64,/);
 await expect(image).toHaveAttribute('alt','foto-documento');
});
