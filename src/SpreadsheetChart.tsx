import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { BarChart3, Copy, Grip, Maximize2, Pencil, Table2, Trash2 } from 'lucide-react';
import type { SpreadsheetChart, SpreadsheetTab } from './model';
import { chartPalettes, chartValueScale, formatChartNumber, spreadsheetChartData } from './spreadsheet';

export function SpreadsheetChartGraphic({ chart, sheet }: { chart: SpreadsheetChart; sheet: SpreadsheetTab }) {
  const data = useMemo(() => spreadsheetChartData(sheet, chart), [sheet, chart]);
  const [hovered, setHovered] = useState<number | null>(null);
  const colors = chartPalettes[chart.palette ?? 'blue'];
  if (!data?.hasData) return <div className="sheet-chart-empty"><BarChart3 size={28} /><strong>Seu gráfico começa com os dados</strong><span>Use a primeira coluna para categorias e as seguintes para valores numéricos.</span></div>;
  const series = chart.type === 'pie' ? data.series.slice(0, 1) : data.series;
  const { categories } = data;
  const format = series[0]?.format;
  const active = hovered != null && hovered < categories.length ? hovered : null;
  const tip = active == null ? null : <div className="sheet-chart-tooltip" role="status"><strong>{categories[active]}</strong>{series.map((item, index) => <span key={item.column}><i style={{ background: colors[index % colors.length] }} />{item.name}<b>{item.values[active] == null ? 'Sem valor' : formatChartNumber(item.values[active]!, item.format)}</b></span>)}</div>;
  const legend = chart.showLegend !== false && <div className="sheet-chart-legend">{series.map((item, index) => <span key={item.column} title={item.name}><i style={{ background: colors[index % colors.length] }} />{item.name}</span>)}</div>;
  if (chart.type === 'pie') {
    const values = series[0].values;
    if (values.some((value) => value != null && value < 0)) return <div className="sheet-chart-empty"><BarChart3 size={28} /><strong>Roscas precisam de valores positivos</strong><span>Use colunas ou linhas para comparar valores negativos.</span></div>;
    const total = values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    if (total <= 0) return <div className="sheet-chart-empty"><BarChart3 size={28} /><strong>Nenhuma participação para mostrar</strong><span>Adicione pelo menos um valor maior que zero.</span></div>;
    let offset = 0;
    const circumference = 2 * Math.PI * 66;
    return <div className="sheet-chart-graphic sheet-chart-donut-layout">
      <svg viewBox="0 0 220 205" role="img" aria-label={`${chart.title}: distribuição de ${series[0].name}`}>
        {values.map((value, index) => {
          const fraction = (value ?? 0) / total;
          const start = offset; offset += fraction;
          if (!fraction) return null;
          return <circle key={index} cx="110" cy="100" r="66" fill="none" stroke={colors[index % colors.length]} strokeWidth={active === index ? 29 : 24} strokeDasharray={`${Math.max(0, fraction * circumference - (values.length > 1 ? 2 : 0))} ${circumference}`} strokeDashoffset={-start * circumference} transform="rotate(-90 110 100)" tabIndex={0} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} onPointerEnter={() => setHovered(index)} onPointerLeave={() => setHovered(null)} onClick={() => setHovered(index)}><title>{categories[index]}: {formatChartNumber(value!, format)} ({Math.round(fraction * 100)}%)</title></circle>;
        })}
        <text x="110" y="93" textAnchor="middle" className="sheet-chart-total-label">TOTAL</text>
        <text x="110" y="116" textAnchor="middle" className="sheet-chart-total">{formatChartNumber(total, format, true)}</text>
      </svg>
      {chart.showLegend !== false && <div className="sheet-donut-legend">{categories.map((category, index) => <button type="button" key={index} onPointerEnter={() => setHovered(index)} onPointerLeave={() => setHovered(null)} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} onClick={() => setHovered(index)}><i style={{ background: colors[index % colors.length] }} /><span title={category}>{category}</span><b>{values[index] == null ? '—' : `${Math.round(values[index]! / total * 100)}%`}</b></button>)}</div>}
      {tip}
    </div>;
  }
  const scale = chartValueScale(series.flatMap((item) => item.values));
  const left = 68, top = 16, width = 356, height = 156;
  const y = (value: number) => top + height - (value - scale.min) / (scale.max - scale.min) * height;
  const band = width / Math.max(1, categories.length);
  const x = (index: number) => left + band * (index + 0.5);
  const zero = y(0);
  const labelStep = Math.max(1, Math.ceil(categories.length / 7));
  const pointsFor = (values: Array<number | null>) => values.map((value, index) => value == null ? '' : `${index === 0 || values[index - 1] == null ? 'M' : 'L'}${x(index)},${y(value)}`).join(' ');
  return <div className="sheet-chart-graphic">
    {legend}
    <svg viewBox="0 0 440 218" role="img" aria-label={`${chart.title}: ${series.map((item) => item.name).join(', ')}`} onPointerLeave={() => setHovered(null)}>
      {scale.ticks.map((value) => <g key={value}><line x1={left} x2={left + width} y1={y(value)} y2={y(value)} stroke={value === 0 ? '#cbd5e1' : '#edf1f6'} strokeDasharray={value === 0 ? undefined : '3 4'} /><text x={left - 9} y={y(value) + 3.5} textAnchor="end" className="sheet-chart-axis">{formatChartNumber(value, format, true)}</text></g>)}
      {active != null && <rect x={left + active * band} y={top} width={band} height={height} fill="#3974cf" opacity=".045" />}
      {series.map((item, seriesIndex) => {
        const color = colors[seriesIndex % colors.length];
        const barWidth = Math.min(36, band * .74 / series.length);
        return <g key={item.column}>
          {chart.type === 'line' && <path d={pointsFor(item.values)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
          {item.values.map((value, index) => value == null ? null : <g key={index}>
            {chart.type === 'line' ? <circle cx={x(index)} cy={y(value)} r={active === index ? 4.5 : 3} fill="#fff" stroke={color} strokeWidth="2" /> : <rect x={x(index) - barWidth * series.length / 2 + seriesIndex * barWidth + 1} y={Math.min(zero, y(value))} width={Math.max(.5, barWidth - 2)} height={Math.max(value === 0 ? 0 : 1, Math.abs(zero - y(value)))} rx="2" fill={color} opacity={active == null || active === index ? 1 : .7} />}
            {chart.showValues && categories.length * series.length <= 24 && <text x={chart.type === 'line' ? x(index) : x(index) - barWidth * series.length / 2 + (seriesIndex + .5) * barWidth} y={y(value) + (value < 0 ? 13 : -7)} textAnchor="middle" className="sheet-chart-value">{formatChartNumber(value, item.format, true)}</text>}
          </g>)}
        </g>;
      })}
      {categories.map((category, index) => <g key={index}>
        {index % labelStep === 0 && <text x={x(index)} y={top + height + 21} textAnchor="middle" className="sheet-chart-axis"><title>{category}</title>{category.length > 11 ? `${category.slice(0, 10)}…` : category}</text>}
        <rect x={left + index * band} y={top} width={band} height={height} fill="transparent" tabIndex={0} aria-label={`${category}: ${series.map((item) => `${item.name} ${item.values[index] == null ? 'sem valor' : formatChartNumber(item.values[index]!, item.format)}`).join(', ')}`} onPointerEnter={() => setHovered(index)} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} onClick={() => setHovered(index)} />
      </g>)}
    </svg>
    {tip}
  </div>;
}

export function SpreadsheetChartObject({ chart, sheet, zoom, fallbackX, fallbackY, selected, onSelect, onDeselect, onChange, onEdit, onEditData, onDuplicate, onDelete, onFit }: {
  chart: SpreadsheetChart; sheet: SpreadsheetTab; zoom: number; fallbackX: number; fallbackY: number;
  selected: boolean; onSelect: () => void; onDeselect: () => void;
  onChange: (patch: Partial<SpreadsheetChart>) => void; onEdit: () => void; onEditData: () => void; onDuplicate: () => void; onDelete: () => void; onFit: () => void;
}) {
  const x = chart.x ?? fallbackX, y = chart.y ?? fallbackY;
  const width = chart.width ?? 480, height = chart.height ?? 330;
  const gesture = useRef<{ id: number; x: number; y: number; kind: 'move' | 'resize' } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0, kind: 'move' as 'move' | 'resize' });
  const offsetRef = useRef(offset);
  const begin = (event: PointerEvent<HTMLElement>, kind: 'move' | 'resize') => {
    if (event.button !== 0 || (kind === 'move' && (event.target as Element).closest('button'))) return;
    event.preventDefault(); event.stopPropagation();
    onSelect();
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, kind };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    event.stopPropagation();
    offsetRef.current = { x: (event.clientX - start.x) / zoom, y: (event.clientY - start.y) / zoom, kind: start.kind };
    setOffset(offsetRef.current);
  };
  const finish = (event: PointerEvent<HTMLElement>) => {
    if (gesture.current?.id !== event.pointerId) return;
    event.stopPropagation();
    const delta = offsetRef.current;
    if (event.type !== 'pointercancel' && (Math.abs(delta.x) > 2 || Math.abs(delta.y) > 2)) {
      onChange(delta.kind === 'resize'
        ? { width: Math.max(300, Math.min(1200, width + delta.x)), height: Math.max(260, Math.min(900, height + delta.y)) }
        : { x: Math.max(48, Math.min(100000, x + delta.x)), y: Math.max(34, Math.min(100000, y + delta.y)) });
    }
    gesture.current = null;
    offsetRef.current = { x: 0, y: 0, kind: 'move' };
    setOffset(offsetRef.current);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const keyMove = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    const step = event.shiftKey ? 40 : 10;
    const delta = event.key === 'ArrowLeft' ? [-step, 0] : event.key === 'ArrowRight' ? [step, 0] : event.key === 'ArrowUp' ? [0, -step] : event.key === 'ArrowDown' ? [0, step] : null;
    if (!delta) return;
    event.preventDefault(); event.stopPropagation();
    onChange({ x: Math.max(48, x + delta[0]), y: Math.max(34, y + delta[1]) });
  };
  return <article className={`sheet-chart-card${selected ? ' is-selected' : ''}`} data-chart-id={chart.id} tabIndex={0} aria-label={`Gráfico ${chart.title}`} style={{ left: (x + (offset.kind === 'move' ? offset.x : 0)) * zoom, top: (y + (offset.kind === 'move' ? offset.y : 0)) * zoom, width: Math.max(300, width + (offset.kind === 'resize' ? offset.x : 0)), height: Math.max(260, height + (offset.kind === 'resize' ? offset.y : 0)), transform: `scale(${zoom})` }} onFocusCapture={onSelect} onPointerDown={(event) => { event.stopPropagation(); onSelect(); }} onDoubleClick={(event) => { if (!(event.target as Element).closest('button')) onEditData(); }} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); onDeselect(); } }}>
    <header tabIndex={0} aria-label={`Mover gráfico ${chart.title}`} title="Arraste para mover · use as setas para ajustar" onPointerDown={(event) => begin(event, 'move')} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onKeyDown={keyMove}>
      <Grip className="sheet-chart-grip" size={15} /><div><h3>{chart.title}</h3><span>{chart.range} · {chart.type === 'line' ? 'Linhas' : chart.type === 'pie' ? 'Rosca' : 'Colunas'}</span></div>
      <div className="sheet-chart-actions"><button type="button" onClick={onFit} aria-label={`Enquadrar gráfico ${chart.title}`} title="Enquadrar na tela"><Maximize2 size={14} /></button><button type="button" onClick={onEditData} aria-label={`Alterar dados do gráfico ${chart.title}`} title="Editar dados"><Table2 size={14} /></button><button type="button" onClick={onEdit} aria-label={`Editar gráfico ${chart.title}`} title="Personalizar gráfico"><Pencil size={14} /></button><button type="button" onClick={onDuplicate} aria-label={`Duplicar gráfico ${chart.title}`} title="Duplicar gráfico"><Copy size={14} /></button><button type="button" onClick={onDelete} aria-label={`Excluir gráfico ${chart.title}`} title="Excluir gráfico"><Trash2 size={14} /></button></div>
    </header>
    <div className="sheet-chart-content"><SpreadsheetChartGraphic sheet={sheet} chart={chart} /></div>
    <button type="button" className="sheet-chart-resize" aria-label={`Redimensionar gráfico ${chart.title}`} title="Arraste para redimensionar" onPointerDown={(event) => begin(event, 'resize')} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onKeyDown={(event) => { const step = event.shiftKey ? 40 : 10; if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); onChange({ width: Math.max(300, Math.min(1200, width + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0))), height: Math.max(260, Math.min(900, height + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0))) }); } }}><Maximize2 size={13} /></button>
  </article>;
}
