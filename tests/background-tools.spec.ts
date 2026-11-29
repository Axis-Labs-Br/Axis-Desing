import { expect, test } from '@playwright/test';

test('background brush zooms accurately, undoes strokes, and preserves source resolution and transparency', async ({page}) => {
  await page.route('**/api/background-removal/status', route => route.fulfill({json:{phase:'ready',progress:100}}));
  await page.route('**/api/background-removal', route => route.fulfill({contentType:'application/octet-stream',body:Buffer.alloc(1024*1024,255)}));
  await page.goto('/');
  await page.getByRole('button',{name:'Criar um design',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
  const png = await page.evaluate(() => {
    const c=document.createElement('canvas');c.width=1600;c.height=800;
    const x=c.getContext('2d')!;x.fillStyle='#20a78d';x.fillRect(0,0,1600,800);
    x.clearRect(0,0,100,100);x.clearRect(640,256,320,288);x.fillStyle='rgba(230,68,98,0.5)';x.fillRect(640,256,320,288);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.getByRole('button',{name:'Uploads',exact:true}).click();
  const panel=page.getByRole('complementary',{name:'Uploads',exact:true});
  await panel.locator('input[type=file]').setInputFiles({name:'refinement.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await panel.getByTitle('Adicionar refinement.png',{exact:true}).click();
  await page.getByRole('button',{name:'Remover fundo',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Remover fundo da imagem'});
  const canvas=dialog.getByLabel('Prévia do recorte com transparência');
  await expect(dialog.getByRole('button',{name:'Aplicar recorte',exact:true})).toBeEnabled();
  await dialog.getByRole('button',{name:'Apagar área',exact:true}).click();
  const before=(await canvas.boundingBox())!;
  await dialog.getByRole('button',{name:'Aumentar zoom do recorte',exact:true}).click();
  await expect(dialog.getByLabel('Zoom do recorte',{exact:true})).toHaveText('150%');
  const after=(await canvas.boundingBox())!;
  expect(after.width/before.width).toBeCloseTo(1.5,1);
  // Temporary navigation must never create brush history or change pixels.
  const pixels = () => canvas.evaluate((c:HTMLCanvasElement) => Array.from(c.getContext('2d')!.getImageData(0,0,c.width,c.height).data).reduce((sum,value)=>sum+value,0));
  const originalPixels = await pixels();
  const viewport = dialog.locator('.refinement-viewport');
  await canvas.focus();
  await page.keyboard.down('Space');
  const navBox=(await viewport.boundingBox())!;
  await page.mouse.move(navBox.x+navBox.width/2,navBox.y+navBox.height/2);
  await page.mouse.down();await page.mouse.move(navBox.x+40,navBox.y+40,{steps:5});await page.mouse.up();
  await page.keyboard.up('Space');
  expect(await viewport.evaluate(node=>node.scrollLeft)).toBeGreaterThan(0);
  expect(await pixels()).toBe(originalPixels);
  await expect(dialog.getByRole('button',{name:'Desfazer',exact:true})).toBeDisabled();
  await dialog.getByRole('button',{name:'Apagar área',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'Apagar área',exact:true})).toHaveAttribute('aria-pressed','false');
  await viewport.hover();
  await page.mouse.wheel(0,-300);
  await expect.poll(async()=>Number((await dialog.getByLabel('Zoom do recorte',{exact:true}).textContent())!.replace('%',''))).toBeGreaterThan(150);
  expect(await pixels()).toBe(originalPixels);
  await dialog.getByRole('button',{name:'Enquadrar imagem',exact:true}).click();
  await dialog.getByRole('button',{name:'Aumentar zoom do recorte',exact:true}).click();
  await dialog.getByRole('button',{name:'Apagar área',exact:true}).click();
  const alpha=() => canvas.evaluate((c:HTMLCanvasElement) => c.getContext('2d')!.getImageData(c.width/2,c.height/2,1,1).data[3]);
  await expect.poll(alpha).toBe(128);
  const paint=async () => {const b=(await canvas.boundingBox())!;await page.mouse.click(b.x+b.width/2,b.y+b.height/2);};
  await paint(); await expect.poll(alpha).toBe(0);
  await canvas.press('Control+z'); await expect.poll(alpha).toBe(128);
  await canvas.press('Control+Shift+z'); await expect.poll(alpha).toBe(0);
  await dialog.getByRole('button',{name:'Restaurar área',exact:true}).click();
  await paint();await expect.poll(alpha).toBe(128);
  await dialog.getByRole('button',{name:'Ver original',exact:true}).click();
  await expect(dialog.getByLabel('Imagem original')).toBeVisible();
  await dialog.getByRole('button',{name:'Ver recorte',exact:true}).click();
  await dialog.getByRole('button',{name:'Enquadrar imagem',exact:true}).click();
  await expect(dialog.getByLabel('Zoom do recorte',{exact:true})).toHaveText('100%');
  await page.screenshot({path:'.tools/background-refinement.png'});
  await dialog.getByRole('button',{name:'Aplicar recorte',exact:true}).click();
  await expect(dialog).toBeHidden();
  const id=await page.evaluate(()=>sessionStorage.getItem('axis-active-design'));
  const image=page.getByTestId('design-canvas').locator('[data-kind="image"] image');
  await expect(image).toHaveAttribute('href',/^data:image\/png/);
  const result=await page.evaluate(async src => {
    const i=new Image();i.src=src!;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
    const x=c.getContext('2d')!;x.drawImage(i,0,0);
    return {width:i.width,height:i.height,transparent:x.getImageData(10,10,1,1).data[3],center:x.getImageData(800,400,1,1).data[3],opaque:x.getImageData(1000,700,1,1).data[3]};
  }, await image.getAttribute('href'));
  expect(result).toEqual({width:1600,height:800,transparent:0,center:128,opaque:255});
  expect(id).toBeTruthy();
});


test('manual background editing remains available while the automatic service is pending', async ({page}) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => {release=resolve;});
  await page.route('**/api/background-removal/status', route => route.fulfill({json:{phase:'inference',progress:10}}));
  await page.route('**/api/background-removal', async route => {await held;await route.fulfill({contentType:'application/octet-stream',body:Buffer.alloc(1024*1024,255)}).catch(()=>{});});
  try {
    await page.goto('/');
    await page.getByRole('button',{name:'Criar um design',exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:/Documento para impressão A4/}).click();
    const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=100;c.height=100;const x=c.getContext('2d')!;x.fillStyle='#20a78d';x.fillRect(0,0,100,100);return c.toDataURL('image/png').split(',')[1];});
    await page.getByRole('button',{name:'Uploads',exact:true}).click();
    const panel=page.getByRole('complementary',{name:'Uploads',exact:true});
    await panel.locator('input[type=file]').setInputFiles({name:'manual.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await panel.getByTitle('Adicionar manual.png',{exact:true}).click();
    await page.getByRole('button',{name:'Remover fundo',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:'Remover fundo da imagem'});
    await dialog.getByRole('tab',{name:'Só pincel',exact:true}).click();
    await expect(dialog.getByRole('button',{name:'Aplicar recorte',exact:true})).toBeEnabled();
    const canvas=dialog.getByLabel('Prévia do recorte com transparência');
    const box=(await canvas.boundingBox())!;await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
    await expect.poll(()=>canvas.evaluate((c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(50,50,1,1).data[3])).toBe(0);
    await expect(dialog.getByText('Pincel local · sem IA',{exact:true})).toBeVisible();
    await dialog.getByRole('tab',{name:'Cor uniforme',exact:true}).click();
    await expect(dialog.getByRole('button',{name:'Aplicar recorte',exact:true})).toBeEnabled();
    // The uniform green source is removed by its real color worker after leaving manual mode.
    await expect.poll(()=>canvas.evaluate((c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(10,10,1,1).data[3])).toBe(0);
    await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
  } finally {release();}
});
