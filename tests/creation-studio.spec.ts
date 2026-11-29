import {expect,test} from '@playwright/test';

test('creation studio distinguishes A4 centimetres from valid custom pixel sizes',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Criar um design',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'Criar design',exact:true});
 await expect(modal.getByText('21 × 29,7 cm · Tamanho real',{exact:true})).toBeVisible();
 await modal.getByRole('button',{name:/Usar tamanho personalizado/}).click();
 const width=modal.getByRole('spinbutton',{name:'Largura do design'});
 const height=modal.getByRole('spinbutton',{name:'Altura do design'});
 const create=modal.getByRole('button',{name:'Criar design',exact:true});
 await width.fill('99');await expect(create).toBeDisabled();
 await width.fill('8001');await expect(create).toBeDisabled();
 await width.fill('640.5');await expect(create).toBeDisabled();
 await width.fill('640');await height.fill('480');await expect(create).toBeEnabled();
 await expect(modal.locator('#custom-dimensions-hint')).toContainText('640 × 480 px');
 await create.scrollIntoViewIfNeeded();
 await page.screenshot({path:'.tools/creation-studio-desktop.png',fullPage:true});
 await create.click();
 await expect(page.getByTestId('design-canvas')).toHaveAttribute('viewBox','0 0 640 480');
});

test('creation studio fits a mobile viewport with custom dimensions expanded',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.getByRole('button',{name:'Começar um novo design',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'Criar design',exact:true});
 await modal.getByRole('button',{name:/Usar tamanho personalizado/}).click();
 await expect(modal.getByRole('button',{name:'Fechar janela',exact:true})).toBeInViewport();
 await page.screenshot({path:'.tools/creation-studio-mobile.png',fullPage:true});
 const bounds=(await modal.boundingBox())!;
 expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(390);
 expect(await modal.evaluate(node=>node.scrollWidth-node.clientWidth)).toBeLessThanOrEqual(1);
});
for(const width of [390,1440]) test(`creation header stays separate from scrolling cards at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:800});await page.goto('/');
 await page.getByRole('button',{name:'Começar um novo design',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'Criar design',exact:true});
 const heading=modal.locator('.modal-heading'),body=modal.locator('.creation-scroll-body');
 const before=(await heading.boundingBox())!;
 await body.evaluate(node=>{node.scrollTop=400});
 expect(await body.evaluate(node=>node.scrollTop)).toBeGreaterThan(0);
 const after=(await heading.boundingBox())!,content=(await body.boundingBox())!;
 expect(after.y).toBeCloseTo(before.y,1);
 expect(content.y).toBeGreaterThanOrEqual(after.y+after.height-1);
 await expect(modal.getByRole('button',{name:'Fechar janela',exact:true})).toBeInViewport();
 await page.screenshot({path:`.tools/creation-header-fixed-${width}.png`});
});
