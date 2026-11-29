import { normalizeJxlFile } from './jpegXL';

/** Keep source pixels and alpha; reject storage overflow instead of silently degrading images. */
export async function readEmbeddedImage(file: File, maxDataUrlLength: number, preserveWebFormats = false): Promise<{src: string; width: number; height: number}> {
  if (file.size > 15 * 1024 * 1024) throw new Error('Escolha uma imagem de até 15 MB.');
  file = await normalizeJxlFile(file);
  if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))
    throw new Error('Escolha uma imagem PNG, JPG, WebP, GIF ou JPEG XL.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    const width = image.naturalWidth, height = image.naturalHeight;
    if (!width || !height || width * height > 40_000_000 || Math.max(width,height) > 32767)
      throw new Error('Use uma imagem de até 40 megapixels e 32.767 pixels por lado.');
    let src: string;
    if (preserveWebFormats || file.type === 'image/png' || file.type === 'image/jpeg') {
      src = await new Promise<string>((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
        reader.readAsDataURL(file);
      });
    } else {
      const canvas = document.createElement('canvas'); canvas.width=width; canvas.height=height;
      const context=canvas.getContext('2d');
      if (!context) throw new Error('Não foi possível preparar a imagem.');
      context.drawImage(image,0,0);
      src=canvas.toDataURL('image/png');
    }
    if (src.length > maxDataUrlLength)
      throw new Error('A imagem é grande demais para incorporar neste arquivo. Envie uma versão menor; a resolução e a transparência não foram alteradas.');
    return {src,width,height};
  } finally { URL.revokeObjectURL(url); }
}
