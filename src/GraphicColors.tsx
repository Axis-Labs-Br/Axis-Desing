import { useEffect, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import type { DesignElement } from './model';

const localGraphic = /^\/elements\/(creative|illustrations)\/[a-zA-Z0-9_-]+\.svg$/;
const normalize = (value: string) => value.length === 4 ? '#' + [...value.slice(1)].map(c => c + c).join('') : value.toLowerCase();

export function GraphicColors({ element, onChange, onError }: {
  element: DesignElement; onChange: (value: Partial<DesignElement>) => void; onError: (message: string) => void;
}) {
  const source = element.graphicSource ?? element.src ?? '';
  const [svg, setSvg] = useState('');
  const generation = useRef(0);
  useEffect(() => {
    setSvg('');
    if (!localGraphic.test(source)) return;
    const abort = new AbortController();
    void fetch(source, { signal: abort.signal }).then(response => {
      if (!response.ok) throw new Error();
      return response.text();
    }).then(value => { if (!abort.signal.aborted) setSvg(value); }).catch(() => {
      if (!abort.signal.aborted) onError('Não foi possível carregar as cores desta ilustração.');
    });
    return () => { abort.abort(); generation.current++; };
  }, [source]);
  const vectorColors = element.kind === 'vector'
    ? [...new Set((element.vectorPaths ?? []).flatMap(path => [path.attrs.fill, path.attrs.stroke])
      .filter((color): color is string => typeof color === 'string' && /^#[a-f\d]{3}([a-f\d]{3})?$/i.test(color)).map(normalize))]
    : [];
  const colors = element.kind === 'vector' ? vectorColors : [...new Set((svg.match(/#[a-f\d]{6}\b|#[a-f\d]{3}\b/gi) ?? []).map(normalize))];
  if (!colors.length) return null;
  const change = async (from: string, to: string) => {
    if (element.kind === 'vector') {
      onChange({ vectorPaths: element.vectorPaths?.map(path => ({ ...path, attrs: Object.fromEntries(Object.entries(path.attrs)
        .map(([key, value]) => [key, (key === 'fill' || key === 'stroke') && typeof value === 'string' && normalize(value) === from ? to : value])) })) });
      return;
    }
    const request = ++generation.current;
    const replacements = { ...element.graphicColors, [from]: to };
    const recolored = svg.replace(/#[a-f\d]{6}\b|#[a-f\d]{3}\b/gi, color => replacements[normalize(color)] ?? color);
    const safe = DOMPurify.sanitize(recolored, { USE_PROFILES: { svg: true, svgFilters: true } });
    const url = URL.createObjectURL(new Blob([safe], { type: 'image/svg+xml' }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(2, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error();
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      if (request === generation.current) onChange({ src: canvas.toDataURL('image/png'), graphicSource: source, graphicColors: replacements });
    } catch { if (request === generation.current) onError('Não foi possível aplicar a cor ao gráfico.'); }
    finally { URL.revokeObjectURL(url); }
  };
  return <div className="graphic-colors" role="group" aria-label="Cores do gráfico">
    <span>Cores</span>
    {colors.slice(0, 32).map((color, index) => {
      const value = element.graphicColors?.[color] ?? color;
      return <label key={color} className="color-button" title={`Trocar cor ${index + 1}`}>
        <span style={{ background: value }} />
        <input type="color" aria-label={`Cor ${index + 1} do gráfico`} value={value}
          onChange={event => void change(color, event.target.value)} />
      </label>;
    })}
    {element.graphicSource && <button type="button" className="text-button" onClick={() => onChange({ src: source, graphicColors: undefined })}>Restaurar cores</button>}
  </div>;
}
