import { columnAtOffset, columnWidth, columnOffset, setColumnWidth, clampColumnWidth, MIN_COLUMN_WIDTH, MAX_COLUMN_WIDTH } from './spreadsheetColumns';
import { RangeInput } from './RangeInput';
import { Modal } from './ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClipboardEvent, CSSProperties, KeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowDownAZ, ArrowLeft, ArrowUp, ArrowUpAZ, BarChart3, Bold, ChartLine, ChartPie, Check, ChevronDown,
  Cloud, Download, FileSpreadsheet, Grid2X2, Hand, ImagePlus, Loader2, Minus, PaintBucket, Percent,
  Maximize2, Pencil, Plus, Redo2, Rows3, Table2, Trash2, Undo2, Upload, X,
} from 'lucide-react';
import type { DesignDocument, SpreadsheetChart, SpreadsheetCell, SpreadsheetTab } from './model';
import {
  addSheet, addressOf, columnName, createSpreadsheetTemplateData, displayCell,
  evaluateCell, exportSpreadsheetCsv, exportSpreadsheetXlsx, parseAddress, parseRange,
  formatChartNumber, parseSpreadsheetFile, parseSpreadsheetNumber, setCellValue, sortSheetByColumn, spreadsheetChartData, spreadsheetTemplates, workbookWithImportedData, chartPalettes,
} from './spreadsheet';
import { SpreadsheetChartObject, SpreadsheetChartGraphic } from './SpreadsheetChart';
import { SpreadsheetChartDataEditor } from './SpreadsheetChartDataEditor';
import { SpreadsheetTemplates } from './SpreadsheetTemplates';
import { readSpreadsheetImage, SpreadsheetImageObject } from './SpreadsheetImage';
import './spreadsheet.css';

interface Props {
  initial: DesignDocument;
  onSave: (doc: DesignDocument) => Promise<void>;
  onExit: () => void;
  toast: (message: string) => void;
  embedded?: boolean;
  onChange?: (doc: DesignDocument) => void;
}

type SaveState = 'saved' | 'saving' | 'error';

function occupiedWidth(sheet: SpreadsheetTab) {
  let right = 0;
  for (const address of Object.keys(sheet.cells)) {
    const cell = parseAddress(address);
    if (cell) right = Math.max(right, 48 + columnOffset(sheet, cell.column + 1));
  }
  for (const merge of sheet.merges ?? []) {
    const range = parseRange(merge);
    if (range) right = Math.max(right, 48 + columnOffset(sheet, range.end.column + 1));
  }
  for (const chart of sheet.charts ?? []) right = Math.max(right, (chart.x ?? 160) + (chart.width ?? 480));
  for (const image of sheet.images ?? []) right = Math.max(right, image.x + image.width);
  return right;
}

export function SpreadsheetEditor({ initial, onSave, onExit, toast, embedded = false, onChange }: Props) {
  const [doc, setDoc] = useState<DesignDocument>(() => structuredClone(initial));
  const [selection, setSelection] = useState({ row: 0, column: 0 });
  const [selectionEnd, setSelectionEnd] = useState<{ row: number; column: number } | null>(null);
  const selectionDrag = useRef(false);
  const [addressDraft, setAddressDraft] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [rows, setRows] = useState(60);
  const resizeColumn = useRef<{id:number; sheetId:string; column:number; startX:number; width:number; zoom:number} | null>(null);
  const [columnPreview, setColumnPreview] = useState<{sheetId:string; column:number; width:number} | null>(null);
  const [columns, setColumns] = useState(26);
  const [viewport, setViewport] = useState({ top: 0, height: 700 });
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [chartRange, setChartRange] = useState('A1:B6');
  const [chartTitle, setChartTitle] = useState('Resumo dos dados');
  const [chartType, setChartType] = useState<SpreadsheetChart['type']>('bar');
  const [chartPalette, setChartPalette] = useState<NonNullable<SpreadsheetChart['palette']>>('blue');
  const [chartLegend, setChartLegend] = useState(true);
  const [chartValues, setChartValues] = useState(false);
  const [chartHeader, setChartHeader] = useState(true);
  const [editingChart, setEditingChart] = useState<string | null>(null);
  const [chartError, setChartError] = useState('');
  const [pendingDeleteChart, setPendingDeleteChart] = useState<SpreadsheetChart | null>(null);
  const [selectedChartId, setSelectedChartId] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [busyImage, setBusyImage] = useState(false);
  const [chartBuilderTab, setChartBuilderTab] = useState<'appearance' | 'data'>('appearance');
  const [chartDataEdits, setChartDataEdits] = useState<Record<string, string>>({});
  const [chartPosition, setChartPosition] = useState('D1');
  const undoRef = useRef<DesignDocument[]>([]);
  const redoRef = useRef<DesignDocument[]>([]);
  const [history, setHistory] = useState({ undo: 0, redo: 0 });
  const [renamingSheet, setRenamingSheet] = useState<string | null>(null);
  const [sheetNameDraft, setSheetNameDraft] = useState('');
  const [busyImport, setBusyImport] = useState(false);
  const [chartToolsOpen, setChartToolsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const [panMode, setPanMode] = useState(false);
  const panRef = useRef<{ id: number; x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const touchPointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null);
  const suppressClick = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageFileRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const focusCellEditorRef = useRef(false);
  const selectCellTextRef = useRef(false);
  const revisionRef = useRef(0);
  const currentDocRef = useRef(doc);
  const saveCallbackRef = useRef(onSave);
  const changeCallbackRef = useRef(onChange);
  currentDocRef.current = doc;
  saveCallbackRef.current = onSave;
  changeCallbackRef.current = onChange;
  const workbook = doc.spreadsheet!;
  const activeSheet = workbook.sheets.find((sheet) => sheet.id === workbook.activeSheetId) ?? workbook.sheets[0];
  const visualSheet = columnPreview?.sheetId === activeSheet.id ? {...activeSheet, columnWidths: {...activeSheet.columnWidths, [columnPreview.column]: columnPreview.width}} : activeSheet;
  useEffect(() => { resizeColumn.current = null; setColumnPreview(null); }, [activeSheet.id, zoom]);
  useEffect(() => { setColumns(value => Math.max(value, ...Object.keys(activeSheet.columnWidths ?? {}).map(index => Number(index) + 1))); }, [activeSheet.id, activeSheet.columnWidths]);
  const mergeRanges = useMemo(() => (activeSheet.merges ?? []).map(parseRange).filter((range): range is NonNullable<typeof range> => !!range), [activeSheet.merges]);
  const mergedAddresses = useMemo(() => {
    const addresses = new Set<string>();
    for (const { start, end } of mergeRanges) for (let row = start.row; row <= end.row; row++) for (let col = start.column; col <= end.column; col++) addresses.add(addressOf(row, col));
    return addresses;
  }, [mergeRanges]);
  const mergeAt = (row: number, column: number) => mergeRanges.find(({ start, end }) => row >= start.row && row <= end.row && column >= start.column && column <= end.column);
  const selectedChart = activeSheet.charts?.find((chart) => chart.id === selectedChartId);
  const chartDraftSheet = useMemo(() => {
    if (!Object.keys(chartDataEdits).length) return activeSheet;
    const cells = { ...activeSheet.cells };
    for (const [address, value] of Object.entries(chartDataEdits)) cells[address] = { ...cells[address], value };
    return { ...activeSheet, cells };
  }, [activeSheet, chartDataEdits]);
  const selectedAddress = addressOf(selection.row, selection.column);
  const selectedCell = activeSheet.cells[selectedAddress];
  useEffect(() => {
    const merge = mergeRanges.find(({ start, end }) => selection.row >= start.row && selection.row <= end.row && selection.column >= start.column && selection.column <= end.column);
    if (merge && (selection.row !== merge.start.row || selection.column !== merge.start.column)) setSelection(merge.start);
  }, [selection, mergeRanges]);
  const currentContent = editing ? draft : selectedCell?.value ?? '';
  const selectedRange = {
    start: { row: Math.min(selection.row, selectionEnd?.row ?? selection.row), column: Math.min(selection.column, selectionEnd?.column ?? selection.column) },
    end: { row: Math.max(selection.row, selectionEnd?.row ?? selection.row), column: Math.max(selection.column, selectionEnd?.column ?? selection.column) },
  };
  const selectedRangeAddress = selectionEnd ? `${addressOf(selectedRange.start.row, selectedRange.start.column)}:${addressOf(selectedRange.end.row, selectedRange.end.column)}` : selectedAddress;
  const selectedAddresses = useMemo(() => {
    const end = selectionEnd ?? selection;
    const addresses: string[] = [];
    for (let row = Math.min(selection.row, end.row); row <= Math.max(selection.row, end.row); row++)
      for (let column = Math.min(selection.column, end.column); column <= Math.max(selection.column, end.column); column++) addresses.push(addressOf(row, column));
    return addresses;
  }, [selection, selectionEnd]);
  const selectionSummary = useMemo(() => {
    const values = selectedAddresses.map((address) => evaluateCell(activeSheet, address)).map((value) => typeof value === 'number' ? value : typeof value === 'string' ? parseSpreadsheetNumber(value) : null).filter((value): value is number => value != null && Number.isFinite(value));
    return { count: values.length, sum: values.reduce((sum, value) => sum + value, 0), average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0 };
  }, [activeSheet, selectedAddresses]);

  const updateDoc = useCallback((transform: (current: DesignDocument) => DesignDocument) => {
    const previous = currentDocRef.current;
    const next = transform(previous);
    if (next === previous) return;
    undoRef.current.push(previous);
    if (undoRef.current.length > 40) undoRef.current.shift();
    redoRef.current = [];
    setHistory({ undo: undoRef.current.length, redo: 0 });
    revisionRef.current++;
    if (!embedded) setSaveState('saving');
    currentDocRef.current = next;
    setDoc(next);
    changeCallbackRef.current?.(next);
  }, [embedded]);
  const restoreHistory = (direction: 'undo' | 'redo') => {
    const source = direction === 'undo' ? undoRef : redoRef;
    const target = direction === 'undo' ? redoRef : undoRef;
    const previous = source.current.pop();
    if (!previous) return;
    target.current.push(currentDocRef.current);
    const next = { ...previous, updatedAt: Date.now() };
    revisionRef.current++;
    if (!embedded) setSaveState('saving');
    currentDocRef.current = next;
    setDoc(next);
    changeCallbackRef.current?.(next);
    setEditing(false);
    setSelectionEnd(null);
    setHistory({ undo: undoRef.current.length, redo: redoRef.current.length });
  };
  const updateSheet = useCallback((transform: (sheet: SpreadsheetTab, data: NonNullable<DesignDocument['spreadsheet']>) => SpreadsheetTab | NonNullable<DesignDocument['spreadsheet']>) => {
    updateDoc((current) => {
      const data = current.spreadsheet!;
      const result = transform(data.sheets.find((sheet) => sheet.id === data.activeSheetId) ?? data.sheets[0], data);
      const nextData = 'sheets' in result ? result : { ...data, sheets: data.sheets.map((sheet) => sheet.id === data.activeSheetId ? result : sheet) };
      return { ...current, spreadsheet: nextData, updatedAt: Date.now() };
    });
  }, [updateDoc]);
  const formatSelection = (patch: Partial<Pick<SpreadsheetCell, 'format' | 'bold' | 'color' | 'background'>>) => updateSheet((sheet) => {
    const cells = { ...sheet.cells };
    for (const address of selectedAddresses) cells[address] = { ...(cells[address] ?? { value: '' }), ...patch };
    return { ...sheet, cells };
  });
  const sortColumn = (direction: 1 | -1) => {
    if (activeSheet.merges?.length) { toast('Não é possível classificar a aba inteira com células mescladas.'); return; }
    updateSheet((sheet) => sortSheetByColumn(sheet, selection.column, direction));
  };

  const zoomAt = useCallback((requested: number, clientX?: number, clientY?: number) => {
    const node = gridRef.current;
    const previous = zoomRef.current;
    const next = Math.max(0.25, Math.min(2, Math.round(requested * 100) / 100));
    if (next === previous) return;
    const rect = node?.getBoundingClientRect();
    const anchorX = rect ? (clientX == null ? rect.width / 2 : clientX - rect.left) : 0;
    const anchorY = rect ? (clientY == null ? rect.height / 2 : clientY - rect.top) : 0;
    const contentX = node ? (node.scrollLeft + anchorX) / previous : 0;
    const contentY = node ? (node.scrollTop + anchorY) / previous : 0;
    zoomRef.current = next;
    setZoom(next);
    requestAnimationFrame(() => {
      if (!node) return;
      node.scrollLeft = Math.max(0, contentX * next - anchorX);
      node.scrollTop = Math.max(0, contentY * next - anchorY);
    });
  }, []);

  const fitSheetWidth = useCallback((sheet: SpreadsheetTab, preserveTop = true) => {
    const grid = gridRef.current;
    if (!grid?.clientWidth) return;
    const width = occupiedWidth(sheet) || 48 + 8 * 124;
    const fit = Math.floor((grid.clientWidth - 4) / width * 100) / 100;
    const { left, top } = grid.getBoundingClientRect();
    const minimum = preserveTop ? .42 : .70;
    zoomAt(Math.max(minimum, Math.min(1, fit)), left, top);
    requestAnimationFrame(() => {
      grid.scrollLeft = 0;
      if (!preserveTop) grid.scrollTop = 0;
    });
  }, [zoomAt]);

  const autoFitSheetId = useRef<string | null>(null);
  useEffect(() => {
    if (autoFitSheetId.current === activeSheet.id) return;
    autoFitSheetId.current = activeSheet.id;
    if (activeSheet.merges?.length || activeSheet.charts?.length || activeSheet.images?.length) {
      fitSheetWidth(activeSheet, false);
    }
  }, [activeSheet, fitSheetWidth]);

  useEffect(() => {
    const node = gridRef.current;
    if (!node) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomAt(zoomRef.current * (event.deltaY < 0 ? 1.1 : 1 / 1.1), event.clientX, event.clientY);
    };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  const fitChartInView = (chart: SpreadsheetChart) => {
    const node = gridRef.current;
    if (!node) return;
    const width = chart.width ?? 480, height = chart.height ?? 330;
    const target = Math.max(.25, Math.min(1, (node.clientWidth - 32) / width, (node.clientHeight - 90) / height));
    const next = Math.round(target * 100) / 100;
    zoomAt(next);
    requestAnimationFrame(() => {
      node.scrollLeft = Math.max(0, (chart.x ?? 160) * next - Math.max(16, (node.clientWidth - width * next) / 2));
      node.scrollTop = Math.max(0, (chart.y ?? 85) * next - Math.max(60, (node.clientHeight - height * next) / 2));
    });
  };

  const startGridPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest('.sheet-chart-card,.sheet-image-object')) return;
    setSelectedChartId(null);
    setSelectedImageId(null);
    if (event.pointerType === 'touch') {
      const pointers = touchPointers.current;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2) {
        const points = [...pointers.values()].slice(0, 2);
        pinchRef.current = { distance: Math.max(1, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)), zoom: zoomRef.current };
        panRef.current = null;
        suppressClick.current = true;
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* A touch can be canceled while the browser changes focus. */ }
      } else {
        panRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop, moved: false };
      }
      return;
    }
    if (panMode && event.button === 0)
      panRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop, moved: false };
  };

  const moveGridPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const node = event.currentTarget;
    if (event.pointerType === 'touch' && touchPointers.current.has(event.pointerId)) {
      touchPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const points = [...touchPointers.current.values()];
      if (points.length >= 2 && pinchRef.current) {
        const [first, second] = points;
        const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
        zoomAt(pinchRef.current.zoom * distance / pinchRef.current.distance, (first.x + second.x) / 2, (first.y + second.y) / 2);
        return;
      }
    }
    const pan = panRef.current;
    if (!pan || pan.id !== event.pointerId) return;
    const deltaX = event.clientX - pan.x;
    const deltaY = event.clientY - pan.y;
    if (!pan.moved && Math.hypot(deltaX, deltaY) < 4) return;
    if (!pan.moved) {
      pan.moved = true;
      suppressClick.current = true;
      try { node.setPointerCapture(event.pointerId); } catch { /* The pointer may already have ended. */ }
    }
    node.scrollLeft = pan.left - deltaX;
    node.scrollTop = pan.top - deltaY;
  };

  const endGridPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    selectionDrag.current = false;
    const node = event.currentTarget;
    if (event.pointerType === 'touch') touchPointers.current.delete(event.pointerId);
    const pan = panRef.current;
    if (pan?.id === event.pointerId) {
      panRef.current = null;
      if (pan.moved) window.setTimeout(() => { suppressClick.current = false; }, 0);
    }
    if (touchPointers.current.size < 2) pinchRef.current = null;
    if (event.pointerType === 'touch' && touchPointers.current.size === 1) {
      const [id, point] = [...touchPointers.current.entries()][0];
      panRef.current = { id, x: point.x, y: point.y, left: node.scrollLeft, top: node.scrollTop, moved: false };
    }
    if (event.pointerType === 'touch' && touchPointers.current.size === 0 && suppressClick.current)
      window.setTimeout(() => { suppressClick.current = false; }, 0);
    try { if (node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId); } catch { /* Ignore browser pointer-capture cleanup races. */ }
  };

  useEffect(() => {
    if (embedded) return;
    if (revisionRef.current === 0) return;
    const revision = revisionRef.current;
    const snapshot = doc;
    const timer = window.setTimeout(() => {
      void saveCallbackRef.current(snapshot).then(() => {
        if (revision === revisionRef.current) setSaveState('saved');
      }).catch(() => {
        if (revision === revisionRef.current) setSaveState('error');
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [doc, embedded]);

  useEffect(() => {
    if (initial === currentDocRef.current) return;
    currentDocRef.current = initial;
    setDoc(initial);
  }, [initial]);

  useEffect(() => {
    if (editing && focusCellEditorRef.current) {
      focusCellEditorRef.current = false;
      editRef.current?.focus();
      if (selectCellTextRef.current) { editRef.current?.select(); selectCellTextRef.current = false; }
    }
  }, [editing, selectedAddress]);

  useEffect(() => {
    const node = gridRef.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setViewport({ top: node.scrollTop, height: node.clientHeight }));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const addresses = Object.keys(activeSheet.cells).map(parseAddress).filter((address): address is NonNullable<typeof address> => address != null);
    setRows((value) => Math.max(value, 60, ...addresses.map((address) => address.row + 2)));
    setColumns((value) => Math.max(value, 26, ...addresses.map((address) => address.column + 2)));
  }, [activeSheet.id]);

  const commitEdit = useCallback((move?: { row: number; column: number }) => {
    if (editing) updateSheet((sheet) => setCellValue(sheet, selectedAddress, draft));
    setEditing(false);
    if (move) {
      const destination = move;
      const merge = mergeRanges.find(({ start, end }) => selection.row === start.row && selection.column === start.column && destination.row >= start.row && destination.row <= end.row && destination.column >= start.column && destination.column <= end.column);
      if (merge) move = move.column !== selection.column ? { row: selection.row, column: merge.end.column + 1 } : { row: merge.end.row + 1, column: selection.column };
      setSelection({ row: Math.max(0, move.row), column: Math.max(0, move.column) });
      setSelectionEnd(null);
      requestAnimationFrame(() => gridRef.current?.focus({ preventScroll: true }));
    }
  }, [draft, editing, selectedAddress, updateSheet, mergeRanges, selection]);

  useEffect(() => {
    const node = gridRef.current;
    if (!node) return;
    const z = zoomRef.current;
    const active = selectionEnd ?? selection;
    const top = (34 + active.row * 37) * z;
    const left = (48 + columnOffset(activeSheet, active.column)) * z;
    const inset = (activeSheet.freezeTopRow && selection.row > 0 ? 71 : 34) * z;
    if (top < node.scrollTop + inset) node.scrollTop = Math.max(0, top - inset);
    else if (top + 37 * z > node.scrollTop + node.clientHeight) node.scrollTop = top + 37 * z - node.clientHeight;
    if (left < node.scrollLeft + 48 * z) node.scrollLeft = Math.max(0, left - 48 * z);
    else if (left + columnWidth(activeSheet, active.column) * z > node.scrollLeft + node.clientWidth) node.scrollLeft = left + columnWidth(activeSheet, active.column) * z - node.clientWidth;
  }, [selection, selectionEnd, activeSheet.id, activeSheet.freezeTopRow, activeSheet.columnWidths]);

  const finishExit = async () => {
    let latest = currentDocRef.current;
    if (editing) {
      const data = latest.spreadsheet!;
      const sheet = data.sheets.find((item) => item.id === data.activeSheetId) ?? data.sheets[0];
      const updatedSheet = setCellValue(sheet, selectedAddress, draft);
      latest = { ...latest, spreadsheet: { ...data, sheets: data.sheets.map((item) => item.id === sheet.id ? updatedSheet : item) }, updatedAt: Date.now() };
      revisionRef.current++;
      currentDocRef.current = latest;
      setDoc(latest);
      setEditing(false);
    }
    try {
      await saveCallbackRef.current(latest);
      setSaveState('saved');
      onExit();
    } catch {
      setSaveState('error');
      toast('Não foi possível salvar. Sua planilha continua aberta para tentar novamente.');
    }
  };

  const beginEdit = useCallback((value = selectedCell?.value ?? '', focusCellEditor = true) => {
    setDraft(value);
    focusCellEditorRef.current = focusCellEditor;
    setEditing(true);
  }, [selectedCell?.value]);

  const switchSheet = (id: string) => {
    setSelectedChartId(null);
    setSelectedImageId(null);
    if (editing) commitEdit();
    updateDoc((current) => ({ ...current, spreadsheet: { ...current.spreadsheet!, activeSheetId: id } }));
    setSelection({ row: 0, column: 0 });
    setSelectionEnd(null);
    setChartToolsOpen(false);
    setEditing(false);
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    setBusyImport(true);
    try {
      const imported = await parseSpreadsheetFile(file);
      updateDoc((current) => ({ ...current, spreadsheet: workbookWithImportedData(current.spreadsheet!, imported), title: current.title === 'Planilha sem título' ? file.name.replace(/\.(xlsx|csv)$/i, '') : current.title }));
      setSelection({ row: 0, column: 0 });
      setRows(60);
      setColumns(26);
      toast(`${imported.sheets.length} ${imported.sheets.length === 1 ? 'aba importada' : 'abas importadas'} com sucesso.`);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível importar esta planilha.');
    } finally {
      setBusyImport(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportCsv = () => {
    try { download(new Blob([exportSpreadsheetCsv(activeSheet)], { type: 'text/csv;charset=utf-8' }), `${fileTitle(doc.title)}-${fileTitle(activeSheet.name)}.csv`); }
    catch (error) { toast(error instanceof Error ? error.message : 'Não foi possível exportar o CSV.'); }
  };
  const exportXlsx = () => {
    const latestWorkbook = editing ? { ...workbook, sheets: workbook.sheets.map((sheet) => sheet.id === activeSheet.id ? setCellValue(sheet, selectedAddress, draft) : sheet) } : workbook;
    if (editing) commitEdit();
    try { download(new Blob([exportSpreadsheetXlsx(latestWorkbook)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${fileTitle(doc.title)}.xlsx`); }
    catch (error) { toast(error instanceof Error ? error.message : 'Não foi possível exportar o Excel.'); }
  };

  const addChart = () => {
    const normalizedRange = chartRange.trim().replaceAll('$', '').toUpperCase();
    const proposal: SpreadsheetChart = { id: editingChart ?? crypto.randomUUID(), title: chartTitle.trim() || 'Gráfico', range: normalizedRange, type: chartType, palette: chartPalette, showLegend: chartLegend, showValues: chartValues, headerRow: chartHeader };
    const data = spreadsheetChartData(chartDraftSheet, proposal);
    if (!data || (!editingChart && !data.hasData)) { setChartError('Selecione categorias e valores numéricos, como A1:C6. Células vazias não viram zero.'); return; }
    if (chartType === 'pie' && data.series[0]?.values.some((value) => value != null && value < 0)) { setChartError('O gráfico de rosca precisa de valores positivos. Use colunas ou linhas para valores negativos.'); return; }
    if (!editingChart && (activeSheet.charts?.length ?? 0) >= 50) { setChartError('Você pode adicionar até 50 gráficos por aba.'); return; }
    const position = parseAddress(chartPosition);
    if (!position || columnOffset(activeSheet, position.column) + 48 > 100000 || position.row * 37 + 34 > 100000) { setChartError('Informe uma célula válida para posicionar o gráfico, como D1.'); return; }
    if (Object.keys(chartDraftSheet.cells).length > 50000) { setChartError('Esta aba chegou ao limite de 50.000 células.'); return; }
    const viewport = gridRef.current;
    const chartWidth = Math.max(300, Math.min(520, (viewport?.clientWidth ?? 560) / zoomRef.current - 80));
    const chartHeight = 340;
    const existingChart = activeSheet.charts?.find((item) => item.id === editingChart);
    const originalPosition = existingChart ? addressOf(Math.max(0, Math.floor(((existingChart.y ?? 85) - 34) / 37)), columnAtOffset(activeSheet, (existingChart.x ?? 160) - 48)) : null;
    const move = !existingChart || chartPosition.trim().toUpperCase() !== originalPosition;
    const positionPatch = move ? { x: 48 + columnOffset(activeSheet, position.column), y: 34 + position.row * 37 } : {};
    const chart: SpreadsheetChart = {
      width: chartWidth, height: chartHeight,
      ...existingChart,
      ...proposal,
      ...positionPatch,
    };
    updateSheet((sheet) => {
      const cells = { ...sheet.cells };
      const range = data.range;
      for (const [address, value] of Object.entries(chartDataEdits)) {
        const cell = parseAddress(address);
        if (cell && cell.row >= range.start.row && cell.row <= range.end.row && cell.column >= range.start.column && cell.column <= range.end.column) cells[address] = { ...cells[address], value };
      }
      return { ...sheet, cells, charts: editingChart ? (sheet.charts ?? []).map((item) => item.id === editingChart ? chart : item) : [...(sheet.charts ?? []), chart] };
    });
    if (!editingChart) setSelectedChartId(null);
    if (move || (viewport && viewport.clientWidth < 600)) fitChartInView(chart);
    setChartToolsOpen(false);
    setEditingChart(null);
    setChartDataEdits({});
  };
  const openChartBuilder = (chart?: SpreadsheetChart, tab: 'appearance' | 'data' = 'appearance') => {
    setChartBuilderTab(tab);
    setChartDataEdits({});
    setEditingChart(chart?.id ?? null);
    setChartTitle(chart?.title ?? 'Resumo dos dados');
    setChartType(chart?.type ?? 'bar');
    setChartPalette(chart?.palette ?? 'blue');
    setChartLegend(chart?.showLegend !== false);
    setChartValues(chart?.showValues ?? false);
    setChartHeader(chart?.headerRow !== false);
    setChartPosition(chart
      ? addressOf(Math.max(0, Math.floor(((chart.y ?? 85) - 34) / 37)), columnAtOffset(activeSheet, (chart.x ?? 160) - 48))
      : selectedAddress);
    if (chart) setChartRange(chart.range);
    else if (selectionEnd) setChartRange(selectedRangeAddress);
    else {
      const addresses = Object.keys(activeSheet.cells).filter((key) => activeSheet.cells[key].value.trim()).map(parseAddress).filter((value): value is NonNullable<typeof value> => value != null);
      const maxRow = Math.max(1, ...addresses.map((address) => address.row));
      const maxColumn = Math.max(1, ...addresses.map((address) => address.column));
      setChartRange((maxRow + 1) * (maxColumn + 1) <= 10000 ? `A1:${addressOf(maxRow, maxColumn)}` : 'A1:B6');
    }
    setChartError('');
    setChartToolsOpen(true);
  };

  const moveChartToFirstRow = (chart: SpreadsheetChart) => {
    const next = { ...chart, y: 34 };
    updateSheet((sheet) => ({ ...sheet, charts: (sheet.charts ?? []).map((item) => item.id === chart.id ? next : item) }));
    fitChartInView(next);
  };

  const applyTemplate = (id: string) => {
    const template = spreadsheetTemplates.find((item) => item.id === id);
    if (!template) return;
    updateDoc((current) => ({ ...current, title: template.title, spreadsheet: createSpreadsheetTemplateData(id), updatedAt: Date.now() }));
    setSelection({ row: 0, column: 0 });
    setSelectionEnd(null);
    setTemplatesOpen(false);
    setPendingTemplate(null);
    setSelectedChartId(null); setSelectedImageId(null); setEditing(false);
    requestAnimationFrame(() => { if (gridRef.current) { gridRef.current.scrollTop = 0; gridRef.current.scrollLeft = 0; } });
    toast(`Modelo “${template.title}” aplicado. Edite os dados para personalizar.`);
  };

  const chooseTemplate = (id: string) => {
    if (workbook.sheets.some((sheet) => Object.keys(sheet.cells).length || sheet.charts?.length || sheet.images?.length) || workbook.sheets.length > 1) setPendingTemplate(id);
    else applyTemplate(id);
  };

  useEffect(() => {
    const choose = (event: Event) => { const id = (event as CustomEvent).detail; if (typeof id === 'string' && spreadsheetTemplates.some((template) => template.id === id)) chooseTemplate(id); };
    window.addEventListener('axis:sheet-template', choose);
    return () => window.removeEventListener('axis:sheet-template', choose);
  });

  const insertImage = async (file?: File) => {
    if (!file || busyImage) return;
    if ((activeSheet.images?.length ?? 0) >= 30) { toast('Adicione até 30 imagens por aba.'); return; }
    if (editing) commitEdit();
    const targetSheetId = activeSheet.id;
    const targetDocumentId = doc.id;
    const x = 48 + columnOffset(activeSheet, selection.column), y = 34 + selection.row * 37;
    setBusyImage(true);
    try {
      const decoded = await readSpreadsheetImage(file);
      if (currentDocRef.current.id !== targetDocumentId) return;
      const factor = Math.min(1, 300 / decoded.width, 220 / decoded.height);
      const image = { id: crypto.randomUUID(), name: file.name.slice(0, 200), src: decoded.src, x, y, width: Math.max(20, decoded.width * factor), height: Math.max(20, decoded.height * factor) };
      updateDoc((current) => ({ ...current, updatedAt: Date.now(), spreadsheet: { ...current.spreadsheet!, sheets: current.spreadsheet!.sheets.map((sheet) => sheet.id === targetSheetId ? { ...sheet, images: [...(sheet.images ?? []), image] } : sheet) } }));
      setSelectedChartId(null); setSelectedImageId(image.id);
      toast('Imagem adicionada à planilha. Ela também será incluída no Excel.');
    } catch (error) { toast(error instanceof Error ? error.message : 'Não foi possível adicionar a imagem.'); }
    finally { setBusyImage(false); if (imageFileRef.current) imageFileRef.current.value = ''; }
  };

  const renameActiveSheet = () => {
    const name = sheetNameDraft.trim().slice(0, 40);
    if (!name) { setRenamingSheet(null); return; }
    if (workbook.sheets.some((sheet) => sheet.id !== renamingSheet && sheet.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) {
      toast('Já existe uma aba com esse nome.');
      return;
    }
    updateDoc((current) => ({ ...current, spreadsheet: { ...current.spreadsheet!, sheets: current.spreadsheet!.sheets.map((sheet) => sheet.id === renamingSheet ? { ...sheet, name } : sheet) } }));
    setRenamingSheet(null);
  };

  const deleteActiveSheet = () => {
    if (workbook.sheets.length <= 1) { toast('A planilha precisa manter pelo menos uma aba.'); return; }
    const remaining = workbook.sheets.filter((sheet) => sheet.id !== activeSheet.id);
    updateDoc((current) => ({ ...current, spreadsheet: { version: 1, activeSheetId: remaining[0].id, sheets: remaining } }));
    setSelection({ row: 0, column: 0 });
  };

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || (event.target as Element).closest('.sheet-image-object,.sheet-chart-card')) return;
    const key = event.key;
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'a') {
      event.preventDefault(); event.stopPropagation();
      const addresses = Object.keys(activeSheet.cells).map(parseAddress).filter((address): address is NonNullable<typeof address> => address != null);
      const end = { row: Math.max(0, ...addresses.map((address) => address.row)), column: Math.max(0, ...addresses.map((address) => address.column)) };
      if ((end.row + 1) * (end.column + 1) > 50000) { toast('Selecione até 50.000 células por vez.'); return; }
      setSelection({ row: 0, column: 0 }); setSelectionEnd(end);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(key.toLowerCase())) {
      event.preventDefault(); event.stopPropagation();
      restoreHistory(key.toLowerCase() === 'y' || event.shiftKey ? 'redo' : 'undo');
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'c') {
      event.preventDefault();
      const text = Array.from({ length: selectedRange.end.row - selectedRange.start.row + 1 }, (_, offset) => Array.from({ length: selectedRange.end.column - selectedRange.start.column + 1 }, (_, col) => activeSheet.cells[addressOf(selectedRange.start.row + offset, selectedRange.start.column + col)]?.value ?? '').join('\t')).join('\n');
      void navigator.clipboard?.writeText(text).catch(() => {});
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'v') return;
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Tab' || key === 'Enter') {
      event.preventDefault();
      const delta = key === 'ArrowUp' ? [-1, 0] : key === 'ArrowDown' ? [1, 0] : key === 'Enter' ? [event.shiftKey ? -1 : 1, 0] : key === 'ArrowLeft' ? [0, -1] : [0, key === 'Tab' && event.shiftKey ? -1 : 1];
      const origin = event.shiftKey && key.startsWith('Arrow') ? selectionEnd ?? selection : selection;
      const next = { row: Math.max(0, Math.min(rows - 1, origin.row + delta[0])), column: Math.max(0, Math.min(columns - 1, origin.column + delta[1])) };
      const merge = mergeAt(origin.row, origin.column);
      if (!event.shiftKey && merge && mergeAt(next.row, next.column) === merge) {
        if (delta[1]) next.column = Math.max(0, delta[1] > 0 ? merge.end.column + 1 : merge.start.column - 1);
        if (delta[0]) next.row = Math.max(0, delta[0] > 0 ? merge.end.row + 1 : merge.start.row - 1);
      }
      if (event.shiftKey && key.startsWith('Arrow')) setSelectionEnd(next);
      else { setSelection(next); setSelectionEnd(null); }
      setEditing(false);
      return;
    }
    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      updateSheet((sheet) => { const cells = { ...sheet.cells }; for (const address of selectedAddresses) if (cells[address]) cells[address] = { ...cells[address], value: '' }; return { ...sheet, cells }; });
      return;
    }
    if (key === 'F2') { event.preventDefault(); beginEdit(); return; }
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); setSelectionEnd(null); beginEdit(key); }
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const image = Array.from(event.clipboardData.files).find((file) => file.type.startsWith('image/') || /\.jxl$/i.test(file.name));
    if (image) { event.preventDefault(); void insertImage(image); return; }
    if (event.target instanceof HTMLInputElement) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    const matrix = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n').map((line) => line.split('\t'));
    if (matrix.length * Math.max(...matrix.map((row) => row.length)) > 50000) { toast('A colagem pode ter até 50.000 células.'); return; }
    updateSheet((sheet) => {
      const cells = { ...sheet.cells };
      matrix.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
        const address = addressOf(selection.row + rowIndex, selection.column + columnIndex);
        cells[address] = { ...cells[address], value };
      }));
      return { ...sheet, cells };
    });
    setEditing(false);
    const pastedColumns = Math.max(...matrix.map((row) => row.length));
    setRows((value) => Math.max(value, selection.row + matrix.length));
    setColumns((value) => Math.max(value, selection.column + pastedColumns));
    setSelectionEnd({ row: selection.row + matrix.length - 1, column: selection.column + pastedColumns - 1 });
  };

  const firstVisibleRow = Math.max(1, Math.floor(viewport.top / (37 * zoom)) - 6);
  const lastVisibleRow = Math.min(rows - 1, firstVisibleRow + Math.ceil(viewport.height / (37 * zoom)) + 12);
  const renderedRows = useMemo(() => [0, ...Array.from({ length: Math.max(0, lastVisibleRow - firstVisibleRow + 1) }, (_, index) => firstVisibleRow + index)], [firstVisibleRow, lastVisibleRow]);
  const renderedColumns = useMemo(() => Array.from({ length: columns }, (_, index) => index), [columns]);
  const chartFor = (chart: SpreadsheetChart, index: number) => <SpreadsheetChartObject
    key={chart.id}
    chart={chart}
    sheet={activeSheet}
    zoom={zoom}
    fallbackX={160 + index * 24}
    fallbackY={85 + index * 24}
    selected={selectedChartId === chart.id}
    onSelect={() => { if (editing) commitEdit(); setSelectedImageId(null); setSelectedChartId(chart.id); }}
    onDeselect={() => { setSelectedChartId(null); gridRef.current?.focus({ preventScroll: true }); }}
    onChange={(patch) => updateSheet((sheet) => ({ ...sheet, charts: (sheet.charts ?? []).map((item) => item.id === chart.id ? { ...item, ...patch } : item) }))}
    onEdit={() => openChartBuilder(chart)}
    onEditData={() => openChartBuilder(chart, 'data')}
    onFit={() => fitChartInView({ ...chart, x: chart.x ?? 160 + index * 24, y: chart.y ?? 85 + index * 24 })}
    onDuplicate={() => { if ((activeSheet.charts?.length ?? 0) >= 50) { toast('Limite de 50 gráficos por aba.'); return; } updateSheet((sheet) => ({ ...sheet, charts: [...(sheet.charts ?? []), { ...chart, id: crypto.randomUUID(), x: (chart.x ?? 160) + 24, y: (chart.y ?? 85) + 24 }] })); }}
    onDelete={() => setPendingDeleteChart(chart)}
  />;
  const renderCell = (row: number, column: number, overlayStyle?: CSSProperties) => {
    const address = addressOf(row, column);
    const cell = activeSheet.cells[address];
    const selected = row === selection.row && column === selection.column;
    if (selected && editing) return <input key={address} ref={editRef} className="sheet-cell-input" aria-label={`Editar célula ${address}`} value={draft} style={{ ...cellStyle(cell, zoom), ...overlayStyle }} onChange={(event) => setDraft(event.target.value)} onBlur={() => commitEdit()} onKeyDown={(event) => {
      if (event.key === 'Enter') { event.preventDefault(); commitEdit({ row: row + (event.shiftKey ? -1 : 1), column }); }
      if (event.key === 'Tab') { event.preventDefault(); commitEdit({ row, column: column + (event.shiftKey ? -1 : 1) }); }
      if (event.key === 'Escape') { event.preventDefault(); setEditing(false); gridRef.current?.focus({ preventScroll: true }); }
    }} />;
    const display = cell ? displayCell(activeSheet, address, cell) : '';
    const inRange = !!selectionEnd && row >= selectedRange.start.row && row <= selectedRange.end.row && column >= selectedRange.start.column && column <= selectedRange.end.column;
    const numericCell = cell?.value.startsWith('=') || (cell?.value && parseSpreadsheetNumber(cell.value) != null);
    return <button key={address} data-address={address} aria-label={`Célula ${address}${display ? `: ${display}` : ''}`} className={`sheet-cell ${overlayStyle ? 'sheet-merged-cell' : ''} ${selected ? 'selected' : ''} ${inRange ? 'in-range' : ''} ${numericCell ? 'numeric' : ''} ${display.startsWith('#') ? 'formula-error' : ''} ${cell?.bold ? 'bold' : ''}`} style={{ ...cellStyle(cell, zoom), ...overlayStyle }} onPointerDown={(event) => {
      if (event.pointerType === 'touch' || panMode || event.button !== 0) return;
      event.preventDefault();
      if (editing) commitEdit();
      if (event.shiftKey) setSelectionEnd({ row, column });
      else { setSelection({ row, column }); setSelectionEnd(null); }
      selectionDrag.current = true;
      gridRef.current?.focus({ preventScroll: true });
    }} onPointerEnter={(event) => { if (selectionDrag.current && event.buttons === 1 && !panMode) setSelectionEnd({ row, column }); }} onClick={(event) => {
      if (panMode || selectionDrag.current) return;
      if (event.shiftKey) { setSelectionEnd({ row, column }); return; }
      if (selectionEnd) return;
      if (editing) commitEdit();
      setSelection({ row, column }); setSelectionEnd(null);
      selectCellTextRef.current = true;
      beginEdit(cell?.value ?? '');
    }} onDoubleClick={() => { setSelection({ row, column }); setSelectionEnd(null); beginEdit(cell?.value ?? ''); }} title={cell?.value?.startsWith('=') ? `${cell.value} → ${display}` : undefined}>{display}</button>;
  };
  const gridStyle = {
    '--sheet-columns': columns,
    '--sheet-column-tracks': Array.from({length: columns}, (_, column) => `${columnWidth(visualSheet, column) * zoom}px`).join(' '),
    '--sheet-gutter-width': `${48 * zoom}px`,
    '--sheet-cell-width': `${124 * zoom}px`,
    '--sheet-row-height': `${37 * zoom}px`,
    '--sheet-header-height': `${34 * zoom}px`,
    '--sheet-font-size': `${Math.max(10, 12 * zoom)}px`,
    '--sheet-small-font-size': `${Math.max(9, 10 * zoom)}px`,
    '--sheet-cell-padding': `${9 * zoom}px`,
  } as CSSProperties;
  const captureGridClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  };

  return (
    <div className={`spreadsheet-app${embedded ? ' embedded' : ''}${selectedChart ? ' has-selected-chart' : ''}`} onKeyDownCapture={(event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === 's') {
        event.preventDefault(); event.stopPropagation();
        if (editing) commitEdit();
        void saveCallbackRef.current(currentDocRef.current).catch(() => toast('Não foi possível salvar a planilha. Tente novamente.'));
      } else if (['z', 'y'].includes(key) && (event.target as Element).closest('.sheet-chart-card,.sheet-image-object')) {
        event.preventDefault(); event.stopPropagation();
        restoreHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo');
      }
    }}>
      <header className="spreadsheet-topbar">
        <button className="spreadsheet-back" onClick={() => void finishExit()} aria-label="Voltar aos projetos"><ArrowLeft size={19} /></button>
        <div className="spreadsheet-brand"><span className="spreadsheet-logo"><Grid2X2 size={18} /></span><span>Axis <b>Planilhas</b></span></div>
        <span className="spreadsheet-separator" />
        <input className="spreadsheet-title" aria-label="Nome da planilha" value={doc.title} maxLength={200} onChange={(event) => updateDoc((current) => ({ ...current, title: event.target.value, updatedAt: Date.now() }))} onBlur={() => { if (!doc.title.trim()) updateDoc((current) => ({ ...current, title: 'Planilha sem título' })); }} />
        <span className={`spreadsheet-save ${saveState}`} aria-live="polite">
          {saveState === 'saving' ? <><Loader2 size={14} /> Salvando…</> : saveState === 'error' ? <><Cloud size={14} /> Falha ao salvar</> : <><Check size={14} /> Salvo na sua conta</>}
        </span>
        <button className="spreadsheet-top-action" onClick={() => fileRef.current?.click()} disabled={busyImport}><Upload size={16} /> <span>{busyImport ? 'Importando…' : 'Importar'}</span></button>
        <button className="spreadsheet-primary-action" onClick={exportXlsx}><Download size={16} /> <span>Baixar Excel</span></button>
      </header>

      <div className="spreadsheet-toolbar" role="toolbar" aria-label="Ferramentas da planilha">
        <div className="sheet-tool-group" role="group" aria-label="Histórico">
        <button className="sheet-tool" title="Desfazer na planilha" aria-label="Desfazer na planilha" disabled={!history.undo} onClick={() => restoreHistory('undo')}><Undo2 size={17} /></button>
        <button className="sheet-tool" title="Refazer na planilha" aria-label="Refazer na planilha" disabled={!history.redo} onClick={() => restoreHistory('redo')}><Redo2 size={17} /></button>
        </div>
        <div className="sheet-tool-group" role="group" aria-label="Formatação">
        <button className={`sheet-tool ${selectedCell?.bold ? 'selected' : ''}`} aria-pressed={!!selectedCell?.bold} onClick={() => formatSelection({ bold: !selectedCell?.bold })} title="Negrito"><Bold size={17} /></button>
        <label className="sheet-format-select" title="Formato do número">
          <span>{({ text: 'Texto', number: 'Número', currency: 'Moeda · R$', percent: 'Porcentagem', date: 'Data' })[selectedCell?.format ?? 'text']}</span><ChevronDown size={14} />
          <select aria-label="Formato da célula" value={selectedCell?.format ?? 'text'} onChange={(event) => formatSelection({ format: event.target.value as SpreadsheetCell['format'] })}>
            <option value="text">Texto</option><option value="number">Número</option><option value="currency">Moeda · R$</option><option value="percent">Porcentagem</option><option value="date">Data</option>
          </select>
        </label>
        <button className="sheet-tool sheet-number-shortcut" onClick={() => formatSelection({ format: 'currency' })} title="Moeda brasileira"><span className="currency-symbol">R$</span></button>
        <button className="sheet-tool sheet-number-shortcut" onClick={() => formatSelection({ format: 'percent' })} title="Porcentagem"><Percent size={17} /></button>
        <label className="sheet-color-tool" title="Cor de fundo"><PaintBucket size={17} /><input type="color" value={selectedCell?.background ?? '#fff4bd'} aria-label="Cor de fundo da célula" onChange={(event) => formatSelection({ background: event.target.value })} /></label>
        </div>
        <div className="sheet-tool-group" role="group" aria-label="Organização e dados">
        <button className="sheet-tool" onClick={() => { setRows((value) => Math.min(99999, value + 10)); toast('Dez linhas adicionadas.'); }} title="Adicionar linhas"><Rows3 size={17} /><span>Linhas</span></button>
        <button className="sheet-tool" onClick={() => sortColumn(1)} title="Classificar de A a Z"><ArrowDownAZ size={17} /></button>
        <button className="sheet-tool" onClick={() => sortColumn(-1)} title="Classificar de Z a A"><ArrowUpAZ size={17} /></button>
        <button className={`sheet-tool ${activeSheet.freezeTopRow ? 'selected' : ''}`} aria-pressed={!!activeSheet.freezeTopRow} onClick={() => updateSheet((sheet) => ({ ...sheet, freezeTopRow: !sheet.freezeTopRow }))} title="Congelar primeira linha"><Table2 size={17} /><span>Congelar linha 1</span></button>
        </div>
        <div className="sheet-tool-group sheet-insert-tools" role="group" aria-label="Inserir e importar">
        <button className="sheet-tool chart-tool-toggle" onClick={() => chartToolsOpen ? setChartToolsOpen(false) : openChartBuilder()} title="Criar gráfico" aria-haspopup="dialog"><BarChart3 size={17} /><span>Gráfico</span></button>
        <button className={`sheet-tool ${templatesOpen ? 'selected' : ''}`} onClick={() => embedded ? window.dispatchEvent(new Event('axis:open-sheet-templates')) : setTemplatesOpen((value) => !value)} title="Abrir modelos de planilha"><Grid2X2 size={17} /><span>Modelos</span></button>
        <button className="sheet-tool" onClick={() => imageFileRef.current?.click()} title="Inserir imagem na planilha" disabled={busyImage}>{busyImage ? <Loader2 size={17} className="spin" /> : <ImagePlus size={17} />}<span>Imagem</span></button>
        <input ref={imageFileRef} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/jxl,.jxl" onChange={(event) => void insertImage(event.target.files?.[0])} />
        <button className="sheet-tool" onClick={() => fileRef.current?.click()} title="Importar CSV ou Excel" disabled={busyImport}><Upload size={17} /><span>Importar</span></button>
        <button className="sheet-tool" onClick={exportCsv} title="Baixar CSV"><FileSpreadsheet size={17} /><span>CSV</span></button>
        </div>
        <input ref={fileRef} hidden type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => void importFile(event.target.files?.[0])} />
      </div>

      {selectedChart && <div className="sheet-chart-toolbar" role="toolbar" aria-label="Ferramentas do gráfico selecionado">
        <strong title={selectedChart.title}><BarChart3 size={16} />{selectedChart.title}</strong>
        <button type="button" onClick={() => openChartBuilder(selectedChart, 'data')}><Table2 size={16} /> Editar dados</button>
        <button type="button" onClick={() => openChartBuilder(selectedChart)}><Pencil size={15} /> Personalizar</button>
        <button type="button" onClick={() => moveChartToFirstRow(selectedChart)}><ArrowUp size={16} /> Primeira linha</button>
        <button type="button" onClick={() => fitChartInView(selectedChart)}><Maximize2 size={15} /> Enquadrar</button>
        <button type="button" aria-label="Desmarcar gráfico" onClick={() => setSelectedChartId(null)}><X size={16} /></button>
      </div>}

      <div className="formula-bar">
        <input aria-label="Endereço da célula" className="cell-address" value={addressDraft ?? selectedRangeAddress} onFocus={() => setAddressDraft(selectedRangeAddress)} onChange={(event) => setAddressDraft(event.target.value.toUpperCase())} onBlur={() => setAddressDraft(null)} onKeyDown={(event) => {
          if (event.key === 'Escape') { setAddressDraft(null); event.currentTarget.blur(); }
          if (event.key !== 'Enter') return;
          const range = parseRange(event.currentTarget.value);
          const address = range?.start ?? parseAddress(event.currentTarget.value);
          if (!address) { toast('Digite uma célula ou um intervalo válido, como A1:C6.'); return; }
          commitEdit(); setSelection(address); setSelectionEnd(range?.end ?? null); setAddressDraft(null);
          setRows((value) => Math.max(value, (range?.end.row ?? address.row) + 1));
          setColumns((value) => Math.max(value, (range?.end.column ?? address.column) + 1));
          event.currentTarget.blur(); gridRef.current?.focus();
          requestAnimationFrame(() => { if (gridRef.current) { gridRef.current.scrollTop = Math.max(0, address.row * 37 * zoomRef.current - 50); gridRef.current.scrollLeft = Math.max(0, columnOffset(activeSheet, address.column) * zoomRef.current - 50); } });
        }} />
        <span className="formula-equals">fx</span>
        <input aria-label="Conteúdo ou fórmula da célula" className="formula-input" value={currentContent} placeholder="Digite um valor ou fórmula, como =SOMA(B2:B8)" onFocus={() => { if (!editing) beginEdit(currentContent, false); }} onChange={(event) => { focusCellEditorRef.current = false; setDraft(event.target.value); setEditing(true); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); commitEdit({ row: selection.row + 1, column: selection.column }); gridRef.current?.focus(); } if (event.key === 'Escape') { setEditing(false); gridRef.current?.focus(); } }} onBlur={() => { if (editing) commitEdit(); }} />
      </div>

      <main className="spreadsheet-workspace">
        {templatesOpen && <aside className="sheet-template-panel" aria-label="Modelos de planilha">
          <header><div><strong>Modelos de planilha</strong><small>Comece com uma estrutura pronta.</small></div><button onClick={() => setTemplatesOpen(false)} aria-label="Fechar modelos"><X size={17} /></button></header>
          <SpreadsheetTemplates onChoose={chooseTemplate} />
        </aside>}
        <div className="sheet-main-content">
        <div className={`sheet-grid-scroller${panMode ? ' pan-mode' : ''}`} ref={gridRef} tabIndex={0} onKeyDown={handleGridKeyDown} onPaste={handlePaste} onClickCapture={captureGridClick}
          onPointerDown={startGridPointer} onPointerMove={moveGridPointer} onPointerUp={endGridPointer} onPointerCancel={endGridPointer} onPointerLeave={() => { selectionDrag.current = false; }}
          onScroll={(event) => {
          const node = event.currentTarget;
          setViewport({ top: node.scrollTop, height: node.clientHeight });
          if (node.scrollHeight - node.scrollTop - node.clientHeight < 120 && rows < 99999) setRows((value) => Math.min(99999, value + 40));
          if (node.scrollWidth - node.scrollLeft - node.clientWidth < 120 && columns < 702) setColumns((value) => Math.min(702, value + 8));
        }}>
          <div className="sheet-grid" style={gridStyle}>
            <div className="sheet-grid-head">
              <div className="sheet-corner"><Grid2X2 size={13} /></div>
              {renderedColumns.map((column) => <div key={column} className={`sheet-column-head ${column >= selectedRange.start.column && column <= selectedRange.end.column ? 'active' : ''}`}>
                <button className="sheet-column-select" onClick={() => { commitEdit(); setSelection({row:0,column}); setSelectionEnd(null); }}>{columnName(column)}</button>
                <span className="sheet-column-resize" role="separator" tabIndex={0} aria-orientation="vertical" aria-label={`Largura da coluna ${columnName(column)}`} aria-valuemin={MIN_COLUMN_WIDTH} aria-valuemax={MAX_COLUMN_WIDTH} aria-valuenow={columnWidth(visualSheet,column)} aria-valuetext={`${columnWidth(visualSheet,column)} pixels`} title="Arraste para ajustar a largura. Use as setas para ajustes finos."
                  onClick={event => {event.preventDefault();event.stopPropagation();}}
                  onPointerDown={event => {
                    if(event.button !== 0 || resizeColumn.current) return;
                    event.preventDefault(); event.stopPropagation();
                    if(editing) commitEdit();
                    selectionDrag.current=false;
                    resizeColumn.current={id:event.pointerId,sheetId:activeSheet.id,column,startX:event.clientX,width:columnWidth(activeSheet,column),zoom};
                    event.currentTarget.setPointerCapture(event.pointerId);
                    event.currentTarget.focus({preventScroll:true});
                  }}
                  onPointerMove={event => {
                    const resize=resizeColumn.current; if(!resize || resize.id!==event.pointerId) return;
                    event.preventDefault();event.stopPropagation();
                    setColumnPreview({sheetId:resize.sheetId,column:resize.column,width:clampColumnWidth(resize.width+(event.clientX-resize.startX)/resize.zoom)});
                  }}
                  onPointerUp={event => {
                    const resize=resizeColumn.current; if(!resize || resize.id!==event.pointerId) return;
                    event.preventDefault();event.stopPropagation();
                    resizeColumn.current=null;setColumnPreview(null);
                    if(resize.sheetId===activeSheet.id) {
                      const width=clampColumnWidth(resize.width+(event.clientX-resize.startX)/resize.zoom);
                      if(width!==resize.width) updateSheet(sheet => setColumnWidth(sheet,resize.column,width));
                    }
                    if(event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                  }}
                  onPointerCancel={event => {if(resizeColumn.current?.id===event.pointerId){resizeColumn.current=null;setColumnPreview(null);} event.stopPropagation();}}
                  onLostPointerCapture={() => {resizeColumn.current=null;setColumnPreview(null);}}
                  onKeyDown={event => {
                    if(event.key==='Escape'){resizeColumn.current=null;setColumnPreview(null);event.preventDefault();event.stopPropagation();return;}
                    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
                    event.preventDefault();event.stopPropagation();
                    const old=columnWidth(activeSheet,column);
                    const next=event.key==='Home'?MIN_COLUMN_WIDTH:event.key==='End'?MAX_COLUMN_WIDTH:clampColumnWidth(old+(event.key==='ArrowRight'?1:-1)*(event.shiftKey?25:5));
                    if(next!==old) updateSheet(sheet=>setColumnWidth(sheet,column,next));
                  }} />
              </div>)}
            </div>
            {renderedRows.map((row) => <div className={`sheet-grid-row ${row === 0 && activeSheet.freezeTopRow ? 'sheet-frozen-row' : ''}`} key={row} style={row === firstVisibleRow ? { marginTop: (firstVisibleRow - 1) * 37 * zoom } : undefined}>
              <button className={`sheet-row-head ${row >= selectedRange.start.row && row <= selectedRange.end.row ? 'active' : ''}`} onClick={() => { commitEdit(); setSelection({ row, column: 0 }); setSelectionEnd(null); }}>{row + 1}</button>
              {renderedColumns.map((column) => mergedAddresses.has(addressOf(row, column)) ? <span key={addressOf(row, column)} className="sheet-merged-placeholder" aria-hidden="true" /> : renderCell(row, column))}
            </div>)}
            <div aria-hidden="true" style={{ height: Math.max(0, rows - lastVisibleRow - 1) * 37 * zoom }} />
            {mergeRanges.map(({ start, end }) => renderCell(start.row, start.column, {
              position: 'absolute', left: (48 + columnOffset(visualSheet, start.column)) * zoom, top: (34 + start.row * 37) * zoom,
              width: (columnOffset(visualSheet, end.column + 1) - columnOffset(visualSheet, start.column)) * zoom, height: (end.row - start.row + 1) * 37 * zoom,
            }))}
            {activeSheet.charts?.map(chartFor)}
            {activeSheet.images?.map((image) => <SpreadsheetImageObject key={image.id} image={image} zoom={zoom} selected={selectedImageId === image.id}
              onSelect={() => { if (editing) commitEdit(); setSelectedChartId(null); setSelectedImageId(image.id); }}
              onChange={(patch) => updateSheet((sheet) => ({ ...sheet, images: sheet.images?.map((item) => item.id === image.id ? { ...item, ...patch } : item) }))}
              onDelete={() => { updateSheet((sheet) => ({ ...sheet, images: sheet.images?.filter((item) => item.id !== image.id) })); setSelectedImageId(null); }} />)}
          </div>
        </div>
        </div>
      </main>

      {chartToolsOpen && <Modal wide className="workspace-modal chart-builder"
        title={editingChart ? 'Editar gráfico' : 'Criar gráfico'}
        subtitle="Selecione o intervalo e confira a prévia antes de inserir."
        onClose={() => setChartToolsOpen(false)}>
        <nav className="chart-builder-tabs" role="tablist" aria-label="Configurações do gráfico"><button type="button" role="tab" aria-selected={chartBuilderTab === 'appearance'} onClick={() => setChartBuilderTab('appearance')}><Pencil size={15} /> Personalizar</button><button type="button" role="tab" aria-selected={chartBuilderTab === 'data'} onClick={() => setChartBuilderTab('data')}><Table2 size={16} /> Editar dados</button></nav>
        <div className={`chart-builder-body${chartBuilderTab === 'data' ? ' data-mode' : ''}`}><div className="chart-builder-preview"><h3>{chartTitle || 'Gráfico'}</h3><SpreadsheetChartGraphic sheet={chartDraftSheet} chart={{ id: 'preview', title: chartTitle, range: chartRange, type: chartType, palette: chartPalette, headerRow: chartHeader, showLegend: chartLegend, showValues: chartValues }} /></div>
        <div className="chart-builder-fields">{chartBuilderTab === 'appearance' ? <>
          <label>Título<input autoFocus aria-label="Título do gráfico" value={chartTitle} onChange={(event) => setChartTitle(event.target.value)} maxLength={100} /></label>
          <label>Intervalo de dados<input aria-label="Intervalo de dados do gráfico" value={chartRange} onChange={(event) => { setChartRange(event.target.value.toUpperCase()); setChartDataEdits({}); setChartError(''); }} placeholder="A1:C6" /><small>Primeira coluna: categorias. Outras colunas: séries.</small></label>
          <label>Inserir na célula<input aria-label="Posição do gráfico na planilha" value={chartPosition} onChange={(event) => setChartPosition(event.target.value.toUpperCase())} placeholder="D1" /><small>Use D1 para colocar o gráfico na primeira linha.</small></label>
          <fieldset className="chart-type-options"><legend>Tipo de gráfico</legend>{([{ type: 'bar', name: 'Colunas', icon: BarChart3 }, { type: 'line', name: 'Linhas', icon: ChartLine }, { type: 'pie', name: 'Rosca', icon: ChartPie }] as const).map((item) => <button type="button" key={item.type} aria-pressed={chartType === item.type} onClick={() => setChartType(item.type)}><item.icon size={21} aria-hidden="true" />{item.name}</button>)}</fieldset>
          <fieldset className="chart-palette-options"><legend>Paleta de cores</legend>{(Object.keys(chartPalettes) as Array<keyof typeof chartPalettes>).map((palette) => <button type="button" key={palette} aria-label={`Paleta ${palette === 'blue' ? 'azul' : palette === 'teal' ? 'verde' : 'quente'}`} aria-pressed={chartPalette === palette} onClick={() => setChartPalette(palette)}>{chartPalettes[palette].slice(0, 4).map((color) => <i key={color} style={{ background: color }} />)}</button>)}</fieldset>
          <label className="chart-checkbox"><input type="checkbox" checked={chartHeader} onChange={(event) => setChartHeader(event.target.checked)} /> Primeira linha é cabeçalho</label>
          <label className="chart-checkbox"><input type="checkbox" checked={chartLegend} onChange={(event) => setChartLegend(event.target.checked)} /> Mostrar legenda</label>
          {chartType !== 'pie' && <label className="chart-checkbox"><input type="checkbox" checked={chartValues} onChange={(event) => setChartValues(event.target.checked)} /> Mostrar valores em gráficos de até 24 pontos</label>}
          {chartType === 'pie' && <p className="chart-builder-hint">A rosca usa a primeira série numérica do intervalo.</p>}
        </> : <>
          <label>Intervalo de dados<input aria-label="Intervalo de dados do gráfico" value={chartRange} onChange={(event) => { setChartRange(event.target.value.toUpperCase()); setChartDataEdits({}); setChartError(''); }} placeholder="A1:C6" /></label>
          <SpreadsheetChartDataEditor sheet={chartDraftSheet} range={chartRange} onChange={(patch) => { setChartDataEdits((current) => ({ ...current, ...patch })); setChartError(''); }} onRangeChange={setChartRange} />
        </>}
          {chartError && <p className="chart-builder-error" role="alert">{chartError}</p>}
        </div></div>
        <footer><button type="button" className="spreadsheet-top-action" onClick={() => setChartToolsOpen(false)}>Cancelar</button><button type="button" className="spreadsheet-primary-action" onClick={addChart}>{editingChart ? 'Salvar alterações' : 'Criar gráfico'}</button></footer>
      </Modal>}

      <footer className="spreadsheet-bottom-bar">
        <div className="sheet-tabs" role="tablist" aria-label="Abas da planilha">
          {workbook.sheets.map((sheet) => <div className={`sheet-tab ${sheet.id === activeSheet.id ? 'active' : ''}`} key={sheet.id}>
            {renamingSheet === sheet.id ? <input autoFocus value={sheetNameDraft} maxLength={40} onChange={(event) => setSheetNameDraft(event.target.value)} onBlur={renameActiveSheet} onKeyDown={(event) => { if (event.key === 'Enter') renameActiveSheet(); if (event.key === 'Escape') setRenamingSheet(null); }} /> : <button role="tab" aria-selected={sheet.id === activeSheet.id} onClick={() => switchSheet(sheet.id)} onDoubleClick={() => { setRenamingSheet(sheet.id); setSheetNameDraft(sheet.name); }}>{sheet.name}</button>}
          </div>)}
          <button className="add-sheet" aria-label="Adicionar aba" title="Adicionar aba" disabled={workbook.sheets.length >= 20} onClick={() => { const next = addSheet(workbook); if (next !== workbook) { updateDoc((current) => ({ ...current, spreadsheet: next })); setSelection({ row: 0, column: 0 }); } }}><Plus size={17} /></button>
        </div>
        <div className="sheet-bottom-actions"><span>{Object.keys(activeSheet.cells).length.toLocaleString('pt-BR')} células preenchidas</span><button aria-label="Excluir aba atual" title="Excluir esta aba" onClick={deleteActiveSheet}><Trash2 size={16} /></button></div>
        <div className="sheet-zoom-controls" role="group" aria-label="Controles de visualização da planilha">
          <span className="sheet-zoom-label">Zoom</span>
          <button type="button" aria-label="Diminuir zoom da planilha" title="Diminuir zoom" disabled={zoom <= 0.25} onClick={() => zoomAt(zoomRef.current - 0.1)}><Minus size={14} /></button>
          <button type="button" className="sheet-zoom-value" aria-label="Restaurar zoom da planilha" title="Editar a 100%" onClick={() => zoomAt(1)}>{Math.round(zoom * 100)}%</button>
          <RangeInput aria-label="Ajustar zoom da planilha" min="25" max="200" step="1" value={Math.round(zoom * 100)} onChange={(event) => zoomAt(Number(event.target.value) / 100)} />
          <button type="button" aria-label="Aumentar zoom da planilha" title="Aumentar zoom" disabled={zoom >= 2} onClick={() => zoomAt(zoomRef.current + 0.1)}><Plus size={14} /></button>
          <button type="button" className="sheet-fit-width" aria-label="Ajustar planilha à largura" title="Ajustar à largura" onClick={() => fitSheetWidth(activeSheet)}><Maximize2 size={15} /><span>Ajustar</span></button>
          <button type="button" className={`sheet-pan-toggle ${panMode ? 'selected' : ''}`} aria-label={panMode ? 'Desativar movimento da planilha' : 'Mover planilha'} aria-pressed={panMode} title={panMode ? 'Desativar movimento da planilha' : 'Arraste para mover a planilha'} onClick={() => setPanMode((value) => !value)}><Hand size={15} /></button>
        </div>
      </footer>
      <div className="spreadsheet-statusbar"><span>{selectedRangeAddress} <b>·</b> {activeSheet.name}</span><span>{selectionEnd && selectionSummary.count ? `Soma: ${formatChartNumber(selectionSummary.sum)} · Média: ${formatChartNumber(selectionSummary.average)} · ${selectionSummary.count} números` : `${workbook.sheets.length} ${workbook.sheets.length === 1 ? 'aba' : 'abas'} · Shift + clique para selecionar um intervalo`}</span></div>
      {pendingDeleteChart && <div className="sheet-confirm-backdrop"><section className="sheet-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="sheet-delete-chart-title"><span className="sheet-confirm-icon"><Trash2 size={20} /></span><h2 id="sheet-delete-chart-title">Excluir este gráfico?</h2><p>O gráfico “{pendingDeleteChart.title}” será removido. Os dados da tabela serão preservados.</p><div><button type="button" className="spreadsheet-top-action" onClick={() => setPendingDeleteChart(null)}>Cancelar</button><button type="button" className="spreadsheet-primary-action" onClick={() => { updateSheet((sheet) => ({ ...sheet, charts: (sheet.charts ?? []).filter((chart) => chart.id !== pendingDeleteChart.id) })); setPendingDeleteChart(null); }}>Excluir gráfico</button></div></section></div>}
      {pendingTemplate && <div className="sheet-confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPendingTemplate(null); }}><section className="sheet-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="sheet-template-confirm-title"><span className="sheet-confirm-icon"><Grid2X2 size={20} /></span><h2 id="sheet-template-confirm-title">Substituir o conteúdo desta planilha?</h2><p>O modelo vai substituir as abas e os dados atuais. O salvamento automático registra a nova estrutura na sua conta.</p><div><button className="spreadsheet-top-action" onClick={() => setPendingTemplate(null)}>Cancelar</button><button className="spreadsheet-primary-action" onClick={() => applyTemplate(pendingTemplate)}>Aplicar modelo</button></div></section></div>}
    </div>
  );
}

function fileTitle(value: string) { return value.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 80) || 'planilha'; }
function cellStyle(cell?: SpreadsheetCell, zoom = 1): CSSProperties {
  return { ...(cell?.fontSize ? { fontSize: Math.max(10, cell.fontSize * zoom) } : {}), ...(cell?.align ? { textAlign: cell.align } : {}), ...(cell?.background ? { backgroundColor: cell.background } : {}), ...(cell?.color ? { color: cell.color } : {}), ...(cell?.bold ? { fontWeight: 700 } : {}) };
}

