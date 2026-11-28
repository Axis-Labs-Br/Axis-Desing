import { useId } from 'react';
import type { SpreadsheetTab } from './model';
import { addressOf, chartPalettes, chartValueScale, displayCell, parseAddress, parseRange, spreadsheetChartData } from './spreadsheet';

export function SpreadsheetTemplatePreview({ sheet }: { sheet: SpreadsheetTab }) {
  const id = useId().replaceAll(':', '');
  const merges = (sheet.merges ?? []).map(parseRange).filter((range): range is NonNullable<typeof range> => !!range);
  const addresses = Object.keys(sheet.cells).map(parseAddress).filter((address): address is NonNullable<typeof address> => !!address);
  const columns = Math.max(4, ...addresses.map((address) => address.column + 1), ...merges.map((range) => range.end.column + 1));
  const rows = Math.max(9, ...addresses.map((address) => address.row + 1), ...merges.map((range) => range.end.row + 1));
  const width = columns * 124, height = Math.max(rows * 37, ...(sheet.charts ?? []).map((chart) => (chart.y ?? 34) - 34 + (chart.height ?? 330)));
  return <svg className="sheet-template-real-preview" viewBox={`-12 -12 ${width + 24} ${Math.min(height + 24, (width + 24) / 1.5)}`} aria-hidden="true">
    <rect x="-12" y="-12" width={width + 24} height={height + 24} fill="#ffffff" />
    {addresses.map(({ row, column }) => {
      const address = addressOf(row, column), cell = sheet.cells[address];
      const merge = merges.find(({ start, end }) => row >= start.row && row <= end.row && column >= start.column && column <= end.column);
      if (merge && (merge.start.row !== row || merge.start.column !== column)) return null;
      const x = column * 124, y = row * 37, w = (merge ? merge.end.column - column + 1 : 1) * 124, h = (merge ? merge.end.row - row + 1 : 1) * 37;
      const text = displayCell(sheet, address, cell), size = cell.fontSize ?? 12;
      const centered = cell.align === 'center', right = cell.align === 'right' || (!merge && !!cell.format && ['currency', 'number', 'percent'].includes(cell.format));
      return <g key={address}>
        <defs><clipPath id={`${id}-${address}`}><rect x={x + 8} y={y + 2} width={w - 16} height={h - 4} /></clipPath></defs>
        <rect x={x} y={y} width={w} height={h} fill={cell.background ?? '#ffffff'} stroke={merge ? cell.background ?? '#ffffff' : '#e7ecf2'} strokeWidth=".8" />
        <text x={centered ? x + w / 2 : right ? x + w - 9 : x + (merge ? 16 : 9)} y={y + h / 2 + size * .34} textAnchor={centered ? 'middle' : right ? 'end' : 'start'} fill={cell.color ?? '#48566a'} fontSize={size} fontWeight={cell.bold ? 700 : 400} fontFamily="Arial,sans-serif" clipPath={`url(#${id}-${address})`}>{text}</text>
      </g>;
    })}
    {(sheet.charts ?? []).map((chart) => {
      const data = spreadsheetChartData(sheet, chart);
      if (!data?.hasData) return null;
      const x = (chart.x ?? 48) - 48, y = (chart.y ?? 34) - 34, w = chart.width ?? 480, h = chart.height ?? 330;
      const colors = chartPalettes[chart.palette ?? 'blue'];
      const scale = chartValueScale(data.series.flatMap((series) => series.values));
      const baseline = y + h - 40, plotHeight = h - 90;
      let pieOffset = 0;
      const total = data.series[0].values.reduce<number>((sum, value) => sum + Math.max(0, value ?? 0), 0);
      return <g key={chart.id}>
        <rect x={x} y={y} width={w} height={h} fill="white" />
        <text x={x + 18} y={y + 25} fill="#25354b" fontSize="15" fontWeight="700" fontFamily="Arial,sans-serif">{chart.title}</text>
        {chart.type === 'pie' ? data.series[0].values.map((value, index) => {
          const fraction = Math.max(0, value ?? 0) / (total || 1), offset = pieOffset; pieOffset += fraction;
          return <circle key={index} cx={x + w / 2} cy={y + h / 2 + 5} r={h * .26} fill="none" stroke={colors[index % colors.length]} strokeWidth={h * .14} strokeDasharray={`${fraction * 2 * Math.PI * h * .26} ${2 * Math.PI * h * .26}`} strokeDashoffset={-offset * 2 * Math.PI * h * .26} transform={`rotate(-90 ${x + w / 2} ${y + h / 2 + 5})`} />;
        }) : <>
          {scale.ticks.map((tick) => <line key={tick} x1={x + 45} x2={x + w - 15} y1={baseline - (tick - scale.min) / (scale.max - scale.min) * plotHeight} y2={baseline - (tick - scale.min) / (scale.max - scale.min) * plotHeight} stroke="#e9edf3" strokeDasharray="3 4" />)}
          {data.categories.map((category, index) => {
            const band = (w - 65) / data.categories.length, bar = Math.min(26, band * .75 / data.series.length);
            return <g key={index}>{data.series.map((series, seriesIndex) => <rect key={seriesIndex} x={x + 45 + band * (index + .5) + (seriesIndex - data.series.length / 2) * bar} y={baseline - ((series.values[index] ?? 0) - scale.min) / (scale.max - scale.min) * plotHeight} width={bar - 2} height={Math.max(0, (series.values[index] ?? 0) / (scale.max - scale.min) * plotHeight)} fill={colors[seriesIndex % colors.length]} />)}<text x={x + 45 + band * (index + .5)} y={baseline + 19} textAnchor="middle" fill="#8490a3" fontSize="9" fontFamily="Arial,sans-serif">{category.slice(0, 12)}</text></g>;
          })}
        </>}
      </g>;
    })}
  </svg>;
}
