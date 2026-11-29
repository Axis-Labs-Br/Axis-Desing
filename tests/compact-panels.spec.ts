import {expect,test} from '@playwright/test';
for(const width of [645,390])test(`compact ${width}px editor keeps auxiliary panels exclusive`,async({page})=>{
 await page.setViewportSize({width,height:581});await page.goto('/');
 const doc={version:1,id:'compact-panel',title:'Compact panels',width:800,height:600,createdAt:1,updatedAt:1,favorite:false,pages:[{id:'page',name:'Página',background:'#ffffff',elements:[{id:'shape',kind:'rect',name:'Forma',x:200,y:150,width:240,height:160,fill:'#1556f5',rotation:0,opacity:1,hidden:false,locked:false}]}]};
 await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({name:'compact.axis',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
 await page.getByTestId('design-canvas').locator('[data-kind="rect"]').click();
 const adjust=page.getByRole('button',{name:'Ajustar elemento',exact:true});
 await adjust.click();const inspector=page.getByRole('complementary',{name:'Ajustar elemento'});await expect(inspector).toBeVisible();
 await page.getByRole('button',{name:'Fotos',exact:true}).click();await expect(inspector).toBeHidden();await expect(page.getByRole('heading',{name:'Fotos',exact:true})).toBeVisible();
 await adjust.click();await expect(inspector).toBeVisible();await expect(page.locator('.panel-holder')).toHaveClass(/collapsed/);
 const bounds=(await inspector.boundingBox())!,header=(await page.locator('.editor-header').boundingBox())!,rail=(await page.locator('.editor-rail').boundingBox())!;
 expect(bounds.y).toBeGreaterThanOrEqual(header.y+header.height);const bottomLimit=rail.width>rail.height?rail.y:581;
 expect(bounds.y+bounds.height).toBeLessThanOrEqual(bottomLimit+1);
 await expect(inspector.getByRole('button',{name:'Fechar ajustes'})).toBeFocused();
 await page.keyboard.press('Escape');await expect(inspector).toBeHidden();await expect(adjust).toBeFocused();
 await adjust.click();await page.getByRole('button',{name:'Desenho',exact:true}).click();await expect(inspector).toBeHidden();await expect(page.getByRole('toolbar',{name:'Ferramentas de desenho'})).toBeVisible();
});
