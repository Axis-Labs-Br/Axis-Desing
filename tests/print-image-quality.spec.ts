import {expect,test} from '@playwright/test';
test('A4 inspector shows image density at its physical size',async({page})=>{
 await page.goto('/');
 const src=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1000;c.height=500;c.getContext('2d')!.fillRect(0,0,1000,500);return c.toDataURL()});
 const now=Date.now(),document={version:1,id:crypto.randomUUID(),title:'Qualidade A4',width:2100,height:2970,printFormat:'a4',createdAt:now,updatedAt:now,favorite:false,pages:[{id:crypto.randomUUID(),name:'Folha',background:'#fff',elements:[{id:'photo',kind:'image',name:'Foto',x:100,y:100,width:1000,height:500,rotation:0,fill:'#fff',opacity:1,locked:false,hidden:false,src}]}]};
 await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({name:'quality.axis',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(document))});
 await page.getByTestId('design-canvas').locator('[data-kind="image"]').click();
 await page.getByRole('button',{name:'Ajustar elemento',exact:true}).click();
 await expect(page.locator('.print-image-quality')).toContainText('254 ppi');
 await page.getByRole('spinbutton',{name:'Largura (cm)',exact:true}).fill('20');
 await page.getByRole('spinbutton',{name:'Largura (cm)',exact:true}).press('Enter');
 await expect(page.locator('.print-image-quality')).toContainText('127 ppi');
});
