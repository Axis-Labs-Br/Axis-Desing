import {expect,test} from '@playwright/test';
test('showcase home keeps creation, navigation and keyboard search functional',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Crie, edite e realize suas ideias.'})).toBeVisible();
 await page.keyboard.press('Control+k');
 await expect(page.getByRole('textbox',{name:'Buscar no meu espaço'})).toBeFocused();
 await page.keyboard.press('Escape');
 await page.screenshot({path:'.tools/dashboard-showcase-desktop.png',fullPage:true});
 const shortcuts=page.getByRole('group',{name:'Comece a criar'});
 await shortcuts.getByRole('button',{name:'Explorar modelos',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Modelos',exact:true})).toBeVisible();
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Início',exact:true}).click();
 await shortcuts.getByRole('button',{name:'Impressão A4',exact:true}).click();
 await expect(page.getByTestId('design-canvas')).toHaveAttribute('viewBox','0 0 2100 2970');
});
test('home fits a mobile screen and keeps projects and creation reachable',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByRole('heading',{name:'Crie, edite e realize suas ideias.'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.screenshot({path:'.tools/dashboard-showcase-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Começar um novo design',exact:true}).click();
 await expect(page.getByRole('dialog')).toBeVisible();
 await page.keyboard.press('Escape');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Meus projetos',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Meus projetos',exact:true})).toBeVisible();
});
