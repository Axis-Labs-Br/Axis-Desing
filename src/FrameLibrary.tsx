import { element } from './model';
import type { DesignElement } from './model';
import { imageFrames } from './imageFrames';
import { Shape } from './Scene';

export function FrameLibrary({ width, height, query, compact = false, onAdd, onBrowse }: {
  width: number; height: number; query: string; compact?: boolean;
  onAdd: (element: DesignElement) => void; onBrowse?: () => void;
}) {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const frames = imageFrames.filter(frame => normalize(`molduras fotos imagens ${frame.name}`).includes(normalize(query)));
  if (compact && !frames.length) return null;
  return <section className="frame-library" aria-label="Molduras para fotos">
    <div className="element-results-heading"><h3>Molduras para fotos</h3>
      {compact ? <button className="text-button" onClick={onBrowse}>Ver todas</button> : <span>{frames.length}</span>}
    </div>
    {!compact && <p className="panel-help">Escolha um molde. Depois arraste uma foto, cole com Ctrl+V ou use Adicionar imagem.</p>}
    <div className="frame-library-grid">
      {frames.slice(0, compact ? 4 : undefined).map(frame => <button key={frame.id}
        aria-label={`Adicionar moldura ${frame.name}`} title={frame.name} onClick={() => {
          const w = Math.min(width * 0.48, height * 0.52 * frame.ratio), h = w / frame.ratio;
          onAdd(element('image', { name: `Moldura ${frame.name}`, imageFrame: frame.id,
            width: w, height: h, x: (width - w) / 2, y: (height - h) / 2 }));
        }}>
        <svg viewBox={`-2 -2 104 ${100 / frame.ratio + 4}`} aria-hidden="true"><Shape e={element('image', { width: 100, height: 100 / frame.ratio, imageFrame: frame.id })} /></svg>
        <span>{frame.name}</span>
      </button>)}
    </div>
    {!frames.length && <p className="panel-help">Nenhuma moldura encontrada. Experimente círculo, coração ou arco.</p>}
  </section>;
}
