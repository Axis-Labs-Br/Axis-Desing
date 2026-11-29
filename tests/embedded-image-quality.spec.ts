import {expect,test} from '@playwright/test';
import {unzipSync} from 'fflate';
import {readFile} from 'node:fs/promises';

test('preserves PNG source pixels and transparency in spreadsheets, Excel and text documents',async({page})=>{
 await page.goto('/');
 const png=await page.evaluate(()=>{
   const canvas=document.createElement('canvas');canvas.width=4000;canvas.height=2000;
   const context=canvas.getContext('2d')!;
   context.fillStyle='rgba(220,30,70,.5)';context.fillRect(1000,0,1000,2000);
   context.fillStyle='#20a78d';context.fillRect(2000,0,2000,2000);
   return canvas.toDataURL('image/png');
 });
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Criar planilha',exact:true}).click();
 const app=page.locator('.spreadsheet-app.embedded');
 await app.locator('input[accept^="image/png"]').setInputFiles({name:'transparente-4000.png',mimeType:'image/png',buffer:Buffer.from(png.split(',')[1],'base64')});
 const image=app.getByRole('group',{name:'Imagem transparente-4000.png',exact:true}).locator('img');
 await expect(image).toHaveAttribute('src',png);
 await expect.poll(()=>image.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBe(4000);
 const pending=page.waitForEvent('download');
 await page.getByRole('button',{name:'Baixar planilha Excel',exact:true}).click();
 const file=(await pending); const exported=await readFile((await file.path())!);
 const media=unzipSync(new Uint8Array(exported))['xl/media/image1-1.png'];
 expect(Buffer.from(media).equals(Buffer.from(png.split(',')[1],'base64'))).toBe(true);
 await expect(page.locator('.save-status')).toHaveAttribute('title','Salvo na sua conta');
 await page.reload();await expect(image).toHaveAttribute('src',png);
 await page.getByRole('button',{name:'Voltar ao início',exact:true}).click();
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Criar documento',exact:true}).click();
 await expect(page.getByLabel('Conteúdo da página 1')).toBeVisible();
 await page.locator('input[type="file"][accept^="image/png"]').setInputFiles({name:'transparente-4000.png',mimeType:'image/png',buffer:Buffer.from(png.split(',')[1],'base64')});
 const documentImage=page.locator('.document-prosemirror img');
 await expect(documentImage).toHaveAttribute('src',png);
 await expect.poll(()=>documentImage.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBe(4000);
 await expect(page.locator('.save-status')).toHaveAttribute('title','Salvo na sua conta');
 await page.reload(); await expect(documentImage).toHaveAttribute('src',png);
});

test('rejects an oversized transparent spreadsheet image without converting it into JPEG',async({page})=>{
 await page.goto('/');
 const png=await page.evaluate(()=>{
   const canvas=document.createElement('canvas');canvas.width=900;canvas.height=900;
   const context=canvas.getContext('2d')!;const pixels=context.createImageData(900,900);
   let seed=123456789;
   for(let i=0;i<pixels.data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels.data[i]=seed>>>24;}
   context.putImageData(pixels,0,0);return canvas.toDataURL('image/png').split(',')[1];
 });
 expect(png.length).toBeGreaterThan(3_000_000);
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Criar planilha',exact:true}).click();
 const app=page.locator('.spreadsheet-app.embedded');
 await app.locator('input[accept^="image/png"]').setInputFiles({name:'transparente-grande.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await expect(page.getByText(/a resolução e a transparência não foram alteradas/)).toBeVisible();
 await expect(app.getByRole('group',{name:'Imagem transparente-grande.png',exact:true})).toHaveCount(0);
});
