import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
async function openDeck(page: any) {
  await page.goto('/');
  await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button', { name: 'Modelos', exact: true }).click();
  await page.getByRole('button', { name: /Forma · Portfólio de arquitetura/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Usar modelo', exact: true }).click();
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('axis-active-design')))
    .not.toBeNull();
  const id = await page.evaluate(() => sessionStorage.getItem('axis-active-design'));
  const response = await page.request.get(`/api/designs/${id}`);
  expect(response.ok()).toBe(true);
  const data = await response.json();
  return data.document;
}

test('selection toolbar translates mouse wheel into horizontal movement without changing font size', async ({
  page,
}) => {
  const doc = await openDeck(page);
  await page.setViewportSize({ width: 900, height: 800 });
  const heading = doc.pages[0].elements.find(
    (e: { kind: string; text?: string }) => e.kind === 'text' && e.text?.includes('Arquitetura'),
  )!;
  await page.getByTestId('design-canvas').locator(`[data-element-id="${heading.id}"]`).click();
  const toolbar = page.getByRole('toolbar', { name: 'Ferramentas da seleção' });
  await expect.poll(() => toolbar.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  const font = page.getByRole('spinbutton', { name: 'Tamanho da fonte', exact: true });
  const initial = await font.inputValue();
  await font.hover();
  await page.mouse.wheel(0, 180);
  await expect.poll(() => toolbar.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
  await expect(font).toHaveValue(initial);
  const before = await toolbar.evaluate((e) => e.scrollLeft);
  await toolbar.hover();
  await page.mouse.wheel(0, -120);
  await expect.poll(() => toolbar.evaluate((e) => e.scrollLeft)).toBeLessThan(before);
  await page.screenshot({ animations: 'disabled', path: '.tools/editor-toolbar-refined.png' });
});
test('professional editorial presentation opens all eight editable pages', async ({ page }) => {
  const doc = await openDeck(page);
  await expect(page.getByTestId('design-canvas')).toHaveAttribute('viewBox', '0 0 1920 1080');
  await page
    .getByTestId('design-canvas')
    .screenshot({ animations: 'disabled', path: '.tools/premium-presentation-cover.png' });
  for (const number of [2, 5, 8]) {
    await page.getByRole('button', { name: `Ir para página ${number}`, exact: true }).click();
    await expect(
      page.getByRole('button', { name: `Ir para página ${number}`, exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await page
      .getByTestId('design-canvas')
      .screenshot({
        animations: 'disabled',
        path: `.tools/premium-presentation-page-${number}.png`,
      });
  }
  const response = await page.request.get(`/api/designs/${doc.id}`);
  const data = await response.json();
  expect(data.document.pages).toHaveLength(8);
  await page.getByRole('button', { name: 'Arquivo', exact: true }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();
});


test('A4 print canvas preserves centimeter dimensions and exports a physical A4 PDF', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', {name:'Criar um design', exact:true}).click();
  await page.getByRole('dialog').getByRole('button', {name:/Documento para impressão A4/}).click();
  await expect(page.getByTestId('design-canvas')).toHaveAttribute('viewBox','0 0 2100 2970');
  await page.getByRole('button', {name:'Elementos',exact:true}).click();
  await page.getByRole('complementary', {name:'Biblioteca de recursos',exact:true}).getByRole('button',{name:'Retângulo',exact:true}).click();
  await page.getByRole('button',{name:'Ajustar elemento',exact:true}).click();
  const width=page.getByRole('spinbutton',{name:'Largura (cm)',exact:true});
  await width.fill('5'); await width.press('Enter');
  const height=page.getByRole('spinbutton',{name:'Altura (cm)',exact:true});
  await height.fill('3'); await height.press('Enter');
  const rect=page.getByTestId('design-canvas').locator('[data-kind="rect"]');
  await expect(rect).toHaveAttribute('data-kind','rect');
  await expect(width).toHaveValue('5'); await expect(height).toHaveValue('3');
  const id = await page.evaluate(() => sessionStorage.getItem('axis-active-design'));
  await expect.poll(async () => {
    const response = await page.request.get(`/api/designs/${id}`);
    const saved = (await response.json()).document;
    const item = saved.pages[0].elements[0];
    return [saved.printFormat, item?.width, item?.height];
  }).toEqual(['a4', 500, 300]);
  await page.screenshot({path:'.tools/a4-print-editor.png'});
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByLabel('Formato do arquivo')).toHaveValue('pdf');
  const resolution = dialog.getByRole('combobox', {name:'Resolução',exact:true});
  await expect(resolution).toHaveValue(String(210 / 25.4 * 300 / 2100));
  await resolution.selectOption(String(210 / 25.4 * 1200 / 2100));
  const pending=page.waitForEvent('download');
  await dialog.getByRole('button',{name:'Baixar arquivo',exact:true}).click();
  const download=await pending;
  const stream=await download.createReadStream();
  const chunks: Buffer[]=[]; for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const pdf=Buffer.concat(chunks).toString('latin1');
  const box=pdf.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
  expect(box).not.toBeNull();
  expect(Number(box![1])*25.4/72).toBeCloseTo(210,3);
  expect(Number(box![2])*25.4/72).toBeCloseTo(297,3);
  expect(pdf).toMatch(/\/Width 9921\s+\/Height 403/);
  expect(pdf).toMatch(/\/Width 9921\s+\/Height 329/);
  await page.context().route('**/__test_pdf/*', async route => {
    const name = new URL(route.request().url()).pathname.endsWith('/pdf.worker.mjs') ? 'pdf.worker.mjs' : 'pdf.mjs';
    await route.fulfill({contentType:'text/javascript',body:await readFile(new URL(`../node_modules/pdfjs-dist/build/${name}`,import.meta.url))});
  });
  const rendered = await page.evaluate(async base64 => {
    const modulePath = '/__test_pdf/pdf.mjs';
    const lib = await import(/* @vite-ignore */ modulePath);
    lib.GlobalWorkerOptions.workerSrc = '/__test_pdf/pdf.worker.mjs';
    const document = await lib.getDocument({data: Uint8Array.from(atob(base64),c=>c.charCodeAt(0))}).promise;
    const page = await document.getPage(1), viewport = page.getViewport({scale:3});
    const canvas = window.document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext('2d')!;
    await page.render({canvasContext:context,canvas,viewport}).promise;
    const pixels = context.getImageData(0,0,canvas.width,canvas.height).data;
    const colored = (x:number,y:number) => {const i=(y*canvas.width+x)*4;return pixels[i]<245 || pixels[i+1]<245 || pixels[i+2]<245;};
    let left=canvas.width,right=0,top=canvas.height,bottom=0;
    for(let y=0;y<canvas.height;y++) for(let x=0;x<canvas.width;x++) if(colored(x,y)){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    let gaps=0;
    for(let y=top+2;y<bottom-2;y++) for(let x=left+2;x<right-2;x++) if(!colored(x,y))gaps++;
    return {width:(right-left+1)*25.4/216,height:(bottom-top+1)*25.4/216,gaps};
  },Buffer.concat(chunks).toString('base64'));
  expect(rendered.width).toBeCloseTo(50,0);
  expect(rendered.height).toBeCloseTo(30,0);
  expect(rendered.gaps).toBe(0);

});




test('A4 margin guides accept asymmetric printer settings and stay out of exported images', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button',{name:'Criar um design',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
  const canvas = page.getByTestId('design-canvas');
  const safe = page.getByTestId('safety-margin-guide');
  await expect(safe).toHaveCount(0);
  await expect(page.getByTestId('printer-margin-guide')).toHaveCount(0);
  await page.getByRole('button',{name:'Guias de impressão',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Guias de impressão A4'});
  await dialog.getByLabel('Mostrar margem de segurança').check();
  await dialog.getByRole('spinbutton',{name:'Margem de segurança (mm)',exact:true}).fill('5');
  await dialog.getByRole('spinbutton',{name:'Margem de segurança (mm)',exact:true}).press('Enter');
  await expect(safe).toHaveAttribute('x','50');
  await dialog.getByLabel('Simular área não imprimível').check();
  for (const [label,value] of [['Superior (mm)','7'],['Direita (mm)','9'],['Inferior (mm)','12'],['Esquerda (mm)','3']]) {
    await dialog.getByRole('spinbutton',{name:label,exact:true}).fill(value);
    await dialog.getByRole('spinbutton',{name:label,exact:true}).press('Enter');
  }
  await dialog.getByRole('button',{name:'Concluir',exact:true}).click();
  const printable = page.getByTestId('printer-margin-guide').locator('rect');
  await expect(printable).toHaveAttribute('x','30');
  await expect(printable).toHaveAttribute('y','70');
  await expect(printable).toHaveAttribute('width','1980');
  await expect(printable).toHaveAttribute('height','2780');
  await expect(canvas).toHaveAttribute('viewBox','0 0 2100 2970');
  await canvas.screenshot({path:'.tools/a4-print-guides.png'});
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const output = page.getByRole('dialog');
  await output.getByLabel('Formato do arquivo').selectOption('png');
  const pending = page.waitForEvent('download');
  await output.getByRole('button',{name:'Baixar arquivo',exact:true}).click();
  const stream = await (await pending).createReadStream();
  const chunks: Buffer[]=[]; for await(const chunk of stream!) chunks.push(Buffer.from(chunk));
  const base64 = Buffer.concat(chunks).toString('base64');
  const result = await page.evaluate(async data => {
    const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width=image.width; canvas.height=image.height;
    const ctx=canvas.getContext('2d')!; ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,image.width,image.height).data;
    let nonwhite=0;
    for(let i=0;i<pixels.length;i+=4) if(pixels[i]!==255 || pixels[i+1]!==255 || pixels[i+2]!==255 || pixels[i+3]!==255) nonwhite++;
    return {width:image.width,height:image.height,nonwhite};
  },base64);
  expect(result).toEqual({width:2480,height:3508,nonwhite:0});
  await page.getByRole('button',{name:'Guias de impressão',exact:true}).click();
  await dialog.getByLabel('Mostrar margem de segurança').uncheck();
  await dialog.getByLabel('Simular área não imprimível').uncheck();
  await dialog.getByRole('button',{name:'Concluir',exact:true}).click();
  await expect(safe).toHaveCount(0);
  await expect(page.getByTestId('printer-margin-guide')).toHaveCount(0);
});
