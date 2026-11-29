import type { SpreadsheetTab } from './model';
export const DEFAULT_COLUMN_WIDTH = 124;
export const MIN_COLUMN_WIDTH = 48;
export const MAX_COLUMN_WIDTH = 1000;
export function clampColumnWidth(width: number) {
  return Math.max(MIN_COLUMN_WIDTH, Math.min(MAX_COLUMN_WIDTH, Math.round(width)));
}
export function columnWidth(sheet: Pick<SpreadsheetTab, 'columnWidths'>, column: number) {
  return sheet.columnWidths?.[column] ?? DEFAULT_COLUMN_WIDTH;
}
/** Offset from column A, excluding the row-number gutter. */
export function columnOffset(sheet: Pick<SpreadsheetTab, 'columnWidths'>, column: number) {
  let offset = column * DEFAULT_COLUMN_WIDTH;
  for (const [index, width] of Object.entries(sheet.columnWidths ?? {})) if (Number(index) < column) offset += width - DEFAULT_COLUMN_WIDTH;
  return offset;
}
export function setColumnWidth(sheet: SpreadsheetTab, column: number, width: number): SpreadsheetTab {
  const next = clampColumnWidth(width);
  if (next === columnWidth(sheet, column)) return sheet;
  return {...sheet, columnWidths: {...sheet.columnWidths, [column]: next}};
}

export function columnAtOffset(sheet: Pick<SpreadsheetTab, 'columnWidths'>, x: number) {
  let column = 0, left = 0;
  while (column < 701 && left + columnWidth(sheet, column) <= x) left += columnWidth(sheet, column++);
  return column;
}
