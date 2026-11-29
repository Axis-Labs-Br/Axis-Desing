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


test('project actions near the viewport bottom open above and stay on screen',async({page})=>{
 const id=crypto.randomUUID(), now=Date.now(), title=`Menu viewport ${id.slice(0,8)}`;
 const document={version:1,id,title,width:800,height:600,createdAt:now,updatedAt:now,favorite:false,pages:[{id:crypto.randomUUID(),name:'Página 1',background:'#ffffff',elements:[]}]};
 expect((await page.request.put(`/api/designs/${id}`,{data:{document}})).ok()).toBe(true);
 await page.setViewportSize({width:1200,height:400});
 await page.goto('/');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Meus projetos',exact:true}).click();
 const trigger=page.getByRole('button',{name:`Opções de ${title}`,exact:true});
 await trigger.scrollIntoViewIfNeeded();
 await trigger.evaluate(node=>node.scrollIntoView({block:'end'}));
 await trigger.click();
 const menu=page.locator('.project-menu');
 await expect(menu).toBeVisible();
 const anchor=await trigger.boundingBox(), bounds=await menu.boundingBox();
 expect(anchor).not.toBeNull();expect(bounds).not.toBeNull();
 expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(anchor!.y+1);
 expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.y).toBeGreaterThanOrEqual(0);
 expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(1200);
 expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(400);
 await page.keyboard.press('Escape');await expect(menu).toBeHidden();
});
