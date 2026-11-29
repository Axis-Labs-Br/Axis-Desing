import {expect,test} from '@playwright/test';

test('A4 selection retains physical scale in PDF and raster density',async({page})=>{
  await page.goto('/');await page.getByRole('button',{name:'Criar um design',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
  await page.getByRole('button',{name:'Elementos',exact:true}).click();
  await page.getByRole('complementary',{name:'Biblioteca de recursos',exact:true}).getByRole('button',{name:'Retângulo',exact:true}).click();
  await page.getByRole('button',{name:'Ajustar elemento',exact:true}).click();
  for(const [name,value] of [['Largura (cm)','5'],['Altura (cm)','3']]) {
    const field=page.getByRole('spinbutton',{name,exact:true});await field.fill(value);await field.press('Enter');
  }
  for(const format of ['pdf','png']) {
    await page.getByRole('button',{name:'Exportar',exact:true}).click();const dialog=page.getByRole('dialog');
    await dialog.getByLabel('Formato do arquivo').selectOption(format);
    await dialog.getByRole('radio',{name:/Somente a seleção/}).check();
    await dialog.getByLabel('Resolução',{exact:true}).selectOption('1');
    const pending=page.waitForEvent('download');await dialog.getByRole('button',{name:'Baixar arquivo',exact:true}).click();
    const stream=await(await pending).createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream!)chunks.push(Buffer.from(chunk));const bytes=Buffer.concat(chunks);
    if(format==='pdf') {
      const box=bytes.toString('latin1').match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/)!;
      expect(box).not.toBeNull();expect(Number(box[1])*25.4/72).toBeCloseTo(56.4,2);expect(Number(box[2])*25.4/72).toBeCloseTo(36.4,0);
    } else {
      expect(bytes.readUInt32BE(16)).toBe(564);expect(bytes.readUInt32BE(20)).toBeGreaterThanOrEqual(364);expect(bytes.readUInt32BE(20)).toBeLessThanOrEqual(366);
      const density=bytes.indexOf(Buffer.from('pHYs'));expect(density).toBeGreaterThan(0);
      expect(bytes.readUInt32BE(density+4)).toBe(10000);expect(bytes.readUInt32BE(density+8)).toBe(10000);
    }
  }
});
