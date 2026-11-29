export function clipboardImageFile(data: DataTransfer | null): File | null {
  const item = Array.from(data?.items ?? []).find(item => item.type.startsWith('image/'));
  return item?.getAsFile() ?? Array.from(data?.files ?? []).find(file => file.type.startsWith('image/') || /\.jxl$/i.test(file.name)) ?? null;
}

export async function clipboardHtmlImage(html: string): Promise<File | null> {
  const src = html ? new DOMParser().parseFromString(html, 'text/html').querySelector('img')?.getAttribute('src') : null;
  if (!src) return null;
  const url = new URL(src, location.href);
  if (!['http:', 'https:', 'data:', 'blob:'].includes(url.protocol)) throw new Error('A imagem copiada não pôde ser aberta. Use “Copiar imagem”.');
  const response = await fetch(url);
  if (!response.ok) throw new Error('O navegador não liberou essa imagem. Use “Copiar imagem” em vez de copiar o link.');
  const blob = await response.blob();
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/jxl'].includes(blob.type))
    throw new Error('A imagem copiada precisa ser PNG, JPG, WebP, GIF ou JPEG XL.');
  const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1];
  return new File([blob], `imagem-copiada.${extension}`, { type: blob.type });
}

export async function readClipboardImage(): Promise<File | null> {
  if (!navigator.clipboard?.read) throw new Error('Copie uma imagem e pressione Ctrl+V dentro do quadro para colar.');
  const items = await navigator.clipboard.read();
  // Prefer the image bytes supplied by the source app over a remote HTML image.
  for (const item of items) {
    const type = item.types.find(type => type.startsWith('image/'));
    if (!type) continue;
    const blob = await item.getType(type);
    return new File([blob], `imagem-colada.${type === 'image/jpeg' ? 'jpg' : type.split('/')[1]}`, { type });
  }
  for (const item of items) {
    if (!item.types.includes('text/html')) continue;
    const file = await clipboardHtmlImage(await (await item.getType('text/html')).text());
    if (file) return file;
  }
  return null;
}
