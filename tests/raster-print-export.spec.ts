import {expect,test} from '@playwright/test';
test('exports A4 PNG and JPG at 600dpi with physical density and the expected pixel dimensions',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
 for(const format of ['png','jpg']){
  await page.getByRole('button',{name:'Exportar',exact:true}).click();const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Formato do arquivo').selectOption(format);
  await dialog.getByLabel('Resolução',{exact:true}).selectOption(String(210/25.4*600/2100));
  const pending=page.waitForEvent('download');await dialog.getByRole('button',{name:'Baixar arquivo',exact:true}).click();
  const download=await pending;const stream=await download.createReadStream();const chunks:Buffer[]=[];
  for await(const chunk of stream!)chunks.push(Buffer.from(chunk));const bytes=Buffer.concat(chunks);
  if(format==='png'){
   expect([bytes.readUInt32BE(16),bytes.readUInt32BE(20)]).toEqual([4961,7016]);
   const position=bytes.indexOf(Buffer.from('pHYs'));expect(position).toBeGreaterThan(0);
   expect(bytes.readUInt32BE(position+4)).toBe(23622);expect(bytes.readUInt32BE(position+8)).toBe(23622);expect(bytes[position+12]).toBe(1);
  }else{
   const jfif=bytes.indexOf(Buffer.from('JFIF\0'));expect(jfif).toBeGreaterThan(0);
   expect(bytes[jfif+7]).toBe(1);expect(bytes.readUInt16BE(jfif+8)).toBe(600);expect(bytes.readUInt16BE(jfif+10)).toBe(600);
  }
 }
});
