import {expect,test} from '@playwright/test';
for (const width of [390,768,1440]) test(`workspace visual and creation at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:width<500?844:1000});
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Crie, edite e realize suas ideias.'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await expect(page.locator('.project-card').first()).toBeVisible();
 await page.screenshot({path:`.tools/premium-home-${width}.png`,fullPage:true});
 await page.getByRole('group',{name:'Comece a criar'}).getByRole('button',{name:'Impressão A4',exact:true}).click();
 await expect(page.getByTestId('design-canvas')).toBeVisible();
 await expect(page.getByTestId('design-canvas')).toHaveAttribute('viewBox','0 0 2100 2970');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await page.screenshot({path:`.tools/premium-editor-${width}.png`,fullPage:true});
});
for(const width of [390,1440]) test(`selection and properties remain usable at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto('/');
 const now=Date.now(),id=crypto.randomUUID();
 const document={version:1,id,title:'Estudo de composição',width:1080,height:1080,createdAt:now,updatedAt:now,favorite:false,pages:[{id:crypto.randomUUID(),name:'Página 1',background:'#102547',elements:[{id:'title',kind:'text',name:'Título',text:'Grandes ideias.',x:100,y:160,width:800,height:130,rotation:0,fill:'#ffffff',opacity:1,locked:false,hidden:false,fontFamily:'DM Sans',fontSize:80}]}]};
 await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({name:'visual.axis',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(document))});
 const canvas=page.getByTestId('design-canvas');await expect(canvas).toBeVisible();
 await canvas.locator('[data-kind="text"]').click();
 await page.getByRole('button',{name:'Ajustar elemento',exact:true}).click();
 await expect(page.locator('.properties-panel')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await page.screenshot({path:`.tools/premium-selection-${width}.png`,fullPage:true});
});
