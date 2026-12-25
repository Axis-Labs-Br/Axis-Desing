import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { SpreadsheetTab } from './model';
import { addressOf, columnName, parseRange, displayCell, chartPalettes } from './spreadsheet';

const pageSize = 12;

export function SpreadsheetChartDataEditor({ sheet, range, onChange, onRangeChange, headerRow = true, palette = 'blue' }: {
  sheet: SpreadsheetTab;
  range: string;
  onChange: (values: Record<string, string>) => void;
  onRangeChange: (value: string) => void;
  headerRow?: boolean;
  palette?: keyof typeof chartPalettes;
}) {
  const [page, setPage] = useState(0);
  const parsed = parseRange(range);
  if (!parsed) return <p className="chart-builder-hint">Informe um intervalo válido para editar os dados.</p>;
  const totalRows = parsed.end.row - parsed.start.row + 1;
  const totalColumns = parsed.end.column - parsed.start.column + 1;
  const pageCount = Math.ceil(totalRows / pageSize);
  const activePage = Math.min(page, pageCount - 1);
  const startRow = parsed.start.row + activePage * pageSize;
  const rows = Array.from({ length: Math.min(pageSize, parsed.end.row - startRow + 1) }, (_, index) => startRow + index);
  const columns = Array.from({ length: totalColumns }, (_, index) => parsed.start.column + index);
  return <div className="chart-data-editor">
    <p>Edite os nomes, valores ou fórmulas. As mudanças serão salvas nas células da planilha ao confirmar.</p>
    <div className="chart-data-table-scroll">
      <table><thead><tr><th scope="col">Linha</th>{columns.map((column,index) => <th key={column} scope="col"><span className="chart-series-label">{index>0&&<i style={{background:chartPalettes[palette][(index-1)%chartPalettes[palette].length]}}/>}{index===0?'Categorias':headerRow?displayCell(sheet,addressOf(parsed.start.row,column))||`Série ${index}`:`Série ${index}`}</span><small>{columnName(column)}</small></th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row}><th scope="row"><span>{headerRow&&row===parsed.start.row?'Nomes':displayCell(sheet,addressOf(row,parsed.start.column))||`Item ${row-parsed.start.row+(headerRow?0:1)}`}</span><small>{row + 1}</small></th>{columns.map((column) => {
        const address = addressOf(row, column);
        const value = sheet.cells[address]?.value ?? '';
        return <td key={address}><input aria-label={`Dados do gráfico ${address}`} title={`${column===parsed.start.column?'Categoria':headerRow?displayCell(sheet,addressOf(parsed.start.row,column)):'Valor'} · ${address}`} value={value} maxLength={10000} placeholder={headerRow&&row === parsed.start.row ? 'Nome da série' : column===parsed.start.column?'Categoria':'Valor'} onChange={(event) => onChange({ [address]: event.target.value })} onPaste={(event) => {
          const text = event.clipboardData.getData('text/plain');
          if (!/[\t\n\r]/.test(text)) return;
          event.preventDefault();
          const matrix = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map((line) => line.split('\t'));
          const updates: Record<string, string> = {};
          matrix.forEach((values, rowOffset) => values.forEach((cell, columnOffset) => {
            if (row + rowOffset <= parsed.end.row && column + columnOffset <= parsed.end.column) updates[addressOf(row + rowOffset, column + columnOffset)] = cell.slice(0, 10000);
          }));
          onChange(updates);
        }} /></td>;
      })}</tr>)}</tbody></table>
    </div>
    <div className="chart-data-navigation"><span>Linhas {startRow + 1}–{rows[rows.length - 1] + 1} de {parsed.end.row + 1}</span><button type="button" aria-label="Página anterior dos dados" disabled={activePage === 0} onClick={() => setPage(activePage - 1)}><ChevronLeft size={16} /></button><button type="button" aria-label="Próxima página dos dados" disabled={activePage >= pageCount - 1} onClick={() => setPage(activePage + 1)}><ChevronRight size={16} /></button></div>
    <button type="button" className="chart-add-data-row" disabled={parsed.end.row >= 99998 || (totalRows + 1) * totalColumns > 10000} onClick={() => { onRangeChange(`${addressOf(parsed.start.row, parsed.start.column)}:${addressOf(parsed.end.row + 1, parsed.end.column)}`); setPage(Math.floor(totalRows / pageSize)); }}><Plus size={15} /> Adicionar linha de dados</button>
  </div>;
}
