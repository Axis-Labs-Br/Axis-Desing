import {expect,test} from '@playwright/test';
test('reviewed home navigation and template cards fit compact screens',async({page})=>{
 await page.setViewportSize({width:476,height:581});await page.goto('/');
 const nav=page.getByRole('navigation',{name:'Navegação principal'});
 await nav.getByRole('button',{name:'Modelos',exact:true}).click();
 await expect(page.locator('.template-grid').first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(476);
 await page.screenshot({path:'.tools/reviewed-home-476.png'});
 await page.setViewportSize({width:987,height:581});
 await expect(page.locator('.template-grid button').first()).toBeVisible();
 await page.screenshot({path:'.tools/reviewed-templates-987.png'});
});
test('element categories open within viewport and support keyboard selection',async({page})=>{
 await page.setViewportSize({width:987,height:581});await page.goto('/');
 await page.getByRole('group',{name:'Comece a criar'}).getByRole('button',{name:'Impressão A4',exact:true}).click();
 await page.getByRole('button',{name:'Elementos',exact:true}).click();
 const picker=page.getByRole('combobox',{name:'Categoria de elementos'});
 await picker.click();const list=page.getByRole('listbox',{name:'Categorias de elementos'});await expect(list).toBeVisible();
 const b=(await list.boundingBox())!;expect(b.x).toBeGreaterThanOrEqual(0);expect(b.y+b.height).toBeLessThanOrEqual(581);
 await page.screenshot({path:'.tools/reviewed-editor-987.png'});
 await picker.press('ArrowDown');await picker.press('Enter');await expect(list).toBeHidden();
 await expect(picker).not.toHaveText('Todas as categorias');
 await picker.click();await picker.press('Escape');await expect(list).toBeHidden();await expect(picker).toBeFocused();
});
