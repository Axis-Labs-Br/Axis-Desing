import fontNames from './data/font-names.json';
import type { EmbeddedFont } from './fontTypes';
import { validEmbeddedFont } from './fontTypes';
import type { VectorPath } from './vectorTypes';
import { validVectorPaths } from './vectorTypes';
import { imageFrames } from './imageFrames';
import type { ImageFrameShape } from './imageFrames';
import { videoAssetPathPattern, videoDataPattern, videoPosterPattern, youtubeIdPattern } from './videoValidation';
export type ElementKind =
  | 'text'
  | 'rect'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'line'
  | 'image'
  | 'video'
  | 'vector';
export type CornerName = 'topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft';
export type CornerRadii = Record<CornerName, number>;
export type DrawingTool = 'select' | 'pencil' | 'marker' | 'line' | 'eraser';
export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  blur: number;
}
export interface DesignElement {
  id: string;
  kind: ElementKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  fill: string;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  lineHeight?: number;
  letterSpacing?: number;
  /** Preserve the measured advance of an imported PDF text run. */
  textWidth?: number;
  /** Circular text curvature: -100 bends downward, 100 bends upward, 0 is straight. */
  textCurve?: number;
  radius?: number;
  cornerRadii?: CornerRadii;
  cornerRoundingEnabled?: boolean;
  skewX?: number;
  skewY?: number;
  stroke?: string;
  strokeWidth?: number;
  src?: string;
  imageFit?: 'cover' | 'stretch';
  graphicSource?: string;
  graphicColors?: Record<string, string>;
  imageFrame?: ImageFrameShape;
  imageSize?: { width: number; height: number };
  imageCrop?: { zoom: number; x: number; y: number };
  imageAdjustments?: ImageAdjustments;
  flipX?: boolean;
  flipY?: boolean;
  groupId?: string;
  vectorPaths?: VectorPath[];
  vectorViewBox?: [number, number];
  vectorStyle?: 'outline' | 'solid';
  /** A sticky note is one editable text object, including its paper and author. */
  note?: { color: string; author: string; minHeight: number };
  drawing?: boolean;
  video?: { provider: 'file' | 'youtube'; youtubeId?: string; assetId?: string; poster?: string; duration?: number; start?: number; autoplay: boolean; loop: boolean; muted: boolean; controls?: boolean };
}
export interface DesignPage {
  id: string;
  name: string;
  background: string;
  elements: DesignElement[];
}
export interface DesignDocument {
  id: string;
  version: 1;
  mode?: 'whiteboard';
  printFormat?: 'a4';
  title: string;
  width: number;
  height: number;
  pages: DesignPage[];
  createdAt: number;
  updatedAt: number;
  favorite: boolean;
  deletedAt?: number;
  fonts?: EmbeddedFont[];
  /** Account and sharing fields are added by the Axis account API. */
  ownerId?: string;
  visibility?: 'private' | 'link' | 'public';
  shareId?: string;
  /** Spreadsheet workbooks are stored in the same private, account-scoped project library. */
  spreadsheet?: SpreadsheetData;
  /** Rich text documents use the same project, autosave, duplication and sharing flow. */
  documentContent?: { version: 1; html: string; templateId?: string };
}
export type SpreadsheetFormat = 'text' | 'number' | 'currency' | 'percent' | 'date';
export interface SpreadsheetCell {
  value: string;
  format?: SpreadsheetFormat;
  bold?: boolean;
  color?: string;
  background?: string;
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
}
export interface SpreadsheetChart {
  id: string;
  title: string;
  type: 'bar' | 'line' | 'pie';
  range: string;
  /** Floating chart position in sheet-grid pixels, persisted so it stays where the user moved it. */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  palette?: 'blue' | 'teal' | 'warm';
  showLegend?: boolean;
  showValues?: boolean;
  /** By default the first row contains series names, followed by data. */
  headerRow?: boolean;
}
export interface SpreadsheetTab {
  columnWidths?: Record<string, number>;
  id: string;
  name: string;
  cells: Record<string, SpreadsheetCell>;
  charts?: SpreadsheetChart[];
  freezeTopRow?: boolean;
  images?: SpreadsheetImage[];
  merges?: string[];
}
export interface SpreadsheetImage {
  id: string;
  name: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface SpreadsheetData {
  version: 1;
  activeSheetId: string;
  sheets: SpreadsheetTab[];
}
export interface Template {
  id: string;
  mode?: 'whiteboard';
  title: string;
  category: string;
  width: number;
  height: number;
  color: string;
  page: DesignPage;
  /** Complete multi-slide template decks. `page` is the cover used by previews. */
  pages?: DesignPage[];
  featured?: boolean;
}
export const uid = () => crypto.randomUUID();
export function element(kind: ElementKind, props: Partial<DesignElement> = {}): DesignElement {
  return {
    id: uid(),
    kind,
    name: {
      text: 'Texto',
      rect: 'Retângulo',
      ellipse: 'Círculo',
      triangle: 'Triângulo',
      star: 'Estrela',
      line: 'Linha',
      image: 'Imagem',
      video: 'Vídeo',
      vector: 'Elemento vetorial',
    }[kind],
    x: 100,
    y: 100,
    width: 240,
    height: 160,
    rotation: 0,
    fill: '#5965df',
    opacity: 1,
    locked: false,
    hidden: false,
    ...props,
  };
}
export const blankPage = (): DesignPage => ({
  id: uid(),
  name: 'Página',
  background: '#ffffff',
  elements: [],
});
export function createDocument(
  title = 'Design sem título',
  width = 1080,
  height = 1080,
  page?: DesignPage,
  mode?: 'whiteboard',
  printFormat?: 'a4',
): DesignDocument {
  return {
    id: uid(),
    version: 1,
    ...(mode ? { mode } : {}),
    ...(printFormat ? { printFormat } : {}),
    title,
    width,
    height,
    pages: [page ? clonePage(page) : blankPage()],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    favorite: false,
  };
}
export function cloneElements(elements: DesignElement[]): DesignElement[] {
  const groups = new Map<string, string>();
  return elements.map((e) => {
    if (e.groupId && !groups.has(e.groupId)) groups.set(e.groupId, uid());
    return {
      ...structuredClone(e),
      id: uid(),
      groupId: e.groupId ? groups.get(e.groupId) : undefined,
    };
  });
}
export const clonePage = (page: DesignPage): DesignPage => ({
  ...structuredClone(page),
  id: uid(),
  elements: cloneElements(page.elements),
});
export const duplicateDocument = (doc: DesignDocument): DesignDocument => ({
  ...structuredClone(doc),
  id: uid(),
  title: `${doc.title} (cópia)`,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  favorite: false,
  pages: doc.pages.map(clonePage),
});
export const palettes = [
  '#4b57db',
  '#a9bafa',
  '#c5e8a7',
  '#fbccba',
  '#eea6ba',
  '#f2d769',
  '#ece8e0',
  '#191c2e',
  '#ffffff',
  '#000000',
];
export const fonts = ['DM Sans', 'Manrope', 'Arial', 'Georgia', 'Courier New', 'Impact', 'Verdana'];
const catalogFamilies = new Set([...fonts, ...fontNames]);
export const formats: {
  name: string;
  label: string;
  width: number;
  height: number;
  color: string;
  icon: 'instagram' | 'presentation' | 'smartphone' | 'poster' | 'youtube' | 'card' | 'board';
  mode?: 'whiteboard';
  printFormat?: 'a4';
}[] = [
  { name: 'Documento para impressão A4', label: 'Impressão A4', width: 2100, height: 2970, color: '#f2eee8', icon: 'poster', printFormat: 'a4' },
  {
    name: 'Post para Instagram',
    label: 'Post',
    width: 1080,
    height: 1080,
    color: '#f5e8ef',
    icon: 'instagram',
  },
  {
    name: 'Apresentação',
    label: 'Apresentação',
    width: 1920,
    height: 1080,
    color: '#e9e9fa',
    icon: 'presentation',
  },
  {
    name: 'Story para Instagram',
    label: 'Story',
    width: 1080,
    height: 1920,
    color: '#f9eedf',
    icon: 'smartphone',
  },
  { name: 'Cartaz', label: 'Cartaz', width: 1240, height: 1754, color: '#e7f0e7', icon: 'poster' },
  {
    name: 'Capa para YouTube',
    label: 'YouTube',
    width: 2560,
    height: 1440,
    color: '#f7e4e2',
    icon: 'youtube',
  },
  {
    name: 'Cartão de visita',
    label: 'Cartão de visita',
    width: 1050,
    height: 600,
    color: '#e4eef5',
    icon: 'card',
  },
  { name: 'Quadro branco', label: 'Quadro', width: 1920, height: 1080, color: '#e7f3f4', icon: 'board', mode: 'whiteboard' as const },
];

// Validate untrusted JSON before it can enter the editor or export pipeline.
export function parseDocument(input: unknown): DesignDocument {
  if (!input || typeof input !== 'object') throw new Error('Arquivo de projeto inválido.');
  const d = structuredClone(input) as DesignDocument;
  const finite = (n: unknown, min: number, max: number) =>
    typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  if (
    d.version !== 1 ||
    (d.mode !== undefined && d.mode !== 'whiteboard') ||
    (d.printFormat !== undefined && (d.printFormat !== 'a4' || d.mode || d.width / d.height !== 2100 / 2970)) ||
    typeof d.title !== 'string' ||
    !finite(d.width, 100, 8000) ||
    !finite(d.height, 100, 8000) ||
    !Array.isArray(d.pages) ||
    d.pages.length < 1 ||
    d.pages.length > 100
  )
    throw new Error('Dimensões ou páginas inválidas.');
  if (
    d.fonts != null &&
    (!Array.isArray(d.fonts) || d.fonts.length > 256 || !d.fonts.every(validEmbeddedFont))
  )
    throw new Error('O projeto contém uma fonte inválida.');
  if (d.documentContent != null && (
    d.mode || d.spreadsheet || d.documentContent.version !== 1 ||
    typeof d.documentContent.html !== 'string' || d.documentContent.html.length > 8_000_000 ||
    (d.documentContent.templateId != null && (typeof d.documentContent.templateId !== 'string' || d.documentContent.templateId.length > 80))
  )) throw new Error('Documento inválido.');
  if (d.spreadsheet != null) {
    const data = d.spreadsheet as SpreadsheetData;
    const cellKey = /^[A-Z]{1,3}[1-9]\d*$/;
    const validColor = (value: unknown) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    if (d.mode || data.version !== 1 || !Array.isArray(data.sheets) || data.sheets.length < 1 || data.sheets.length > 20 ||
      typeof data.activeSheetId !== 'string' || !data.sheets.some(sheet => sheet?.id === data.activeSheetId))
      throw new Error('Planilha inválida.');
    const names = new Set<string>();
    for (const sheet of data.sheets) {
      if (!sheet || typeof sheet.id !== 'string' || !sheet.id || typeof sheet.name !== 'string' ||
        !sheet.name.trim() || sheet.name.length > 40 || names.has(sheet.name.trim().toLocaleLowerCase('pt-BR')) ||
        !sheet.cells || typeof sheet.cells !== 'object' || Array.isArray(sheet.cells) || Object.keys(sheet.cells).length > 50000 ||
        (sheet.freezeTopRow != null && typeof sheet.freezeTopRow !== 'boolean') ||
        (sheet.charts != null && (!Array.isArray(sheet.charts) || sheet.charts.length > 50)) ||
        (sheet.images != null && (!Array.isArray(sheet.images) || sheet.images.length > 30)) ||
        (sheet.merges != null && (!Array.isArray(sheet.merges) || sheet.merges.length > 100)))
        throw new Error('A planilha contém uma aba inválida.');
      if (sheet.columnWidths != null && (typeof sheet.columnWidths !== 'object' || Array.isArray(sheet.columnWidths) || Object.entries(sheet.columnWidths).some(([column, width]) => !/^(0|[1-9]\d{0,2})$/.test(column) || Number(column) > 701 || !finite(width, 48, 1000))))
        throw new Error('A planilha contém larguras de coluna inválidas.');
      names.add(sheet.name.trim().toLocaleLowerCase('pt-BR'));
      const merged = new Set<string>();
      for (const range of sheet.merges ?? []) {
        const match = typeof range === 'string' ? /^([A-Z]{1,3})([1-9]\d{0,4}):([A-Z]{1,3})([1-9]\d{0,4})$/.exec(range) : null;
        const column = (letters: string) => [...letters].reduce((value, char) => value * 26 + char.charCodeAt(0) - 64, 0);
        if (!match) throw new Error('A planilha contém uma mesclagem inválida.');
        const left = column(match[1]), right = column(match[3]), top = Number(match[2]), bottom = Number(match[4]);
        if (right < left || bottom < top || (right - left + 1) * (bottom - top + 1) > 10000) throw new Error('A planilha contém uma mesclagem inválida.');
        for (let row = top; row <= bottom; row++) for (let col = left; col <= right; col++) {
          const key = `${row}:${col}`;
          if (merged.has(key) || merged.size >= 50000) throw new Error('A planilha contém mesclagens sobrepostas ou muito grandes.');
          merged.add(key);
        }
      }
      for (const image of sheet.images ?? []) {
        if (!image || typeof image.id !== 'string' || typeof image.name !== 'string' || image.name.length > 200 ||
          typeof image.src !== 'string' || image.src.length > 3000000 || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(image.src) ||
          !finite(image.x, 48, 100000) || !finite(image.y, 34, 100000) || !finite(image.width, 20, 3000) || !finite(image.height, 20, 3000))
          throw new Error('A planilha contém uma imagem inválida.');
      }
      for (const [address, cell] of Object.entries(sheet.cells)) {
        if (!cellKey.test(address) || address.replace(/\D/g, '').length > 5 ||
          !cell || typeof cell.value !== 'string' || cell.value.length > 10000 ||
          (cell.format != null && !['text', 'number', 'currency', 'percent', 'date'].includes(cell.format)) ||
          (cell.bold != null && typeof cell.bold !== 'boolean') ||
          (cell.fontSize != null && !finite(cell.fontSize, 8, 48)) ||
          (cell.align != null && !['left', 'center', 'right'].includes(cell.align)) ||
          (cell.color != null && !validColor(cell.color)) || (cell.background != null && !validColor(cell.background)))
          throw new Error('A planilha contém uma célula inválida.');
      }
      for (const chart of sheet.charts ?? []) {
        const range = typeof chart?.range === 'string' ? /^([A-Z]{1,3})([1-9]\d*):([A-Z]{1,3})([1-9]\d*)$/.exec(chart.range) : null;
        const columnIndex = (letters: string) => [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0);
        const rangeCellCount = range
          ? (Math.abs(Number(range[4]) - Number(range[2])) + 1) * (Math.abs(columnIndex(range[3]) - columnIndex(range[1])) + 1)
          : Infinity;
        if (!chart || typeof chart.id !== 'string' || typeof chart.title !== 'string' || chart.title.length > 100 ||
          !['bar', 'line', 'pie'].includes(chart.type) || !range || rangeCellCount > 10000 ||
          (chart.x != null && !finite(chart.x, 0, 100000)) || (chart.y != null && !finite(chart.y, 0, 100000)) ||
          (chart.width != null && !finite(chart.width, 300, 1200)) || (chart.height != null && !finite(chart.height, 260, 900)) ||
          (chart.palette != null && !['blue', 'teal', 'warm'].includes(chart.palette)) ||
          [chart.showLegend, chart.showValues, chart.headerRow].some((value) => value != null && typeof value !== 'boolean'))
          throw new Error('A planilha contém um gráfico inválido.');
      }
    }
  }
  const embeddedFamilies = new Set(d.fonts?.map((f) => f.family) ?? []);
  const kinds = new Set(['text', 'rect', 'ellipse', 'triangle', 'star', 'line', 'image', 'video', 'vector']);
  for (const p of d.pages) {
    if (
      !p ||
      typeof p.background !== 'string' ||
      !/^#[0-9a-f]{3,8}$/i.test(p.background) ||
      !Array.isArray(p.elements) ||
      p.elements.length > 2000
    )
      throw new Error('Página inválida.');
    for (const e of p.elements) {
      if (
        !e ||
        !kinds.has(e.kind) ||
        !finite(e.x, d.mode === 'whiteboard' ? -1000000 : -32000, d.mode === 'whiteboard' ? 1000000 : 32000) ||
        !finite(e.y, d.mode === 'whiteboard' ? -1000000 : -32000, d.mode === 'whiteboard' ? 1000000 : 32000) ||
        !finite(e.width, 1, 32000) ||
        !finite(e.height, 1, 32000) ||
        !finite(e.rotation, -36000, 36000) ||
        !finite(e.opacity, 0, 1) ||
        typeof e.fill !== 'string' ||
        !/^(#[0-9a-f]{3,8}|none|transparent)$/i.test(e.fill) ||
        typeof e.name !== 'string' ||
        typeof e.hidden !== 'boolean' ||
        typeof e.locked !== 'boolean'
      )
        throw new Error('Elemento inválido.');
      if (e.kind === 'video') {
        const serverAssetUrl = typeof e.src === 'string' && videoAssetPathPattern.test(e.src);
        const serverAssetId = typeof e.src === 'string' ? /^\/api\/videos\/([0-9a-f-]{36})\/file/i.exec(e.src)?.[1] : undefined;
        if (!e.video || !['file', 'youtube'].includes(e.video.provider) ||
          !(['autoplay', 'loop', 'muted'] as const).every(key => typeof e.video?.[key] === 'boolean') ||
          (e.video.controls != null && typeof e.video.controls !== 'boolean') ||
          (e.video.assetId != null && (typeof e.video.assetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(e.video.assetId))) ||
          (e.video.provider === 'file' && (typeof e.src !== 'string' || !videoDataPattern.test(e.src) ||
            (e.src.startsWith('data:') && e.src.length > 36 * 1024 * 1024) ||
            (serverAssetUrl && e.video.assetId !== serverAssetId) || (!serverAssetUrl && e.video.assetId != null))) ||
          (e.video.provider === 'youtube' && (typeof e.video.youtubeId !== 'string' || !youtubeIdPattern.test(e.video.youtubeId) || e.src != null)) ||
          (e.video.poster != null && (typeof e.video.poster !== 'string' || !videoPosterPattern.test(e.video.poster))) ||
          (e.video.duration != null && !finite(e.video.duration, 0.001, 86400)) ||
          (e.video.start != null && !finite(e.video.start, 0, 86400))) throw new Error('Vídeo inválido.');
      } else if (e.video != null) throw new Error('Metadados de vídeo inválidos.');
      if (
        e.src && e.kind !== 'video' &&
        !/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(e.src) &&
        !/^\/photos\/[a-z-]+\.jpg$/.test(e.src) &&
        !/^\/elements\/(creative|illustrations)\/[a-zA-Z0-9_-]+\.svg$/.test(e.src)
      )
        throw new Error('O projeto contém uma imagem externa não permitida.');
      if (e.graphicSource != null && (e.kind !== 'image' || !/^\/elements\/(creative|illustrations)\/[a-zA-Z0-9_-]+\.svg$/.test(e.graphicSource)))
        throw new Error('Origem do gráfico inválida.');
      if (e.graphicColors != null && (typeof e.graphicColors !== 'object' || Array.isArray(e.graphicColors) || Object.keys(e.graphicColors).length > 256 ||
        !Object.entries(e.graphicColors).every(([from, to]) => /^#[a-f0-9]{6}$/i.test(from) && typeof to === 'string' && /^#[a-f0-9]{6}$/i.test(to))))
        throw new Error('Cores do gráfico inválidas.');
      if (e.text != null && (typeof e.text !== 'string' || e.text.length > 100000))
        throw new Error('Texto inválido.');
      if (e.note != null && (e.kind !== 'text' || typeof e.note !== 'object' ||
        !/^#[0-9a-f]{6}$/i.test(e.note.color) || typeof e.note.author !== 'string' ||
        e.note.author.length > 100 || !finite(e.note.minHeight, 1, 32000)))
        throw new Error('Nota adesiva inválida.');
      if (e.drawing != null && typeof e.drawing !== 'boolean')
        throw new Error('Traço inválido.');
      if (
        e.fontFamily != null &&
        !catalogFamilies.has(e.fontFamily) &&
        !embeddedFamilies.has(e.fontFamily)
      )
        e.fontFamily = 'DM Sans';
      if (
        e.kind === 'vector' &&
        (!validVectorPaths(e.vectorPaths) ||
          !Array.isArray(e.vectorViewBox) ||
          e.vectorViewBox.length !== 2 ||
          !e.vectorViewBox.every((n) => finite(n, 1, 4096)) ||
          !['outline', 'solid'].includes(e.vectorStyle ?? 'outline'))
      )
        throw new Error('Elemento vetorial inválido.');
      if (e.fontSize != null && !finite(e.fontSize, 1, 4000))
        throw new Error('Tamanho de texto inválido.');
      if (e.textWidth != null && !finite(e.textWidth, 0.01, 32000))
        throw new Error('Largura de texto inválida.');
      if (e.textCurve != null && (e.kind !== 'text' || e.note || !finite(e.textCurve, -100, 100)))
        throw new Error('Curvatura de texto inválida.');
      if (e.lineHeight != null && !finite(e.lineHeight, 0.1, 10))
        throw new Error('Espaçamento inválido.');
      if (e.letterSpacing != null && !finite(e.letterSpacing, -1000, 1000))
        throw new Error('Espaçamento inválido.');
      if (e.radius != null && !finite(e.radius, 0, 32000))
        throw new Error('Arredondamento inválido.');
      if (e.cornerRadii != null && (typeof e.cornerRadii !== 'object' || Array.isArray(e.cornerRadii) ||
        !(['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const).every(corner =>
          finite(e.cornerRadii?.[corner], 0, 32000))))
        throw new Error('Arredondamento dos cantos inválido.');
      if (e.cornerRoundingEnabled != null && typeof e.cornerRoundingEnabled !== 'boolean')
        throw new Error('Controle de arredondamento inválido.');
      if ((e.skewX != null && !finite(e.skewX, -80, 80)) ||
          (e.skewY != null && !finite(e.skewY, -80, 80)))
        throw new Error('Inclinação inválida.');
      if (e.strokeWidth != null && !finite(e.strokeWidth, 0, 32000))
        throw new Error('Espessura inválida.');
      if (e.fontWeight != null && !finite(e.fontWeight, 100, 1000))
        throw new Error('Peso da fonte inválido.');
      if (e.stroke != null && !/^(#[0-9a-f]{3,8}|none|transparent)$/i.test(e.stroke))
        throw new Error('Contorno inválido.');
      if (e.textAlign != null && !['left', 'center', 'right'].includes(e.textAlign))
        throw new Error('Alinhamento inválido.');
      if (e.fontStyle != null && !['normal', 'italic'].includes(e.fontStyle))
        throw new Error('Estilo inválido.');
      if ((e.flipX != null && typeof e.flipX !== 'boolean') ||
          (e.flipY != null && typeof e.flipY !== 'boolean'))
        throw new Error('Transformação inválida.');
      if (e.imageFit != null && !['cover', 'stretch'].includes(e.imageFit))
        throw new Error('Ajuste de imagem inválido.');
      if (e.imageFrame != null && (e.kind !== 'image' || !imageFrames.some(frame => frame.id === e.imageFrame)))
        throw new Error('Moldura de imagem inválida.');
      if (e.imageSize != null && (e.kind !== 'image' || typeof e.imageSize !== 'object' ||
        !finite(e.imageSize.width, 1, 100000) || !finite(e.imageSize.height, 1, 100000)))
        throw new Error('Dimensões da imagem inválidas.');
      if (e.imageCrop != null && (e.kind !== 'image' || !e.imageFrame || typeof e.imageCrop !== 'object' ||
        !finite(e.imageCrop.zoom, 1, 5) || !finite(e.imageCrop.x, 0, 1) || !finite(e.imageCrop.y, 0, 1)))
        throw new Error('Enquadramento de imagem inválido.');
      if (e.imageAdjustments != null && (
        e.kind !== 'image' || typeof e.imageAdjustments !== 'object' ||
        !finite(e.imageAdjustments.brightness, 0, 200) ||
        !finite(e.imageAdjustments.contrast, 0, 200) ||
        !finite(e.imageAdjustments.saturation, 0, 200) ||
        !finite(e.imageAdjustments.temperature, -100, 100) ||
        !finite(e.imageAdjustments.blur, 0, 12)
      ))
        throw new Error('Ajustes de imagem inválidos.');
      if (
        e.groupId != null &&
        (typeof e.groupId !== 'string' || !/^[a-z0-9-]{1,100}$/i.test(e.groupId))
      )
        throw new Error('Grupo inválido.');
    }
  }
  return {
    ...structuredClone(d),
    id: uid(),
    title: d.title.slice(0, 200),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    favorite: false,
    deletedAt: undefined,
    pages: d.pages.map(clonePage),
  };
}
