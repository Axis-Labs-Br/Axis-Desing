import { Modal } from './ui';
import './print-guides.css';
export type PrintGuideSettings = {
  safety: boolean;
  safetyMm: number;
  printer: boolean;
  top: number;
  right: number;
  bottom: number;
  left: number;
};
export const defaultPrintGuides: PrintGuideSettings = {
  safety: false, safetyMm: 0, printer: false, top: 0, right: 0, bottom: 0, left: 0,
};
export function printGuideRect(width: number, height: number, edges: {top: number; right: number; bottom: number; left: number}) {
  const x = edges.left / 210 * width, y = edges.top / 297 * height;
  return {x, y, width: width - x - edges.right / 210 * width, height: height - y - edges.bottom / 297 * height};
}
/** Editor overlay only. Never imported by Scene or the export renderer. */
export function PrintGuides({width, height, settings, zoom}: {
  width: number; height: number; settings: PrintGuideSettings; zoom: number;
}) {
  const safe = printGuideRect(width, height, {top: settings.safetyMm, right: settings.safetyMm, bottom: settings.safetyMm, left: settings.safetyMm});
  const printable = printGuideRect(width, height, settings);
  return <g data-testid="print-guides" pointerEvents="none" aria-hidden="true">
    {settings.printer && <g data-testid="printer-margin-guide">
      <path fill="#dc8a17" fillOpacity={0.2} fillRule="evenodd" d={`M0 0H${width}V${height}H0Z M${printable.x} ${printable.y}h${printable.width}v${printable.height}h${-printable.width}Z`} />
      <rect {...printable} fill="none" stroke="#ac6511" strokeWidth={1 / zoom} strokeDasharray={`${3 / zoom} ${3 / zoom}`} />
    </g>}
    {settings.safety && <rect data-testid="safety-margin-guide" {...safe} fill="none" stroke="#7955e8" strokeWidth={1 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`} />}
  </g>;
}
function MmField({label, value, onChange}: {label: string; value: number; onChange: (value: number) => void}) {
  return <label className="field-label">{label}<input className="text-input" aria-label={label} type="number" min={0} max={30} step={0.5} defaultValue={value} onBlur={event => {
    const input = event.currentTarget;
    const number = input.value === '' ? NaN : Number(input.value);
    const next = Number.isFinite(number) ? Math.max(0, Math.min(30, number)) : value;
    input.value = String(next); onChange(next);
  }} onKeyDown={event => {if(event.key === 'Enter') event.currentTarget.blur();}} /></label>;
}
export function PrintGuidesDialog({settings, onChange, onClose}: {
  settings: PrintGuideSettings; onChange: (settings: PrintGuideSettings) => void; onClose: () => void;
}) {
  return <Modal title="Guias de impressão A4" subtitle="Organize o conteúdo sem alterar suas medidas." onClose={onClose}>
    <div className="print-guide-settings">
      <section>
        <label className="checkbox-field"><input type="checkbox" checked={settings.safety} onChange={event => onChange({...settings, safety: event.target.checked})} />Mostrar margem de segurança</label>
        <p className="field-hint"><span className="print-guide-key safety" />A linha roxa ajuda a manter textos e detalhes importantes longe das bordas. Ela não limita o que pode ser impresso.</p>
        <MmField label="Margem de segurança (mm)" value={settings.safetyMm} onChange={safetyMm => onChange({...settings, safetyMm})} />
      </section>
      <section>
        <label className="checkbox-field"><input type="checkbox" checked={settings.printer} onChange={event => onChange({...settings, printer: event.target.checked})} />Simular área não imprimível</label>
        <p className="field-hint"><span className="print-guide-key printer" />A faixa laranja simula onde a impressora pode deixar branco. Informe as margens do seu modelo; não há margem aplicada por padrão. O Axis não detecta a impressora.</p>
        {settings.printer && <div className="properties-grid">{(['top','right','bottom','left'] as const).map((edge,index) => <MmField key={edge} label={`${['Superior','Direita','Inferior','Esquerda'][index]} (mm)`} value={settings[edge]} onChange={value => onChange({...settings, [edge]: value})} />)}</div>}
      </section>
      <p className="field-hint">Estas guias aparecem somente no editor. Não recortam, movem ou redimensionam os elementos e não aparecem no PDF, nas imagens exportadas ou na apresentação. Para preservar as medidas no papel, imprima o PDF em tamanho real (100%).</p>
      <button type="button" className="primary" onClick={onClose}>Concluir</button>
    </div>
  </Modal>;
}
