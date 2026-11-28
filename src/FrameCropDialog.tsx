import { RangeInput } from './RangeInput';
import { useRef, useState } from 'react';
import type { DesignElement } from './model';
import { defaultImageCrop, frameImageLayout } from './imageFrames';
import { Shape } from './Scene';
import { Modal } from './ui';
import './image-frames.css';

export function FrameCropDialog({ element, onClose, onApply }: {
  element: DesignElement; onClose: () => void; onApply: (crop: NonNullable<DesignElement['imageCrop']>) => void;
}) {
  const [crop, setCrop] = useState(element.imageCrop ?? defaultImageCrop);
  const drag = useRef<{ x: number; y: number; crop: typeof crop } | null>(null);
  const scale = Math.min(420 / element.width, 340 / element.height);
  const preview = { ...element, width: element.width * scale, height: element.height * scale, imageCrop: crop };
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  return <Modal title="Enquadrar imagem" subtitle="Arraste a foto para reposicionar. A moldura mantém seu formato." onClose={onClose}>
    <div className="frame-crop-preview">
      <svg role="img" aria-label="Prévia do enquadramento" viewBox={`0 0 ${preview.width} ${preview.height}`}
        style={{ width: preview.width, aspectRatio: `${element.width} / ${element.height}` }}
        onPointerDown={event => {
          if (event.button !== 0) return;
          drag.current = { x: event.clientX, y: event.clientY, crop };
          event.currentTarget.setPointerCapture(event.pointerId); event.preventDefault();
        }} onPointerMove={event => {
          const start = drag.current;
          if (!start) return;
          const layout = frameImageLayout({ ...preview, imageCrop: start.crop });
          const ratio = event.currentTarget.getBoundingClientRect().width / preview.width;
          setCrop({ ...start.crop,
            x: layout.width > preview.width ? clamp(start.crop.x - (event.clientX - start.x) * (element.flipX ? -1 : 1) / ratio / (layout.width - preview.width)) : start.crop.x,
            y: layout.height > preview.height ? clamp(start.crop.y - (event.clientY - start.y) * (element.flipY ? -1 : 1) / ratio / (layout.height - preview.height)) : start.crop.y,
          });
        }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <Shape e={preview} />
      </svg>
    </div>
    <div className="frame-crop-controls">
      {([
        ['zoom', 'Zoom da imagem', 1, 5, 0.01], ['x', 'Posição horizontal', 0, 1, 0.01], ['y', 'Posição vertical', 0, 1, 0.01],
      ] as const).map(([key, label, min, max, step]) => <label key={key}>{label}
        <RangeInput aria-label={label} min={min} max={max} step={step} value={crop[key]}
          onChange={event => setCrop({ ...crop, [key]: Number(event.target.value) })} />
        <output>{Math.round(crop[key] * 100)}%</output>
      </label>)}
    </div>
    <div className="modal-actions">
      <button className="secondary" onClick={() => setCrop(defaultImageCrop)}>Centralizar e redefinir</button>
      <button className="secondary" onClick={onClose}>Cancelar</button>
      <button className="primary" onClick={() => onApply(crop)}>Aplicar enquadramento</button>
    </div>
  </Modal>;
}
