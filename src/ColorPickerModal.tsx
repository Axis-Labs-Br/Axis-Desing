import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Pipette } from 'lucide-react';
import { Modal } from './ui';
import { isNativeEyeDropperSupported, normalizeHex, openNativeEyeDropper } from './colorPicker';

interface HSV {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

interface RGB {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
}

const PRESET_COLORS = [
  '#0F172A', '#334155', '#64748B', '#CBD5E1', '#F8FAFC', '#FFFFFF',
  '#EF4444', '#F97316', '#F59E0B', '#22C55E', '#14B8A6', '#0EA5E9',
  '#175CD3', '#4F46E5', '#7C3AED', '#EC4899', '#8B5CF6', '#0284C7',
];

function hexToRgb(hex: string): RGB {
  const clean = normalizeHex(hex) ?? '#000000';
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToRgb({ h, s, v }: HSV): RGB {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0, gn = 0, bn = 0;
  if (h < 60) [rn, gn, bn] = [c, x, 0];
  else if (h < 120) [rn, gn, bn] = [x, c, 0];
  else if (h < 180) [rn, gn, bn] = [0, c, x];
  else if (h < 240) [rn, gn, bn] = [0, x, c];
  else if (h < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

function parseHexInput(raw: string): string | null {
  const trimmed = raw.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(trimmed)) {
    const [r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^[0-9a-f]{6}$/i.test(trimmed)) {
    return `#${trimmed}`.toUpperCase();
  }
  return null;
}

interface Props {
  title: string;
  initialColor: string;
  recentColors?: string[];
  onPreview?: (hex: string) => void;
  onApply: (hex: string) => void;
  onClose: () => void;
}

export function ColorPickerModal({
  title,
  initialColor,
  recentColors = [],
  onPreview,
  onApply,
  onClose,
}: Props) {
  const safeInitial = normalizeHex(initialColor) ?? '#175CD3';
  const [hsv, setHsv] = useState<HSV>(() => rgbToHsv(hexToRgb(safeInitial)));
  const [hexDraft, setHexDraft] = useState(safeInitial);
  const [copied, setCopied] = useState(false);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const draggingSv = useRef(false);
  const draggingHue = useRef(false);
  const hexFocused = useRef(false);
  const nativePicker = isNativeEyeDropperSupported();

  const rgb = hsvToRgb(hsv);
  const hex = rgbToHex(rgb);
  const pureHueHex = rgbToHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 }));

  useEffect(() => {
    if (!hexFocused.current) setHexDraft(hex);
  }, [hex]);

  const setFromHex = (nextHex: string, emitPreview = true) => {
    setHsv(rgbToHsv(hexToRgb(nextHex)));
    if (emitPreview) onPreview?.(nextHex);
  };

  const updateSvFromPointer = (clientX: number, clientY: number) => {
    const box = svRef.current?.getBoundingClientRect();
    if (!box) return;
    const s = Math.max(0, Math.min(1, (clientX - box.left) / box.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - box.top) / box.height));
    const next = { ...hsv, s, v };
    setHsv(next);
    onPreview?.(rgbToHex(hsvToRgb(next)));
  };

  const updateHueFromPointer = (clientX: number) => {
    const box = hueRef.current?.getBoundingClientRect();
    if (!box) return;
    const ratio = Math.max(0, Math.min(1, (clientX - box.left) / box.width));
    const next = { ...hsv, h: ratio * 360 };
    setHsv(next);
    onPreview?.(rgbToHex(hsvToRgb(next)));
  };

  const copyHex = async () => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be blocked on insecure origins.
    }
  };

  const uniqueRecent = recentColors.filter((c) => c !== hex).slice(0, 6);

  return (
    <Modal title={title} onClose={onClose} className="axis-cp-modal">
      <div className="axis-cp-body">
        {/* 2D Saturation / Value Color Square */}
        <div
          ref={svRef}
          className="axis-cp-sv"
          style={{ backgroundColor: pureHueHex }}
          role="application"
          aria-label="Área de saturação e brilho"
          onPointerDown={(event) => {
            event.preventDefault();
            draggingSv.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            updateSvFromPointer(event.clientX, event.clientY);
          }}
          onPointerMove={(event) => {
            if (draggingSv.current) updateSvFromPointer(event.clientX, event.clientY);
          }}
          onPointerUp={() => { draggingSv.current = false; }}
          onPointerCancel={() => { draggingSv.current = false; }}
        >
          <div className="axis-cp-sv-white" />
          <div className="axis-cp-sv-black" />
          <span
            className="axis-cp-thumb"
            style={{
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
              backgroundColor: hex,
            }}
          />
        </div>

        {/* Rainbow Hue Bar */}
        <div
          ref={hueRef}
          className="axis-cp-hue"
          role="slider"
          aria-label="Matiz"
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(hsv.h)}
          tabIndex={0}
          onPointerDown={(event) => {
            event.preventDefault();
            draggingHue.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            updateHueFromPointer(event.clientX);
          }}
          onPointerMove={(event) => {
            if (draggingHue.current) updateHueFromPointer(event.clientX);
          }}
          onPointerUp={() => { draggingHue.current = false; }}
          onPointerCancel={() => { draggingHue.current = false; }}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            const delta = event.key === 'ArrowRight' ? 5 : -5;
            const next = { ...hsv, h: (hsv.h + delta + 360) % 360 };
            setHsv(next);
            onPreview?.(rgbToHex(hsvToRgb(next)));
          }}
        >
          <span
            className="axis-cp-hue-thumb"
            style={{ left: `${(hsv.h / 360) * 100}%`, backgroundColor: pureHueHex }}
          />
        </div>

        {/* Live preview + HEX code input + Copy + native eyedropper */}
        <div className="axis-cp-controls">
          <div className="axis-cp-preview" title={`Anterior: ${safeInitial} → Nova: ${hex}`}>
            <span style={{ background: safeInitial }} aria-hidden="true" />
            <span style={{ background: hex }} aria-hidden="true" />
          </div>
          <label className="axis-cp-hex-field">
            <span>HEX</span>
            <input
              type="text"
              aria-label="Código hexadecimal da cor"
              value={hexDraft}
              maxLength={7}
              spellCheck={false}
              autoCapitalize="characters"
              onFocus={() => { hexFocused.current = true; }}
              onChange={(event) => {
                const raw = event.target.value;
                setHexDraft(raw);
                const parsed = parseHexInput(raw);
                if (parsed) setFromHex(parsed, true);
              }}
              onBlur={() => {
                hexFocused.current = false;
                const parsed = parseHexInput(hexDraft);
                if (parsed) {
                  setFromHex(parsed, true);
                  setHexDraft(parsed);
                } else {
                  setHexDraft(hex);
                }
              }}
            />
          </label>
          <button
            type="button"
            className={`secondary axis-cp-icon-btn${copied ? ' is-copied' : ''}`}
            aria-label="Copiar código da cor"
            title="Copiar código da cor"
            onClick={() => void copyHex()}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
          {nativePicker && (
            <button
              type="button"
              className="secondary axis-cp-icon-btn"
              aria-label="Capturar cor da tela"
              title="Capturar cor da tela"
              onClick={() => {
                void openNativeEyeDropper()
                  .then((picked) => {
                    if (picked) setFromHex(picked, true);
                  })
                  .catch(() => {});
              }}
            >
              <Pipette size={16} />
            </button>
          )}
        </div>

        {/* RGB inputs */}
        <div className="axis-cp-rgb">
          {(['r', 'g', 'b'] as const).map((channel) => (
            <label key={channel}>
              <span>{channel.toUpperCase()}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={255}
                value={rgb[channel]}
                aria-label={`Canal ${channel.toUpperCase()}`}
                onChange={(event) => {
                  const val = Math.max(0, Math.min(255, Number(event.target.value) || 0));
                  const nextRgb = { ...rgb, [channel]: val };
                  const nextHex = rgbToHex(nextRgb);
                  setHsv(rgbToHsv(nextRgb));
                  onPreview?.(nextHex);
                }}
              />
            </label>
          ))}
        </div>

        {/* Recent + Preset swatches */}
        {uniqueRecent.length > 0 && (
          <div className="axis-cp-palette-group">
            <span>Recentes</span>
            <div className="axis-cp-swatches">
              {uniqueRecent.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Usar cor ${color}`}
                  style={{ background: color }}
                  onClick={() => setFromHex(color, true)}
                />
              ))}
            </div>
          </div>
        )}

        <div className="axis-cp-palette-group">
          <span>Cores rápidas</span>
          <div className="axis-cp-swatches">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={hex === color ? 'active' : ''}
                aria-label={`Usar cor ${color}`}
                style={{ background: color }}
                onClick={() => setFromHex(color, true)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="modal-footer axis-confirm-footer">
        <button type="button" className="secondary" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="primary" onClick={() => onApply(hex)}>
          <Check size={16} />
          Aplicar cor
        </button>
      </div>
    </Modal>
  );
}
