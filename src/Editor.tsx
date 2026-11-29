import { PrintImageQuality } from './PrintImageQuality';
import { defaultPrintGuides, PrintGuidesDialog } from './PrintGuides';
import { PRINT_DPI, A4_RASTER_LIMIT, A4_PDF_LIMIT, a4Scale } from './printQuality';
import './editorMenu.css';
import './editor-showcase.css';
import { useHorizontalWheel } from './useHorizontalWheel';
import { AiTextDialog } from './AiTextDialog';
import { RangeInput } from './RangeInput';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, SetStateAction } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Cloud,
  Undo2,
  Redo2,
  Download,
  Play,
  Plus,
  Eraser,
  LayoutTemplate,
  Shapes,
  Type,
  Upload,
  Image,
  Palette,
  Layers,
  Copy,
  Trash2,
  Lock,
  Unlock,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  SlidersHorizontal,
  Maximize,
  Grid2X2,
  X,
  MoveUp,
  MoveDown,
  ArrowUpToLine,
  ArrowDownToLine,
  FlipHorizontal,
  FlipVertical,
  LoaderCircle,
  FileDown,
  FilePlus2,
  MousePointer2,
  CircleHelp,
  CheckCircle2,
  AlertCircle,
  Save,
  RectangleHorizontal,
  Minus,
  Group,
  Ungroup,
  ClipboardList,
  ClipboardPaste,
  Pencil,
  Share2,
  Clapperboard,
  Hand,
  Sparkles,
  MoreHorizontal,
} from 'lucide-react';
import type { DesignDocument, DesignElement, DrawingTool, ElementKind, Template } from './model';
import { blankPage, clonePage, cloneElements, element, uid } from './model';
import type { ImageAdjustments } from './model';
import { defaultImageAdjustments, imageAdjustmentPresets } from './imageAdjustments';
import { isCornerRoundingEnabled, resolveCornerRadii } from './elementGeometry';
import { GraphicColors } from './GraphicColors';
import { createAdaptedCopy } from './smartResize';
import { useHistory } from './history';
import { Scene, fitTextElement, wrapText } from './Scene';
import { CanvasStage } from './CanvasStage';
import { PageStrip } from './PageStrip';
import { reorderPages } from './pageOrder';
import type { PagePlacement } from './pageOrder';
import { EditorPanel, takeDraggedTemplate } from './EditorPanels';
import { SpreadsheetTemplates } from './SpreadsheetTemplates';
import type { PanelId } from './EditorPanels';
import { IconButton, Logo, Modal } from './ui';
import { exportDocument } from './export';
import type { ExportFormat } from './export';
import { FontPicker } from './FontPicker';
import { BackgroundRemover } from './BackgroundRemover';
import { prepareDocumentFonts, mergeFonts } from './fontLibrary';
import { createNote, createDrawingTable } from './drawingAssets';
import { DrawingToolbar } from './DrawingToolbar';
import { SignaturePanel } from './SignaturePanel';
import { PanelResizeHandle } from './PanelResizeHandle';
import { prepareImageUpload, useUploadLibrary } from './uploadLibrary';
import { clipboardHtmlImage, clipboardImageFile, readClipboardImage } from './clipboardImages';
import { FrameCropDialog } from './FrameCropDialog';
import { defaultImageCrop, imageFrames } from './imageFrames';
import { PresentationView } from './PresentationView';
import { contentBounds, whiteboardView, WHITEBOARD_RADIUS } from './whiteboard';
import { SpreadsheetEditor } from './SpreadsheetEditor';
import { exportSpreadsheetXlsx } from './spreadsheet';
import type { RichDocumentTemplate } from './documentTemplates';

const DocumentEditor = lazy(() => import('./DocumentEditor').then((module) => ({ default: module.DocumentEditor })));
const DocumentSidebar = lazy(() => import('./DocumentEditor').then((module) => ({ default: module.DocumentSidebar })));

interface Props {
  initial: DesignDocument;
  onSave: (doc: DesignDocument) => Promise<void>;
  onCreateCopy: (doc: DesignDocument) => Promise<void>;
  onOpenTemplate: (template: Template) => void;
  onExit: () => void;
  onNew: () => void;
  onImport: () => void;
  onShare: (doc: DesignDocument) => void;
  accountName: string;
  toast: (message: string) => void;
}
export function Editor({ initial, onSave, onCreateCopy, onOpenTemplate, onExit, onNew, onImport, onShare, accountName, toast }: Props) {
  const toolbarWheelRef = useHorizontalWheel();
  const uploadLibrary = useUploadLibrary(accountName, toast);
  const { doc, update, checkpoint, undo, redo, canUndo, canRedo, current } = useHistory(initial);
  const board = doc.mode === 'whiteboard';
  const canvasEditor = !board && !doc.spreadsheet && !doc.documentContent;
  const isSlide = canvasEditor && Math.abs(doc.width / doc.height - 16 / 9) < 0.01;
  const viewDoc = useMemo(() => whiteboardView(doc), [doc]);
  const viewCenter = useRef({ x: initial.width / 2, y: initial.height / 2 });
  const [panMode, setPanMode] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [exportSelection, setExportSelection] = useState<string[] | null>(null);
  const [selectedPageId, setSelectedPageId] = useState(initial.pages[0].id);
  const setPageIndex = (next: number) => {
    const pages = current.current.pages;
    setSelectedPageId(pages[Math.max(0, Math.min(next, pages.length - 1))].id);
  };
  const index = Math.max(0, doc.pages.findIndex(page => page.id === selectedPageId)),
    page = doc.pages[index];
  const activePageId = useRef(page.id);
  activePageId.current = page.id;
  const [selected, setSelectedElements] = useState<string[]>([]);
  const [aiTextTarget, setAiTextTarget] = useState<{ documentId: string; pageId: string; elementId: string; text: string } | null>(null);
  const [backgroundPageId, setBackgroundPageId] = useState<string | null>(null);
  const backgroundSelected = backgroundPageId === page.id;
  const setSelected = useCallback((ids: SetStateAction<string[]>) => {
    setBackgroundPageId(null);
    setSelectedElements(ids);
  }, []);
  const selectBackground = () => {
    setSelectedElements([]);
    setBackgroundPageId(page.id);
    setInspector(false);
    setCurvePanelOpen(false);
    setPanMode(false);
    setDrawingTool('select');
    setPlacement(null);
  };
  const [panel, setPanel] = useState<PanelId | null>(() =>
    (canvasEditor && initial.pages.some(page => page.elements.length > 0)) ||
      initial.spreadsheet || initial.documentContent ? null : 'design',
  );
  const [pagesVisible, setPagesVisible] = useState<boolean | null>(null);
  const showPages = pagesVisible ?? (!canvasEditor || doc.pages.length > 1);
  const lastPanel = useRef<PanelId>('design');
  const panelHolder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const openTemplates = () => setPanel('design');
    window.addEventListener('axis:open-sheet-templates', openTemplates);
    return () => window.removeEventListener('axis:open-sheet-templates', openTemplates);
  }, []);
  const [mobilePanelHeight, setMobilePanelHeight] = useState<number | null>(null);
  const [replacePickerOpen, setReplacePickerOpen] = useState(false);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [backgroundRemoverOpen, setBackgroundRemoverOpen] = useState(false);
  const [imageAdjustmentsOpen, setImageAdjustmentsOpen] = useState(false);
  const [frameCropId, setFrameCropId] = useState<string | null>(null);
  const [drawingTool, setDrawingTool] = useState<DrawingTool>('select');
  const [drawingToolsOpen, setDrawingToolsOpen] = useState(false);
  const [playingVideo, setPlayingVideo] = useState<string | null>(null);
  const [placement, setPlacement] = useState<DesignElement | null>(null);
  const [drawColor, setDrawColor] = useState('#29324a');
  const [drawWidth, setDrawWidth] = useState(5);
  if (panel && panel !== 'tools') lastPanel.current = panel;
  const [zoom, setZoom] = useState(0.4);
  const [printGuides, setPrintGuides] = useState(() => ({...defaultPrintGuides}));
  const [printGuidesOpen, setPrintGuidesOpen] = useState(false);
  const [showGrid, setShowGrid] = useState(initial.mode === 'whiteboard');
  const [inspector, setInspector] = useState(false);
  const [curvePanelOpen, setCurvePanelOpen] = useState(false);
  useEffect(() => {
    if (!curvePanelOpen) return;
    const mobile = window.matchMedia('(max-width: 720px)');
    const clearWorkspace = () => {
      if (mobile.matches) { setPanel(null); setInspector(false); setDrawingToolsOpen(false); }
    };
    clearWorkspace();
    mobile.addEventListener('change', clearWorkspace);
    return () => mobile.removeEventListener('change', clearWorkspace);
  }, [curvePanelOpen]);
  const [exporting, setExporting] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [fileMenu, setFileMenu] = useState(false);
  const [selectionMenu, setSelectionMenu] = useState<{ top: number; left: number } | null>(null);
  const fileMenuRef = useRef<HTMLDivElement>(null);
  const fileMenuTrigger = useRef<HTMLButtonElement>(null);
  const selectionMenuRef = useRef<HTMLDivElement>(null);
  const selectionMenuTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!fileMenu && !selectionMenu) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!fileMenuRef.current?.contains(target) && !fileMenuTrigger.current?.contains(target)) setFileMenu(false);
      if (!selectionMenuRef.current?.contains(target) && !selectionMenuTrigger.current?.contains(target)) setSelectionMenu(null);
    };
    const dismiss = (event: KeyboardEvent) => {
      const activeMenu = selectionMenu ? selectionMenuRef.current : fileMenuRef.current;
      const trigger = selectionMenu ? selectionMenuTrigger.current : fileMenuTrigger.current;
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        const options = Array.from(activeMenu?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)') ?? []);
        if (!options.length) return;
        event.preventDefault(); event.stopPropagation();
        const index = options.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : event.key === 'ArrowDown' ? (index + 1) % options.length : (index - 1 + options.length) % options.length;
        options[next].focus(); return;
      }
      if (event.key === 'Tab') { trigger?.focus(); setFileMenu(false); setSelectionMenu(null); return; }
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation();
      if (selectionMenu) selectionMenuTrigger.current?.focus();
      else fileMenuTrigger.current?.focus();
      setFileMenu(false); setSelectionMenu(null);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', dismiss, true);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', dismiss, true); };
  }, [fileMenu, selectionMenu]);
  useEffect(() => { setSelectionMenu(null); }, [selected.join(','), selectedPageId]);
  useEffect(() => {
    const menu = selectionMenu ? selectionMenuRef.current : fileMenu ? fileMenuRef.current : null;
    menu?.querySelector<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [fileMenu, selectionMenu]);


  const [resize, setResize] = useState(false);
  const [replace, setReplace] = useState<Template | null>(null);
  const [replaceDocumentTemplate, setReplaceDocumentTemplate] = useState<RichDocumentTemplate | null>(null);
  const [deletePage, setDeletePage] = useState(false);
  const [help, setHelp] = useState(false);
  const [fontPicker, setFontPicker] = useState(false);
  const [, setFontRevision] = useState(0);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [saveError, setSaveError] = useState('');
  const saveFailures = useRef(0);
  const lastSaved = useRef(initial);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const saveStatusRef = useRef(saveStatus);
  saveStatusRef.current = saveStatus;
  const retrySaveInProgress = useRef(false);
  const clipboard = useRef<DesignElement[]>([]);
  const pendingElementPaste = useRef(false);
  const pendingElementPasteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const items = page.elements.filter((e) => selected.includes(e.id));
  const single = items.length === 1 ? items[0] : undefined;
  const cornerRadii = single ? resolveCornerRadii(single) : undefined;
  const roundingEnabled = single ? isCornerRoundingEnabled(single) : false;
  const radiusMaximum = single ? Math.max(0.5, Math.min(single.width, single.height) / 2) : 0.5;
  const averageRadius = cornerRadii
    ? (cornerRadii.topLeft + cornerRadii.topRight + cornerRadii.bottomRight + cornerRadii.bottomLeft) / 4
    : 0;
  useEffect(() => {
    if (playingVideo && (presenting || drawingTool !== 'select' || !selected.includes(playingVideo) || !page.elements.some(element => element.id === playingVideo && !element.hidden))) setPlayingVideo(null);
  }, [playingVideo, presenting, drawingTool, selected, page.elements]);
  const changing = useRef(false);
  const persist = useCallback(
    async (value: DesignDocument) => {
      setSaveStatus('saving');
      const request = queue.current.catch(() => {}).then(() => onSave(value));
      queue.current = request;
      try {
        await request;
        lastSaved.current = value;
        saveFailures.current = 0;
        setSaveError('');
        if (current.current === value) setSaveStatus('saved');
      } catch (error) {
        saveFailures.current += 1;
        setSaveError(error instanceof Error ? error.message : 'Não foi possível salvar o projeto.');
        setSaveStatus('error');
        throw error;
      }
    },
    [onSave, current],
  );
  const retryPendingSave = useCallback(() => {
    if (!navigator.onLine || saveStatusRef.current !== 'error' || retrySaveInProgress.current) return;
    const latest = current.current;
    if (latest === lastSaved.current) return;
    retrySaveInProgress.current = true;
    void persist(latest).catch(() => {}).finally(() => { retrySaveInProgress.current = false; });
  }, [current, persist]);
  useEffect(() => {
    const retryOnReturn = () => {
      if (document.visibilityState === 'visible') retryPendingSave();
    };
    window.addEventListener('online', retryPendingSave);
    document.addEventListener('visibilitychange', retryOnReturn);
    return () => {
      window.removeEventListener('online', retryPendingSave);
      document.removeEventListener('visibilitychange', retryOnReturn);
    };
  }, [retryPendingSave]);
  useEffect(() => {
    if (saveStatus !== 'error') return;
    // A local server restart does not trigger the browser's online event.
    const delay = Math.min(30_000, 2_000 * 2 ** Math.min(4, saveFailures.current - 1));
    const timer = window.setInterval(retryPendingSave, delay);
    return () => window.clearInterval(timer);
  }, [saveStatus, retryPendingSave]);
  useEffect(() => {
    if (doc === lastSaved.current) return;
    setSaveStatus('saving');
    const timer = setTimeout(() => void persist(doc).catch(() => {}), 650);
    return () => clearTimeout(timer);
  }, [doc, persist]);
  useEffect(() => {
    const handle = (e: BeforeUnloadEvent) => {
      if (current.current !== lastSaved.current) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handle);
    return () => window.removeEventListener('beforeunload', handle);
  }, [current]);
  useEffect(() => {
    setSelectedElements((prev) => prev.filter((id) => page.elements.some((e) => e.id === id)));
  }, [page.id, page.elements]);
  useEffect(() => {
    let active = true;
    prepareDocumentFonts(doc)
      .then((faces) => {
        if (!active) return;
        const latest = current.current;
        const merged = mergeFonts(latest.fonts ?? [], faces);
        const textBoundsChanged = latest.pages.some(p => p.elements.some(e => {
          const fitted = fitTextElement(e);
          return fitted.height !== e.height || fitted.fontSize !== e.fontSize;
        }));
        if (merged.length !== (latest.fonts?.length ?? 0) || textBoundsChanged)
          update((d) => ({ ...d, fonts: mergeFonts(d.fonts ?? [], faces),
            pages: d.pages.map(p => ({ ...p, elements: p.elements.map(fitTextElement) })),
          }), false);
        else setFontRevision((n) => n + 1);
      })
      .catch((error) => {
        if (active)
          toast(
            error instanceof Error
              ? error.message
              : 'Não foi possível carregar uma fonte do projeto.',
          );
      });
    return () => {
      active = false;
    };
  }, [
    doc.id,
    JSON.stringify(
      doc.pages.flatMap((p) =>
        p.elements
          .filter((e) => e.kind === 'text')
          .map((e) => [e.fontFamily, e.fontWeight, e.fontStyle]),
      ),
    ),
    doc.fonts,
    update,
    toast,
  ]);
  const changeElements = useCallback(
    (elements: DesignElement[], commit = true) =>
      update(
        (d) => ({ ...d, pages: d.pages.map(p => (p.id === page.id ? { ...p, elements: elements.map(fitTextElement) } : p)) }),
        commit,
      ),
    [update, page.id],
  );
  const patch = (props: Partial<DesignElement>, commit = true) =>
    changeElements(
      page.elements.map((e) => (selected.includes(e.id) && !e.locked ? { ...e, ...props } : e)),
      commit,
    );
  const flipSelection = (axis: 'flipX' | 'flipY') => {
    const targets = items.filter(item => !item.locked && !item.hidden);
    if (!targets.length) return;
    const ids = new Set(targets.map(item => item.id));
    const box = targets.length > 1 ? contentBounds(targets, 0) : null;
    changeElements(page.elements.map(item => {
      if (!ids.has(item.id)) return item;
      // Reflect a multiple selection together, including each object's orientation.
      const position = box ? {
        ...(axis === 'flipX'
          ? { x: 2 * box.x + box.width - item.x - item.width }
          : { y: 2 * box.y + box.height - item.y - item.height }),
        rotation: -item.rotation,
      } : {};
      return { ...item, ...position, [axis]: !item[axis] };
    }));
  };
  const setTextCurve = (value: number, commit = true) => {
    if (!single || single.kind !== 'text' || single.note || single.locked) return;
    const textCurve = Math.max(-100, Math.min(100, value));
    const size = single.fontSize ?? 48;
    patch({ textCurve, textWidth: undefined, ...(textCurve === 0 ? {
      height: Math.max(size * 1.35, wrapText({ ...single, textWidth: undefined }).length * size * (single.lineHeight ?? 1.2)),
    } : {}) }, commit);
  };
  const addMany = (elements: DesignElement[], keepPosition = false, selectResult = true) => {
    if (!elements.length) return;
    const targetPage = current.current.pages.find(item => item.id === page.id);
    if (!targetPage) return;
    if (targetPage.elements.length + elements.length > 2000) { toast('Este quadro chegou ao limite de 2.000 elementos. Continue em outro quadro.'); return; }
    setPanMode(false);
    if (board && !keepPosition) {
      const box = contentBounds(elements, 0);
      if (box) elements = elements.map(element => ({ ...element, x: element.x + viewCenter.current.x - box.x - box.width / 2, y: element.y + viewCenter.current.y - box.y - box.height / 2 }));
    }
    changeElements([...targetPage.elements, ...elements]);
    if (activePageId.current === page.id) {
      setSelected(selectResult ? elements.map((e) => e.id) : []);
      if (window.innerWidth <= 720) setPanel(null);
    }
  };
  const add = (e: DesignElement) => addMany([e]);
  const addLibraryElement = (e: DesignElement) => {
    if (e.kind === 'image' && e.src && single?.imageFrame && !single.locked)
      void replaceImageSource(e.src, e.name, single.id, 'Imagem encaixada na moldura.');
    else add(e);
  };
  const preparePlacement = (asset: DesignElement) => {
    setPanMode(false);
    const scale = asset.note ? 1 : Math.min(1, doc.width * 0.46 / asset.width, doc.height * 0.3 / asset.height);
    setPlacement({ ...asset, width: asset.width * scale, height: asset.height * scale,
      ...(asset.fontSize ? { fontSize: asset.fontSize * scale } : {}),
      ...(asset.radius ? { radius: asset.radius * scale } : {}),
      ...(asset.cornerRadii ? { cornerRadii: {
        topLeft: asset.cornerRadii.topLeft * scale,
        topRight: asset.cornerRadii.topRight * scale,
        bottomRight: asset.cornerRadii.bottomRight * scale,
        bottomLeft: asset.cornerRadii.bottomLeft * scale,
      } } : {}),
      ...(asset.strokeWidth ? { strokeWidth: asset.strokeWidth * scale } : {}),
    });
    setDrawingTool('select'); setPanel(null); setSelected([]);
  };
  const addKind = (kind: ElementKind) => {
    const w = doc.width * 0.35,
      h =
        kind === 'text'
          ? doc.height * 0.15
          : kind === 'line'
            ? Math.max(8, doc.height * 0.01)
            : doc.height * 0.3;
    add(
      element(kind, {
        x: (doc.width - w) / 2,
        y: (doc.height - h) / 2,
        width: w,
        height: h,
        ...(kind === 'text'
          ? {
              text: 'Sua ideia começa aqui',
              fontSize: Math.round(doc.width * 0.055),
              fontFamily: 'DM Sans',
              fontWeight: 600,
              fill: '#202334',
              lineHeight: 1.2,
            }
          : {}),
        ...(kind === 'ellipse' ? { height: w, y: (doc.height - w) / 2 } : {}),
        ...(kind === 'line' ? { strokeWidth: 6 } : {}),
        ...(kind === 'rect' ? { radius: 12 } : {}),
      }),
    );
  };
  const copyElements = (ids: string[]) => {
    const copied = page.elements.filter((e) => ids.includes(e.id));
    if (!copied.length) return;
    clipboard.current = structuredClone(copied);
    toast(`${copied.length} ${copied.length === 1 ? 'elemento copiado' : 'elementos copiados'}.`);
  };
  const duplicateElements = (ids: string[]) => {
    const copies = cloneElements(
      page.elements.filter((e) => ids.includes(e.id) && !e.locked && !e.hidden),
    ).map((e) => ({
      ...e,
      x: e.x + 24,
      y: e.y + 24,
    }));
    if (copies.length) {
      changeElements([...page.elements, ...copies]);
      setSelected(copies.map((e) => e.id));
    }
  };
  const deleteElements = (ids: string[]) => {
    const removable = new Set(
      page.elements.filter((e) => ids.includes(e.id) && !e.locked).map((e) => e.id),
    );
    if (!removable.size) return;
    changeElements(page.elements.filter((e) => !removable.has(e.id)));
    setSelected((previous) => previous.filter((id) => !removable.has(id)));
  };
  const remove = () => deleteElements(selected);
  const duplicate = () => duplicateElements(selected);
  const replaceImageSource = async (
    src: string,
    name: string,
    imageId: string | null,
    successMessage?: string,
  ): Promise<boolean> => {
    if (!imageId) return false;
    const target = current.current.pages.find(p => p.id === page.id)?.elements.find((item) => item.id === imageId);
    if (target?.kind !== 'image' || target.locked) return false;
    try {
      const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const image = new window.Image();
        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => reject(new Error('A imagem escolhida não pôde ser aberta.'));
        image.src = src;
      });
      const latestPage = current.current.pages.find(p => p.id === page.id);
      if (!latestPage?.elements.some(item => item.id === imageId && !item.locked)) return false;
      changeElements(latestPage.elements.map(item => item.id === imageId ? { ...item, src,
        ...(item.imageFrame ? { imageSize: dimensions, imageCrop: { ...defaultImageCrop } } : { name: name.slice(0, 80) }),
      } : item));
      if (successMessage) toast(successMessage);
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível substituir a imagem.');
      return false;
    }
  };
  const replaceImageFile = async (file: File, imageId: string | null, successMessage = 'Imagem substituída.') => {
    if (!imageId) return false;
    try {
      const asset = await prepareImageUpload(file);
      await uploadLibrary.saveUploads([asset]);
      return await replaceImageSource(asset.src, asset.name, imageId, successMessage);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível substituir a imagem.');
      return false;
    }
  };
  const importPastedImage = async (file: File, imageId = replacePickerOpen ? replaceTargetId : single?.imageFrame && !single.locked ? single.id : null, dropPoint?: {x:number;y:number}) => {
    const successMessage = imageId ? page.elements.find(item => item.id === imageId)?.imageFrame ? 'Imagem encaixada na moldura.' : 'Imagem substituída.' : 'Imagem adicionada ao design.';
    if (imageId) {
      const replaced = await replaceImageFile(file, imageId, successMessage);
      if (replaced && replacePickerOpen) closeReplacePicker();
      return replaced;
    }
    try {
      const asset = await prepareImageUpload(file);
      await uploadLibrary.saveUploads([asset]);
      const { src } = asset;
      const dimensions = asset;
      const scale = Math.min(
        (doc.width * 0.72) / dimensions.width,
        (doc.height * 0.72) / dimensions.height,
        1,
      );
      const width = Math.max(1, dimensions.width * scale);
      const height = Math.max(1, dimensions.height * scale);
      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
      addMany([
        element('image', {
          src,
          name: file.name || `Imagem colada.${extension}`,
          width,
          height,
          x: dropPoint ? board ? dropPoint.x-width/2 : Math.max(0,Math.min(doc.width-width,dropPoint.x-width/2)) : (doc.width-width)/2,
          y: dropPoint ? board ? dropPoint.y-height/2 : Math.max(0,Math.min(doc.height-height,dropPoint.y-height/2)) : (doc.height-height)/2,
        }),
      ], !!dropPoint);
      toast(successMessage);
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível importar a imagem copiada.');
      return false;
    }
  };
  const closeReplacePicker = () => {
    setReplacePickerOpen(false);
    setReplaceTargetId(null);
  };
  const openReplacePicker = (id: string) => {
    if (panel === 'tools') setPanel('uploads');
    setReplaceTargetId(id);
    setReplacePickerOpen(true);
  };
  const pasteImageFromClipboard = async (quiet = false, targetId = replacePickerOpen ? replaceTargetId : single?.imageFrame && !single.locked ? single.id : null) => {
    try {
      const file = await readClipboardImage();
      if (file) return await importPastedImage(file, targetId);
      if (!quiet)
        toast('Não encontrei uma imagem na área de transferência. Copie a imagem e tente novamente.');
      return false;
    } catch (error) {
      if (!quiet)
        toast(
          error instanceof Error && error.name === 'NotAllowedError'
            ? 'O navegador bloqueou a leitura. Copie a imagem e pressione Ctrl+V dentro do quadro.'
            : error instanceof Error
            ? error.message
            : 'Acesso à área de transferência negado. Pressione Ctrl+V para colar a imagem.',
        );
      return false;
    }
  };
  const pasteCopiedElements = () => {
    if (!clipboard.current.length) return;
    const copies = cloneElements(clipboard.current).map((el) => ({
      ...el,
      x: el.x + 24,
      y: el.y + 24,
    }));
    changeElements([...page.elements, ...copies]);
    setSelected(copies.map((el) => el.id));
    clipboard.current = structuredClone(copies);
  };
  const groupSelection = () => {
    if (items.filter((e) => !e.locked).length < 2) return;
    const groupId = uid();
    changeElements(
      page.elements.map((e) => (selected.includes(e.id) && !e.locked ? { ...e, groupId } : e)),
    );
    toast('Elementos agrupados.');
  };
  const ungroupSelection = () => {
    const groups = new Set(items.map((e) => e.groupId).filter(Boolean));
    changeElements(
      page.elements.map((e) =>
        e.groupId && groups.has(e.groupId) ? { ...e, groupId: undefined } : e,
      ),
    );
    toast('Grupo desfeito.');
  };
  const reorder = (mode: 'front' | 'back' | 'up' | 'down') => {
    const ids = new Set(selected);
    let elements = [...page.elements];
    if (mode === 'front')
      elements = [
        ...elements.filter((e) => !ids.has(e.id)),
        ...elements.filter((e) => ids.has(e.id)),
      ];
    else if (mode === 'back')
      elements = [
        ...elements.filter((e) => ids.has(e.id)),
        ...elements.filter((e) => !ids.has(e.id)),
      ];
    else if (mode === 'up')
      for (let i = elements.length - 2; i >= 0; i--) {
        if (ids.has(elements[i].id) && !ids.has(elements[i + 1].id))
          [elements[i], elements[i + 1]] = [elements[i + 1], elements[i]];
      }
    else
      for (let i = 1; i < elements.length; i++) {
        if (ids.has(elements[i].id) && !ids.has(elements[i - 1].id))
          [elements[i], elements[i - 1]] = [elements[i - 1], elements[i]];
      }
    changeElements(elements);
  };
  const background = (color: string) =>
    update((d) => ({
      ...d,
      pages: d.pages.map(p => (p.id === page.id ? { ...p, background: color } : p)),
    }));
  const newPage = () => {
    update((d) => ({
      ...d,
      pages: [...d.pages.slice(0, index + 1), blankPage(), ...d.pages.slice(index + 1)],
    }));
    setPageIndex(index + 1);
    setSelected([]);
  };
  const copyPage = () => {
    update((d) => ({
      ...d,
      pages: [...d.pages.slice(0, index + 1), clonePage(page), ...d.pages.slice(index + 1)],
    }));
    setPageIndex(index + 1);
    setSelected([]);
  };
  const reorderPage = (sourceId: string, targetId: string, placement: PagePlacement) => {
    const pages = reorderPages(current.current.pages, sourceId, targetId, placement);
    if (pages === current.current.pages) return;
    update(d => ({ ...d, pages }));
    setSelectedPageId(sourceId);
    setSelectedElements([]);
    setBackgroundPageId(sourceId);
  };
  const applyTemplate = (t: Template) => {
    if (board) {
      const elements = cloneElements(t.page.elements);
      const existing = contentBounds(page.elements, 0), box = contentBounds(elements, 0)!;
      const x = existing ? existing.x + existing.width + 160 : viewCenter.current.x - box.width / 2;
      const y = existing ? existing.y : viewCenter.current.y - box.height / 2;
      addMany(elements.map(element => ({ ...element, x: element.x - box.x + x, y: element.y - box.y + y })), true);
      setFitRequest(value => value + 1); toast('Modelo adicionado ao quadro. Cada bloco pode ser editado.'); return;
    }
    if (t.pages && t.pages.length > 1) {
      const empty = doc.pages.length === 1 && !page.elements.length;
      if (!empty && doc.pages.length + t.pages.length > 100) { toast('O projeto aceita até 100 páginas. Crie outro design para usar este conjunto completo.'); return; }
      const slides = t.pages.map(clonePage);
      update((d) => ({ ...d, pages: empty ? slides : [...d.pages.slice(0, index + 1), ...slides, ...d.pages.slice(index + 1)] }));
      setPageIndex(empty ? 0 : index + 1); setSelected([]); setReplace(null);
      if (window.innerWidth <= 720) setPanel(null);
      toast(`${slides.length} slides adicionados. Edite textos, cores e imagens para personalizar.`);
      return;
    }
    update((d) => ({
      ...d,
      pages: d.pages.map((p, i) => (i === index ? { ...clonePage(t.page), id: p.id } : p)),
    }));
    setSelected([]);
    setReplace(null);
    if (window.innerWidth <= 720) setPanel(null);
    toast('Modelo aplicado. Agora deixe com a sua cara.');
  };
  const goHome = async () => {
    try {
      await persist(current.current);
      onExit();
    } catch {
      toast('Não foi possível salvar. Exporte um arquivo .axis antes de sair.');
    }
  };
  const doNew = async () => {
    try {
      await persist(current.current);
      setFileMenu(false);
      onNew();
    } catch {
      toast('Não foi possível salvar o projeto atual.');
    }
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (doc.documentContent && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persist(current.current).catch(() => toast('Não foi possível salvar o documento. Tente novamente.'));
        return;
      }
      if (doc.spreadsheet || doc.documentContent) return;
      const target = e.target as HTMLElement;
      if (presenting) {
        return;
      }
      if (
        target.closest('input,textarea,select,[contenteditable="true"],[role="dialog"]') ||
        document.querySelector('[role="dialog"]')
      )
        return;
      const cmd = e.ctrlKey || e.metaKey;
      if (cmd && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      } else if (cmd && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (cmd && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelected(page.elements.filter((e) => !e.locked && !e.hidden).map((e) => e.id));
      } else if (cmd && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicate();
      } else if (cmd && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        e.shiftKey ? ungroupSelection() : groupSelection();
      } else if (cmd && (e.key.toLowerCase() === 'c' || e.key.toLowerCase() === 'x')) {
        if (items.length) {
          e.preventDefault();
          copyElements(selected);
          if (e.key.toLowerCase() === 'x') remove();
        }
      } else if (cmd && e.key.toLowerCase() === 'v') {
        if (clipboard.current.length) {
          pendingElementPaste.current = true;
          if (pendingElementPasteTimer.current) clearTimeout(pendingElementPasteTimer.current);
          pendingElementPasteTimer.current = setTimeout(() => {
            pendingElementPasteTimer.current = null;
            if (!pendingElementPaste.current) return;
            pendingElementPaste.current = false;
            pasteCopiedElements();
          }, 250);
        }
      } else if (cmd && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persist(current.current)
          .then(() => toast('Projeto salvo neste navegador.'))
          .catch(() => toast('Erro ao salvar.'));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && items.length) {
        e.preventDefault();
        remove();
      } else if (e.key === 'Escape') {
        setSelected([]);
        setFileMenu(false);
        setPlacement(null);
        setDrawingTool('select');
      } else if (
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) &&
        items.length
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        changeElements(
          page.elements.map((el) =>
            selected.includes(el.id) && !el.locked
              ? {
                  ...el,
                  x: el.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0),
                  y: el.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0),
                }
              : el,
          ),
        );
      } else if (!cmd && !e.altKey && e.key.toLowerCase() === 't') addKind('text');
      else if (!cmd && !e.altKey && e.key.toLowerCase() === 'r') addKind('rect');
      else if (!cmd && !e.altKey && e.key.toLowerCase() === 'c') addKind('ellipse');
      else if (!cmd && !e.altKey && e.key.toLowerCase() === 'l') addKind('line');
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (doc.spreadsheet || doc.documentContent || presenting || (document.querySelector('[role="dialog"]') && !replacePickerOpen)) return;
      const focused = event.target;
      if (
        focused instanceof Element &&
        focused.closest('input:not([type="color"]),textarea,select,[contenteditable="true"]')
      )
        return;
      const clearPendingElementPaste = () => {
        pendingElementPaste.current = false;
        if (pendingElementPasteTimer.current) clearTimeout(pendingElementPasteTimer.current);
        pendingElementPasteTimer.current = null;
      };
      const file = clipboardImageFile(event.clipboardData);
      if (file) {
        event.preventDefault();
        clearPendingElementPaste();
        void importPastedImage(file);
        return;
      }
      const html = event.clipboardData?.getData('text/html') ?? '';
      if (html && new DOMParser().parseFromString(html, 'text/html').querySelector('img[src]')) {
        event.preventDefault();
        clearPendingElementPaste();
        void (async () => {
          try {
            const file = await clipboardHtmlImage(html);
            if (file) await importPastedImage(file);
          } catch (error) {
            toast(error instanceof Error ? error.message : 'Não foi possível baixar a imagem copiada.');
          }
        })();
        return;
      }
      if (pendingElementPaste.current && clipboard.current.length) {
        event.preventDefault();
        clearPendingElementPaste();
        pasteCopiedElements();
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
      if (pendingElementPasteTimer.current) clearTimeout(pendingElementPasteTimer.current);
    };
  });
  const standardRails = [
    { id: 'design', name: 'Modelos', icon: LayoutTemplate },
    { id: 'elements', name: 'Elementos', icon: Shapes },
    { id: 'text', name: 'Texto', icon: Type },
    { id: 'forms', name: 'Formulários', icon: ClipboardList },
    { id: 'tools', name: 'Desenho', icon: Pencil },
    { id: 'uploads', name: 'Uploads', icon: Upload },
    { id: 'videos', name: 'Vídeos', icon: Clapperboard },
    { id: 'photos', name: 'Fotos', icon: Image },
    { id: 'brand', name: 'Marca', icon: Palette },
    { id: 'layers', name: 'Camadas', icon: Layers },
  ] as const;
  const rails = doc.documentContent
    ? [
        { id: 'design', name: 'Modelos', icon: LayoutTemplate },
        { id: 'elements', name: 'Índice', icon: ClipboardList },
      ] as const
    : doc.spreadsheet
    ? [
        { id: 'design', name: 'Planilha', icon: Grid2X2 },
        { id: 'elements', name: 'Gráficos', icon: Shapes },
      ] as const
    : standardRails;
  const textSelected = single?.kind === 'text';
  const applyDocumentTemplate = (template: RichDocumentTemplate) => {
    update((value) => ({ ...value, title: template.title, documentContent: { version: 1, templateId: template.id, html: template.html } }));
    window.dispatchEvent(new CustomEvent('axis:apply-document-template', { detail: template }));
    setReplaceDocumentTemplate(null);
    if (window.innerWidth <= 760) setPanel(null);
  };
  const exportCurrentProject = () => {
              if (doc.documentContent) { window.dispatchEvent(new Event('axis:document-export')); return; }
              if (!doc.spreadsheet) { setExportSelection(null); setExporting(true); return; }
              try {
                const blob = new Blob([exportSpreadsheetXlsx(doc.spreadsheet)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = `${doc.title.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 80) || 'planilha'}.xlsx`;
                anchor.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              } catch (error) { toast(error instanceof Error ? error.message : 'Não foi possível exportar o Excel.'); }

  };
  return (
    <div className={`editor${canvasEditor ? ' canvas-editor' : ''}${isSlide ? ' slide-editor' : ''}${doc.spreadsheet ? ' spreadsheet-shell' : ''}`} style={mobilePanelHeight === null ? undefined : {
      '--mobile-panel-height': `${mobilePanelHeight}px`,
    } as CSSProperties}>
      <header className="editor-header">
        <div className="editor-header-left">
          <IconButton label="Voltar ao início" onClick={() => void goHome()}>
            <ArrowLeft size={19} />
          </IconButton>
          <button
            className="editor-logo"
            onClick={() => void goHome()}
            aria-label="Axis Design início"
          >
            <Logo compact />
          </button>
          <div className="editor-header-divider" />
          <div className="file-menu-wrap">
            <button
              ref={fileMenuTrigger}
              className={`header-text-button ${fileMenu ? 'active' : ''}`}
              aria-expanded={fileMenu}
              aria-controls="editor-file-menu"
              aria-haspopup="menu"
              title="Criar, salvar e exportar o projeto"
              onClick={() => { setSelectionMenu(null); setFileMenu(!fileMenu); }}
            >
              Arquivo <ChevronDown size={13} />
            </button>
            {fileMenu && (
              <div ref={fileMenuRef} id="editor-file-menu" className="dropdown file-menu editor-file-menu" role="menu" aria-label="Menu Arquivo">
                <div className="editor-menu-context"><FileDown size={17}/><div><strong>Seu projeto</strong><small>{doc.title || 'Design sem título'}</small></div></div>
                <div className="editor-menu-section" role="group" aria-label="Criar e importar">
                  <span className="editor-menu-heading">PROJETO</span>
                  <button role="menuitem" onClick={() => void doNew()}><FilePlus2 size={16}/><span className="editor-menu-label">Criar outro design</span></button>
                  <button role="menuitem" onClick={() => void persist(current.current).then(() => { setFileMenu(false); onImport(); }).catch(() => toast('Salve o projeto atual antes de importar.'))}><Upload size={16}/><span className="editor-menu-label">Importar documento</span></button>
                  {!board && !doc.spreadsheet && <button role="menuitem" onClick={() => { setResize(true); setFileMenu(false); }}><Maximize size={16}/><span className="editor-menu-label">Redimensionar</span></button>}
                </div>
                <div className="editor-menu-section" role="group" aria-label="Salvar e baixar">
                  <span className="editor-menu-heading">SALVAR E BAIXAR</span>
                  <button role="menuitem" onClick={() => void persist(current.current).then(() => { toast('Projeto salvo.'); setFileMenu(false); }).catch(() => toast('Erro ao salvar.'))}><Save size={16}/><span className="editor-menu-label">Salvar agora</span><kbd>Ctrl S</kbd></button>
                  <button role="menuitem" onClick={() => { void exportDocument(doc, 'axis', [], 1).then(() => toast('Cópia editável exportada.')).catch(e => toast(e.message)); setFileMenu(false); }}><FileDown size={16}/><span className="editor-menu-label">Salvar cópia .axis<small>Continue editando em outro dispositivo</small></span></button>
                  <button role="menuitem" className="editor-menu-export" onClick={() => { setFileMenu(false); exportCurrentProject(); }}><Download size={16}/><span className="editor-menu-label">{doc.documentContent ? 'Exportar documento' : doc.spreadsheet ? 'Baixar planilha Excel' : 'Exportar'}<small>{doc.documentContent ? 'Word ou PDF' : doc.spreadsheet ? 'Arquivo Excel editável' : 'PNG, JPG, PDF e outros formatos'}</small></span></button>
                </div>
                <div className="editor-menu-section" role="group" aria-label="Ajuda"><button role="menuitem" onClick={() => { setHelp(true); setFileMenu(false); }}><CircleHelp size={16}/><span className="editor-menu-label">Atalhos de teclado</span><kbd>?</kbd></button></div>
              </div>
            )}
          </div>
          {!board && !doc.spreadsheet && !doc.documentContent && <button className="header-text-button resize-button" onClick={() => setResize(true)}>
            Redimensionar <Maximize size={13} />
          </button>}
          <div className="editor-header-divider" />
          {!doc.documentContent && <div className="history-controls" role="group" aria-label="Histórico de alterações">
            <button
              type="button"
              className="history-button"
              aria-label="Desfazer"
              title="Desfazer a última alteração (Ctrl+Z)"
              onClick={undo}
              disabled={!canUndo}
            >
              <Undo2 size={17} />
              <span>Desfazer</span>
            </button>
            <button
              type="button"
              className="history-button"
              aria-label="Refazer"
              title="Refazer a alteração (Ctrl+Shift+Z)"
              onClick={redo}
              disabled={!canRedo}
            >
              <Redo2 size={17} />
              <span>Refazer</span>
            </button>
          </div>}
        </div>
        <div className="editor-document-name">
          <input
            aria-label="Nome do design"
            value={doc.title}
            maxLength={200}
            onChange={(e) => update((d) => ({ ...d, title: e.target.value }))}
            onBlur={() => {
              if (!doc.title.trim()) update((d) => ({ ...d, title: 'Design sem título' }));
            }}
          />
          <span
            className={`save-status ${saveStatus}`}
            role="status"
            title={
              saveStatus === 'saved'
                ? 'Salvo na sua conta'
                : saveStatus === 'saving'
                  ? 'Salvando...'
                : saveError
            }
          >
            {saveStatus === 'saved' ? (
              <CheckCircle2 size={15} />
            ) : saveStatus === 'saving' ? (
              <LoaderCircle size={15} className="spin" />
            ) : (
              <button type="button" className="save-retry-button" aria-label="Tentar salvar novamente"
                title={saveError} onClick={retryPendingSave}><AlertCircle size={15} /></button>
            )}
          </span>
        </div>
        <div className="editor-header-right">
          <button
            aria-label="Compartilhar design"
            className="secondary share-editor-button"
            onClick={() => onShare(doc)}
          >
            <Share2 size={16} />
            <span>Compartilhar</span>
          </button>
          {!doc.spreadsheet && !doc.documentContent && <button
            aria-label={isSlide ? 'Apresentar' : 'Visualizar'}
            className="preview-button secondary"
            onClick={() => setPresenting(true)}
          >
            <Play size={15} />
            <span>{isSlide ? 'Apresentar' : 'Visualizar'}</span>
          </button>}
          <button
            aria-label={doc.documentContent ? 'Exportar documento' : doc.spreadsheet ? 'Baixar planilha Excel' : 'Exportar'}
            className="primary export-button"
            onClick={exportCurrentProject}
          >
            <Download size={17} />
            <span>{doc.documentContent ? 'Exportar' : doc.spreadsheet ? 'Baixar Excel' : 'Exportar'}</span>
          </button>
          <span className="editor-avatar" title={`@${accountName}`}>{accountName.slice(0, 2).toUpperCase()}</span>
        </div>
      </header>
      <div className={`editor-body${panel ? ' panel-open' : ''}`}>
        <nav className="editor-rail" aria-label="Ferramentas do editor">
          {rails.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              className={(id === 'tools' ? drawingToolsOpen || panel === 'tools' : panel === id) ? 'active' : ''}
              aria-label={name}
              aria-pressed={id === 'tools' ? drawingToolsOpen || panel === 'tools' : panel === id}
              aria-expanded={id === 'tools' ? drawingToolsOpen || panel === 'tools' : panel === id}
              onClick={() => {
                setPlacement(null); setDrawingTool('select');
                if (id === 'tools') { setDrawingToolsOpen(!(drawingToolsOpen || panel === 'tools')); setPanel(null); }
                else { setDrawingToolsOpen(false); setPanel(panel === id ? null : id); }
              }}
            >
              <span>
                <Icon size={22} strokeWidth={1.7} />
              </span>
              <small>{name}</small>
            </button>
          ))}
          <button className="rail-help" aria-label="Ajuda do editor" onClick={() => setHelp(true)}>
            <CircleHelp size={21} />
          </button>
        </nav>
        <div ref={panelHolder} className={`panel-holder ${panel ? '' : 'collapsed'}`}>
          {doc.documentContent ? (panel ? <aside className="editor-panel document-side-panel" aria-label={panel === 'design' ? 'Modelos de documento' : 'Índice do documento'}>
            <PanelResizeHandle panelRef={panelHolder} onResize={setMobilePanelHeight} onClose={() => setPanel(null)} />
            <div className="panel-heading">
              <h2>{panel === 'design' ? 'Modelos' : 'Índice'}</h2>
              <button type="button" className="panel-close" aria-label="Fechar painel" onClick={() => setPanel(null)}><X size={19} /></button>
            </div>
            <div className="panel-content document-side-content">
              <Suspense fallback={<div className="document-loading"><LoaderCircle className="spin" size={20} /> Abrindo modelos…</div>}>
                <DocumentSidebar
                  panel={panel === 'elements' ? 'elements' : 'design'}
                  html={doc.documentContent.html}
                  onApplyTemplate={(template: RichDocumentTemplate) => {
                    const html = doc.documentContent?.html ?? '';
                    const plain = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').trim();
                    if (plain || /<(?:img|table)\b/i.test(html)) setReplaceDocumentTemplate(template);
                    else applyDocumentTemplate(template);
                  }}
                />
              </Suspense>
            </div>
          </aside> : null) : doc.spreadsheet ? (panel ? <aside className="editor-panel spreadsheet-side-panel" aria-label={panel === 'design' ? 'Planilha' : 'Gráficos'}>
            <div className="panel-heading">
              <h2>{panel === 'design' ? 'Planilha' : 'Gráficos'}</h2>
              <button type="button" className="panel-close" aria-label="Fechar painel" onClick={() => setPanel(null)}><X size={19} /></button>
            </div>
            <div className="panel-content spreadsheet-side-content">
              {panel === 'design' ? <>
                <button className="secondary" onClick={() => document.querySelector<HTMLInputElement>('.spreadsheet-app.embedded input[accept^=".xlsx"]')?.click()}><Upload size={16} /> Importar CSV ou Excel</button>
                <SpreadsheetTemplates onChoose={(id) => { window.dispatchEvent(new CustomEvent('axis:sheet-template', { detail: id })); if (window.innerWidth <= 760) setPanel(null); }} />
              </> : <>
                <p>Compare séries, acompanhe tendências ou mostre participações. Os gráficos ficam na planilha e se atualizam com os dados.</p>
                <button className="secondary" onClick={() => { document.querySelector<HTMLButtonElement>('.spreadsheet-app.embedded .sheet-tool[title="Criar gráfico"]')?.click(); if (window.innerWidth <= 760) setPanel(null); }}><Shapes size={16} /> Criar gráfico</button>
                <div className="sheet-chart-library"><strong>Gráficos desta aba</strong>{((doc.spreadsheet.sheets.find((sheet) => sheet.id === doc.spreadsheet?.activeSheetId) ?? doc.spreadsheet.sheets[0]).charts ?? []).map((chart) => <button key={chart.id} type="button" className="secondary" aria-label={`Localizar gráfico ${chart.title}`} onClick={() => { if (window.innerWidth <= 760) setPanel(null); requestAnimationFrame(() => document.querySelector<HTMLElement>(`.sheet-chart-card[data-chart-id="${CSS.escape(chart.id)}"]`)?.querySelector<HTMLButtonElement>('button[title="Enquadrar na tela"]')?.click()); }}><Shapes size={16} /><span>{chart.title}<small>{chart.range} · {chart.type === 'bar' ? 'Colunas' : chart.type === 'line' ? 'Linhas' : 'Rosca'}</small></span></button>)}{!(doc.spreadsheet.sheets.find((sheet) => sheet.id === doc.spreadsheet?.activeSheetId) ?? doc.spreadsheet.sheets[0]).charts?.length && <p>Seus gráficos aparecerão aqui. Selecione os dados da tabela para criar o primeiro.</p>}</div>
              </>}
            </div>
          </aside> : null) : panel === 'tools' ? <SignaturePanel account={accountName} onClose={() => setPanel(null)}
            onUpload={uploadLibrary.saveUploads}
            resizeHandle={<PanelResizeHandle panelRef={panelHolder} onResize={setMobilePanelHeight} onClose={() => setPanel(null)} />}
            onInsert={preparePlacement} toast={toast} /> : <EditorPanel
            onAddFont={(face) => update((current) => ({ ...current, fonts: mergeFonts(current.fonts ?? [], [face]) }))}
            panel={panel ?? lastPanel.current}
            accountName={accountName}
            onClose={() => setPanel(null)}
            resizeHandle={<PanelResizeHandle panelRef={panelHolder} onResize={setMobilePanelHeight} onClose={() => setPanel(null)} />}
            doc={doc}
            pageIndex={index}
            selected={selected}
            onAdd={addLibraryElement}
            onAddMany={addMany}
            onApplyTemplate={(t) => (!board && page.elements.length && (t.pages?.length ?? 1) <= 1 ? setReplace(t) : applyTemplate(t))}
            onOpenTemplate={(template) => {
              void persist(current.current).then(() => onOpenTemplate(template))
                .catch(() => toast('Não foi possível salvar o projeto atual.'));
            }}
            onSelect={setSelected}
            backgroundSelected={backgroundSelected}
            onSelectBackground={selectBackground}
            onChangeElements={changeElements}
            onBackground={background}
            onImportDocument={() =>
              void persist(current.current)
                .then(onImport)
                .catch(() => toast('Não foi possível salvar o projeto atual.'))
            }
            replaceImageOpen={replacePickerOpen}
            onCloseReplaceImage={closeReplacePicker}
            onReplaceImage={(src, name) =>
              void replaceImageSource(src, name, replaceTargetId)
            }
            onPasteImage={() => void pasteImageFromClipboard()}
            uploads={uploadLibrary.uploads}
            uploadsLoading={uploadLibrary.loading}
            onSaveUploads={uploadLibrary.saveUploads}
            onRemoveUpload={uploadLibrary.removeUpload}
            toast={toast}
          />}
        </div>
        <div className={`editor-center${doc.spreadsheet ? ' spreadsheet-center' : ''}${doc.documentContent ? ' document-center' : ''}`}>
          {doc.documentContent ? <Suspense fallback={<div className="document-loading"><LoaderCircle className="spin" size={22} /> Abrindo documento…</div>}><DocumentEditor
            key={doc.id}
            doc={doc}
            account={accountName}
            onUpload={uploadLibrary.saveUploads}
            onChange={(html) => update((value) => ({ ...value, documentContent: { ...value.documentContent!, html } }), false)}
            toast={toast}
          /></Suspense> : doc.spreadsheet ? <SpreadsheetEditor
            embedded
            initial={doc}
            onSave={persist}
            onExit={() => void goHome()}
            onChange={(next) => update(() => next)}
            toast={toast}
          /> : <>
          <div ref={toolbarWheelRef} className="editor-toolbar" role="toolbar" aria-label="Ferramentas da seleção">
            {single?.locked ? (
              <>
                <Lock size={17} />
                <span className="toolbar-hint">Elemento bloqueado</span>
                <button
                  className="text-button"
                  onClick={() =>
                    changeElements(
                      page.elements.map((e) => (e.id === single.id ? { ...e, locked: false } : e)),
                    )
                  }
                >
                  <Unlock size={17} />
                  Desbloquear elemento
                </button>
              </>
            ) : single ? (
              <>
                <span className="toolbar-element-type">
                  {textSelected ? (
                    <Type size={16} />
                  ) : single.kind === 'video' ? <Clapperboard size={16} /> : single.kind === 'image' ? (
                    <Image size={16} />
                  ) : (
                    <Shapes size={16} />
                  )}
                </span>
                {textSelected && (
                  <div className="editor-selection-group" role="group" aria-label="Texto e IA">
                    <button type="button" className="ai-text-trigger" aria-label="IA para o texto selecionado" disabled={!single.text?.trim() || single.text.length > 8000} onClick={() => setAiTextTarget({documentId:doc.id,pageId:page.id,elementId:single.id,text:single.text || ''})}><Sparkles size={15}/> IA</button>
                    <button
                      className="font-picker-trigger"
                      aria-label="Fonte"
                      aria-haspopup="dialog"
                      onClick={() => setFontPicker(true)}
                    >
                      <span>{single.fontFamily ?? 'DM Sans'}</span>
                      <ChevronDown size={13} />
                    </button>
                    <NumberField
                      label="Tamanho da fonte"
                      value={single.fontSize ?? 48}
                      min={1}
                      max={1000}
                      onChange={(n) => patch({ fontSize: n })}
                      small
                    />
                    {!single.note && <button className={`text-button text-curve-button${curvePanelOpen ? ' active' : ''}`}
                      aria-expanded={curvePanelOpen} onClick={() => {
                        setCurvePanelOpen(open => !open);
                        if (!curvePanelOpen && !single.textCurve) setTextCurve(45);
                      }}><Type size={17} /> Curvar texto</button>}
                    <span className="toolbar-divider" />
                  </div>
                )}
                {single.kind !== 'image' && single.kind !== 'video' && (
                  <label className="color-button" title="Cor do elemento">
                    <span style={{ background: single.fill }} />
                    <input
                      aria-label="Cor do elemento"
                      type="color"
                      value={single.fill.startsWith('#') ? single.fill : '#000000'}
                      onChange={(e) => patch({ fill: e.target.value })}
                    />
                  </label>
                )}
                {single.note && <label className="color-button" title="Cor da nota">
                  <span style={{ background: single.note.color }} />
                  <input aria-label="Cor da nota" type="color" value={single.note.color}
                    onChange={event => patch({ note: { ...single.note!, color: event.target.value } })} />
                </label>}
                {(single.kind === 'vector' || single.kind === 'image') && <GraphicColors key={single.id} element={single} onChange={patch} onError={toast} />}
                {textSelected && (
                  <div className="editor-selection-group" role="group" aria-label="Formatação do texto">
                    <IconButton
                      label="Negrito"
                      className={(single.fontWeight ?? 400) >= 600 ? 'active' : ''}
                      onClick={() =>
                        patch({ fontWeight: (single.fontWeight ?? 400) >= 600 ? 400 : 700 })
                      }
                    >
                      <Bold size={17} />
                    </IconButton>
                    <IconButton
                      label="Itálico"
                      className={single.fontStyle === 'italic' ? 'active' : ''}
                      onClick={() =>
                        patch({ fontStyle: single.fontStyle === 'italic' ? 'normal' : 'italic' })
                      }
                    >
                      <Italic size={17} />
                    </IconButton>
                    <span className="toolbar-divider" />
                    {(
                      [
                        { align: 'left', Icon: AlignLeft, label: 'Alinhar texto à esquerda' },
                        { align: 'center', Icon: AlignCenter, label: 'Centralizar texto' },
                        { align: 'right', Icon: AlignRight, label: 'Alinhar texto à direita' },
                      ] as const
                    ).map(({ align, Icon, label }) => (
                      <IconButton
                        key={align}
                        label={label}
                        className={(single.textAlign ?? 'left') === align ? 'active' : ''}
                        onClick={() => patch({ textAlign: align })}
                      >
                        <Icon size={17} />
                      </IconButton>
                    ))}
                  </div>
                )}
                {single.kind === 'image' && (
                  <>
                    {single.imageFrame && <>
                      <select aria-label="Formato da moldura" value={single.imageFrame} onChange={event => patch({ imageFrame: event.target.value as NonNullable<DesignElement['imageFrame']> })}>
                        {imageFrames.map(frame => <option key={frame.id} value={frame.id}>{frame.name}</option>)}
                      </select>
                      <button className="text-button frame-toolbar-action" onClick={() => openReplacePicker(single.id)}>
                        <Image size={16} /> {single.src ? 'Trocar imagem' : 'Adicionar imagem'}
                      </button>
                      {single.src && <>
                        <button className="text-button frame-toolbar-action" onClick={() => setFrameCropId(single.id)}>Enquadrar imagem</button>
                        <button className="text-button frame-toolbar-action" onClick={() => patch({ src: undefined, imageSize: undefined, imageCrop: undefined })}>Esvaziar moldura</button>
                      </>}
                    </>}
                    <IconButton
                      label="Ajustar imagem"
                      disabled={!single.src}
                      onClick={() => setImageAdjustmentsOpen(true)}
                    >
                      <SlidersHorizontal size={17} />
                    </IconButton>
                    <IconButton
                      label="Remover fundo"
                      disabled={!single.src}
                      onClick={() => setBackgroundRemoverOpen(true)}
                    >
                      <Eraser size={17} />
                    </IconButton>
                    {!single.imageFrame && <IconButton
                      label="Substituir imagem"
                      onClick={() => openReplacePicker(single.id)}
                    >
                      <Upload size={17} />
                    </IconButton>}
                  </>
                )}
                {single.kind === 'video' && <>
                  <button className="text-button" onClick={() => { setPanMode(false); setPlayingVideo(playingVideo === single.id ? null : single.id); }}><Play size={16} /> {playingVideo === single.id ? 'Encerrar reprodução' : 'Reproduzir vídeo'}</button>
                  <button className="text-button" onClick={() => setPanel('videos')}><SlidersHorizontal size={16} /> Opções do vídeo</button>
                </>}
                <span className="toolbar-divider" />
                <IconButton label="Duplicar elemento" onClick={duplicate}>
                  <Copy size={17} />
                </IconButton>

              </>
            ) : items.length > 1 ? (
              <>
                <span className="selection-summary">
                  <MousePointer2 size={16} />
                  {items.length} elementos selecionados
                </span>
                {items[0].groupId && items.every((e) => e.groupId === items[0].groupId) ? (
                  <button className="text-button" onClick={ungroupSelection}>
                    <Ungroup size={16} />
                    Desagrupar
                  </button>
                ) : (
                  <button className="text-button" onClick={groupSelection}>
                    <Group size={16} />
                    Agrupar
                  </button>
                )}
                <IconButton label="Duplicar elementos" onClick={duplicate}>
                  <Copy size={17} />
                </IconButton>
                <IconButton label="Excluir elementos" onClick={remove}>
                  <Trash2 size={17} />
                </IconButton>
              </>
            ) : (
              <>
                <label className="color-button background-color" title="Cor da página">
                  <span style={{ background: page.background }} />
                  <input
                    aria-label="Cor da página"
                    type="color"
                    value={page.background}
                    onChange={(e) => background(e.target.value)}
                  />
                </label>
                <span className="toolbar-hint" aria-live="polite">{backgroundSelected ? `Fundo da página ${index + 1}` : 'Cor da página'}</span>
                <span className="toolbar-divider" />
                {backgroundSelected && <span className="toolbar-hint muted">Ctrl+V para colar nesta página</span>}
              </>
            )}
            {items.some(item => !item.locked && !item.hidden) && <div className="editor-selection-group editor-transform-group" role="group" aria-label="Transformar seleção">
              <span className="toolbar-hint">Inverter</span>
              <IconButton label="Virar horizontalmente" onClick={() => flipSelection('flipX')}
                aria-pressed={items.filter(item => !item.locked && !item.hidden).every(item => item.flipX)}
                className={single?.flipX ? 'active' : ''}>
                <FlipHorizontal size={18} />
              </IconButton>
              <IconButton label="Virar verticalmente" onClick={() => flipSelection('flipY')}
                aria-pressed={items.filter(item => !item.locked && !item.hidden).every(item => item.flipY)}
                className={single?.flipY ? 'active' : ''}>
                <FlipVertical size={18} />
              </IconButton>
            </div>}
            <div className="toolbar-right">
              <IconButton label="Selecionar fundo da página" className={backgroundSelected ? 'active' : ''}
                aria-pressed={backgroundSelected} onClick={selectBackground}><Palette size={17} /></IconButton>
              <IconButton label="Colar imagem" onClick={() => void pasteImageFromClipboard()}><ClipboardPaste size={17} /></IconButton>
              {board && <IconButton label="Mover quadro" className={panMode ? 'active' : ''} aria-pressed={panMode}
                onClick={() => { setPanMode(value => !value); setDrawingTool('select'); setPlacement(null); }}><Hand size={17} /></IconButton>}

              {items.length > 0 && (
                <button
                  className={`text-button position-button ${inspector && single && !single.locked ? 'active' : ''}`}
                  aria-label="Ajustar elemento"
                  aria-expanded={Boolean(inspector && single && !single.locked)}
                  onClick={() => setInspector(!inspector)}
                  disabled={single?.locked}
                >
                  <SlidersHorizontal size={16} />
                  <span>Ajustar</span>
                </button>
              )}
              <button ref={selectionMenuTrigger} type="button" className={`text-button editor-more-trigger ${selectionMenu ? 'active' : ''}`} aria-label="Mais ações da seleção" aria-expanded={!!selectionMenu} aria-controls="editor-selection-menu" aria-haspopup="menu" title="Mais ações da seleção" onClick={event => {
                if (selectionMenu) { setSelectionMenu(null); return; }
                const bounds = event.currentTarget.getBoundingClientRect();
                setFileMenu(false);
                setSelectionMenu({ top: Math.min(bounds.bottom + 8, window.innerHeight - 330), left: Math.max(12, Math.min(bounds.right - 264, window.innerWidth - 276)) });
              }}><MoreHorizontal size={18}/><span>Mais</span></button>
            </div>
          </div>
          {curvePanelOpen && single?.kind === 'text' && !single.note && !single.locked && (
            <div className="text-curve-controls" role="region" aria-label="Curvar texto">
              <div className="text-curve-presets" role="group" aria-label="Direção da curva">
                <button className="text-button" aria-pressed={(single.textCurve ?? 0) > 0} onClick={() => setTextCurve(Math.abs(single.textCurve || 45))}>Arco para cima</button>
                <button className="text-button" aria-pressed={(single.textCurve ?? 0) < 0} onClick={() => setTextCurve(-Math.abs(single.textCurve || 45))}>Arco para baixo</button>
                <button className="text-button" aria-pressed={!single.textCurve} onClick={() => setTextCurve(0)}>Reto</button>
              </div>
              <label className="text-curve-range">Curvatura
                <RangeInput aria-label="Curvatura do texto" min={-100} max={100} step={1} value={single.textCurve ?? 0}
                  onPointerDown={() => { checkpoint(); changing.current = true; }}
                  onPointerUp={() => { changing.current = false; }} onPointerCancel={() => { changing.current = false; }}
                  onBlur={() => { changing.current = false; }}
                  onChange={event => setTextCurve(Number(event.target.value), !changing.current)} />
                <output>{single.textCurve ?? 0}</output>
              </label>
              <IconButton label="Fechar curva do texto" onClick={() => setCurvePanelOpen(false)}><X size={17} /></IconButton>
            </div>
          )}
          <div className="stage-with-inspector">
            <CanvasStage
              doc={doc}
              pageIndex={index}
              selected={selected}
              onSelect={setSelected}
              backgroundSelected={backgroundSelected}
              onSelectBackground={selectBackground}
              onChangeElements={changeElements}
              onCheckpoint={checkpoint}
              onCopyElements={copyElements}
              onPasteImage={() => void pasteImageFromClipboard()}
              onTemplateDrop={id => {
                const dropped=takeDraggedTemplate(id);
                if(!dropped)return;
                if(dropped.openSeparately){void persist(current.current).then(()=>onOpenTemplate(dropped.template)).catch(()=>toast('Não foi possível salvar o projeto atual.'));return;}
                const t=dropped.template;
                if(!board && page.elements.length && (t.pages?.length ?? 1)<=1)setReplace(t);
                else applyTemplate(t);
              }}
              onImageDrop={(source,position) => {
                if(source instanceof File){void importPastedImage(source,null,position);return;}
                const image=new window.Image();
                image.onload=()=>{
                  const scale=Math.min(doc.width*.72/image.naturalWidth,doc.height*.72/image.naturalHeight,1);
                  const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
                  if(!width || !height)return;
                  addMany([element('image',{src:source.src,name:source.name,width,height,
                    x:board?position.x-width/2:Math.max(0,Math.min(doc.width-width,position.x-width/2)),
                    y:board?position.y-height/2:Math.max(0,Math.min(doc.height-height,position.y-height/2)),
                  })],true);
                };
                image.onerror=()=>toast('Não foi possível abrir a imagem arrastada.');image.src=source.src;
              }}
              onFrameImage={(id, source) => {
                if (source instanceof File) void importPastedImage(source, id);
                else void replaceImageSource(source.src, source.name, id, 'Imagem encaixada na moldura.');
              }}
              onEditFrame={id => {
                const frame = page.elements.find(item => item.id === id);
                if (frame?.src) setFrameCropId(id);
                else openReplacePicker(id);
              }}
              onDuplicateElements={duplicateElements}
              onDeleteElements={deleteElements}
              zoom={zoom}
              onFitZoom={setZoom}
              showGrid={showGrid}
              printGuides={printGuides}
              drawingTool={drawingTool}
              drawColor={drawColor}
              drawWidth={drawWidth}
              onDrawElement={asset => addMany([asset], true, false)}
              onDrawingComplete={(cancelled) => { if (cancelled) setDrawingTool('select'); }}
              placement={placement}
              onPlaceElement={(asset) => { addMany([asset], true); setPlacement(null); }}
              onCancelPlacement={() => setPlacement(null)}
              toolbar={drawingToolsOpen && <DrawingToolbar tool={drawingTool} color={drawColor} width={drawWidth}
                placement={placement} onTool={tool => { setSelected([]); setPanMode(false); setDrawingTool(tool); setPlacement(null); setPanel(null); }}
                onColor={setDrawColor} onWidth={setDrawWidth}
                onNote={color => preparePlacement(createNote(color, accountName, doc.width))}
                onText={() => { setDrawingTool('select'); setPlacement(null); addKind('text'); }}
                onSignature={() => { setDrawingTool('select'); setPlacement(null); setPanel('tools'); }}
                onTable={() => { setDrawingTool('select'); setPlacement(null); addMany(createDrawingTable(doc.width, doc.height)); }}
                onClose={() => { setDrawingToolsOpen(false); setPlacement(null); setDrawingTool('select'); if (panel === 'tools') setPanel(null); }} />}
              preview={false}
              playingVideoId={presenting ? null : playingVideo}
              onPlayVideo={id => { setPanMode(false); setPlayingVideo(id); }}
              onStopVideo={() => setPlayingVideo(null)}
              panMode={panMode}
              fitRequest={fitRequest}
              onViewCenter={center => { viewCenter.current = center; }}
              onExportSelection={ids => { setExportSelection(ids); setExporting(true); }}
            />
            {inspector && single && !single.locked && (
              <aside className="properties-panel">
                <div className="properties-heading">
                  <h3>Ajustar elemento</h3>
                  <IconButton label="Fechar ajustes" onClick={() => setInspector(false)}>
                    <X size={16} />
                  </IconButton>
                </div>
                <label className="field-label">
                  Nome
                  <input
                    className="text-input"
                    value={single.name}
                    onChange={(e) => patch({ name: e.target.value })}
                  />
                </label>
                {single.kind === 'text' && (
                  <label className="field-label">
                    Conteúdo
                    <textarea
                      className="text-input content-textarea"
                      aria-label="Conteúdo do texto"
                      value={single.text ?? ''}
                      onChange={(e) => patch({ text: e.target.value })}
                    />
                  </label>
                )}
                {doc.printFormat === 'a4' && <>
                  <h4>Medidas na folha A4 (cm)</h4>
                  <p style={{fontSize: 12, lineHeight: 1.5}}>Folha de 21 × 29,7 cm. As medidas independem do zoom. Para imprimir, exporte em PDF e escolha tamanho real (100%).</p>
                  <div className="properties-grid">
                    <NumberField label="X (cm)" value={single.x / doc.width * 21} min={-320} max={320} step={0.01} onChange={n => patch({x: n / 21 * doc.width})}/>
                    <NumberField label="Y (cm)" value={single.y / doc.height * 29.7} min={-320} max={320} step={0.01} onChange={n => patch({y: n / 29.7 * doc.height})}/>
                    <NumberField label="Largura (cm)" value={single.width / doc.width * 21} min={0.01} max={320} step={0.01} onChange={n => patch({width: n / 21 * doc.width})}/>
                    <NumberField label="Altura (cm)" value={single.height / doc.height * 29.7} min={0.01} max={320} step={0.01} onChange={n => patch({height: n / 29.7 * doc.height})}/>
                  </div>
                  <p style={{fontSize: 12}}>Em imagens, as medidas correspondem à caixa do elemento; áreas transparentes também contam.</p>
                  {single.kind === 'image' && single.src && <PrintImageQuality src={single.src} widthCm={single.width / doc.width * 21} heightCm={single.height / doc.height * 29.7} cropped={!!single.imageFrame || !!single.imageCrop} />}
                </>}
                <h4>Posição e tamanho</h4>
                <div className="properties-grid">
                  <NumberField
                    label="X"
                    value={single.x}
                    min={board ? -WHITEBOARD_RADIUS : -32000}
                    max={board ? WHITEBOARD_RADIUS : 32000}
                    onChange={(n) => patch({ x: n })}
                  />
                  <NumberField
                    label="Y"
                    value={single.y}
                    min={board ? -WHITEBOARD_RADIUS : -32000}
                    max={board ? WHITEBOARD_RADIUS : 32000}
                    onChange={(n) => patch({ y: n })}
                  />
                  <NumberField
                    label="Largura"
                    value={single.width}
                    min={1}
                    max={32000}
                    onChange={(n) => patch({ width: n })}
                  />
                  <NumberField
                    label="Altura"
                    value={single.height}
                    min={1}
                    max={32000}
                    onChange={(n) => patch({ height: n })}
                  />
                </div>
                <NumberField
                  label="Rotação (°)"
                  value={single.rotation}
                  min={-360}
                  max={360}
                  onChange={(n) => patch({ rotation: n })}
                />
                <label className="field-label">
                  Inclinação horizontal <span>{Math.round(single.skewX ?? 0)}°</span>
                  <RangeInput
                    aria-label="Inclinação horizontal"
                    min={-45}
                    max={45}
                    step={1}
                    value={single.skewX ?? 0}
                    onPointerDown={() => { checkpoint(); changing.current = true; }}
                    onPointerUp={() => { changing.current = false; }}
                    onPointerCancel={() => { changing.current = false; }}
                    onBlur={() => { changing.current = false; }}
                    onChange={(event) => patch({ skewX: Number(event.target.value) }, !changing.current)}
                  />
                </label>
                <label className="field-label">
                  Inclinação vertical <span>{Math.round(single.skewY ?? 0)}°</span>
                  <RangeInput
                    aria-label="Inclinação vertical"
                    min={-45}
                    max={45}
                    step={1}
                    value={single.skewY ?? 0}
                    onPointerDown={() => { checkpoint(); changing.current = true; }}
                    onPointerUp={() => { changing.current = false; }}
                    onPointerCancel={() => { changing.current = false; }}
                    onBlur={() => { changing.current = false; }}
                    onChange={(event) => patch({ skewY: Number(event.target.value) }, !changing.current)}
                  />
                </label>
                <label className="field-label">
                  Opacidade <span>{Math.round(single.opacity * 100)}%</span>
                  <RangeInput
                    aria-label="Opacidade"
                    min={0}
                    max={100}
                    value={Math.round(single.opacity * 100)}
                    onPointerDown={() => {
                      checkpoint();
                      changing.current = true;
                    }}
                    onPointerUp={() => {
                      changing.current = false;
                    }}
                    onChange={(e) =>
                      patch({ opacity: Number(e.target.value) / 100 }, !changing.current)
                    }
                  />
                </label>
                {['rect', 'image', 'video'].includes(single.kind) && !single.imageFrame && (
                  <>
                    <button
                      type="button"
                      className={`corner-rounding-toggle ${roundingEnabled ? 'active' : ''}`}
                      aria-pressed={roundingEnabled}
                      onClick={() => patch({ cornerRoundingEnabled: !roundingEnabled })}
                    >
                      <span>Arredondar cantos</span>
                      <span className="corner-rounding-switch"><span>{roundingEnabled ? 'Ligado' : 'Desligado'}</span><i /></span>
                    </button>
                    {roundingEnabled && <>
                      <label className="field-label">
                        Arredondamento geral <span>{Math.round((averageRadius / radiusMaximum) * 100)}%</span>
                        <RangeInput
                          aria-label="Arredondamento geral dos cantos"
                          min={0}
                          max={100}
                          value={Math.min(100, Math.round((averageRadius / radiusMaximum) * 100))}
                          onPointerDown={() => { checkpoint(); changing.current = true; }}
                          onPointerUp={() => { changing.current = false; }}
                          onPointerCancel={() => { changing.current = false; }}
                          onBlur={() => { changing.current = false; }}
                          onChange={(event) => patch({
                            radius: radiusMaximum * (Number(event.target.value) / 100),
                            cornerRadii: undefined,
                            cornerRoundingEnabled: true,
                          }, !changing.current)}
                        />
                      </label>
                      <p className="field-hint">Arraste as bolinhas roxas para ajustar cada canto individualmente.</p>
                    </>}
                  </>
                )}
                {textSelected && (
                  <>
                    <NumberField
                      label="Entrelinhas"
                      value={single.lineHeight ?? 1.2}
                      min={0.5}
                      max={3}
                      step={0.1}
                      onChange={(n) => patch({ lineHeight: n })}
                    />
                    <NumberField
                      label="Entre letras"
                      value={single.letterSpacing ?? 0}
                      min={-20}
                      max={50}
                      step={1}
                      onChange={(n) => patch({ letterSpacing: n })}
                    />
                  </>
                )}
                <h4>Organização</h4>
                <div className="layer-order-buttons">
                  <button className="secondary" onClick={() => reorder('up')}>
                    <MoveUp size={15} />
                    Avançar
                  </button>
                  <button className="secondary" onClick={() => reorder('down')}>
                    <MoveDown size={15} />
                    Recuar
                  </button>
                  <button className="secondary" onClick={() => reorder('front')}>
                    <ArrowUpToLine size={15} />
                    Para frente
                  </button>
                  <button className="secondary" onClick={() => reorder('back')}>
                    <ArrowDownToLine size={15} />
                    Para trás
                  </button>
                </div>
                {board ? <><h4>Alinhar à área visível</h4><div className="align-to-page">
                  <IconButton label="Centralizar horizontalmente no quadro" onClick={() => patch({ x: viewCenter.current.x - single.width / 2 })}><AlignCenter size={17} /></IconButton>
                  <IconButton label="Centralizar verticalmente no quadro" onClick={() => patch({ y: viewCenter.current.y - single.height / 2 })}><RectangleHorizontal size={17} /></IconButton>
                </div></> : <><h4>Alinhar à página</h4>
                <div className="align-to-page">
                  <IconButton label="Alinhar à esquerda da página" onClick={() => patch({ x: 0 })}>
                    <AlignLeft size={17} />
                  </IconButton>
                  <IconButton
                    label="Centralizar na página"
                    onClick={() => patch({ x: (doc.width - single.width) / 2 })}
                  >
                    <AlignCenter size={17} />
                  </IconButton>
                  <IconButton
                    label="Alinhar à direita da página"
                    onClick={() => patch({ x: doc.width - single.width })}
                  >
                    <AlignRight size={17} />
                  </IconButton>
                  <IconButton
                    label="Centralizar verticalmente"
                    onClick={() => patch({ y: (doc.height - single.height) / 2 })}
                  >
                    <RectangleHorizontal size={17} />
                  </IconButton>
                </div></>}
              </aside>
            )}
          </div>
          {showPages && <PageStrip doc={viewDoc} activeId={page.id} onSelect={id => {
            setSelectedPageId(id); setSelectedElements([]); setBackgroundPageId(id);
          }} onReorder={reorderPage} onAdd={newPage} onCopy={copyPage} onDelete={() => setDeletePage(true)} />}
          <footer className="editor-footer">
            <div className="page-footer-label">
              <Layers size={15} />
              <span>
                Página {index + 1} de {doc.pages.length}
              </span>
              <span className="footer-dimensions">
                {doc.printFormat === 'a4' ? 'A4 · 21 × 29,7 cm · Impressão' : board ? 'Quadro · Espaço + arrastar para navegar' : `${doc.width} × ${doc.height} px`}
              </span>
              {doc.printFormat === 'a4' && <button type="button" className="text-button" aria-label="Guias de impressão" onClick={() => setPrintGuidesOpen(true)}><Grid2X2 size={15} /> Guias de impressão</button>}
              <button type="button" className="text-button page-strip-toggle" aria-pressed={showPages}
                onClick={() => setPagesVisible(!showPages)}>
                <LayoutTemplate size={15} /> Páginas
              </button>
            </div>
            <div className="editor-zoom">
              <IconButton
                label="Diminuir zoom"
                onClick={() => setZoom((z) => Math.max(board ? 0.01 : 0.05, z / 1.2))}
              >
                <Minus size={15} />
              </IconButton>
              <RangeInput
                aria-label="Zoom"
                min={board ? 1 : 5}
                max={board ? 300 : 200}
                value={Math.round(zoom * 100)}
                onChange={(e) => setZoom(Number(e.target.value) / 100)}
              />
              <IconButton
                label="Aumentar zoom"
                onClick={() => setZoom((z) => Math.min(board ? 3 : 2, z * 1.2))}
              >
                <Plus size={15} />
              </IconButton>
              <span>{Math.round(zoom * 100)}%</span>
              <IconButton
                label="Ajustar à tela"
                onClick={() => setFitRequest(value => value + 1)}
              >
                <Maximize size={16} />
              </IconButton>
            </div>
          </footer>
          </>}
        </div>
      </div>
      {aiTextTarget && <AiTextDialog key={`${aiTextTarget.pageId}:${aiTextTarget.elementId}`} text={aiTextTarget.text} onClose={() => setAiTextTarget(null)} onApply={text => {
        update(d => {
          const targetPage=d.pages.find(p=>p.id===aiTextTarget.pageId);
          const target=targetPage?.elements.find(e=>e.id===aiTextTarget.elementId);
          if(d.id!==aiTextTarget.documentId || !target || target.kind!=='text' || target.locked || target.text!==aiTextTarget.text)
            throw new Error('O texto original foi alterado. Feche esta janela e selecione o texto novamente.');
          return {...d,pages:d.pages.map(p=>p.id===targetPage!.id?{...p,elements:p.elements.map(e=>e.id===target.id?fitTextElement({...e,text,textWidth:undefined}):e)}:p)};
        });
        toast('Texto atualizado. Você pode desfazer a alteração.');
      }}/>}
      {selectionMenu && <div ref={selectionMenuRef} id="editor-selection-menu" className="dropdown editor-selection-menu" style={{top:Math.max(12, selectionMenu.top),left:selectionMenu.left}} role="menu" aria-label="Mais ações da seleção">
        {single && <div className="editor-menu-section" role="group" aria-label="Elemento"><span className="editor-menu-heading">ELEMENTO</span>
          <button role="menuitem" onClick={() => { changeElements(page.elements.map(element => element.id === single.id ? {...element,locked:!element.locked} : element)); setSelectionMenu(null); }}><Lock size={16}/><span className="editor-menu-label">{single.locked ? 'Desbloquear elemento' : 'Bloquear elemento'}</span></button>
          <button role="menuitem" className="editor-menu-danger" disabled={single.locked} onClick={() => { remove(); setSelectionMenu(null); }}><Trash2 size={16}/><span className="editor-menu-label">Excluir elemento</span><kbd>Del</kbd></button>
        </div>}
        <div className="editor-menu-section" role="group" aria-label="Página e exportação"><span className="editor-menu-heading">PÁGINA E EXPORTAÇÃO</span>
          <button role="menuitemcheckbox" aria-checked={showGrid} onClick={() => { setShowGrid(!showGrid); setSelectionMenu(null); }}><Grid2X2 size={16}/><span className="editor-menu-label">Mostrar grade</span>{showGrid && <CheckCircle2 size={14}/>}</button>
          {selected.length > 0 && <button role="menuitem" onClick={() => { setExportSelection([...selected]); setExporting(true); setSelectionMenu(null); }}><Download size={16}/><span className="editor-menu-label">Exportar seleção</span></button>}
        </div>
      </div>}
      {fontPicker && single && (
        <FontPicker
          value={single.fontFamily ?? 'DM Sans'}
          weight={single.fontWeight ?? 400}
          style={single.fontStyle ?? 'normal'}
          embedded={doc.fonts}
          sampleText={single.text}
          onClose={() => setFontPicker(false)}
          onChoose={(family, face) => {
            update((d) => ({
              ...d,
              ...(face ? { fonts: mergeFonts(d.fonts ?? [], [face]) } : {}),
              pages: d.pages.map((p, i) =>
                i === index
                  ? {
                      ...p,
                      elements: p.elements.map((e) =>
                        selected.includes(e.id) && !e.locked ? { ...e, fontFamily: family } : e,
                      ),
                    }
                  : p,
              ),
            }));
          }}
        />
      )}
      {backgroundRemoverOpen && single?.kind === 'image' && (
        <BackgroundRemover
          src={single.src ?? ''}
          onClose={() => setBackgroundRemoverOpen(false)}
          onApply={async (src) => {
            const name = `${single.name.replace(/ sem fundo$/i, '') || 'Imagem'} sem fundo`;
            const applied = await replaceImageSource(src, name, single.id, 'Fundo removido. Você pode desfazer a alteração.');
            if (applied) setBackgroundRemoverOpen(false);
            return applied;
          }}
        />
      )}
      {imageAdjustmentsOpen && single?.kind === 'image' && (
        <ImageAdjustmentsDialog
          image={single}
          onClose={() => setImageAdjustmentsOpen(false)}
          onChange={(imageAdjustments, commit) => patch({ imageAdjustments }, commit)}
          onCheckpoint={checkpoint}
        />
      )}
      {frameCropId && page.elements.some(item => item.id === frameCropId && item.imageFrame && item.src && !item.locked) && (
        <FrameCropDialog element={page.elements.find(item => item.id === frameCropId)!} onClose={() => setFrameCropId(null)}
          onApply={imageCrop => {
            changeElements(page.elements.map(item => item.id === frameCropId ? { ...item, imageCrop } : item));
            setFrameCropId(null);
          }} />
      )}
      {exporting && (
        <ExportDialog
          doc={doc}
          pageIndex={index}
          selectedIds={exportSelection ?? selected}
          initialSelection={Boolean(exportSelection)}
          onClose={() => setExporting(false)}
          toast={toast}
        />
      )}
      {printGuidesOpen && doc.printFormat === 'a4' && <PrintGuidesDialog settings={printGuides} onChange={setPrintGuides} onClose={() => setPrintGuidesOpen(false)} />}
      {resize && (
        <ResizeDialog
          doc={doc}
          onClose={() => setResize(false)}
          onCreateCopy={async (width, height, formatName, printFormat) => {
            const copy = createAdaptedCopy(doc, width, height, formatName, printFormat);
            await onCreateCopy(copy);
            toast(`Cópia adaptada para ${formatName} salva em Meus projetos.`);
          }}
          toast={toast}
          onResize={(w, h, scale) => {
            const sx = w / doc.width,
              sy = h / doc.height;
            update((d) => ({
              ...d,
              printFormat: w / h === 2100 / 2970 ? d.printFormat : undefined,
              width: w,
              height: h,
              pages: scale
                ? d.pages.map((p) => ({
                    ...p,
                    elements: p.elements.map((e) => ({
                      ...e,
                      x: e.x * sx,
                      y: e.y * sy,
                      width: Math.max(1, e.width * sx),
                      height: Math.max(1, e.height * sy),
                      fontSize: e.fontSize ? Math.max(1, e.fontSize * Math.min(sx, sy)) : undefined,
                      radius: e.radius ? e.radius * Math.min(sx, sy) : undefined,
                      cornerRadii: e.cornerRadii ? {
                        topLeft: e.cornerRadii.topLeft * Math.min(sx, sy),
                        topRight: e.cornerRadii.topRight * Math.min(sx, sy),
                        bottomRight: e.cornerRadii.bottomRight * Math.min(sx, sy),
                        bottomLeft: e.cornerRadii.bottomLeft * Math.min(sx, sy),
                      } : undefined,
                      strokeWidth:
                        e.strokeWidth != null ? e.strokeWidth * Math.min(sx, sy) : undefined,
                      letterSpacing:
                        e.letterSpacing != null ? e.letterSpacing * Math.min(sx, sy) : undefined,
                    })),
                  }))
                : d.pages,
            }));
            setResize(false);
            toast('Design redimensionado.');
          }}
        />
      )}
      {replace && (
        <Modal
          title="Usar este modelo na página?"
          subtitle="Os elementos atuais serão substituídos. Você pode desfazer essa alteração a qualquer momento."
          onClose={() => setReplace(null)}
        >
          <div className="modal-footer">
            <button className="secondary" onClick={() => setReplace(null)}>
              Cancelar
            </button>
            <button className="primary" onClick={() => applyTemplate(replace)}>
              Aplicar modelo
            </button>
          </div>
        </Modal>
      )}
      {replaceDocumentTemplate && (
        <Modal
          title="Substituir o documento atual?"
          subtitle={`O modelo “${replaceDocumentTemplate.title}” vai substituir o texto atual. Você poderá desfazer essa alteração.`}
          onClose={() => setReplaceDocumentTemplate(null)}
        >
          <div className="modal-footer">
            <button className="secondary" onClick={() => setReplaceDocumentTemplate(null)}>Cancelar</button>
            <button className="primary" onClick={() => applyDocumentTemplate(replaceDocumentTemplate)}>Usar modelo</button>
          </div>
        </Modal>
      )}
      {deletePage && (
        <Modal
          title={`Excluir a página ${index + 1}?`}
          subtitle="Você pode recuperar a página usando Desfazer."
          onClose={() => setDeletePage(false)}
        >
          <div className="modal-footer">
            <button className="secondary" onClick={() => setDeletePage(false)}>
              Cancelar
            </button>
            <button
              className="danger-button"
              onClick={() => {
                update((d) => ({ ...d, pages: d.pages.filter((_, i) => i !== index) }));
                setPageIndex(Math.max(0, index - 1));
                setSelected([]);
                setDeletePage(false);
              }}
            >
              Excluir página
            </button>
          </div>
        </Modal>
      )}
      {help && (
        <Modal title="Mais espaço para criar, menos cliques" onClose={() => setHelp(false)}>
          <div className="shortcut-grid">
            <span>Adicionar texto / retângulo</span>
            <kbd>T / R</kbd>
            <span>Adicionar círculo / linha</span>
            <kbd>C / L</kbd>
            <span>Editar texto</span>
            <kbd>Duplo clique</kbd>
            <span>Selecionar vários</span>
            <kbd>Shift + clique</kbd>
            <span>Desfazer / refazer</span>
            <kbd>Ctrl Z / Ctrl Shift Z</kbd>
            <span>Duplicar / selecionar tudo</span>
            <kbd>Ctrl D / Ctrl A</kbd>
            <span>Copiar / colar no editor</span>
            <kbd>Ctrl C / Ctrl V</kbd>
            <span>Mover / mover 10 px</span>
            <kbd>Setas / Shift + setas</kbd>
            <span>Salvar agora</span>
            <kbd>Ctrl S</kbd>
            <span>Excluir / limpar seleção</span>
            <kbd>Delete / Esc</kbd>
          </div>
          <p className="help-note">
            Seus projetos são salvos neste navegador. Para guardar uma cópia editável, escolha
            Arquivo → Salvar cópia .axis.
          </p>
        </Modal>
      )}
      {presenting && <PresentationView doc={doc} index={index} onPageChange={setPageIndex} onClose={() => setPresenting(false)} />}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  small = false,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step?: number;
  small?: boolean;
}) {
  const [draft, setDraft] = useState(String(Math.round(value * 100) / 100));
  useEffect(() => setDraft(String(Math.round(value * 100) / 100)), [value]);
  const commit = () => {
    const n = Number(draft);
    if (draft !== '' && Number.isFinite(n)) {
      const next = Math.max(min, Math.min(max, n));
      if (next !== value) onChange(next);
      else setDraft(String(Math.round(value * 100) / 100));
    } else setDraft(String(Math.round(value * 100) / 100));
  };
  return (
    <label className={small ? 'small-number-field' : 'field-label'}>
      {!small && label}
      <input
        aria-label={label}
        className={small ? 'small-number-input' : 'text-input'}
        type="number"
        step={step}
        min={min}
        max={max}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </label>
  );
}

function ExportDialog({
  doc,
  pageIndex,
  selectedIds,
  initialSelection,
  onClose,
  toast,
}: {
  doc: DesignDocument;
  pageIndex: number;
  selectedIds: string[];
  initialSelection: boolean;
  onClose: () => void;
  toast: (s: string) => void;
}) {
  const [format, setFormat] = useState<ExportFormat>(doc.printFormat === 'a4' ? 'pdf' : 'png');
  const [scope, setScope] = useState(initialSelection ? 'selection' : 'content');
  const exportingSelection = scope === 'selection' && format !== 'axis';
  const output = useMemo(() => whiteboardView(doc, exportingSelection ? { pageIndex, ids: selectedIds } : undefined), [doc, exportingSelection, pageIndex, selectedIds]);
  const outputPageIndex = exportingSelection ? 0 : pageIndex;
  const [scale, setScale] = useState(doc.printFormat === 'a4' ? a4Scale(300, doc.width) : doc.width * doc.height > 32000000 ? 0.5 : 1);
  const printOutput = output.printFormat === 'a4';
  const resolutionLimit = Math.max(Math.sqrt(output.width * output.height / (printOutput ? format === 'pdf' ? A4_PDF_LIMIT : A4_RASTER_LIMIT : 32000000)), output.width / 32767, output.height / 32767);
  const safeScale = Math.min(1, 1 / 2 ** Math.max(0, Math.ceil(Math.log2(resolutionLimit))));
  useEffect(() => { if (resolutionLimit * scale > 1) setScale(safeScale); }, [resolutionLimit, scale, safeScale]);
  useEffect(() => {
    if (printOutput && !PRINT_DPI.some(dpi => Math.abs(scale - a4Scale(dpi, output.width)) < 0.000001))
      setScale(a4Scale(300, output.width));
  }, [printOutput, output.width, scale]);
  const [all, setAll] = useState(false);
  const [transparent, setTransparent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const download = async () => {
    setBusy(true);
    setError('');
    try {
      await exportDocument(
        format === 'axis' ? doc : output,
        format,
        exportingSelection ? [0] : all ? doc.pages.map((_, i) => i) : [pageIndex],
        scale,
        transparent,
      );
      toast('Arquivo pronto. Sua ideia vai ganhar o mundo!');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível exportar.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Pronto para ganhar o mundo?"
      subtitle={doc.mode === 'whiteboard' ? 'Exporte suas ideias, sem a grade do quadro.' : 'Escolha como levar seu design com você.'}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="export-summary">
        <div>
          <Scene page={output.pages[outputPageIndex]} width={output.width} height={output.height} />
        </div>
        <span>
          <strong>{doc.title}</strong>
          <small>
            {output.width} × {output.height} px · {exportingSelection ? 'seleção' : doc.mode === 'whiteboard' ? 'conteúdo do quadro' : `${doc.pages.length} ${doc.pages.length === 1 ? 'página' : 'páginas'}`}
          </small>
        </span>
      </div>
      <label className="field-label">
        Formato do arquivo
        <select
          aria-label="Formato do arquivo"
          className="text-input"
          value={format}
          onChange={(e) => {
            setFormat(e.target.value as ExportFormat);
            setError('');
          }}
        >
          <option value="png">PNG — imagem em alta qualidade</option>
          <option value="jpg">JPG — arquivo leve para compartilhar</option>
          <option value="jxl">JPEG XL — imagem em formato .jxl</option>
          <option value="svg">SVG — vetor para edição e ampliação</option>
          <option value="pdf">PDF — documento com múltiplas páginas</option>
          <option value="axis">AXIS — projeto editável com imagens incluídas</option>
        </select>
      </label>
      {doc.printFormat === 'a4' && format === 'jxl' && <p className="field-hint">JPEG XL mantém a resolução em pixels. Confira o tamanho em centímetros ao imprimir pelo programa que abrir o arquivo; para preservar o tamanho da folha automaticamente, prefira PDF.</p>}
      {doc.printFormat === 'a4' && format === 'pdf' && !exportingSelection && <p>PDF A4 · 21 × 29,7 cm. Imprima em tamanho real (100%), sem ajustar à página.</p>}
      {format !== 'axis' && (doc.mode === 'whiteboard' || selectedIds.length > 0) && <div className="export-pages">
        <span className="field-label">Área de exportação</span>
        <label><input type="radio" name="export-area" checked={scope === 'content'} onChange={() => setScope('content')} />{doc.mode === 'whiteboard' ? 'Todo o conteúdo do quadro' : 'Página inteira'}</label>
        <label><input type="radio" name="export-area" checked={scope === 'selection'} disabled={!selectedIds.length} onChange={() => setScope('selection')} />Somente a seleção <small>({selectedIds.length} elementos)</small></label>
      </div>}
      {['png', 'jpg', 'jxl', 'pdf'].includes(format) && (
        <label className="field-label">
          Resolução
          <select
            aria-label="Resolução"
            className="text-input"
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
          >
            {[...new Set(printOutput ? PRINT_DPI.map(dpi => a4Scale(dpi, output.width)) : [safeScale, scale, 0.25, 0.5, 1, 2, 3])].sort((a, b) => a - b).map((value) => (
              <option
                key={value}
                value={value}
                disabled={resolutionLimit * value > 1}
              >
                {printOutput ? `${Math.round(value * output.width / (210 / 25.4))} dpi${Math.abs(value - a4Scale(300, output.width)) < 0.0001 ? ' · Recomendada' : Math.abs(value - a4Scale(1200, output.width)) < 0.0001 ? ' · Máxima (PDF)' : Math.abs(value - a4Scale(600, output.width)) < 0.0001 ? ' · Alta' : ' · Rascunho'}` : `${value}×`} — {Math.round(output.width * value)} × {Math.round(output.height * value)} px
                {resolutionLimit * value > 1 ? printOutput && value > a4Scale(600, output.width) ? ' (disponível em PDF)' : ' (acima do limite)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      {printOutput && ['png', 'jpg', 'jxl', 'pdf'].includes(format) && <p className="field-hint">300 dpi é uma boa opção para fotos e impressão. 600 e 1200 dpi geram arquivos maiores e favorecem detalhes finos; não recuperam detalhes de uma foto pequena. 1200 dpi está disponível em PDF. Na impressora, selecione o papel fotográfico compatível e a qualidade Alta ou Melhor.</p>}
      {format !== 'axis' && !exportingSelection && doc.pages.length > 1 && (
        <div className="export-pages">
          <span className="field-label">Páginas</span>
          <label>
            <input type="radio" name="pages" checked={!all} onChange={() => setAll(false)} />
            Página atual <small>({pageIndex + 1})</small>
          </label>
          <label>
            <input type="radio" name="pages" checked={all} onChange={() => setAll(true)} />
            Todas as páginas <small>({doc.pages.length})</small>
          </label>
        </div>
      )}
      {(format === 'png' || format === 'jxl' || format === 'svg') && (
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={transparent}
            onChange={(e) => setTransparent(e.target.checked)}
          />
          Fundo transparente
        </label>
      )}
      {all && ['png', 'jpg', 'jxl', 'svg'].includes(format) && (
        <p className="field-hint">
          Cada página será baixada como um arquivo separado. Seu navegador pode pedir para permitir
          vários downloads.
        </p>
      )}
      {format === 'axis' && (
        <p className="export-info">
          <CheckCircle2 size={17} />
          Uma cópia completa e editável, com todas as páginas, imagens e vídeos enviados. Importe em qualquer
          navegador com Axis Design.
        </p>
      )}
      {format !== 'axis' && doc.pages.some(page => page.elements.some(element => element.kind === 'video' && !element.hidden)) && <p className="field-hint">Neste formato, os vídeos aparecem como capas estáticas. Use .axis para manter a reprodução ou apresente o design pelo sistema.</p>}
      {error && (
        <p role="alert" className="error-message">
          <AlertCircle size={16} />
          {error}
        </p>
      )}
      <div className="modal-footer">
        <span className="export-local-note">
          <HardDriveIcon />
          Exportação no seu dispositivo
        </span>
        <button className="primary" onClick={() => void download()} disabled={busy}>
          {busy ? <LoaderCircle size={17} className="spin" /> : <Download size={17} />}{' '}
          {busy ? 'Preparando...' : 'Baixar arquivo'}
        </button>
      </div>
    </Modal>
  );
}
function HardDriveIcon() {
  return <Cloud size={14} />;
}
function ImageAdjustmentsDialog({
  image,
  onClose,
  onChange,
  onCheckpoint,
}: {
  image: DesignElement;
  onClose: () => void;
  onChange: (adjustments: ImageAdjustments | undefined, commit: boolean) => void;
  onCheckpoint: () => void;
}) {
  const changing = useRef(false);
  const adjustments = image.imageAdjustments ?? defaultImageAdjustments;
  const controls: { key: keyof ImageAdjustments; label: string; min: number; max: number; unit: string }[] = [
    { key: 'brightness', label: 'Brilho', min: 0, max: 200, unit: '%' },
    { key: 'contrast', label: 'Contraste', min: 0, max: 200, unit: '%' },
    { key: 'saturation', label: 'Saturação', min: 0, max: 200, unit: '%' },
    { key: 'temperature', label: 'Temperatura', min: -100, max: 100, unit: '' },
    { key: 'blur', label: 'Desfoque', min: 0, max: 12, unit: ' px' },
  ];
  const presetActive = (preset: ImageAdjustments | null) =>
    preset == null
      ? !image.imageAdjustments
      : Object.keys(defaultImageAdjustments).every((key) =>
          image.imageAdjustments?.[key as keyof ImageAdjustments] === preset[key as keyof ImageAdjustments],
        );
  return (
    <Modal
      title="Ajustar imagem"
      subtitle="Os ajustes são editáveis e não alteram o arquivo original. A prévia aparece diretamente no design."
      onClose={onClose}
    >
      <div className="image-adjustment-presets" role="group" aria-label="Filtros da imagem">
        {imageAdjustmentPresets.map((preset) => (
          <button
            key={preset.name}
            type="button"
            className={presetActive(preset.adjustments) ? 'active' : ''}
            aria-pressed={presetActive(preset.adjustments)}
            onClick={() => onChange(preset.adjustments ? { ...preset.adjustments } : undefined, true)}
          >
            {preset.name}
          </button>
        ))}
      </div>
      <div className="image-adjustment-controls">
        {controls.map(({ key, label, min, max, unit }) => (
          <label className="image-adjustment-control" key={key}>
            <span>{label}<strong>{key === 'temperature'
              ? adjustments.temperature === 0 ? 'Neutra' : `${Math.abs(adjustments.temperature)} ${adjustments.temperature < 0 ? 'fria' : 'quente'}`
              : `${adjustments[key]}${unit}`}</strong></span>
            <RangeInput
              aria-label={label}
              min={min}
              max={max}
              value={adjustments[key]}
              onPointerDown={() => { onCheckpoint(); changing.current = true; }}
              onPointerUp={() => { changing.current = false; }}
              onPointerCancel={() => { changing.current = false; }}
              onBlur={() => { changing.current = false; }}
              onChange={(event) => onChange({ ...adjustments, [key]: Number(event.target.value) }, !changing.current)}
            />
          </label>
        ))}
      </div>
      <div className="modal-footer image-adjustment-footer">
        <button className="secondary" type="button" onClick={() => onChange(undefined, true)}>
          <Undo2 size={15} /> Restaurar original
        </button>
        <button className="primary" type="button" onClick={onClose}>Concluir</button>
      </div>
    </Modal>
  );
}

const resizeFormats = [
  { id: 'post', name: 'Post quadrado', detail: 'Instagram · Feed', width: 1080, height: 1080 },
  { id: 'story', name: 'Story e Reels', detail: 'Instagram · TikTok', width: 1080, height: 1920 },
  { id: 'presentation', name: 'Apresentação', detail: 'Slides · 16:9', width: 1920, height: 1080 },
  { id: 'document', name: 'Documento A4', detail: 'Impressão · Retrato', width: 2100, height: 2970, printFormat: 'a4' as const },
  { id: 'youtube', name: 'Miniatura de vídeo', detail: 'YouTube · 16:9', width: 1280, height: 720 },
];

function ResizeDialog({
  doc,
  onClose,
  onCreateCopy,
  toast,
  onResize,
}: {
  doc: DesignDocument;
  onClose: () => void;
  onCreateCopy: (width: number, height: number, formatName: string, printFormat?: 'a4') => Promise<void>;
  toast: (message: string) => void;
  onResize: (w: number, h: number, scale: boolean) => void;
}) {
  const [mode, setMode] = useState<'formats' | 'custom'>('formats');
  const [formatId, setFormatId] = useState('post');
  const [copyBusy, setCopyBusy] = useState(false);
  const [w, setW] = useState(doc.width), [h, setH] = useState(doc.height), [scale, setScale] = useState(true);
  const format = resizeFormats.find((item) => item.id === formatId) ?? resizeFormats[0];
  const valid =
    Number.isInteger(w) && Number.isInteger(h) && w >= 100 && w <= 8000 && h >= 100 && h <= 8000;
  const createCopy = async () => {
    setCopyBusy(true);
    try {
      await onCreateCopy(format.width, format.height, format.name, 'printFormat' in format ? format.printFormat : undefined);
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível criar a cópia adaptada.');
    } finally {
      setCopyBusy(false);
    }
  };
  return (
    <Modal
      title="Redimensionar design"
      subtitle="Adapte seu design a outro formato sem alterar o projeto original."
      onClose={onClose}
    >
      <div className="resize-mode-tabs" role="tablist" aria-label="Tipo de redimensionamento">
        <button type="button" role="tab" aria-selected={mode === 'formats'} className={mode === 'formats' ? 'active' : ''} onClick={() => setMode('formats')}>Formatos prontos</button>
        <button type="button" role="tab" aria-selected={mode === 'custom'} className={mode === 'custom' ? 'active' : ''} onClick={() => setMode('custom')}>Tamanho personalizado</button>
      </div>
      {mode === 'formats' ? <>
        <p className="field-hint resize-copy-note">Ajustamos a escala e enquadramos os elementos para caberem no novo formato. Cada página é preservada em uma cópia separada.</p>
        <div className="smart-resize-formats" role="group" aria-label="Escolha um formato">
          {resizeFormats.map((item) => (
            <button key={item.id} type="button" className={formatId === item.id ? 'selected' : ''} aria-pressed={formatId === item.id} onClick={() => setFormatId(item.id)}>
              <span className="smart-resize-ratio"><span style={{ aspectRatio: `${item.width} / ${item.height}` }} /></span>
              <span><strong>{item.name}</strong><small>{item.detail}</small><small>{item.width} × {item.height} px</small></span>
            </button>
          ))}
        </div>
        <div className="modal-footer">
          <button className="secondary" type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" type="button" onClick={() => void createCopy()} disabled={copyBusy}>
            {copyBusy ? <LoaderCircle size={16} className="spin" /> : <Copy size={16} />}
            {copyBusy ? 'Criando cópia…' : 'Criar cópia adaptada'}
          </button>
        </div>
      </> : <form onSubmit={(event) => { event.preventDefault(); if (valid) onResize(w, h, scale); }}>
        <div className="dimension-fields">
          <label className="field-label">Largura<input className="text-input" aria-label="Nova largura" type="number" min={100} max={8000} value={w} onChange={(event) => setW(Number(event.target.value))} /></label>
          <X size={16} />
          <label className="field-label">Altura<input className="text-input" aria-label="Nova altura" type="number" min={100} max={8000} value={h} onChange={(event) => setH(Number(event.target.value))} /></label>
          <span>px</span>
        </div>
        <label className="checkbox-field"><input type="checkbox" checked={scale} onChange={(event) => setScale(event.target.checked)} />Ajustar elementos ao novo tamanho</label>
        <p className="field-hint">Entre 100 e 8.000 px. Essa opção altera o projeto atual e pode ser desfeita.</p>
        <div className="modal-footer">
          <button className="secondary" type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={!valid}><Maximize size={16} />Redimensionar projeto atual</button>
        </div>
      </form>}
    </Modal>
  );
}
