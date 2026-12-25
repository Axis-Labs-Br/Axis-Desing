import { validatedRasterDataUri } from './editableComposition.mjs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot, getCatalog, safeVectorPaths } from './catalog.mjs';
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c],
  );
export async function renderPreview(doc) {
  const manifest = JSON.parse(
    await readFile(path.join(projectRoot, 'public/fonts/manifest.json'), 'utf8'),
  );
  const page = doc.pages[0];
  const catalog = await getCatalog();
  const allowed = new Set(catalog.elements.map((e) => e.src));
  const used = new Set();
  let css = '';
  for (const e of page.elements.filter((e) => e.kind === 'text')) {
    const key = e.fontFamily + ':' + e.fontWeight;
    if (used.has(key)) continue;
    used.add(key);
    const font = manifest.find(
      (f) => f.family === e.fontFamily && f.weight === e.fontWeight && f.style === 'normal',
    );
    if (font) {
      const bytes = await readFile(path.join(projectRoot, 'public', font.url));
      css += `@font-face{font-family:'${esc(e.fontFamily)}';font-weight:${e.fontWeight};src:url(data:font/woff2;base64,${bytes.toString('base64')})}`;
    }
  }
  const shapes = [];
  for (const e of page.elements) {
    if (e.kind === 'rect')
      shapes.push(
        `<rect x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" rx="${e.radius || 0}" fill="${e.fill}" stroke="${e.stroke || 'none'}" stroke-width="${e.strokeWidth || 0}" opacity="${e.opacity}"/>`,
      );
    if (e.kind === 'ellipse')
      shapes.push(
        `<ellipse cx="${e.x + e.width / 2}" cy="${e.y + e.height / 2}" rx="${e.width / 2}" ry="${e.height / 2}" fill="${e.fill}" stroke="${e.stroke || 'none'}" stroke-width="${e.strokeWidth || 0}" opacity="${e.opacity}"/>`,
      );
    if (e.kind === 'image' && e.src?.startsWith('data:')) {
      const src = validatedRasterDataUri(e.src);
      shapes.push(`<image x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" opacity="${e.opacity}" preserveAspectRatio="${e.imageFit === 'stretch' ? 'none' : 'xMidYMid slice'}" href="${src}"/>`);
    }
    if (e.kind === 'image' && allowed.has(e.src)) {
      const data = await readFile(path.join(projectRoot, 'public', e.src));
      const mime = ({'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml'})[path.extname(e.src).toLowerCase()];
      if (!mime) throw new Error('Formato do recurso não suportado na prévia.');
      shapes.push(
        `<image x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" opacity="${e.opacity}" preserveAspectRatio="${e.imageFit === 'stretch' ? 'none' : 'xMidYMid slice'}" href="data:${mime};base64,${data.toString('base64')}"/>`,
      );
    }
    if (e.kind === 'vector' && safeVectorPaths(e.vectorPaths)) {
      const [vw, vh] = e.vectorViewBox || [24, 24];
      const attrName = (key) =>
        ({ fillRule: 'fill-rule', clipRule: 'clip-rule', strokeWidth: 'stroke-width' })[key] || key;
      const paths = e.vectorPaths
        .map(
          (p) =>
            `<${p.tag} ${Object.entries(p.attrs)
              .map(([key, value]) => `${attrName(key)}="${esc(value)}"`)
              .join(' ')}/>`,
        )
        .join('');
      shapes.push(
        `<svg opacity="${e.opacity}" x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" viewBox="0 0 ${vw} ${vh}" fill="${e.vectorStyle === 'solid' ? e.fill : 'none'}" stroke="${e.vectorStyle === 'solid' ? 'none' : e.fill}" color="${e.fill}" stroke-width="${(e.strokeWidth || 2) * Math.min(vw / e.width, vh / e.height)}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`,
      );
    }
    if (e.kind === 'text') {
      const anchor =
        e.textAlign === 'center' ? 'middle' : e.textAlign === 'right' ? 'end' : 'start';
      const x = e.x + (anchor === 'middle' ? e.width / 2 : anchor === 'end' ? e.width : 0);
      shapes.push(
        `<text opacity="${e.opacity}" fill="${e.fill}" font-family="${esc(e.fontFamily)}" font-size="${e.fontSize}" font-weight="${e.fontWeight}" letter-spacing="${e.letterSpacing || 0}" text-anchor="${anchor}">${e.text
          .split('\n')
          .map(
            (line, i) =>
              `<tspan x="${x}" y="${e.y + e.fontSize * (1 + i * e.lineHeight)}">${esc(line)}</tspan>`,
          )
          .join('')}</text>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${doc.width}" height="${doc.height}" viewBox="0 0 ${doc.width} ${doc.height}"><style>${css}</style><rect width="100%" height="100%" fill="${page.background}"/>${shapes.join('')}</svg>`;
}
