import { randomUUID } from 'node:crypto';
import { safeVectorPaths } from './catalog.mjs';

export const presentationRoles = ['cover', 'agenda', 'section', 'content', 'quote', 'closing'];

// A 16:9 presentation has a different reading distance and grid from a social post.
// All content is supplied by the brief/model; no metrics, testimonials or case studies are invented.
export function composePresentationPage(
  plan,
  { pair, palette, assets, fitText, variant = 0, index = 0, total = 1, agenda = [] },
) {
  const [paper, ink, accent] = palette;
  const width = 1920,
    height = 1080,
    margin = 112,
    contentWidth = 1696;
  const role = plan.pageRole || 'cover';
  const inverse =
    (variant === 1 && ['cover', 'section', 'closing'].includes(role)) ||
    (role === 'quote' && variant === 2);
  const background = inverse ? ink : paper,
    foreground = inverse ? paper : ink;
  const elements = [];
  const shape = (kind, x, y, w, h, fill, extra = {}) => {
    const e = {
      id: randomUUID(),
      kind,
      name: 'Composição editorial',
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
    elements.push(e);
    return e;
  };
  const text = (
    value,
    x,
    y,
    w,
    h,
    size = 32,
    font = pair[1],
    color = foreground,
    weight = 400,
    extra = {},
  ) => {
    if (!value?.trim()) return;
    const fitted = fitText(value, w, h, size, 20);
    return shape('text', x, y, w, h, color, {
      name: value.slice(0, 40),
      ...fitted,
      fontFamily: font,
      fontWeight: weight,
      lineHeight: 1.2,
      textAlign: 'left',
      ...extra,
    });
  };
  const rule = (x, y, w, color = foreground, opacity = 0.3) =>
    shape('rect', x, y, w, 1.5, color, { opacity });
  const asset = assets.find((a) => a.id === plan.assetId);
  const photo =
    asset?.kind === 'photo' && /^\/photos\/[a-z0-9-]+\.jpg$/.test(asset.src || '') ? asset : null;
  if (asset && safeVectorPaths(asset.paths))
    shape('vector', 1552, 68, 44, 44, foreground, {
      name: asset.name,
      vectorPaths: asset.paths,
      vectorViewBox: asset.viewBox || [24, 24],
      vectorStyle: asset.style || 'outline',
      strokeWidth: 3,
    });
  const image = (x, y, w, h, opacity = 1) =>
    shape('image', x, y, w, h, 'transparent', {
      src: photo.src,
      name: photo.name,
      imageFit: 'cover',
      opacity,
    });
  const motif = (x, y, w, h, color = accent) => {
    // Architectural apertures, drawn from actual editable vector/shape primitives.
    for (let i = 0; i < 6; i++) {
      const inset = i * 18;
      shape('rect', x + inset, y + inset, w - 2 * inset, h - inset, color, {
        fill: 'transparent',
        stroke: color,
        strokeWidth: 1.5,
        opacity: 0.6,
      });
    }
  };
  const imageOrMotif = (x, y, w, h) => {
    if (photo) image(x, y, w, h);
    else {
      shape('rect', x, y, w, h, accent, { opacity: 0.055 });
      motif(x + w * 0.18, y + h * 0.12, w * 0.64, h * 0.72);
    }
  };
  const label = plan.eyebrow.toLocaleUpperCase('pt-BR');
  const header = (title = label) => {
    const constrained =
      (role === 'cover' && variant === 0) || (role === 'closing' && variant === 2);
    text(title, margin, 70, constrained ? 750 : 1320, 40, 22, pair[1], foreground, 500, {
      letterSpacing: 1.8,
    });
    text(
      String(index + 1).padStart(2, '0'),
      constrained ? 900 : 1704,
      70,
      104,
      40,
      22,
      pair[1],
      foreground,
      400,
      { textAlign: 'right' },
    );
  };
  const footer = () => {
    rule(margin, 982, contentWidth, foreground, 0.22);
    text(plan.footer, margin, 1001, 1400, 35, 20, pair[1], foreground);
    text(
      `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
      1638,
      1001,
      170,
      35,
      20,
      pair[1],
      foreground,
      400,
      { textAlign: 'right' },
    );
  };
  const title = (x, y, w, h, size = 96) =>
    text(
      plan.headline,
      x,
      y,
      w,
      h,
      Math.round(
        size * { restrained: 0.9, balanced: 1, expressive: 1.1 }[plan.titleScale || 'balanced'],
      ),
      pair[0],
      foreground,
      400,
      { letterSpacing: -1.5 },
    );
  const sentences = (
    plan.bullets?.length ? plan.bullets : plan.body.split(/(?<=[.!?])\s+/).filter(Boolean)
  ).slice(0, 4);
  if (role === 'cover') {
    if (variant === 0) {
      header();
      rule(margin, 170, 800, accent, 0.75);
      title(margin, 250, 820, 400, 110);
      text(plan.body, margin, 752, 770, 132, 32);
      imageOrMotif(1048, 64, 808, 880);
      text(plan.cta, margin, 910, 800, 42, 23, pair[1], accent, 500);
    } else if (variant === 1) {
      if (photo) {
        image(0, 0, width, height);
        shape('rect', 0, 0, width, height, ink, { opacity: 0.78 });
      }
      header();
      rule(margin, 176, contentWidth, foreground, 0.35);
      title(margin, 285, 1560, 390, 132);
      text(plan.body, margin, 785, 1050, 108, 34);
      text(plan.cta, 1390, 842, 418, 48, 24, pair[1], foreground, 500, { textAlign: 'right' });
    } else {
      header();
      rule(margin, 170, contentWidth, foreground, 0.3);
      title(margin, 225, 1696, 240, 108);
      imageOrMotif(margin, 520, 1110, 410);
      text(plan.body, 1320, 550, 488, 224, 32);
      text(plan.cta, 1320, 852, 488, 54, 25, pair[1], accent, 500);
    }
  } else if (role === 'agenda') {
    header();
    title(margin, 210, 580, 270, 94);
    text(plan.body, margin, 560, 550, 180, 30);
    const entries = (
      plan.bullets?.length ? plan.bullets : agenda.length ? agenda : sentences
    ).slice(0, 5);
    const rowHeight = Math.min(132, 650 / Math.max(1, entries.length));
    entries.forEach((entry, i) => {
      const y = 225 + i * rowHeight;
      rule(810, y, 998, foreground, 0.2);
      text(String(i + 1).padStart(2, '0'), 810, y + 28, 88, 70, 24, pair[1], accent, 500);
      text(entry, 950, y + 25, 858, rowHeight - 34, 38, pair[0]);
    });
  } else if (role === 'section') {
    header();
    if (variant === 0) {
      shape('rect', 0, 182, 24, 690, accent);
      text(String(index + 1).padStart(2, '0'), margin, 240, 480, 400, 270, pair[0], accent, 400, {
        opacity: 0.9,
      });
      title(740, 275, 1068, 330, 108);
      text(plan.body, 748, 715, 980, 140, 33);
    } else if (variant === 1) {
      rule(margin, 180, contentWidth, foreground, 0.28);
      title(margin, 300, 1500, 340, 134);
      text(plan.body, margin, 780, 1190, 120, 34);
    } else {
      shape('rect', 1225, 0, 695, 1080, accent, { opacity: 0.09 });
      title(margin, 292, 1080, 370, 112);
      text(plan.body, margin, 775, 980, 128, 34);
      motif(1395, 245, 330, 530, foreground);
    }
  } else if (role === 'quote') {
    header();
    rule(margin, 180, contentWidth, foreground, 0.25);
    text('IDEIA CENTRAL', margin, 254, 400, 40, 22, pair[1], accent, 500, { letterSpacing: 2 });
    title(270, 365, 1380, 340, 106);
    text(plan.body, 480, 805, 960, 105, 31, pair[1], foreground, 400, { textAlign: 'center' });
  } else if (role === 'closing') {
    if (variant === 0) {
      header();
      title(margin, 245, 1300, 380, 126);
      text(plan.body, margin, 750, 1050, 112, 34);
      text(plan.cta, margin, 906, 1250, 42, 25, pair[1], accent, 500);
    } else if (variant === 1) {
      header();
      rule(margin, 180, contentWidth, foreground, 0.25);
      title(margin, 300, 1560, 340, 130);
      text(plan.body, margin, 765, 1180, 120, 34);
      text(plan.cta, 1390, 850, 418, 55, 25, pair[1], foreground, 500, { textAlign: 'right' });
    } else {
      imageOrMotif(1235, 64, 621, 880);
      header();
      title(margin, 275, 1050, 370, 112);
      text(plan.body, margin, 735, 990, 130, 32);
      text(plan.cta, margin, 906, 1000, 42, 25, pair[1], accent, 500);
    }
  } else {
    header();
    rule(margin, 164, contentWidth, foreground, 0.25);
    if (variant === 0) {
      title(margin, 213, 1500, 205, 88);
      const entries = sentences.length ? sentences : [plan.headline];
      const columns = entries.length;
      const gap = 56;
      const colWidth = (contentWidth - gap * (columns - 1)) / columns;
      entries.forEach((entry, i) => {
        const x = margin + i * (colWidth + gap);
        rule(x, 490, colWidth, accent, 0.7);
        text(String(i + 1).padStart(2, '0'), x, 526, colWidth, 70, 32, pair[1], accent, 500);
        text(entry, x, 650, colWidth, 235, 36, pair[1]);
      });
    } else if (variant === 1) {
      title(margin, 245, 710, 300, 94);
      if (plan.bullets?.length) text(plan.body, margin, 700, 700, 164, 31);
      const entries = plan.bullets?.length ? plan.bullets : sentences;
      const rowHeight = Math.min(190, 650 / Math.max(1, entries.length));
      entries.forEach((entry, i) => {
        const y = 235 + i * rowHeight;
        rule(980, y, 828, accent, 0.5);
        text(String(i + 1).padStart(2, '0'), 980, y + 30, 80, 65, 25, pair[1], accent, 500);
        text(entry, 1100, y + 25, 708, rowHeight - 35, 34, pair[1]);
      });
    } else {
      title(margin, 220, 1540, 190, 92);
      imageOrMotif(margin, 480, 744, 450);
      const entries = plan.bullets?.length ? plan.bullets : sentences;
      const rowHeight = Math.min(155, 450 / Math.max(1, entries.length));
      entries.forEach((entry, i) => {
        const y = 480 + i * rowHeight;
        rule(990, y, 818, foreground, 0.2);
        text(entry, 990, y + 25, 818, rowHeight - 30, 33, pair[1]);
      });
    }
  }
  footer();
  if (plan.artSide === 'left' && ['cover', 'content'].includes(role))
    for (const e of elements) {
      // Preserve editorial running headers/footers while reflecting the content grid.
      if ((e.kind === 'image' && e.width < 1920) || (e.y >= 180 && e.y < 980)) {
        e.x = width - e.x - e.width;
        if (e.kind === 'text' && e.textAlign !== 'center') e.textAlign = 'right';
      }
    }
  return { id: randomUUID(), name: plan.title, background, elements };
}
