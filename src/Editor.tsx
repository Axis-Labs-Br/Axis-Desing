import { RangeInput } from './RangeInput';
import { TextSpacing } from './TextSpacing';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, SetStateAction } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Cloud,
  Pipette,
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
} from 'lucide-react';
import type { DesignDocument, DesignElement, DrawingTool, ElementKind, Template } from './model';
import { blankPage, clonePage, cloneElements, element, uid } from './model';
import type { ImageAdjustments } from './model';
import { defaultImageAdjustments, imageAdjustmentPresets } from './imageAdjustments';
import { isCornerRoundingEnabled, resolveCornerRadii } from './elementGeometry';
import { hexToRgbString, isNativeEyeDropperSupported, normalizeHex, openNativeEyeDropper } from './colorPicker';
import type { PickedColor } from './colorPicker';
import { ColorPickerModal } from './ColorPickerModal';
import { AnimatePresence, motion } from 'motion/react';
import { GraphicColors } from './GraphicColors';
import { createAdaptedCopy } from './smartResize';
import { useHistory } from './history';
import { Scene, fitTextElement, wrapText } from './Scene';
import { CanvasStage } from './CanvasStage';
import { PageStrip } from './PageStrip';
import { reorderPages } from './pageOrder';
import type { PagePlacement } from './pageOrder';
import { EditorPanel } from './EditorPanels';
import { SpreadsheetTemplates } from './SpreadsheetTemplates';
import type { PanelId } from './EditorPanels';
import { IconButton, Logo, Modal } from './ui';
import { exportDocument } from './export';
import { printSize, printDpis, printPixels } from './printSettings';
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
  const [measureUnit, setMeasureUnit] = useState<'px' | 'cm'>(() => (printSize(initial) ? 'cm' : 'px'));
  const [pagesVisible, setPagesVisible] = useState(true);
  const showPages = pagesVisible;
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
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [colorModal, setColorModal] = useState<{
    target: 'element' | 'note' | 'page';
    title: string;
    initial: string;
  } | null>(null);
  const [pickedColor, setPickedColor] = useState<PickedColor | null>(null);
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const [colorCopied, setColorCopied] = useState(false);
  const nativeEyeDropper = useMemo(() => isNativeEyeDropperSupported(), []);
  const handlePickColor = useCallback((picked: PickedColor) => {
    setPickedColor(picked);
    setColorCopied(false);
    setRecentColors((prev) => [picked.hex, ...prev.filter((c) => c !== picked.hex)].slice(0, 6));
  }, []);
  const copyPickedColor = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setColorCopied(true);
      toast(`Cor ${hex} copiada!`);
      window.setTimeout(() => setColorCopied(false), 1800);
    } catch {
      toast('Não foi possível copiar automaticamente.');
    }
  };
  const applyPickedColor = (hex: string) => {
    if (single && !single.locked) {
      if (single.note) patch({ note: { ...single.note, color: hex } });
      else if (single.kind === 'line') patch({ stroke: hex, fill: hex });
      else if (single.kind !== 'image' && single.kind !== 'video') patch({ fill: hex });
      else { background(hex); toast(`Cor ${hex} aplicada ao fundo da página.`); return; }
      toast(`Cor ${hex} aplicada ao elemento.`);
    } else if (backgroundSelected) {
      background(hex);
      toast(`Cor ${hex} aplicada ao fundo da página.`);
    } else {
      setDrawColor(hex);
      toast(`Cor ${hex} pronta para usar nos desenhos.`);
    }
  };
  useEffect(() => {
    if (!colorPickerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setColorPickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [colorPickerOpen]);
  if (panel && panel !== 'tools') lastPanel.current = panel;
  const [zoom, setZoom] = useState(0.4);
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
  const addMany = (elements: DesignElement[], keepPosition = false) => {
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
      setSelected(elements.map((e) => e.id));
      if (window.innerWidth <= 720) setPanel(null);
    }
  };
  const add = (e: DesignElement) => addMany([e]);
  useEffect(() => {
    const drop = (event: Event) => {
      const { element: asset, clientX, clientY } = (event as CustomEvent<{element:DesignElement;clientX:number;clientY:number}>).detail;
      const canvas = document.querySelector<SVGSVGElement>('svg.stage-canvas');
      const matrix = canvas?.getScreenCTM();
      if (!canvas || !matrix) return;
      const point = new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse());
      if (!board && (point.x < 0 || point.y < 0 || point.x > doc.width || point.y > doc.height)) return;
      addMany([{...asset,x:board?point.x-asset.width/2:Math.max(0,Math.min(doc.width-asset.width,point.x-asset.width/2)),y:board?point.y-asset.height/2:Math.max(0,Math.min(doc.height-asset.height,point.y-asset.height/2))}],true);
    };
    window.addEventListener('axis:library-drop',drop);
    return () => window.removeEventListener('axis:library-drop',drop);
  });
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
    if (
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) ||
      file.size > 15 * 1024 * 1024
    ) {
      toast('Escolha uma imagem PNG, JPG, WebP ou GIF de até 15 MB.');
      return false;
    }
    try {
      const asset = await prepareImageUpload(file);
      await uploadLibrary.saveUploads([asset]);
      return await replaceImageSource(asset.src, asset.name, imageId, successMessage);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não foi possível substituir a imagem.');
      return false;
    }
  };
  const importPastedImage = async (file: File, imageId = replacePickerOpen ? replaceTargetId : single?.imageFrame && !single.locked ? single.id : null) => {
    const successMessage = imageId ? page.elements.find(item => item.id === imageId)?.imageFrame ? 'Imagem encaixada na moldura.' : 'Imagem substituída.' : 'Imagem adicionada ao design.';
    if (
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) ||
      file.size > 15 * 1024 * 1024
    ) {
      toast('Escolha uma imagem PNG, JPG, WebP ou GIF de até 15 MB.');
      return false;
    }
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
          x: (doc.width - width) / 2,
          y: (doc.height - height) / 2,
        }),
      ]);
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
              className={`header-text-button ${fileMenu ? 'active' : ''}`}
              onClick={() => setFileMenu(!fileMenu)}
            >
              Arquivo <ChevronDown size={13} />
            </button>
            {fileMenu && (
              <div className="dropdown file-menu">
                <button
                  onClick={() =>
                    void persist(current.current)
                      .then(() => {
                        setFileMenu(false);
                        onImport();
                      })
                      .catch(() => toast('Salve o projeto atual antes de importar.'))
                  }
                >
                  <Upload size={16} /> Importar documento
                </button>
                <button onClick={() => void doNew()}>
                  <FilePlus2 size={16} />
                  Criar outro design
                </button>
                {!board && !doc.spreadsheet && <button
                  onClick={() => {
                    setResize(true);
                    setFileMenu(false);
                  }}
                >
                  <Maximize size={16} />
                  Redimensionar
                </button>}
                <button
                  onClick={() =>
                    void persist(current.current)
                      .then(() => {
                        toast('Projeto salvo.');
                        setFileMenu(false);
                      })
                      .catch(() => toast('Erro ao salvar.'))
                  }
                >
                  <Save size={16} />
                  Salvar agora<span>Ctrl S</span>
                </button>
                <button
                  onClick={() => {
                    void exportDocument(doc, 'axis', [], 1)
                      .then(() => toast('Cópia editável exportada.'))
                      .catch((e) => toast(e.message));
                    setFileMenu(false);
                  }}
                >
                  <FileDown size={16} />
                  Salvar cópia .axis
                </button>
                <div className="dropdown-line" />
                <button
                  onClick={() => {
                    setHelp(true);
                    setFileMenu(false);
                  }}
                >
                  <CircleHelp size={16} />
                  Atalhos de teclado
                </button>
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
            onClick={() => {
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
            }}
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
          <div className="editor-toolbar" role="toolbar" aria-label="Ferramentas da seleção">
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
                  <>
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
                  </>
                )}
                {single.kind !== 'image' && single.kind !== 'video' && (
                  <label className="color-button" title="Cor do elemento">
                    <span style={{ background: single.fill }} />
                    <input
                      aria-label="Cor do elemento"
                      type="color"
                      value={single.fill.startsWith('#') ? single.fill : '#000000'}
                      onClick={(e) => {
                        e.preventDefault();
                        setColorModal({
                          target: 'element',
                          title: 'Cor do elemento',
                          initial: normalizeHex(single.fill) ?? '#000000',
                        });
                      }}
                      onChange={(e) => patch({ fill: e.target.value })}
                    />
                  </label>
                )}
                {single.note && <label className="color-button" title="Cor da nota">
                  <span style={{ background: single.note.color }} />
                  <input
                    aria-label="Cor da nota"
                    type="color"
                    value={single.note.color}
                    onClick={(e) => {
                      e.preventDefault();
                      setColorModal({
                        target: 'note',
                        title: 'Cor da nota',
                        initial: normalizeHex(single.note?.color) ?? '#FFE335',
                      });
                    }}
                    onChange={event => patch({ note: { ...single.note!, color: event.target.value } })}
                  />
                </label>}
                {(single.kind === 'vector' || single.kind === 'image') && <GraphicColors key={single.id} element={single} onChange={patch} onError={toast} />}
                {textSelected && (
                  <>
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
                    <TextSpacing element={single} onChange={patch} onBegin={checkpoint} />
                  </>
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
                <IconButton
                  label={single.locked ? 'Desbloquear elemento' : 'Bloquear elemento'}
                  className={single.locked ? 'active' : ''}
                  onClick={() =>
                    changeElements(
                      page.elements.map((e) =>
                        e.id === single.id ? { ...e, locked: !e.locked } : e,
                      ),
                    )
                  }
                >
                  {single.locked ? <Lock size={17} /> : <Unlock size={17} />}
                </IconButton>
                <IconButton label="Excluir elemento" onClick={remove} disabled={single.locked}>
                  <Trash2 size={17} />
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
                    onClick={(e) => {
                      e.preventDefault();
                      setColorModal({
                        target: 'page',
                        title: 'Cor da página',
                        initial: normalizeHex(page.background) ?? '#FFFFFF',
                      });
                    }}
                    onChange={(e) => background(e.target.value)}
                  />
                </label>
                <span className="toolbar-hint" aria-live="polite">{backgroundSelected ? `Fundo da página ${index + 1}` : 'Cor da página'}</span>
                <span className="toolbar-divider" />
                {backgroundSelected && <span className="toolbar-hint muted">Ctrl+V para colar nesta página</span>}
              </>
            )}
            {items.some(item => !item.locked && !item.hidden) && <>
              <span className="toolbar-divider" />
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
            </>}
            <div className="toolbar-right">
              <IconButton
                label="Conta-gotas (copiar cor)"
                className={colorPickerOpen ? 'active' : ''}
                aria-pressed={colorPickerOpen}
                onClick={() => {
                  setColorPickerOpen((open) => !open);
                  setDrawingTool('select');
                  setPanMode(false);
                }}
              >
                <Pipette size={17} />
              </IconButton>
              <IconButton label="Selecionar fundo da página" className={backgroundSelected ? 'active' : ''}
                aria-pressed={backgroundSelected} onClick={selectBackground}><Palette size={17} /></IconButton>
              <IconButton label="Colar imagem" onClick={() => void pasteImageFromClipboard()}><ClipboardPaste size={17} /></IconButton>
              {board && <IconButton label="Mover quadro" className={panMode ? 'active' : ''} aria-pressed={panMode}
                onClick={() => { setPanMode(value => !value); setDrawingTool('select'); setPlacement(null); }}><Hand size={17} /></IconButton>}
              {selected.length > 0 && <IconButton label="Exportar seleção" onClick={() => { setExportSelection([...selected]); setExporting(true); }}><Download size={17} /></IconButton>}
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
              <IconButton
                label="Mostrar grade"
                className={showGrid ? 'active' : ''}
                onClick={() => setShowGrid(!showGrid)}
              >
                <Grid2X2 size={17} />
              </IconButton>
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
              drawingTool={drawingTool}
              drawColor={drawColor}
              drawWidth={drawWidth}
              onDrawElement={asset => addMany([asset], true)}
              onDrawingComplete={(cancelled) => { if (cancelled) setDrawingTool('select'); }}
              placement={placement}
              onPlaceElement={(asset) => { addMany([asset], true); setPlacement(null); }}
              onCancelPlacement={() => setPlacement(null)}
              colorPickerActive={colorPickerOpen}
              onPickColor={handlePickColor}
              toolbar={<>
                <AnimatePresence>
                  {colorPickerOpen && (
                    <motion.div
                      key="eyedropper-bar"
                      className="axis-eyedropper-bar"
                      role="region"
                      aria-label="Conta-gotas de cor"
                      initial={{ opacity: 0, y: -10, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                      onPointerDown={(event) => event.stopPropagation()}
                    >
                      <div className="axis-eyedropper-main">
                        <span
                          className="axis-eyedropper-swatch"
                          style={{ background: pickedColor?.hex ?? '#e2e8f0' }}
                          aria-hidden="true"
                        />
                        <div className="axis-eyedropper-info">
                          {pickedColor ? (
                            <>
                              <strong className="axis-eyedropper-hex">{pickedColor.hex}</strong>
                              <small>{pickedColor.source} · {pickedColor.rgb}</small>
                            </>
                          ) : (
                            <>
                              <strong>Toque em qualquer elemento</strong>
                              <small>Captura a cor de formas, textos, imagens ou fundo</small>
                            </>
                          )}
                        </div>
                        <div className="axis-eyedropper-actions">
                          {pickedColor && (
                            <>
                              <button
                                type="button"
                                className={`secondary axis-eyedropper-btn${colorCopied ? ' is-copied' : ''}`}
                                onClick={() => void copyPickedColor(pickedColor.hex)}
                              >
                                {colorCopied ? <Check size={14} /> : <Copy size={14} />}
                                {colorCopied ? 'Copiado' : 'Copiar'}
                              </button>
                              <button
                                type="button"
                                className="primary axis-eyedropper-btn"
                                onClick={() => applyPickedColor(pickedColor.hex)}
                              >
                                Aplicar
                              </button>
                            </>
                          )}
                          {nativeEyeDropper && (
                            <IconButton
                              label="Capturar da tela"
                              onClick={() => {
                                void openNativeEyeDropper()
                                  .then((hex) => {
                                    if (hex) {
                                      handlePickColor({
                                        hex,
                                        rgb: hexToRgbString(hex),
                                        source: 'Tela',
                                      });
                                    }
                                  })
                                  .catch(() => {});
                              }}
                            >
                              <Pipette size={16} />
                            </IconButton>
                          )}
                          <IconButton
                            label="Fechar conta-gotas"
                            onClick={() => setColorPickerOpen(false)}
                          >
                            <X size={16} />
                          </IconButton>
                        </div>
                      </div>
                      {recentColors.length > 0 && (
                        <div className="axis-eyedropper-recent" aria-label="Cores recentes">
                          <span>Recentes:</span>
                          {recentColors.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              className={`axis-eyedropper-chip${pickedColor?.hex === hex ? ' active' : ''}`}
                              style={{ background: hex }}
                              title={hex}
                              aria-label={`Selecionar cor ${hex}`}
                              onClick={() =>
                                setPickedColor({ hex, rgb: hexToRgbString(hex), source: 'Recente' })
                              }
                            />
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
                {!drawingToolsOpen && drawingTool!=='select' && <div className="drawing-mode-indicator"><button onClick={()=>setDrawingToolsOpen(true)}>{drawingTool==='pencil'?'Lápis ativo':drawingTool==='marker'?'Marca-texto ativo':drawingTool==='eraser'?'Borracha ativa':'Linha ativa'}</button><button onClick={()=>setDrawingTool('select')}>Concluir</button></div>}{drawingToolsOpen && <DrawingToolbar tool={drawingTool} color={drawColor} width={drawWidth}
                placement={placement} onTool={tool => { setPanMode(false); setDrawingTool(tool); setPlacement(null); setPanel(null); }}
                onColor={setDrawColor} onWidth={setDrawWidth}
                onNote={color => preparePlacement(createNote(color, accountName, doc.width))}
                onText={() => { setDrawingTool('select'); setPlacement(null); addKind('text'); }}
                onSignature={() => { setDrawingTool('select'); setPlacement(null); setPanel('tools'); }}
                onTable={() => { setDrawingTool('select'); setPlacement(null); addMany(createDrawingTable(doc.width, doc.height)); }}
                onClose={() => { setDrawingToolsOpen(false); if (panel === 'tools') setPanel(null); }} />}</>}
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
                {(() => {
                  const hasPrint = Boolean(printSize(doc));
                  const activeUnit = hasPrint ? measureUnit : 'px';
                  const toDisplay = (key: 'x' | 'y' | 'width' | 'height') => {
                    if (activeUnit === 'px') return single[key];
                    const axisDoc = key === 'x' || key === 'width' ? doc.width : doc.height;
                    const axisCm = key === 'x' || key === 'width' ? 21 : 29.7;
                    return (single[key] / axisDoc) * axisCm;
                  };
                  const fromDisplay = (key: 'x' | 'y' | 'width' | 'height', value: number) => {
                    if (activeUnit === 'px') return value;
                    const axisDoc = key === 'x' || key === 'width' ? doc.width : doc.height;
                    const axisCm = key === 'x' || key === 'width' ? 21 : 29.7;
                    return (value / axisCm) * axisDoc;
                  };
                  return (
                    <section className="measurements-section">
                      <div className="measurements-header">
                        <h4>Posição e tamanho</h4>
                        {hasPrint && (
                          <div className="axis-unit-toggle" role="group" aria-label="Unidade de medida">
                            <button
                              type="button"
                              aria-pressed={activeUnit === 'px'}
                              className={activeUnit === 'px' ? 'active' : ''}
                              onClick={() => setMeasureUnit('px')}
                            >
                              px
                            </button>
                            <button
                              type="button"
                              aria-pressed={activeUnit === 'cm'}
                              className={activeUnit === 'cm' ? 'active' : ''}
                              onClick={() => setMeasureUnit('cm')}
                            >
                              cm
                            </button>
                          </div>
                        )}
                      </div>
                      {hasPrint && activeUnit === 'cm' && (
                        <p className="measurements-hint">Folha A4 · 21 × 29,7 cm · ajuste em tempo real</p>
                      )}
                      <div className="properties-grid">
                        {(['x', 'y', 'width', 'height'] as const).map((key) => {
                          const label = { x: 'X', y: 'Y', width: 'Largura', height: 'Altura' }[key];
                          const isSize = key === 'width' || key === 'height';
                          const minPx = isSize ? 1 : board ? -WHITEBOARD_RADIUS : -32000;
                          const maxPx = isSize ? 32000 : board ? WHITEBOARD_RADIUS : 32000;
                          const min = activeUnit === 'cm' ? (isSize ? 0.01 : 0) : minPx;
                          const max = activeUnit === 'cm' ? (key === 'x' || key === 'width' ? 210 : 297) : maxPx;
                          return (
                            <NumberField
                              key={`${key}-${activeUnit}`}
                              label={label}
                              ariaLabel={activeUnit === 'cm' ? `${key} em centímetros` : label}
                              value={toDisplay(key)}
                              min={min}
                              max={max}
                              step={activeUnit === 'cm' ? 0.1 : 1}
                              suffix={activeUnit}
                              onCommitStart={() => { checkpoint(); changing.current = true; }}
                              onCommitEnd={() => { changing.current = false; }}
                              onChange={(n, commit = true) => patch({ [key]: fromDisplay(key, n) }, commit)}
                            />
                          );
                        })}
                      </div>
                    </section>
                  );
                })()}
                <NumberField
                  label="Rotação (°)"
                  value={single.rotation}
                  min={-360}
                  max={360}
                  suffix="°"
                  onCommitStart={() => { checkpoint(); changing.current = true; }}
                  onCommitEnd={() => { changing.current = false; }}
                  onChange={(n, commit = true) => patch({ rotation: n }, commit)}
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
                {board ? 'Quadro · Espaço + arrastar para navegar' : `${doc.width} × ${doc.height} px`}
              </span>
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
      {resize && (
        <ResizeDialog
          doc={doc}
          onClose={() => setResize(false)}
          onCreateCopy={async (width, height, formatName) => {
            const copy = createAdaptedCopy(doc, width, height, formatName);
            await onCreateCopy(copy);
            toast(`Cópia adaptada para ${formatName} salva em Meus projetos.`);
          }}
          toast={toast}
          onResize={(w, h, scale) => {
            const sx = w / doc.width,
              sy = h / doc.height;
            update((d) => ({
              ...d,
              width: w,
              height: h,
              printFormat: w === 2100 && h === 2970 ? 'a4' : undefined,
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
      {colorModal && (
        <ColorPickerModal
          title={colorModal.title}
          initialColor={colorModal.initial}
          recentColors={recentColors}
          onPreview={(hex) => {
            if (colorModal.target === 'element' && single && !single.locked) {
              patch(single.kind === 'line' ? { stroke: hex, fill: hex } : { fill: hex }, false);
            } else if (colorModal.target === 'note' && single?.note && !single.locked) {
              patch({ note: { ...single.note, color: hex } }, false);
            } else if (colorModal.target === 'page') {
              background(hex);
            }
          }}
          onApply={(hex) => {
            setRecentColors((prev) => [hex, ...prev.filter((c) => c !== hex)].slice(0, 6));
            if (colorModal.target === 'element' && single && !single.locked) {
              patch(single.kind === 'line' ? { stroke: hex, fill: hex } : { fill: hex }, true);
            } else if (colorModal.target === 'note' && single?.note && !single.locked) {
              patch({ note: { ...single.note, color: hex } }, true);
            } else if (colorModal.target === 'page') {
              background(hex);
            }
            setColorModal(null);
          }}
          onClose={() => {
            const revert = colorModal.initial;
            if (colorModal.target === 'element' && single && !single.locked) {
              patch(single.kind === 'line' ? { stroke: revert, fill: revert } : { fill: revert }, false);
            } else if (colorModal.target === 'note' && single?.note && !single.locked) {
              patch({ note: { ...single.note, color: revert } }, false);
            } else if (colorModal.target === 'page') {
              background(revert);
            }
            setColorModal(null);
          }}
        />
      )}
    </div>
  );
}

function NumberField({
  label,
  ariaLabel,
  value,
  onChange,
  onCommitStart,
  onCommitEnd,
  min,
  max,
  step = 1,
  small = false,
  suffix,
}: {
  label: string;
  ariaLabel?: string;
  value: number;
  onChange: (n: number, commit?: boolean) => void;
  onCommitStart?: () => void;
  onCommitEnd?: () => void;
  min: number;
  max: number;
  step?: number;
  small?: boolean;
  suffix?: string;
}) {
  const format = (n: number) => String(Math.round(n * 100) / 100);
  const [draft, setDraft] = useState(() => format(value));
  const focusedRef = useRef(false);
  const changedRef = useRef(false);
  const lastLiveRef = useRef(value);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(format(value));
      lastLiveRef.current = value;
    }
  }, [value]);

  const parseDraft = (raw: string) => {
    const normalized = raw.trim().replace(',', '.');
    if (normalized === '' || normalized === '-' || normalized === '.' || normalized === '-.') return null;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    const n = parseDraft(raw);
    if (n !== null && n >= min && n <= max) {
      if (!changedRef.current) {
        onCommitStart?.();
        changedRef.current = true;
      }
      if (Math.abs(n - lastLiveRef.current) > 0.0001) {
        lastLiveRef.current = n;
        onChange(n, !onCommitStart);
      }
    }
  };

  const commit = () => {
    focusedRef.current = false;
    const n = parseDraft(draft);
    if (n !== null) {
      const next = Math.max(min, Math.min(max, n));
      if (Math.abs(next - lastLiveRef.current) > 0.0001) {
        if (!changedRef.current) onCommitStart?.();
        lastLiveRef.current = next;
        onChange(next, true);
      }
      setDraft(format(next));
    } else {
      setDraft(format(value));
    }
    if (changedRef.current) {
      onCommitEnd?.();
      changedRef.current = false;
    }
  };

  const input = (
    <input
      aria-label={ariaLabel ?? label}
      className={small ? 'small-number-input' : 'text-input'}
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      max={max}
      value={draft}
      onFocus={() => {
        focusedRef.current = true;
        changedRef.current = false;
        lastLiveRef.current = value;
      }}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );

  return (
    <label className={small ? 'small-number-field' : 'field-label'}>
      {!small && label}
      {suffix && !small ? (
        <span className="axis-number-wrap">
          {input}
          <span className="axis-number-suffix" aria-hidden="true">{suffix}</span>
        </span>
      ) : (
        input
      )}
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
  const [format, setFormat] = useState<ExportFormat>('png');
  const [scope, setScope] = useState(initialSelection ? 'selection' : 'content');
  const exportingSelection = scope === 'selection' && format !== 'axis';
  const output = useMemo(() => whiteboardView(doc, exportingSelection ? { pageIndex, ids: selectedIds } : undefined), [doc, exportingSelection, pageIndex, selectedIds]);
  const outputPageIndex = exportingSelection ? 0 : pageIndex;
  const [scale, setScale] = useState(doc.width * doc.height > 40000000 ? 0.5 : 1);
  const resolutionLimit = Math.max(Math.sqrt(output.width * output.height / 40000000), output.width / 32767, output.height / 32767);
  const safeScale = Math.min(1, 1 / 2 ** Math.max(0, Math.ceil(Math.log2(resolutionLimit))));
  useEffect(() => { if (resolutionLimit * scale > 1) setScale(safeScale); }, [resolutionLimit, scale, safeScale]);
  const [dpi, setDpi] = useState(300);
  const physical=printSize(output);
  const printExport=!!physical && ['png','jpg','pdf','pdf-print'].includes(format) || format==='pdf-print';
  useEffect(()=>{if(physical&&['png','jpg'].includes(format)&&printPixels(physical.width,dpi)*printPixels(physical.height,dpi)>40000000)setDpi(300);},[format,dpi,physical?.width,physical?.height]);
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
        printExport ? dpi : undefined,
      );
      toast('Arquivo exportado.');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível exportar.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Exportar design"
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
          <option value="svg">SVG — vetor para edição e ampliação</option>
          <option value="pdf">PDF — documento com múltiplas páginas</option>
          <option value="pdf-print">PDF para impressão — tamanho real e alta resolução</option>
          <option value="axis">AXIS — projeto editável com imagens incluídas</option>
        </select>
      </label>
      {format !== 'axis' && (doc.mode === 'whiteboard' || selectedIds.length > 0) && <div className="export-pages">
        <span className="field-label">Área de exportação</span>
        <label><input type="radio" name="export-area" checked={scope === 'content'} onChange={() => setScope('content')} />{doc.mode === 'whiteboard' ? 'Todo o conteúdo do quadro' : 'Página inteira'}</label>
        <label><input type="radio" name="export-area" checked={scope === 'selection'} disabled={!selectedIds.length} onChange={() => setScope('selection')} />Somente a seleção <small>({selectedIds.length} elementos)</small></label>
      </div>}
      {printExport && <label className="field-label">Qualidade de impressão<select aria-label="DPI de impressão" className="text-input" value={dpi} onChange={e=>setDpi(Number(e.target.value))}>{printDpis.map(value=><option key={value} value={value} disabled={!!physical && ['png','jpg'].includes(format) && printPixels(physical.width,value)*printPixels(physical.height,value)>40000000}>{value} DPI{value===1200?' · PDF recomendado':''}</option>)}</select><small>{physical?`${physical.width/10} × ${physical.height/10} cm · ${printPixels(physical.width,dpi)} × ${printPixels(physical.height,dpi)} px`:'A medida física será calculada a 96 pixels por polegada.'}</small><small>Ao imprimir, escolha tamanho real (100%) e desative ajustar à página. A qualidade final depende da imagem e da impressora.</small></label>}
      {['png', 'jpg', 'pdf'].includes(format) && !printExport && (
        <label className="field-label">
          Resolução
          <select
            aria-label="Resolução"
            className="text-input"
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
          >
            {[...new Set([safeScale, 0.25, 0.5, 1, 2, 3])].sort((a, b) => a - b).map((value) => (
              <option
                key={value}
                value={value}
                disabled={resolutionLimit * value > 1}
              >
                {value}× — {Math.round(output.width * value)} × {Math.round(output.height * value)} px
                {resolutionLimit * value > 1 ? ' (acima do limite)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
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
      {(format === 'png' || format === 'svg') && (
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={transparent}
            onChange={(e) => setTransparent(e.target.checked)}
          />
          Fundo transparente
        </label>
      )}
      {all && ['png', 'jpg', 'svg'].includes(format) && (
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
  { id: 'document', name: 'Documento A4', detail: 'Impressão · Retrato', width: 2480, height: 3508 },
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
  onCreateCopy: (width: number, height: number, formatName: string) => Promise<void>;
  toast: (message: string) => void;
  onResize: (w: number, h: number, scale: boolean) => void;
}) {
  const [mode, setMode] = useState<'formats' | 'custom'>('formats');
  const [formatId, setFormatId] = useState('post');
  const [copyBusy, setCopyBusy] = useState(false);
  const [wDraft, setWDraft] = useState(String(doc.width));
  const [hDraft, setHDraft] = useState(String(doc.height));
  const [scale, setScale] = useState(true);
  const w = Number(wDraft.trim());
  const h = Number(hDraft.trim());
  const format = resizeFormats.find((item) => item.id === formatId) ?? resizeFormats[0];
  const valid =
    wDraft.trim() !== '' && hDraft.trim() !== '' &&
    Number.isInteger(w) && Number.isInteger(h) && w >= 100 && w <= 8000 && h >= 100 && h <= 8000;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const ratioLabel = valid ? (() => { const d = gcd(w, h); return `${w / d}:${h / d}`; })() : null;
  const createCopy = async () => {
    setCopyBusy(true);
    try {
      await onCreateCopy(format.width, format.height, format.name);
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
          <label className="field-label">Largura<input className="text-input" aria-label="Nova largura" type="number" inputMode="numeric" min={100} max={8000} value={wDraft} onChange={(event) => setWDraft(event.target.value)} /></label>
          <X size={16} />
          <label className="field-label">Altura<input className="text-input" aria-label="Nova altura" type="number" inputMode="numeric" min={100} max={8000} value={hDraft} onChange={(event) => setHDraft(event.target.value)} /></label>
          <span>px</span>
        </div>
        <label className="checkbox-field"><input type="checkbox" checked={scale} onChange={(event) => setScale(event.target.checked)} />Ajustar elementos ao novo tamanho</label>
        <p className="field-hint">
          {valid
            ? `Novo tamanho: ${w} × ${h} px${ratioLabel ? ` (proporção ${ratioLabel})` : ''}. Essa opção altera o projeto atual e pode ser desfeita.`
            : 'Use números inteiros entre 100 e 8.000 px em largura e altura.'}
        </p>
        <div className="modal-footer">
          <button className="secondary" type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={!valid}><Maximize size={16} />Redimensionar projeto atual</button>
        </div>
      </form>}
    </Modal>
  );
}
