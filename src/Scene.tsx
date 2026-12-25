import { createElement, useId } from 'react';
import type { CSSProperties } from 'react';
import type { DesignElement, DesignPage } from './model';
import { defaultImageAdjustments, hasImageAdjustments, imageTemperatureMatrix } from './imageAdjustments';
import { CurvedText } from './CurvedText';
import { fitCurvedText } from './textCurvature';
import { frameImageLayout } from './imageFrames';
import { FrameGeometry, FramePlaceholder } from './FrameGeometry';
import { resolveCornerRadii, roundedRectPath, skewTransform } from './elementGeometry';

let measureContext: CanvasRenderingContext2D | null = null;
function textMeasurer(e: DesignElement) {
  const size = e.fontSize ?? 48;
  if (!measureContext && typeof document !== 'undefined')
    measureContext = document.createElement('canvas').getContext('2d');
  if (measureContext)
    measureContext.font = `${e.fontStyle ?? 'normal'} ${e.fontWeight ?? 400} ${size}px "${e.fontFamily ?? 'DM Sans'}"`;
  return (text: string) =>
    (measureContext?.measureText(text).width ?? text.length * size * 0.55) +
    Math.max(0, text.length - 1) * (e.letterSpacing ?? 0);
}
export function minimumTextWidth(e: DesignElement) {
  const widthOf = textMeasurer(e);
  return (e.text ?? '').split(/\s+/).reduce((width, word) => Math.max(width, widthOf(word) + 1), 2);
}
export function wrapText(e: DesignElement): string[] {
  if (e.textWidth) return (e.text ?? '').split('\n');
  const widthOf = textMeasurer(e);
  const lines: string[] = [];
  const availableWidth = e.note ? Math.max(1, e.width - notePadding(e) * 2) : e.width;
  for (const paragraph of (e.text ?? '').split('\n')) {
    if (!paragraph) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (widthOf(next) > availableWidth && line) {
        lines.push(line);
        line = word;
      } else line = next;
      // Notes wrap long URLs and unbroken words just like the live textarea.
      if (e.note && widthOf(line) > availableWidth) {
        let part = '';
        for (const character of Array.from(line)) {
          if (part && widthOf(part + character) > availableWidth) { lines.push(part); part = ''; }
          part += character;
        }
        line = part;
      }
    }
    lines.push(line);
  }
  return lines;
}
export const notePadding = (e: DesignElement) => Math.min(24, e.width * 0.075);
export function noteHeight(e: DesignElement, value = e.text ?? '') {
  if (!e.note) return e.height;
  const size = e.fontSize ?? 20;
  const padding = notePadding(e);
  const content = wrapText({ ...e, text: value }).length * size * (e.lineHeight ?? 1.35);
  return Math.min(32000, Math.max(e.note.minHeight,
    padding * 3 + content + (e.note.author ? size * 1.2 : 0) + 12));
}
export const fitNote = (e: DesignElement): DesignElement => e.note ? { ...e, height: noteHeight(e) } : e;
export const fitTextElement = (e: DesignElement): DesignElement => {
  if (e.kind !== 'text') return e;
  if (e.note || e.textCurve) return fitCurvedText(fitNote(e));
  const size = e.fontSize ?? 48;
  const height = Math.min(32000, Math.max(1,
    Math.ceil(size * (1.12 + Math.max(0, wrapText(e).length - 1) * (e.lineHeight ?? 1.2)))));
  return height === e.height ? e : { ...e, height };
};
export function starPoints(w: number, h: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.5 : 0.23;
    return `${w / 2 + Math.cos(a) * w * r},${h / 2 + Math.sin(a) * h * r}`;
  }).join(' ');
}
export function Shape({ e, hideText = false, lines }: { e: DesignElement; hideText?: boolean; lines?: string[] }) {
  const instanceId = useId().replace(/:/g, '');
  const w = e.width,
    h = e.height;
  const roundedPath = roundedRectPath(w, h, resolveCornerRadii(e));
  if (e.flipX || e.flipY) {
    return <g transform={`translate(${e.flipX ? w : 0} ${e.flipY ? h : 0}) scale(${e.flipX ? -1 : 1} ${e.flipY ? -1 : 1})`}>
      <Shape e={{ ...e, flipX: false, flipY: false }} hideText={hideText} lines={lines} />
    </g>;
  }
  if (e.kind === 'text' && e.note) {
    const padding = notePadding(e), fold = Math.min(14, w * 0.06);
    const size = e.fontSize ?? 20, authorSize = size * 0.62;
    const author = e.note.author.slice(0, Math.max(8, Math.floor((w - 2 * padding) / (authorSize * 0.6))));
    return <g>
      <rect y={3} width={w} height={h} fill="#263244" opacity={0.1} />
      <path d={`M0 0H${w}V${h - fold}L${w - fold} ${h}H0Z`} fill={e.note.color} />
      <path d={`M${w - fold} ${h}V${h - fold}H${w}Z`} fill="#000" opacity={0.1} />
      {!hideText && <g transform={`translate(${padding} ${padding})`}>
        <Shape e={{ ...e, note: undefined, width: w - padding * 2,
          text: e.text || 'Adicionar texto', fill: e.text ? e.fill : '#6f7055' }}
          lines={wrapText({ ...e, text: e.text || 'Adicionar texto' })} />
      </g>}
      {e.note.author && <text x={padding} y={h - padding - fold / 2} fontFamily="DM Sans"
        fontSize={authorSize} fill="#5f615b">{author}</text>}
    </g>;
  }
  const common = { fill: e.fill, stroke: e.stroke ?? 'none', strokeWidth: e.strokeWidth ?? 0 };
  switch (e.kind) {
    case 'video': {
      const size = Math.min(w, h);
      return <g>
        <defs><clipPath id={`video-clip-${e.id}`}><path d={roundedPath} /></clipPath></defs>
        <g clipPath={`url(#video-clip-${e.id})`}>
          <rect width={w} height={h} fill="#151a25" />
          {e.video?.poster && <image href={e.video.poster} width={w} height={h} preserveAspectRatio="xMidYMid slice" />}
          <circle cx={w / 2} cy={h / 2} r={size * 0.115} fill={e.video?.provider === 'youtube' ? '#e32636' : '#101522'} opacity={0.9} />
          <path d={`M${w / 2 - size * 0.027} ${h / 2 - size * 0.047}L${w / 2 + size * 0.05} ${h / 2}L${w / 2 - size * 0.027} ${h / 2 + size * 0.047}Z`} fill="white" />
          {!e.video?.poster && <text x={w / 2} y={h / 2 + size * 0.22} textAnchor="middle" fill="#e1e6f0" fontFamily="Arial" fontSize={size * 0.065}>{e.video?.provider === 'youtube' ? 'YouTube' : 'Vídeo'}</text>}
        </g>
      </g>;
    }
    case 'vector': {
      const [vw, vh] = e.vectorViewBox ?? [24, 24];
      return (
        <svg
          width={w}
          height={h}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="none"
          fill={e.vectorStyle === 'solid' ? e.fill : 'none'}
          stroke={e.vectorStyle === 'solid' ? 'none' : e.fill}
          strokeWidth={(e.strokeWidth ?? w / 12) * Math.min(vw / w, vh / h)}
          strokeLinecap="round"
          strokeLinejoin="round"
          color={e.fill}
        >
          {e.vectorPaths?.map((path, i) => createElement(path.tag, { ...path.attrs, key: i }))}
        </svg>
      );
    }
    case 'rect':
      return <path d={roundedPath} {...common} />;
    case 'ellipse':
      return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} {...common} />;
    case 'triangle':
      return <polygon points={`${w / 2},0 ${w},${h} 0,${h}`} {...common} />;
    case 'star':
      return <polygon points={starPoints(w, h)} {...common} />;
    case 'line':
      return (
        <line
          x1={0}
          y1={h / 2}
          x2={w}
          y2={h / 2}
          stroke={e.fill}
          strokeWidth={e.strokeWidth ?? 5}
          strokeLinecap="round"
        />
      );
    case 'image': {
      const adjustments = e.imageAdjustments ?? defaultImageAdjustments;
      const filterId = `image-adjust-${instanceId}`;
      const clipId = `image-clip-${instanceId}`;
      const layout = e.imageFrame ? frameImageLayout(e) : { x: 0, y: 0, width: w, height: h };
      const brightness = adjustments.brightness / 100;
      const contrast = adjustments.contrast / 100;
      const slope = brightness * contrast;
      const intercept = brightness * (1 - contrast) / 2;
      return (
        <>
          <defs>
            <clipPath id={clipId} transform={e.imageFrame ? `scale(${w / 100} ${h / 100})` : undefined}>
              {e.imageFrame ? <FrameGeometry shape={e.imageFrame} />
                : <path d={roundedPath} />}
            </clipPath>
            {hasImageAdjustments(e.imageAdjustments) && <filter
              id={filterId}
              filterUnits="userSpaceOnUse"
              x={-48}
              y={-48}
              width={w + 96}
              height={h + 96}
              colorInterpolationFilters="sRGB"
            >
              {adjustments.blur > 0 && <feGaussianBlur in="SourceGraphic" stdDeviation={adjustments.blur} />}
              <feComponentTransfer>
                <feFuncR type="linear" slope={slope} intercept={intercept} />
                <feFuncG type="linear" slope={slope} intercept={intercept} />
                <feFuncB type="linear" slope={slope} intercept={intercept} />
                <feFuncA type="identity" />
              </feComponentTransfer>
              <feColorMatrix type="saturate" values={String(adjustments.saturation / 100)} />
              <feColorMatrix type="matrix" values={imageTemperatureMatrix(adjustments.temperature)} />
            </filter>}
          </defs>
          {e.imageFrame === 'polaroid' && <rect width={w} height={h} rx={w * 0.015} fill="#fff" stroke="#d8dce6" strokeWidth={Math.min(w, h) * 0.006} />}
          <g clipPath={`url(#${clipId})`} data-frame-shape={e.imageFrame}>
          {e.imageFrame && !e.src ? <FramePlaceholder width={w} height={h} /> : <image
            href={e.src}
            {...layout}
            preserveAspectRatio={e.imageFrame || e.imageFit === 'stretch' ? 'none' : 'xMidYMid slice'}
            filter={hasImageAdjustments(e.imageAdjustments) ? `url(#${filterId})` : undefined}
          />}
          </g>
        </>
      );
    }
    case 'text': {
      if (e.textCurve) return hideText ? null : <CurvedText element={e} />;
      const align = e.textAlign ?? 'left',
        size = e.fontSize ?? 48;
      return (
        <text
          fill={e.fill}
          fontFamily={e.fontFamily ?? 'DM Sans'}
          fontSize={size}
          fontWeight={e.fontWeight ?? 400}
          fontStyle={e.fontStyle ?? 'normal'}
          textAnchor={align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start'}
          letterSpacing={e.letterSpacing ?? 0}
          style={{ whiteSpace: 'pre', fontSynthesis: 'weight style' } as CSSProperties}
        >
          {(lines ?? wrapText(e)).map((line, i) => (
            <tspan
              key={i}
              x={align === 'center' ? w / 2 : align === 'right' ? w : 0}
              y={size * 0.84 + i * size * (e.lineHeight ?? 1.2)}
              textLength={e.textWidth || undefined}
              lengthAdjust={e.textWidth ? 'spacingAndGlyphs' : undefined}
            >
              {line || '\u00a0'}
            </tspan>
          ))}
        </text>
      );
    }
  }
}
export function ElementView({ e, hideText = false }: { e: DesignElement; hideText?: boolean }) {
  if (e.hidden) return null;
  const skew = skewTransform(e.width, e.height, e.skewX ?? 0, e.skewY ?? 0);
  return (
    <g
      transform={`translate(${e.x} ${e.y}) rotate(${e.rotation} ${e.width / 2} ${e.height / 2})`}
      opacity={e.opacity}
    >
      {skew ? <g transform={skew}><Shape e={e} hideText={hideText} /></g> : <Shape e={e} hideText={hideText} />}
    </g>
  );
}
export function Scene({
  page,
  width,
  height,
  className,
  style,
  preserveAspectRatio,
}: {
  page: DesignPage;
  width: number;
  height: number;
  className?: string;
  style?: CSSProperties;
  preserveAspectRatio?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={preserveAspectRatio}
      width={width}
      height={height}
      className={className}
      style={style}
      aria-hidden="true"
    >
      <rect width={width} height={height} fill={page.background} />
      {page.elements.map((e) => (
        <ElementView key={e.id} e={e} />
      ))}
    </svg>
  );
}
