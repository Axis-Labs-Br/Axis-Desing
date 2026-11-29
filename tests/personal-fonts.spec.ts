import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
test('imports a personal font, adds text with it and preserves the embedded face on save',async({page})=>{
 const manifest=JSON.parse(await readFile('public/fonts/manifest.json','utf8'));const face=manifest.find((f:any)=>f.weight===400 && f.style==='normal');
 await page.goto('/');await page.getByRole('button',{name:'Criar um design',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
 await page.getByRole('button',{name:'Texto',exact:true}).click();
 const fonts=page.getByRole('region',{name:'Minhas fontes'});await expect(fonts).toBeVisible();
 await fonts.locator('input[type=file]').setInputFiles({name:'Fonte pessoal Axis.woff2',mimeType:'font/woff2',buffer:await readFile(path.resolve('public'+face.url))});
 await fonts.getByRole('button',{name:'Fonte pessoal Axis',exact:true}).click();
 const id=await page.evaluate(()=>sessionStorage.getItem('axis-active-design'));
 await expect.poll(async()=>{const doc=(await(await page.request.get(`/api/designs/${id}`)).json()).document;return {font:doc.fonts?.some((f:any)=>f.family==='Fonte pessoal Axis' && f.source==='imported'),text:doc.pages[0].elements.some((e:any)=>e.kind==='text'&&e.fontFamily==='Fonte pessoal Axis')};}).toEqual({font:true,text:true});
});
