import { composePresentationPage, presentationRoles } from './presentationLayouts.mjs';
import { safeVectorPaths } from './catalog.mjs';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
export const formats = { post: [1080, 1080], story: [1080, 1920], landscape: [1920, 1080] };
export const fontPairs = {
  editorial: ['Playfair Display', 'Inter'],
  modern: ['Space Grotesk', 'Inter'],
  bold: ['Oswald', 'Inter'],
  elegant: ['Lora', 'Montserrat'],
  friendly: ['Poppins', 'Nunito'],
  classic: ['Merriweather', 'Lato'],
};
export const palettes = {
  coffee: ['#F5EDE0', '#32231F', '#9B432C'],
  ocean: ['#EEF6F5', '#123C47', '#086B70'],
  ink: ['#F4F0E8', '#242735', '#8E3152'],
  citrus: ['#FFF8DD', '#26382E', '#A54415'],
  night: ['#172330', '#F8F0E2', '#EFCB82'],
  violet: ['#F4EFFF', '#322453', '#6F43B5'],
};
export const requestSchema = z
  .object({
    pages: z.number().int().min(1).max(8).default(1),
    prompt: z.string().trim().min(12, 'Descreva sua ideia em pelo menos 12 caracteres.').max(2000),
    format: z.enum(['post', 'story', 'landscape']).default('post'),
    style: z.enum(['auto', ...Object.keys(fontPairs)]).default('auto'),
  })
  .strict();
export const planSchema = z
  .object({
    title: z.string().trim().min(1).max(64),
    eyebrow: z.string().trim().max(36),
    headline: z.string().trim().min(1).max(56),
    body: z.string().trim().max(140),
    cta: z.string().trim().max(32),
    footer: z.string().trim().max(64),
    palette: z.enum(Object.keys(palettes)),
    fontPair: z.enum(Object.keys(fontPairs)),
    layout: z.enum(['editorial', 'poster', 'split']),
    assetId: z.string().max(100),
    pageRole: z.enum(presentationRoles).optional(),
    bullets: z.array(z.string().trim().min(1).max(110)).min(2).max(4).optional(),
    headingFont: z.string().max(80).optional(),
    bodyFont: z.string().max(80).optional(),
    alignment: z.enum(['left', 'center', 'right']).optional(),
    artSide: z.enum(['left', 'right']).optional(),
    titleScale: z.enum(['restrained', 'balanced', 'expressive']).optional(),
  })
  .strict();
export const responseSchema = z.object({ designs: z.array(planSchema).length(3) }).strict();
export const planJsonSchema = z.toJSONSchema(responseSchema);
// Conservative line wrapping reserves generous space for font variation.
export function fitText(text, width, height, preferred, minimum = 16) {
  for (let size = preferred; size >= minimum; size--) {
    const capacity = Math.max(1, Math.floor(width / (size * 0.68)));
    const words = text.replace(/\s+/g, ' ').trim().split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if (word.length > capacity) {
        if (line) {
          lines.push(line);
          line = '';
        }
        for (let i = 0; i < word.length; i += capacity) lines.push(word.slice(i, i + capacity));
      } else if (line && (line + ' ' + word).length > capacity) {
        lines.push(line);
        line = word;
      } else line = line ? line + ' ' + word : word;
    }
    if (line) lines.push(line);
    if (lines.length * size * 1.2 <= height) return { text: lines.join('\n'), fontSize: size };
  }
  throw new Error('Texto excede o espaço disponível. Encurte o conteúdo.');
}
export function composeDesign(raw, format = 'post', assets = [], availableFonts = []) {
  const plan = planSchema.parse(raw);
  if (!Object.hasOwn(formats, format)) throw new Error('Formato inválido.');
  const [width, height] = formats[format];
  const unit = Math.min(width, height) / 1080;
  const [paper, dark, accent] = palettes[plan.palette];
  const inverted = plan.layout === 'poster';
  const background = inverted ? dark : paper;
  const ink = inverted ? paper : dark;
  const pair = fontPairs[plan.fontPair].map((font) =>
    availableFonts.length && !availableFonts.includes(font) ? 'Inter' : font,
  );
  for (const [index, override] of [
    [0, plan.headingFont],
    [1, plan.bodyFont],
  ]) {
    if (override) {
      if (!availableFonts.includes(override)) throw new Error('Fonte não disponível no catálogo.');
      pair[index] = override;
    }
  }
  if (format === 'landscape') {
    const page = composePresentationPage(plan, {
      pair,
      palette: palettes[plan.palette],
      assets,
      fitText,
      variant: ['editorial', 'poster', 'split'].indexOf(plan.layout),
    });
    const now = Date.now();
    const document = {
      id: randomUUID(),
      version: 1,
      title: plan.title,
      width,
      height,
      pages: [page],
      createdAt: now,
      updatedAt: now,
      favorite: false,
      visibility: 'private',
    };
    const issues = validateDesign(document);
    if (issues.length) throw new Error(issues.join(' '));
    return document;
  }
  const elements = [];
  const margin = 80 * unit;
  const contentW = width - 2 * margin;
  const shape = (kind, x, y, w, h, fill, extra = {}) => {
    const item = {
      id: randomUUID(),
      kind,
      name: 'Composição',
      x,
      y,
      width: w,
      height: h,
      fill,
      rotation: 0,
      opacity: 1,
      locked: false,
      hidden: false,
      ...extra,
    };
    elements.push(item);
    return item;
  };
  const text = (value, x, y, w, h, size, font, fill = ink, weight = 400, align = 'left') => {
    if (!value) return;
    const headingScale =
      font === pair[0] && size >= 80 * unit
        ? { restrained: 0.86, balanced: 1, expressive: 1.16 }[plan.titleScale || 'balanced']
        : 1;
    const fitted = fitText(value, w, h, Math.round(size * headingScale), 16 * unit);
    shape('text', x, y, w, h, fill, {
      name: value.slice(0, 30),
      ...fitted,
      fontFamily: font,
      fontWeight: weight,
      textAlign: align,
      lineHeight: 1.2,
    });
  };
  const asset = assets.find(
    (a) =>
      a.id === plan.assetId &&
      (safeVectorPaths(a.paths) ||
        (typeof a.src === 'string' &&
          /^(?:\/elements\/[a-zA-Z0-9/_-]+\.svg|\/photos\/[a-z0-9-]+\.jpg)$/.test(a.src))),
  );
  const hasPhoto = asset?.kind === 'photo';
  const rule = (x, y, w, color = accent) => shape('rect', x, y, w, 2 * unit, color);
  const image = (x, y, size, h = size) => {
    if (safeVectorPaths(asset.paths))
      return shape('vector', x, y, size, h, accent, {
        name: asset.name,
        vectorPaths: asset.paths,
        vectorViewBox: asset.viewBox || [24, 24],
        vectorStyle: asset.style || 'outline',
        strokeWidth: Math.max(2 * unit, size / 16),
      });
    return shape('image', x, y, size, h, 'transparent', {
      src: asset.src,
      name: asset.name,
      imageFit: hasPhoto ? 'cover' : 'stretch',
    });
  };
  // Each art direction owns a grid: decoration, text and footer never share a region.
  if (plan.layout === 'editorial') {
    const titleW = hasPhoto ? width * 0.49 : width > height ? contentW * 0.78 : contentW;
    rule(margin, height * 0.18, contentW, ink);
    text(
      plan.eyebrow.toLocaleUpperCase('pt-BR'),
      margin,
      height * 0.105,
      contentW,
      height * 0.055,
      23 * unit,
      pair[1],
      accent,
      700,
    );
    text(
      plan.headline,
      margin,
      height * 0.25,
      titleW,
      height * 0.32,
      142 * unit,
      pair[0],
      ink,
      400,
    );
    text(
      plan.body,
      margin,
      height * 0.63,
      hasPhoto ? width * 0.47 : contentW * 0.67,
      height * 0.14,
      30 * unit,
      pair[1],
    );
    const size = Math.min(width * 0.16, height * 0.15);
    const x = width - margin - size;
    const y = height * 0.63;
    if (hasPhoto) image(width * 0.64, height * 0.25, width * 0.27, height * 0.52);
    else if (asset) image(x, y, size);
    else {
      // Fine, nested frames echo architectural drawings without inserting a fake logo.
      for (let index = 0; index < 5; index++) {
        const inset = index * size * 0.105;
        shape('rect', x + inset, y + inset, size - 2 * inset, size - 2 * inset, 'transparent', {
          stroke: accent,
          strokeWidth: 1.5 * unit,
        });
      }
    }
    rule(margin, height * 0.84, contentW, ink);
    text(
      plan.cta,
      margin,
      height * 0.87,
      contentW * 0.58,
      height * 0.055,
      24 * unit,
      pair[1],
      accent,
      700,
    );
    text(plan.footer, margin, height * 0.95, contentW, height * 0.035, 17 * unit, pair[1]);
  } else if (plan.layout === 'poster') {
    // An inverse cover pairs a confident headline with an outlined editorial frame.
    if (hasPhoto) {
      const picture = image(0, 0, width, height);
      picture.opacity = 0.18;
    }
    if (asset && !hasPhoto) {
      const iconSize = Math.min(width * 0.08, height * 0.08);
      image(width - margin - iconSize, height * 0.085, iconSize);
    }
    const inset = 38 * unit;
    shape('rect', inset, inset, width - 2 * inset, height - 2 * inset, background, {
      stroke: ink,
      strokeWidth: unit,
      opacity: 0.65,
    });
    text(
      plan.eyebrow.toLocaleUpperCase('pt-BR'),
      margin,
      height * 0.1,
      contentW,
      height * 0.05,
      22 * unit,
      pair[1],
      ink,
      500,
    );
    rule(margin, height * 0.18, contentW, ink);
    text(
      plan.headline,
      margin,
      height * 0.28,
      contentW,
      height * 0.36,
      154 * unit,
      pair[0],
      ink,
      400,
    );
    const heading = elements.at(-1);
    if (heading?.kind === 'text') heading.letterSpacing = -1.5 * unit;
    text(plan.body, margin, height * 0.7, contentW * 0.72, height * 0.12, 28 * unit, pair[1], ink);
    rule(margin, height * 0.87, contentW, ink);
    text(
      plan.cta,
      margin,
      height * 0.9,
      contentW * 0.6,
      height * 0.045,
      22 * unit,
      pair[1],
      ink,
      500,
    );
    text(plan.footer, margin, height * 0.94, contentW, height * 0.02, 16 * unit, pair[1], ink);
  } else {
    const panelX = width * 0.66;
    const panelW = width - panelX;
    shape('rect', panelX, 0, panelW, height, accent);
    // Sculptural geometry: a monolithic arch on a contrasting plinth.
    const archW = panelW * 0.65;
    const archX = panelX + panelW * 0.175;
    const archY = height * 0.26;
    const archH = height * 0.4;
    if (hasPhoto) image(panelX, 0, panelW, height);
    else if (asset) image(archX, height * 0.35, Math.min(archW, height * 0.25));
    else {
      shape('rect', archX, archY, archW, archH, paper, { radius: archW / 2 });
      shape('rect', archX, archY + archH * 0.5, archW, archH * 0.5, paper);
      const innerW = archW * 0.62;
      shape(
        'rect',
        archX + (archW - innerW) / 2,
        archY + archH * 0.2,
        innerW,
        archH * 0.8,
        accent,
        { radius: innerW / 2 },
      );
      shape(
        'rect',
        archX + (archW - innerW) / 2,
        archY + archH * 0.65,
        innerW,
        archH * 0.35,
        accent,
      );
      rule(panelX + panelW * 0.1, height * 0.71, panelW * 0.8, paper);
    }
    const textW = panelX - margin - 45 * unit;
    rule(margin, height * 0.12, 64 * unit);
    text(
      plan.eyebrow.toLocaleUpperCase('pt-BR'),
      margin,
      height * 0.175,
      textW,
      height * 0.05,
      21 * unit,
      pair[1],
      accent,
      700,
    );
    text(plan.headline, margin, height * 0.29, textW, height * 0.3, 105 * unit, pair[0], dark, 700);
    text(plan.body, margin, height * 0.65, textW, height * 0.14, 27 * unit, pair[1], dark);
    rule(margin, height * 0.84, textW, dark);
    text(plan.cta, margin, height * 0.87, textW, height * 0.05, 23 * unit, pair[1], accent, 700);
    text(plan.footer, margin, height * 0.95, textW, height * 0.035, 16 * unit, pair[1], dark);
  }
  if (plan.artSide === 'left')
    for (const e of elements) {
      e.x = width - e.x - e.width;
      if (e.kind === 'text' && e.textAlign !== 'center') e.textAlign = 'right';
    }
  if (plan.alignment) for (const e of elements) if (e.kind === 'text') e.textAlign = plan.alignment;
  const now = Date.now();
  const document = {
    id: randomUUID(),
    version: 1,
    title: plan.title,
    width,
    height,
    pages: [{ id: randomUUID(), name: plan.title, background, elements }],
    createdAt: now,
    updatedAt: now,
    favorite: false,
    visibility: 'private',
  };
  const issues = validateDesign(document);
  if (issues.length) throw new Error(issues.join(' '));
  return document;
}
export function validateDesign(doc) {
  const issues = [];
  for (const page of doc.pages)
    for (const e of page.elements) {
      if (
        ![e.x, e.y, e.width, e.height].every(Number.isFinite) ||
        e.x < 0 ||
        e.y < 0 ||
        e.x + e.width > doc.width + 0.1 ||
        e.y + e.height > doc.height + 0.1
      )
        issues.push('Elemento fora da página.');
    }
  return issues;
}

export function multiPageResponseSchema(count) {
  return z.object({ pages: z.array(planSchema).length(count) }).strict();
}
export function composeCollection(plans, format, assets, fonts, style = 'auto') {
  const layouts = ['editorial', 'poster', 'split'];
  if (format === 'landscape') {
    const base = plans[0];
    const requestedPair = fontPairs[style === 'auto' ? base.fontPair : style];
    const pair = requestedPair.map((font) =>
      fonts.length && !fonts.includes(font) ? 'Inter' : font,
    );
    for (const [i, font] of [
      [0, base.headingFont],
      [1, base.bodyFont],
    ])
      if (font) {
        if (!fonts.includes(font)) throw new Error('Fonte não disponível no catálogo.');
        pair[i] = font;
      }
    const agenda = plans.slice(1).map((plan) => plan.headline);
    return layouts.map((layout, variant) => {
      const pages = plans.map((plan, index) => {
        let pageRole = plan.pageRole || 'content';
        if (index === 0) pageRole = 'cover';
        else if (index === plans.length - 1) pageRole = 'closing';
        else if (plans.length >= 4 && index === 1 && !plan.pageRole) pageRole = 'agenda';
        else if (plans.length >= 6 && index === Math.floor(plans.length / 2) && !plan.pageRole)
          pageRole = 'section';
        else if (plans.length >= 7 && index === plans.length - 2 && !plan.pageRole)
          pageRole = 'quote';
        else if (['cover', 'closing'].includes(pageRole)) pageRole = 'content';
        return composePresentationPage(
          { ...plan, pageRole, artSide: base.artSide },
          {
            pair,
            palette: palettes[base.palette],
            assets,
            fitText,
            variant,
            index,
            total: plans.length,
            agenda,
          },
        );
      });
      const now = Date.now();
      const doc = {
        id: randomUUID(),
        version: 1,
        title: base.title,
        width: 1920,
        height: 1080,
        pages,
        createdAt: now,
        updatedAt: now,
        favorite: false,
        visibility: 'private',
      };
      const issues = validateDesign(doc);
      if (issues.length) throw new Error(issues.join(' '));
      return doc;
    });
  }
  return layouts.map((layout, variant) => {
    const docs = plans.map((plan, index) =>
      composeDesign(
        {
          ...plan,
          palette: plans[0].palette,
          headingFont: plans[0].headingFont,
          bodyFont: plans[0].bodyFont,
          artSide: plans[0].artSide,
          alignment: plans[0].alignment,
          titleScale: plans[0].titleScale,
          fontPair: style === 'auto' ? plans[0].fontPair : style,
          layout:
            index === 0
              ? layout
              : variant === 0
                ? 'editorial'
                : variant === 1
                  ? index % 2
                    ? 'split'
                    : 'poster'
                  : index % 2
                    ? 'poster'
                    : 'split',
          footer:
            plan.footer ||
            `${String(index + 1).padStart(2, '0')} / ${String(plans.length).padStart(2, '0')}`,
        },
        format,
        assets,
        fonts,
      ),
    );
    return { ...docs[0], pages: docs.flatMap((doc) => doc.pages) };
  });
}
