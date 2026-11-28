import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { DesignDocument } from '../src/model';

async function mockYouTube(page: Page) {
  await page.route('https://www.youtube-nocookie.com/embed/**', route => route.fulfill({ contentType: 'text/html', body: '<html><body style="background:#14233b;color:white;display:grid;place-items:center;height:100%;margin:0">Vídeo de demonstração</body></html>' }));
  await page.addInitScript(() => {
    class Player {
      frame: HTMLIFrameElement; options: { events: { onReady: (event: { target: Player }) => void; onStateChange: (event: { data: number }) => void } };
      time = 0; state = 2; rate = 1; calls: string[] = []; destroyed = false;
      constructor(frame: HTMLIFrameElement, options: Player['options']) {
        this.frame = frame; this.options = options; this.time = Number(new URL(frame.src).searchParams.get('start') || 0);
        (window as unknown as { youtubeTestPlayers: Player[] }).youtubeTestPlayers ??= [];
        (window as unknown as { youtubeTestPlayers: Player[] }).youtubeTestPlayers.push(this);
        queueMicrotask(() => options.events.onReady({ target: this }));
      }
      playVideo() { this.calls.push('play'); this.state = 1; this.options.events.onStateChange({ data: 1 }); }
      pauseVideo() { this.calls.push('pause'); this.state = 2; this.options.events.onStateChange({ data: 2 }); }
      seekTo(time: number) { this.time = time; this.calls.push('seek:' + time); }
      getCurrentTime() { if (this.state === 1) this.time += 0.25 * this.rate; return this.time; }
      getDuration() { return 120; }
      getPlayerState() { return this.state; }
      mute() { this.calls.push('mute'); }
      unMute() { this.calls.push('unmute'); }
      setVolume(value: number) { this.calls.push('volume:' + value); }
      setPlaybackRate(value: number) { this.rate = value; this.calls.push('rate:' + value); }
      getAvailablePlaybackRates() { return [0.5, 1, 1.5, 2]; }
      destroy() { this.destroyed = true; this.state = 2; this.frame.remove(); }
    }
    (window as unknown as { YT: { Player: typeof Player } }).YT = { Player };
  });
}

async function createDesign(page: Page, title: string, width = 1280, height = 720) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Criar um design', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Usar tamanho personalizado/ }).click();
  await dialog.getByLabel('Nome do design').fill(title);
  await dialog.getByLabel('Largura do design').fill(String(width));
  await dialog.getByLabel('Altura do design').fill(String(height));
  await dialog.getByRole('button', { name: 'Criar design', exact: true }).click();
  await expect(page.getByTestId('design-canvas')).toBeVisible();
}
async function exportProject(page: Page): Promise<DesignDocument> {
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Formato do arquivo').selectOption('axis');
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Baixar arquivo', exact: true }).click();
  const download = await downloading;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream!) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function recordedVideo(page: Page, mimeType = 'video/webm;codecs=vp8') {
  return page.evaluate(async (mimeType) => {
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180;
    const ctx = canvas.getContext('2d')!;
    const stream = canvas.captureStream(12);
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];
    const done = new Promise<Blob>(resolve => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
    });
    recorder.start();
    let frame = 0;
    const draw = setInterval(() => {
      ctx.fillStyle = '#165db8'; ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = '#fff'; ctx.fillRect(30 + frame++ * 6, 60, 40, 40);
    }, 70);
    await new Promise(resolve => setTimeout(resolve, 900));
    clearInterval(draw); recorder.stop();
    const blob = await done;
    stream.getTracks().forEach(track => track.stop());
    return new Promise<string>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.readAsDataURL(blob); });
  }, mimeType);
}

test('presents all pages in fullscreen, hides controls and navigates by keyboard and touch', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await createDesign(page, 'Apresentação em tela cheia');
  await page.getByRole('button', { name: 'Adicionar página', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar página', exact: true }).click();
  await page.getByRole('button', { name: 'Ir para página 1', exact: true }).click();
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const presentation = page.getByRole('dialog', { name: 'Visualização do design' });
  await presentation.getByRole('button', { name: 'Apresentar em tela cheia' }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.getAttribute('aria-label'))).toBe('Visualização do design');
  const fits = await presentation.locator('.design-presentation-canvas').evaluate(el => {
    const box = el.getBoundingClientRect(); return Math.abs(box.width - innerWidth) < 2 && Math.abs(box.height - innerHeight) < 2;
  });
  expect(fits).toBe(true);
  const header = presentation.locator('.design-presentation-header');
  const footer = presentation.locator('.design-presentation-footer');
  await expect(header).toBeHidden();
  await expect(footer).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(footer.locator('nav')).toContainText('2 / 3');
  await expect(header).toBeHidden();
  await page.keyboard.press('End');
  await expect(presentation.locator('button[aria-label="Próxima página"]')).toBeDisabled();
  await page.keyboard.press('Home');
  await page.mouse.move(25, 25);
  await expect(header).toBeHidden();
  await expect(footer).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(header).toBeVisible();
  await expect(presentation.getByRole('button', { name: 'Sair da tela cheia' })).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect(footer.locator('nav')).toContainText('2 / 3');
  await expect(header).toBeHidden();
  await page.keyboard.press('PageUp');
  await page.keyboard.press('Space');
  await expect(footer.locator('nav')).toContainText('2 / 3');
  await expect(header).toBeHidden();
  await page.keyboard.press('Home');
  await page.mouse.click(640, 360);
  await expect(header).toBeVisible();
  await presentation.getByRole('button', { name: 'Próxima página' }).click();
  await expect(footer.locator('nav')).toContainText('2 / 3');
  await expect(header).toBeHidden();
  await page.keyboard.press('Home');
  await page.mouse.click(640, 360);
  await presentation.getByRole('button', { name: 'Fechar visualização' }).click();
  await expect(presentation).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  await presentation.getByRole('button', { name: 'Apresentar em tela cheia' }).click();
  await expect(header).toBeHidden();
  const touch = await page.context().newCDPSession(page);
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  const box = (await presentation.locator('.design-presentation-canvas').boundingBox())!;
  const y = box.y + box.height / 2;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 110, y: y + 2 }] });
  await expect(header).toBeHidden();
  await expect(footer).toBeHidden();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(footer.locator('nav')).toContainText('2 / 3');
  await expect(header).toBeHidden();
  await expect(footer).toBeHidden();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(header).toBeVisible();
  await touch.detach();
  await presentation.getByRole('button', { name: 'Fechar visualização' }).click();
});

test('fullscreen presentation stays clean without the native Fullscreen API and Escape closes it', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Element.prototype, 'requestFullscreen', { configurable: true, value: undefined }));
  await createDesign(page, 'Apresentação sem barras');
  await page.getByRole('button', { name: 'Adicionar página', exact: true }).click();
  await page.getByRole('button', { name: 'Ir para página 1', exact: true }).click();
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const presentation = page.getByRole('dialog', { name: 'Visualização do design' });
  await presentation.getByRole('button', { name: 'Apresentar em tela cheia' }).click();
  await expect(presentation).toHaveClass(/is-presenting/);
  await expect(presentation.locator('.design-presentation-header')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(presentation.getByRole('status')).toHaveText('Página 2 de 2');
  await page.mouse.move(20, 20);
  await expect(presentation.locator('.design-presentation-header')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(presentation).toHaveCount(0);
});

test('video playback and page changes keep fullscreen presentation controls hidden', async ({ page }) => {
  await page.goto('/');
  const videoBytes = await recordedVideo(page);
  const now = Date.now();
  const document: DesignDocument = {
    version: 1, id: crypto.randomUUID(), title: 'Vídeo sem barras', width: 800, height: 600,
    createdAt: now, updatedAt: now, favorite: false,
    pages: [{ id: crypto.randomUUID(), name: 'Vídeo', background: '#ffffff', elements: [{
      id: crypto.randomUUID(), kind: 'video', name: 'Vídeo', x: 100, y: 100, width: 600, height: 337.5,
      rotation: 0, opacity: 1, fill: 'transparent', locked: false, hidden: false,
      src: `data:video/webm;base64,${videoBytes}`,
      video: { provider: 'file', autoplay: true, muted: true, loop: true, controls: false },
    }] }, { id: crypto.randomUUID(), name: 'Final', background: '#6671df', elements: [] }],
  };
  await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({
    name: 'presentation.axis', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(document)),
  });
  await expect(page.getByTestId('design-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const presentation = page.getByRole('dialog', { name: 'Visualização do design' });
  const video = presentation.locator('video');
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime > 0 && !element.paused)).toBe(true);
  await presentation.getByRole('button', { name: 'Apresentar em tela cheia' }).click();
  await expect(presentation.locator('.design-presentation-header')).toBeHidden();
  await video.click({ position: { x: 15, y: 15 } });
  await video.evaluate((element: HTMLVideoElement) => element.requestFullscreen());
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe('VIDEO');
  await page.evaluate(() => document.exitFullscreen());
  await expect(presentation).toHaveClass(/is-presenting/);
  await video.evaluate((element: HTMLVideoElement) => { (window as unknown as { previousVideo: HTMLVideoElement }).previousVideo = element; });
  await presentation.press('ArrowRight');
  await expect(presentation.getByRole('status')).toHaveText('Página 2 de 2');
  await expect(video).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { previousVideo: HTMLVideoElement }).previousVideo.paused)).toBe(true);
  await expect(presentation.locator('.design-presentation-header')).toBeHidden();
  await page.keyboard.press('Tab');
  await presentation.getByRole('button', { name: 'Fechar visualização' }).click();
  await expect(presentation).toHaveCount(0);
});

test('adds safe YouTube links and preserves playback settings in shared and portable designs', async ({ page, browser }) => {
  await mockYouTube(page);
  await createDesign(page, 'YouTube em qualquer design', 800, 600);
  await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Vídeos', exact: true });
  await panel.getByLabel('Link do vídeo do YouTube').fill('https://example.com/watch?v=M7lc1UVf-VE');
  await panel.getByRole('button', { name: 'Adicionar vídeo', exact: true }).click();
  await expect(panel.getByRole('alert')).toContainText('link válido');
  await panel.getByLabel('Link do vídeo do YouTube').fill('https://youtu.be/M7lc1UVf-VE?t=1m23s');
  await panel.getByRole('button', { name: 'Adicionar vídeo', exact: true }).click();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="video"]')).toHaveCount(1);
  await panel.getByLabel('Nome do vídeo').fill('Vídeo da apresentação');
  await panel.getByLabel('Repetir vídeo', { exact: true }).check();
  await page.getByRole('button', { name: 'Reproduzir vídeo', exact: true }).click();
  const inline = page.locator('.stage-video-playback');
  await expect(inline.locator('iframe')).toHaveAttribute('src', /controls=0/);
  await expect(page.getByRole('dialog', { name: 'Visualização do design' })).toHaveCount(0);
  await inline.getByRole('button', { name: 'Pausar', exact: true }).click();
  await inline.getByLabel('Posição do vídeo').fill('90');
  await inline.getByLabel('Velocidade do vídeo').selectOption('1.5');
  await inline.getByLabel('Volume do vídeo').fill('35');
  await inline.getByRole('button', { name: 'Reproduzir', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { youtubeTestPlayers: Array<{ calls: string[] }> }).youtubeTestPlayers.at(-1)!.calls)).toEqual(expect.arrayContaining(['pause', 'seek:90', 'rate:1.5', 'volume:35', 'play']));
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const presentation = page.getByRole('dialog', { name: 'Visualização do design' });
  await expect(inline).toHaveCount(0);
  await expect(presentation.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/M7lc1UVf-VE\?.*start=83.*loop=1.*playlist=M7lc1UVf-VE/);
  await expect(presentation.locator('iframe')).toHaveAttribute('src', /controls=0/);
  await presentation.getByRole('button', { name: 'Fechar visualização' }).click();
  const doc = await exportProject(page);
  expect(doc.pages[0].elements[0].video).toMatchObject({ provider: 'youtube', youtubeId: 'M7lc1UVf-VE', start: 83, loop: true });
  const published = await page.request.put(`/api/designs/${doc.id}/share`, { data: { visibility: 'public' } });
  expect(published.ok()).toBe(true);
  const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await guest.route('https://www.youtube-nocookie.com/embed/**', route => route.fulfill({ contentType: 'text/html', body: '<html><body>Player de teste</body></html>' }));
  const viewer = await guest.newPage();
  await viewer.goto(`http://127.0.0.1:4173/public/${doc.id}`);
  await expect(viewer.locator('iframe')).toHaveCount(1);
  await viewer.getByRole('button', { name: 'Apresentar', exact: true }).click();
  await expect(viewer.getByRole('dialog', { name: 'Visualização do design' }).locator('iframe')).toHaveCount(1);
  await expect(viewer.locator('iframe')).toHaveCount(1);
  expect(await viewer.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await guest.close();
});

test('confirms video library deletion on mobile and preserves the video in the design', async ({ page }) => {
  await createDesign(page, 'Excluir vídeo com confirmação', 800, 600);
  await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Vídeos', exact: true });
  await panel.getByLabel('Link do vídeo do YouTube').fill('https://youtu.be/M7lc1UVf-VE');
  await panel.getByRole('button', { name: 'Adicionar vídeo', exact: true }).click();
  const tiles = panel.locator('.video-library-item');
  await expect(tiles).toHaveCount(1);
  const remove = panel.getByRole('button', { name: /Remover .* dos vídeos/ });
  const icon = remove.locator('svg');
  await expect(icon).toHaveCSS('width', '15px');
  await expect(icon).toHaveCSS('height', '15px');
  await expect(icon).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.screenshot({ path: 'test-results/video-library-delete-desktop.png' });
  await remove.click();
  const confirmation = page.getByRole('dialog', { name: 'Excluir vídeo da biblioteca?' });
  await expect(confirmation).toBeVisible();
  await expect(tiles).toHaveCount(1);
  await expect(confirmation.getByRole('button', { name: 'Cancelar', exact: true })).toBeFocused();
  await confirmation.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(tiles).toHaveCount(1);
  await remove.click();
  await page.keyboard.press('Escape');
  await expect(confirmation).toHaveCount(0);
  await expect(tiles).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await remove.click();
  await expect(confirmation).toBeVisible();
  const box = (await confirmation.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  await expect(page.locator('.modal-backdrop')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'test-results/video-delete-modal-mobile.png' });
  await confirmation.getByRole('button', { name: 'Excluir vídeo', exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(tiles).toHaveCount(0);
  await expect(page.getByTestId('design-canvas').locator('[data-kind="video"]')).toHaveCount(1);
  await page.reload();
  await page.getByRole('button', { name: 'Abrir Excluir vídeo com confirmação', exact: true }).click();
  await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
  await expect(panel.getByText('Seu design também pode ter movimento')).toBeVisible();
  await expect(page.getByTestId('design-canvas').locator('[data-kind="video"]')).toHaveCount(1);
});

test('uploads video bytes to the account, streams them, then removes an unused file from the server', async ({ page }) => {
  await createDesign(page, 'Armazenamento de vídeo', 800, 600);
  const videoBytes = await recordedVideo(page);
  await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Vídeos', exact: true });
  await panel.getByLabel('Enviar vídeos do computador').setInputFiles({ name: 'armazenamento.webm', mimeType: 'video/webm', buffer: Buffer.from(videoBytes, 'base64') });
  await expect(panel.getByRole('progressbar', { name: 'Envio de armazenamento.webm' })).toBeVisible();
  await expect(panel.getByTitle('Adicionar armazenamento.webm', { exact: true })).toBeVisible();

  const asset = await page.evaluate(async () => {
    const response = await fetch('/api/videos');
    const result = await response.json();
    return result.videos.find((video: { name: string }) => video.name === 'armazenamento.webm');
  });
  expect(asset?.src).toMatch(/^\/api\/videos\/[0-9a-f-]{36}\/file$/);
  const ranged = await page.request.get(`http://127.0.0.1:4173${asset.src}`, { headers: { Range: 'bytes=0-1' } });
  expect(ranged.status()).toBe(206);
  expect(ranged.headers()['content-range']).toMatch(/^bytes 0-1\//);

  await panel.getByRole('button', { name: 'Remover armazenamento.webm dos vídeos' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Excluir vídeo da biblioteca?' });
  await confirmation.getByRole('button', { name: 'Excluir vídeo', exact: true }).click();
  await expect(panel.getByTitle('Adicionar armazenamento.webm', { exact: true })).toHaveCount(0);
  expect((await page.request.get(`http://127.0.0.1:4173${asset.src}`)).status()).toBe(404);
});

test('uploads a real video, plays it, stops on page changes and reopens the portable project', async ({ page }) => {
  await createDesign(page, 'Vídeo enviado', 800, 600);
  const videoBytes = await recordedVideo(page);
  await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Vídeos', exact: true });
  await panel.getByLabel('Enviar vídeos do computador').setInputFiles({ name: 'movimento.webm', mimeType: 'video/webm', buffer: Buffer.from(videoBytes, 'base64') });
  await panel.getByTitle('Adicionar movimento.webm', { exact: true }).click();
  await panel.getByLabel('Enviar vídeos do computador').setInputFiles({ name: 'movimento.webm', mimeType: 'video/webm', buffer: Buffer.from(videoBytes, 'base64') });
  await expect(panel.getByRole('button', { name: 'Enviar vídeos', exact: true })).toBeEnabled();
  await expect(panel.locator('.video-library-item')).toHaveCount(1);
  await panel.getByLabel('Reproduzir vídeo automaticamente').check();
  await panel.getByLabel('Repetir vídeo', { exact: true }).check();
  await page.getByRole('button', { name: 'Reproduzir vídeo', exact: true }).click();
  const inline = page.locator('.stage-video-playback');
  await expect.poll(() => inline.locator('video').evaluate((video: HTMLVideoElement) => !video.paused && video.currentTime > 0)).toBe(true);
  await inline.getByRole('button', { name: 'Pausar', exact: true }).click();
  await expect.poll(() => inline.locator('video').evaluate((video: HTMLVideoElement) => video.paused)).toBe(true);
  await inline.getByLabel('Velocidade do vídeo').selectOption('1.5');
  expect(await inline.locator('video').evaluate((video: HTMLVideoElement) => video.playbackRate)).toBe(1.5);
  await inline.getByLabel('Volume do vídeo').fill('40');
  expect(await inline.locator('video').evaluate((video: HTMLVideoElement) => video.volume)).toBe(0.4);
  await expect(inline.getByLabel('Posição do vídeo')).toBeEnabled();
  await inline.getByLabel('Posição do vídeo').fill('0.3');
  await expect.poll(() => inline.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime)).toBeCloseTo(0.3, 1);
  await page.screenshot({ path: 'test-results/video-inline-editor.png' });
  await inline.getByRole('button', { name: 'Voltar a editar vídeo', exact: true }).click();
  await expect(inline).toHaveCount(0);
  await page.getByRole('button', { name: 'Adicionar página', exact: true }).click();
  await page.getByRole('button', { name: 'Ir para página 1', exact: true }).click();
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const presentation = page.getByRole('dialog', { name: 'Visualização do design' });
  const video = presentation.locator('video');
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime > 0 && !element.paused)).toBe(true);
  await expect(video).toHaveAttribute('loop', '');
  await presentation.getByRole('button', { name: 'Apresentar em tela cheia' }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.classList.contains('design-presentation'))).toBe(true);
  await video.click({ position: { x: 15, y: 15 } });
  await video.evaluate((element: HTMLVideoElement) => element.requestFullscreen());
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe('VIDEO');
  await expect(presentation).toHaveClass(/is-presenting/);
  await page.evaluate(() => document.exitFullscreen());
  await expect(presentation).toHaveClass(/is-presenting/);
  await video.evaluate((element: HTMLVideoElement) => { (window as unknown as { previousVideo: HTMLVideoElement }).previousVideo = element; });
  await presentation.press('ArrowRight');
  await expect(presentation.locator('video')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { previousVideo: HTMLVideoElement }).previousVideo.paused)).toBe(true);
  await presentation.press('Tab');
  await presentation.getByRole('button', { name: 'Fechar visualização' }).click();
  await page.getByRole('button', { name: 'Ir para página 1', exact: true }).click();
  const doc = await exportProject(page);
  const element = doc.pages[0].elements[0];
  expect(element.src).toMatch(/^data:video\/webm;base64,/);
  expect(element.video?.poster).toMatch(/^data:image\/jpeg;base64,/);
  expect(element.video?.muted).toBe(true);
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
  const exporting = page.getByRole('dialog');
  await exporting.getByLabel('Formato do arquivo').selectOption('png');
  await expect(exporting.getByText(/capas estáticas/)).toBeVisible();
  const pngDownloading = page.waitForEvent('download');
  await exporting.getByRole('button', { name: 'Baixar arquivo', exact: true }).click();
  const png = await pngDownloading;
  expect(await png.failure()).toBeNull();
  await page.getByRole('button', { name: 'Voltar ao início', exact: true }).click();
  await page.locator('input[type="file"][accept=".axis,.json"]').setInputFiles({ name: 'video-portatil.axis', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
  await expect(page.getByTestId('design-canvas').locator('[data-kind="video"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  await expect(presentation.locator('video')).toHaveAttribute('src', element.src!);
  await presentation.getByRole('button', { name: 'Fechar visualização' }).click();
});

test('accepts a compatible MP4 file and generates its cover', async ({ page }) => {
  await createDesign(page, 'Vídeo MP4', 800, 600);
  const mimeType = 'video/mp4;codecs=avc1.42001E';
  const supported = await page.evaluate(type => MediaRecorder.isTypeSupported(type), mimeType);
  test.skip(!supported, 'This browser cannot encode an MP4 fixture.');
  const bytes = await recordedVideo(page, mimeType);
  await page.getByRole('button', { name: 'Vídeos', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Vídeos', exact: true });
  await panel.getByLabel('Enviar vídeos do computador').setInputFiles({ name: 'movimento.mp4', mimeType: 'video/mp4', buffer: Buffer.from(bytes, 'base64') });
  await panel.getByTitle('Adicionar movimento.mp4', { exact: true }).click();
  const opacity = panel.getByRole('slider', { name: 'Opacidade do vídeo' });
  await opacity.fill('42');
  await expect(panel.getByText('42%', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reproduzir vídeo', exact: true }).click();
  await expect(page.locator('.stage-video-playback video')).toBeVisible();
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const presentation = page.getByRole('dialog', { name: 'Visualização do design' });
  await expect.poll(() => presentation.locator('video').evaluate((video: HTMLVideoElement) => video.readyState)).toBeGreaterThanOrEqual(2);
  await expect(presentation.locator('video')).toHaveAttribute('src', /^\/api\/videos\/[0-9a-f-]{36}\/file$/);
  await expect(presentation.locator('video')).toHaveAttribute('poster', /^data:image\/jpeg;base64,/);
  await presentation.getByRole('button', { name: 'Fechar visualização' }).click();
});
