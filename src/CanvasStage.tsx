import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type {
  CSSProperties,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { ClipboardPaste, Copy, CopyPlus, Download, Trash2, X } from 'lucide-react';
import type { CornerName, DesignDocument, DesignElement, DrawingTool } from './model';
import { element } from './model';
import { isCornerRoundingEnabled, resolveCornerRadii, roundedRectPath, skewTransform, skewVector, unskewVector } from './elementGeometry';
import { hexToRgbString, pickElementColorValue, sampleImagePixel } from './colorPicker';
import type { PickedColor } from './colorPicker';
import { ElementView, fitTextElement, minimumTextWidth, noteHeight, notePadding } from './Scene';
import { smoothStroke } from './drawingAssets';
import { snapAlignment } from './alignmentGuides';
import type { AlignmentBox, AlignmentGuide, AlignmentGuides } from './alignmentGuides';
import './canvas.css';
import { contentBounds, WHITEBOARD_WORLD } from './whiteboard';
import { VideoPlayer } from './VideoPlayer';

interface Props {
  doc: DesignDocument;
  pageIndex: number;
  selected: string[];
  onSelect: (ids: string[]) => void;
  backgroundSelected?: boolean;
  onSelectBackground?: () => void;
  onChangeElements: (elements: DesignElement[], commit?: boolean) => void;
  onCheckpoint: () => void;
  onCopyElements: (ids: string[]) => void;
  onPasteImage?: () => void;
  onFrameImage?: (id: string, source: File | { src: string; name: string }) => void;
  onEditFrame?: (id: string) => void;
  onDuplicateElements: (ids: string[]) => void;
  onDeleteElements: (ids: string[]) => void;
  zoom: number;
  onFitZoom: (zoom: number) => void;
  showGrid: boolean;
  drawingTool: DrawingTool;
  drawColor: string;
  drawWidth: number;
  onDrawElement: (element: DesignElement) => void;
  onDrawingComplete: (cancelled?: boolean) => void;
  toolbar?: ReactNode;
  placement?: DesignElement | null;
  onPlaceElement?: (element: DesignElement) => void;
  onCancelPlacement?: () => void;
  preview: boolean;
  panMode?: boolean;
  fitRequest?: number;
  onViewCenter?: (point: { x: number; y: number }) => void;
  onExportSelection?: (ids: string[]) => void;
  playingVideoId?: string | null;
  onPlayVideo?: (id: string) => void;
  onStopVideo?: () => void;
  colorPickerActive?: boolean;
  onPickColor?: (picked: PickedColor) => void;
}
type Point = { x: number; y: number };
type TouchNavigation =
  | { type: 'pan'; pointerId: number; start: Point; scrollLeft: number; scrollTop: number; backgroundTap?: boolean }
  | {
      type: 'pinch';
      pointerIds: [number, number];
      startDistance: number;
      startZoom: number;
      anchorX: number;
      anchorY: number;
      anchorLeft: number;
      anchorTop: number;
      anchorZoom: number;
    };
type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
type TextTap = { id: string; time: number; clientX: number; clientY: number; pointerType: string };
type Gesture = {
  type: 'drag' | 'marquee' | 'resize' | 'rotate' | 'corner';
  pointerId: number;
  start: Point;
  resizePointer?: { clientX: number; clientY: number; inverse: DOMMatrix };
  base: DesignElement[];
  ids: string[];
  handle?: Handle;
  corner?: CornerName;
  initialAngle?: number;
  checkpointed: boolean;
  additive?: boolean;
  capture: Element;
  box?: ReturnType<typeof bounds>;
  textTap?: { id: string; startedAt: number; clientX: number; clientY: number;
    pointerType: string; moved: boolean; previous: TextTap | null };
  backgroundTap?: { clientX: number; clientY: number; moved: boolean };
};
const rotate = (p: Point, angle: number): Point => {
  const a = (angle * Math.PI) / 180;
  return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) };
};
const resizeCursor = (handle: Handle, rotation: number) => {
  const angle =
    ({ e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315 }[handle] +
      rotation +
      36000) %
    180;
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][Math.round(angle / 45) % 4];
};
function bounds(elements: DesignElement[]) {
  const corners = elements.flatMap((e) => {
    const cx = e.x + e.width / 2,
      cy = e.y + e.height / 2;
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => {
      const p = rotate(
        skewVector({ x: (x * e.width) / 2, y: (y * e.height) / 2 }, e.skewX ?? 0, e.skewY ?? 0),
        e.rotation,
      );
      return { x: cx + p.x, y: cy + p.y };
    });
  });
  const x = Math.min(...corners.map((p) => p.x)),
    y = Math.min(...corners.map((p) => p.y));
  return {
    x,
    y,
    width: Math.max(...corners.map((p) => p.x)) - x,
    height: Math.max(...corners.map((p) => p.y)) - y,
  };
}

function GapGuide({ axis, guide, box, zoom }: {
  axis: 'x' | 'y'; guide: AlignmentGuide; box: AlignmentBox; zoom: number;
}) {
  if (!guide.gap) return null;
  const horizontal = axis === 'x';
  const start = horizontal ? box.x : box.y;
  const end = start + (horizontal ? box.width : box.height);
  const cross = horizontal ? box.y + box.height / 2 : box.x + box.width / 2;
  const segments = [[guide.gap.start, start], [end, guide.gap.end]];
  return (
    <g data-testid={`gap-guide-${axis}`} stroke="#e75bb1" strokeWidth={1 / zoom} pointerEvents="none">
      {segments.map(([from, to], index) => (
        <g key={index}>
          <line x1={horizontal ? from : cross} x2={horizontal ? to : cross}
            y1={horizontal ? cross : from} y2={horizontal ? cross : to} />
          {(to - from) * zoom >= 38 && (
            <text data-testid="gap-distance"
              x={horizontal ? (from + to) / 2 : cross + 7 / zoom}
              y={horizontal ? cross - 7 / zoom : (from + to) / 2}
              textAnchor={horizontal ? 'middle' : 'start'}
              dominantBaseline={horizontal ? 'auto' : 'middle'}
              fill="#a72d79" stroke="#fff" strokeWidth={3 / zoom} paintOrder="stroke"
              fontSize={10 / zoom} fontWeight={600}>
              {Math.round(to - from)} px
            </text>
          )}
        </g>
      ))}
      {[guide.gap.start, guide.gap.end].map((position) => (
        <line key={position}
          x1={horizontal ? position : cross - 4 / zoom}
          x2={horizontal ? position : cross + 4 / zoom}
          y1={horizontal ? cross - 4 / zoom : position}
          y2={horizontal ? cross + 4 / zoom : position} />
      ))}
    </g>
  );
}

export function CanvasStage({
  doc,
  pageIndex,
  selected,
  onSelect,
  backgroundSelected = false,
  onSelectBackground,
  onChangeElements,
  onCheckpoint,
  onCopyElements,
  onPasteImage,
  onFrameImage,
  onEditFrame,
  onDuplicateElements,
  onDeleteElements,
  zoom,
  onFitZoom,
  showGrid,
  drawingTool,
  drawColor,
  drawWidth,
  onDrawElement,
  onDrawingComplete,
  toolbar,
  placement,
  onPlaceElement,
  onCancelPlacement,
  preview,
  panMode = false,
  fitRequest = 0,
  onViewCenter,
  onExportSelection,
  playingVideoId,
  onPlayVideo,
  onStopVideo,
  colorPickerActive = false,
  onPickColor,
}: Props) {
  const board = doc.mode === 'whiteboard';
  const world = board ? WHITEBOARD_WORLD : { x: 0, y: 0, width: doc.width, height: doc.height };
  const minZoom = board ? 0.01 : 0.05, maxZoom = board ? 3 : 2;
  const page = doc.pages[pageIndex] ?? doc.pages[0];
  const stageRoot = useRef<HTMLDivElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const stageSurface = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const mousePan = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [spacePan, setSpacePan] = useState(false);
  const [dropFrameId, setDropFrameId] = useState<string | null>(null);
  const spacePressed = useRef(false);
  const previousBoardZoom = useRef(zoom);
  const pendingBoardFit = useRef<{ center: Point; zoom: number } | null>(null);
  const lastTextTap = useRef<TextTap | null>(null);
  const doubleClickText = useRef<{ id: string; time: number } | null>(null);
  const drawing = useRef<{ pointerId: number; capture: Element; points: Point[]; tool: DrawingTool;
    base?: DesignElement[]; checkpointed?: boolean; lastClient?: Point } | null>(null);
  const [placementPoint, setPlacementPoint] = useState<Point | null>(null);
  const touchPoints = useRef(new Map<number, Point>());
  const touchNavigation = useRef<TouchNavigation | null>(null);
  const touchZoomActive = useRef(false);
  const touchZoomCommitting = useRef(false);
  const [drawPreview, setDrawPreview] = useState<Point[]>([]);
  const callbacks = useRef({ onFitZoom, onChangeElements, onCheckpoint, onSelect });
  callbacks.current = { onFitZoom, onChangeElements, onCheckpoint, onSelect };
  const zoomRef = useRef(zoom);
  const visualZoomRef = useRef(zoom);
  const pendingWheelZoom = useRef<{
    nextZoom: number;
    clientX: number;
    clientY: number;
    anchorLeft: number;
    anchorTop: number;
    anchorWidth: number;
    anchorHeight: number;
    anchorZoom: number;
    frame: number;
    timer: number;
    committing: boolean;
  } | null>(null);
  const [marquee, setMarquee] = useState<{ start: Point; end: Point } | null>(null);
  const [guides, setGuides] = useState<AlignmentGuides>({});
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const [moving, setMoving] = useState(false);
  const [rotationHint, setRotationHint] = useState<{ angle: number; x: number; y: number } | null>(null);
  const [textResizeHint, setTextResizeHint] = useState<{ id: string; x: number; y: number; mode: 'width' | 'scale' } | null>(null);
  const resizeHintPosition = (id: string, clientX: number, clientY: number) => {
    const box = svg.current?.querySelector(`[data-element-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    return { x: clientX, y: Math.min(clientY, (box?.top ?? clientY) - 2) };
  };
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; ids: string[] } | null>(
    null,
  );
  const elementsRef = useRef(page.elements);
  elementsRef.current = page.elements;
  const clipId = useId().replaceAll(':', '');
  const gridId = `${clipId}-grid`;
  const editable = page.elements.filter((e) => selected.includes(e.id) && !e.locked && !e.hidden);
  const single = editable.length === 1 ? editable[0] : null;
  const groupBounds = editable.length > 1 ? bounds(editable) : null;
  const frame = single ?? groupBounds;
  const originalTextElement = editing ? page.elements.find((e) => e.id === editing.id) : undefined;
  const textElement = originalTextElement?.note && editing
    ? { ...originalTextElement, height: noteHeight(originalTextElement, editing.text) } : originalTextElement;
  const placementAt = (location: Point) => placement ? { ...placement,
    x: board ? location.x - placement.width / 2 : Math.max(0, Math.min(doc.width - placement.width, location.x - placement.width / 2)),
    y: board ? location.y - placement.height / 2 : Math.max(0, Math.min(doc.height - placement.height, location.y - placement.height / 2)),
  } : null;
  useEffect(() => { setPlacementPoint(null); }, [placement?.id, page.id]);
  const guideBox = single ? bounds([single]) : groupBounds;
  const restingGuides = !moving && !editing && !preview && guideBox
    ? snapAlignment(
        guideBox,
        page.elements.filter((item) => !selected.includes(item.id) && !item.hidden)
          .map((item) => ({ ...bounds([item]), kind: item.kind })),
        doc.width, doc.height, 0.5 / zoom, undefined, board,
      ).guides
    : {};
  const visibleGuides = moving ? guides : {
    x: restingGuides.x?.gap ? restingGuides.x : undefined,
    y: restingGuides.y?.gap ? restingGuides.y : undefined,
  };

  const zoomWithWheel = (event: WheelEvent) => {
    if (preview || !event.ctrlKey || !event.deltaY) return;
    const node = workspace.current;
    const canvas = svg.current;
    if (!node || !canvas) return;
    pendingBoardFit.current = null;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientHeight : 1;
    const delta = Math.max(-240, Math.min(240, event.deltaY * unit));
    const currentZoom = zoomRef.current;
    const nextZoom = Math.max(minZoom, Math.min(maxZoom, currentZoom * Math.exp(-delta * 0.0015)));
    if (Math.abs(nextZoom - currentZoom) < 0.0001) return;

    let pending = pendingWheelZoom.current;
    if (!pending) {
      const rect = canvas.getBoundingClientRect();
      pending = {
        nextZoom,
        clientX: event.clientX,
        clientY: event.clientY,
        anchorLeft: rect.left,
        anchorTop: rect.top,
        anchorWidth: rect.width,
        anchorHeight: rect.height,
        anchorZoom: visualZoomRef.current,
        frame: 0,
        timer: 0,
        committing: false,
      };
      pendingWheelZoom.current = pending;
    } else {
      pending.nextZoom = nextZoom;
      pending.clientX = event.clientX;
      pending.clientY = event.clientY;
      pending.committing = false;
      const rect = canvas.getBoundingClientRect();
      pending.anchorLeft = rect.left;
      pending.anchorTop = rect.top;
      pending.anchorWidth = rect.width;
      pending.anchorHeight = rect.height;
      pending.anchorZoom = visualZoomRef.current;
    }
    zoomRef.current = nextZoom;
    if (!pending.frame)
      pending.frame = requestAnimationFrame(() => {
        const queued = pendingWheelZoom.current;
        const surfaceNode = stageSurface.current;
        const canvasNode = svg.current;
        const workspaceNode = workspace.current;
        if (queued && surfaceNode && canvasNode && workspaceNode) {
          surfaceNode.style.width = `${world.width * queued.nextZoom}px`;
          surfaceNode.style.height = `${world.height * queued.nextZoom}px`;
          canvasNode.style.transformOrigin = 'top left';
          canvasNode.style.transform = `scale(${queued.nextZoom / zoom})`;
          const nextRect = canvasNode.getBoundingClientRect();
          const scale = queued.nextZoom / queued.anchorZoom;
          workspaceNode.scrollLeft +=
            nextRect.left + (queued.clientX - queued.anchorLeft) * scale - queued.clientX;
          workspaceNode.scrollTop +=
            nextRect.top + (queued.clientY - queued.anchorTop) * scale - queued.clientY;
          visualZoomRef.current = queued.nextZoom;
          queued.frame = 0;
          window.clearTimeout(queued.timer);
          queued.timer = window.setTimeout(() => {
            const latest = pendingWheelZoom.current;
            if (!latest) return;
            latest.committing = true;
            callbacks.current.onFitZoom(latest.nextZoom);
          }, 120);
        }
      });
  };

  useEffect(() => {
    const node = workspace.current;
    if (!node) return;
    // Ctrl + wheel controls the design instead of the browser's page zoom.
    node.addEventListener('wheel', zoomWithWheel, { passive: false });
    return () => node.removeEventListener('wheel', zoomWithWheel);
  }, [zoomWithWheel]);

  useLayoutEffect(() => {
    const wasTouchZoom = touchZoomCommitting.current;
    const wasWheelZoom = Boolean(pendingWheelZoom.current);
    if (touchZoomCommitting.current) {
      clearTemporaryZoom();
      touchZoomCommitting.current = false;
      zoomRef.current = zoom;
      visualZoomRef.current = zoom;
    }
    const pending = pendingWheelZoom.current;
    if (pending?.committing) {
      const surfaceNode = stageSurface.current;
      const canvasNode = svg.current;
      if (surfaceNode) {
        surfaceNode.style.width = `${world.width * zoom}px`;
        surfaceNode.style.height = `${world.height * zoom}px`;
      }
      if (canvasNode) {
        canvasNode.style.removeProperty('transform');
        canvasNode.style.removeProperty('transform-origin');
      }
      window.clearTimeout(pending.timer);
      pendingWheelZoom.current = null;
      zoomRef.current = zoom;
      visualZoomRef.current = zoom;
    } else if (!pending) {
      zoomRef.current = zoom;
      visualZoomRef.current = zoom;
    }
    const fit = pendingBoardFit.current;
    if (board && workspace.current && fit && Math.abs(fit.zoom - zoom) < 0.000001) {
      const node = workspace.current;
      node.scrollLeft = (fit.center.x - world.x) * zoom - node.clientWidth / 2;
      node.scrollTop = (fit.center.y - world.y) * zoom - node.clientHeight / 2;
      onViewCenter?.(fit.center);
      pendingBoardFit.current = null;
    } else if (board && workspace.current && !wasTouchZoom && !wasWheelZoom) {
      const node = workspace.current, ratio = zoom / previousBoardZoom.current;
      node.scrollLeft = (node.scrollLeft + node.clientWidth / 2) * ratio - node.clientWidth / 2;
      node.scrollTop = (node.scrollTop + node.clientHeight / 2) * ratio - node.clientHeight / 2;
    }
    previousBoardZoom.current = zoom;
  }, [zoom, world.width, world.height, board]);

  useEffect(() => {
    if (!board) return;
    const reset = () => { spacePressed.current = false; setSpacePan(false); };
    const keydown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        (event.target as HTMLElement).closest('input,textarea,select,button,[contenteditable="true"],[role="dialog"]')) return;
      event.preventDefault(); spacePressed.current = true; setSpacePan(true);
    };
    const keyup = (event: KeyboardEvent) => { if (event.code === 'Space') reset(); };
    window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup); window.addEventListener('blur', reset);
    return () => { window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', reset); };
  }, [board]);

  const commitTouchZoomRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onPointerRelease = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      touchPoints.current.delete(event.pointerId);
      if (touchNavigation.current?.type === 'pinch' && touchPoints.current.size < 2) {
        commitTouchZoomRef.current();
        touchNavigation.current = null;
        setMoving(false);
      }
    };
    const clearAllTouches = () => {
      touchPoints.current.clear();
      if (touchNavigation.current?.type === 'pinch') commitTouchZoomRef.current();
      touchNavigation.current = null;
      setMoving(false);
    };
    window.addEventListener('pointerup', onPointerRelease, true);
    window.addEventListener('pointercancel', onPointerRelease, true);
    window.addEventListener('blur', clearAllTouches);
    document.addEventListener('visibilitychange', clearAllTouches);
    return () => {
      window.removeEventListener('pointerup', onPointerRelease, true);
      window.removeEventListener('pointercancel', onPointerRelease, true);
      window.removeEventListener('blur', clearAllTouches);
      document.removeEventListener('visibilitychange', clearAllTouches);
      const pending = pendingWheelZoom.current;
      if (pending) {
        if (pending.frame) cancelAnimationFrame(pending.frame);
        window.clearTimeout(pending.timer);
      }
      stageSurface.current?.style.removeProperty('width');
      stageSurface.current?.style.removeProperty('height');
      svg.current?.style.removeProperty('transform');
      svg.current?.style.removeProperty('transform-origin');
      touchPoints.current.clear();
      touchNavigation.current = null;
      touchZoomActive.current = false;
      touchZoomCommitting.current = false;
      pendingWheelZoom.current = null;
    };
  }, []);

  const openContextMenu = (event: ReactMouseEvent, item?: DesignElement) => {
    if (preview) return;
    event.preventDefault();
    event.stopPropagation();
    finishText(true);
    const ids = item ? selected.includes(item.id) ? selected : [item.id] : [];
    if (!item && !board && (event.target as Element).closest('.stage-canvas')) onSelectBackground?.();
    else if (!item || !selected.includes(item.id)) onSelect(ids);
    const rect = stageRoot.current?.getBoundingClientRect();
    if (!rect) return;
    setContextMenu({
      x: Math.max(8, Math.min(event.clientX - rect.left, rect.width - 208)),
      y: Math.max(8, Math.min(event.clientY - rect.top, rect.height - (ids.length ? (onExportSelection ? 190 : 148) : 12) - (onPasteImage ? 36 : 0))),
      ids,
    });
  };

  const runContextAction = (action: 'copy' | 'duplicate' | 'delete') => {
    if (!contextMenu) return;
    const ids = contextMenu.ids;
    setContextMenu(null);
    if (action === 'copy') onCopyElements(ids);
    else if (action === 'duplicate') onDuplicateElements(ids);
    else onDeleteElements(ids);
  };

  useEffect(() => {
    const node = stageRoot.current;
    if (!node) return;
    let lastWidth = -1,
      lastHeight = -1;
    const fit = () => {
      const width = node.clientWidth,
        height = node.clientHeight;
      if (!width || !height || (width === lastWidth && height === lastHeight)) return;
      if (board && lastWidth >= 0 && workspace.current) {
        // Opening a panel must not send the user away from the area being edited.
        workspace.current.scrollLeft += (lastWidth - width) / 2;
        workspace.current.scrollTop += (lastHeight - height) / 2;
        lastWidth = width; lastHeight = height;
        return;
      }
      lastWidth = width;
      lastHeight = height;
      const padding = getComputedStyle(workspace.current ?? node);
      const horizontalPadding = parseFloat(padding.paddingLeft) + parseFloat(padding.paddingRight);
      const verticalPadding = parseFloat(padding.paddingTop) + parseFloat(padding.paddingBottom);
      const box = board ? contentBounds(elementsRef.current, 160) ?? { x: 0, y: 0, width: doc.width, height: doc.height } : { x: 0, y: 0, width: doc.width, height: doc.height };
      const next = Math.max(minZoom, Math.min(maxZoom, (width - horizontalPadding - (board ? 64 : 0)) / box.width, (height - verticalPadding - (board ? 64 : 0)) / box.height));
      if (board) pendingBoardFit.current = { center: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, zoom: next };
      callbacks.current.onFitZoom(next);
      // If the zoom is already correct, no React zoom commit will run.
      if (board) requestAnimationFrame(() => {
        const node = workspace.current, pending = pendingBoardFit.current;
        if (!node || !pending || Math.abs(visualZoomRef.current - pending.zoom) > 0.000001) return;
        node.scrollLeft = (pending.center.x - world.x) * pending.zoom - node.clientWidth / 2;
        node.scrollTop = (pending.center.y - world.y) * pending.zoom - node.clientHeight / 2;
        onViewCenter?.(pending.center);
        pendingBoardFit.current = null;
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    return () => observer.disconnect();
  }, [doc.id, doc.width, doc.height, page.id, board, fitRequest]);

  useEffect(() => {
    gesture.current = null;
    lastTextTap.current = null;
    doubleClickText.current = null;
    setMarquee(null);
    setGuides({});
    setMoving(false);
    setRotationHint(null);
    editingRef.current = null;
    setEditing(null);
  }, [page.id, preview]);

  useEffect(() => {
    if (editing) {
      textarea.current?.focus();
      textarea.current?.select();
    }
  }, [editing?.id]);

  const point = (event: { clientX: number; clientY: number }): Point => {
    const rect = svg.current!.getBoundingClientRect();
    return {
      x: world.x + ((event.clientX - rect.left) * world.width) / rect.width,
      y: world.y + ((event.clientY - rect.top) * world.height) / rect.height,
    };
  };
  const clearTemporaryZoom = () => {
    stageSurface.current?.style.removeProperty('width');
    stageSurface.current?.style.removeProperty('height');
    svg.current?.style.removeProperty('transform');
    svg.current?.style.removeProperty('transform-origin');
  };
  const commitTouchZoom = () => {
    if (!touchZoomActive.current) return;
    touchZoomActive.current = false;
    if (Math.abs(zoomRef.current - zoom) < 0.0001) {
      clearTemporaryZoom();
      visualZoomRef.current = zoom;
      zoomRef.current = zoom;
      return;
    }
    touchZoomCommitting.current = true;
    callbacks.current.onFitZoom(zoomRef.current);
  };
  commitTouchZoomRef.current = commitTouchZoom;
  const beginTouchPinch = (pointerIds: [number, number], node: HTMLDivElement) => {
    pendingBoardFit.current = null;
    lastTextTap.current = null;
    doubleClickText.current = null;
    const first = touchPoints.current.get(pointerIds[0]);
    const second = touchPoints.current.get(pointerIds[1]);
    const canvas = svg.current;
    if (!first || !second || !canvas) return;

    const currentGesture = gesture.current;
    if (currentGesture) {
      if (currentGesture.checkpointed)
        callbacks.current.onChangeElements(currentGesture.base, false);
      gesture.current = null;
      if (currentGesture.capture.hasPointerCapture(currentGesture.pointerId))
        currentGesture.capture.releasePointerCapture(currentGesture.pointerId);
    }
    const currentDrawing = drawing.current;
    if (currentDrawing) {
      if (currentDrawing.checkpointed && currentDrawing.base)
        callbacks.current.onChangeElements(currentDrawing.base, false);
      drawing.current = null;
      setDrawPreview([]);
      if (currentDrawing.capture.hasPointerCapture(currentDrawing.pointerId))
        currentDrawing.capture.releasePointerCapture(currentDrawing.pointerId);
    }
    finishText(true);
    setMarquee(null);
    setGuides({});
    setRotationHint(null);
    setMoving(true);

    const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    const rect = canvas.getBoundingClientRect();
    const distance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y));
    const startZoom = visualZoomRef.current;
    touchNavigation.current = {
      type: 'pinch',
      pointerIds,
      startDistance: distance,
      startZoom,
      anchorX: center.x,
      anchorY: center.y,
      anchorLeft: rect.left,
      anchorTop: rect.top,
      anchorZoom: startZoom,
    };
    for (const pointerId of pointerIds) {
      try {
        node.setPointerCapture(pointerId);
      } catch {
        // A pointer may have ended between the second touch and capture.
      }
    }
  };
  const handleTouchPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (preview || event.pointerType !== 'touch') return false;
    const node = workspace.current;
    if (!node) return false;
    const target = event.target instanceof Element ? event.target : null;
    // Per Pointer Events spec, isPrimary is true only when no other touch is down.
    // Clearing here prevents zombie pointerIds from turning a single-finger drag into pinch-zoom.
    if (event.isPrimary) {
      touchPoints.current.clear();
      if (touchNavigation.current?.type === 'pinch') touchNavigation.current = null;
    }
    const onCornerHandle = Boolean(target?.closest('.stage-corner-radius-handle'));
    if (onCornerHandle || gesture.current?.type === 'corner') {
      touchNavigation.current = null;
      touchPoints.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      return false;
    }
    touchPoints.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const activeIds = [...touchPoints.current.keys()];
    if (activeIds.length >= 2) {
      beginTouchPinch([activeIds[0], activeIds[1]], node);
      event.preventDefault();
      event.stopPropagation();
      return true;
    }

    const onDesignElement = Boolean(
      target?.closest('.stage-element, .stage-handle, .stage-rotate, .stage-corner-radius-handle, .stage-text-editor'),
    );
    if (drawingTool === 'select' && !placement && (!onDesignElement || panMode)) {
      lastTextTap.current = null;
      touchNavigation.current = {
        type: 'pan',
        pointerId: event.pointerId,
        start: { x: event.clientX, y: event.clientY },
        scrollLeft: node.scrollLeft,
        scrollTop: node.scrollTop,
        backgroundTap: !board && !panMode && !!target?.closest('.stage-canvas'),
      };
      onSelect([]);
      setMoving(true);
      node.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
      return true;
    }
    return false;
  };
  const handleTouchPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (gesture.current?.type === 'corner') return;
    if (event.pointerType !== 'touch' || !touchPoints.current.has(event.pointerId)) return;
    touchPoints.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const navigation = touchNavigation.current;
    const node = workspace.current;
    if (!navigation || !node) return;

    if (navigation.type === 'pan') {
      if (navigation.pointerId !== event.pointerId) return;
      if (Math.hypot(event.clientX - navigation.start.x, event.clientY - navigation.start.y) >= 6)
        navigation.backgroundTap = false;
      node.scrollLeft = navigation.scrollLeft - (event.clientX - navigation.start.x);
      node.scrollTop = navigation.scrollTop - (event.clientY - navigation.start.y);
      event.preventDefault();
      return;
    }

    if (!navigation.pointerIds.includes(event.pointerId)) return;
    const first = touchPoints.current.get(navigation.pointerIds[0]);
    const second = touchPoints.current.get(navigation.pointerIds[1]);
    const surface = stageSurface.current;
    const canvas = svg.current;
    if (!first || !second || !surface || !canvas) return;
    const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    const distance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y));
    const nextZoom = Math.max(minZoom, Math.min(maxZoom, navigation.startZoom * distance / navigation.startDistance));
    if (Math.abs(nextZoom - zoomRef.current) < 0.0001) return;

    surface.style.width = `${world.width * nextZoom}px`;
    surface.style.height = `${world.height * nextZoom}px`;
    canvas.style.transformOrigin = 'top left';
    canvas.style.transform = `scale(${nextZoom / zoom})`;
    const nextRect = canvas.getBoundingClientRect();
    const anchorPageX = (navigation.anchorX - navigation.anchorLeft) / navigation.anchorZoom;
    const anchorPageY = (navigation.anchorY - navigation.anchorTop) / navigation.anchorZoom;
    const desiredLeft = center.x - anchorPageX * nextZoom;
    const desiredTop = center.y - anchorPageY * nextZoom;
    node.scrollLeft += nextRect.left - desiredLeft;
    node.scrollTop += nextRect.top - desiredTop;
    zoomRef.current = nextZoom;
    visualZoomRef.current = nextZoom;
    touchZoomActive.current = true;
    event.preventDefault();
  };
  const handleTouchPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch' || !touchPoints.current.has(event.pointerId)) return;
    touchPoints.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    touchPoints.current.delete(event.pointerId);
    const navigation = touchNavigation.current;
    if (!navigation) return;
    if (navigation.type === 'pan') {
      if (navigation.pointerId === event.pointerId) {
        if (navigation.backgroundTap && event.type === 'pointerup' &&
          Math.hypot(event.clientX - navigation.start.x, event.clientY - navigation.start.y) < 6)
          onSelectBackground?.();
        touchNavigation.current = null;
        setMoving(false);
      }
      return;
    }

    if (!navigation.pointerIds.includes(event.pointerId)) return;
    const remaining = navigation.pointerIds.find((pointerId) => touchPoints.current.has(pointerId));
    commitTouchZoom();
    if (remaining !== undefined) {
      const position = touchPoints.current.get(remaining)!;
      const node = workspace.current;
      touchNavigation.current = node
        ? {
            type: 'pan',
            pointerId: remaining,
            start: position,
            scrollLeft: node.scrollLeft,
            scrollTop: node.scrollTop,
          }
        : null;
    } else {
      touchNavigation.current = null;
      setMoving(false);
    }
  };
  const finishText = (save: boolean) => {
    const current = editingRef.current;
    if (!current) return;
    editingRef.current = null;
    setEditing(null);
    const original = page.elements.find((e) => e.id === current.id);
    if (save && original && current.text !== original.text) {
      const next = page.elements.map((e) =>
        e.id === current.id ? fitTextElement({ ...e, text: current.text }) : e,
      );
      elementsRef.current = next;
      onChangeElements(next);
    }
  };
  const showRotationHint = (event: ReactPointerEvent, rotation: number) => {
    const root = stageRoot.current?.getBoundingClientRect();
    if (!root) return;
    const rounded = Math.round(rotation % 360);
    const angle = rounded > 180 ? rounded - 360 : rounded < -180 ? rounded + 360 : rounded;
    setRotationHint({ angle,
      x: Math.max(8, Math.min(root.width - 72, event.clientX - root.left + 18)),
      y: Math.max(8, Math.min(root.height - 36, event.clientY - root.top + (event.pointerType === 'touch' ? -48 : 20))),
    });
  };
  const startGesture = (
    event: ReactPointerEvent,
    type: Gesture['type'],
    ids: string[],
    handle?: Handle,
    corner?: CornerName,
  ) => {
    if (preview || event.button !== 0) return;
    if (type !== 'drag') { lastTextTap.current = null; doubleClickText.current = null; }
    if (type === 'corner' || type === 'resize' || type === 'rotate') {
      touchNavigation.current = null;
    }
    event.preventDefault();
    event.stopPropagation();
    const start = point(event);
    const targets = elementsRef.current.filter((e) => ids.includes(e.id) && !e.locked && !e.hidden);
    const element = targets[0];
    setTextResizeHint(type === 'resize' && targets.length === 1 && element?.kind === 'text' && !element.note && !element.textCurve
      ? { id: element.id, ...resizeHintPosition(element.id, event.clientX, event.clientY), mode: handle === 'e' || handle === 'w' ? 'width' : 'scale' }
      : null);
    const box = targets.length > 1 ? bounds(targets) : undefined;
    if (type === 'rotate') showRotationHint(event, box ? 0 : element?.rotation ?? 0);
    else setRotationHint(null);
    const center = box
      ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      : element
        ? { x: element.x + element.width / 2, y: element.y + element.height / 2 }
        : start;
    gesture.current = {
      type,
      pointerId: event.pointerId,
      start,
      ...(type === 'resize' && svg.current?.getScreenCTM() ? {
        resizePointer: { clientX: event.clientX, clientY: event.clientY, inverse: svg.current.getScreenCTM()!.inverse() },
      } : {}),
      ids,
      base: elementsRef.current.map((e) => ({ ...e })),
      handle,
      corner,
      checkpointed: false,
      additive: event.shiftKey,
      capture: event.currentTarget,
      box,
      ...(type === 'marquee' ? { backgroundTap: { clientX: event.clientX, clientY: event.clientY, moved: false } } : {}),
      initialAngle: Math.atan2(start.y - center.y, start.x - center.x),
    };
    // Capture on the originating SVG element so click and dblclick retain their target.
    // Captured move/up events still bubble to the workspace outside the page bounds.
    event.currentTarget.setPointerCapture(event.pointerId);
    workspace.current?.focus({ preventScroll: true });
    if (type === 'marquee') setMarquee({ start, end: start });
    else setMoving(true);
  };
  const selectElement = (event: ReactPointerEvent, e: DesignElement) => {
    // SVG hit testing already resolves the frontmost element in paint order.
    const target = e;
    if (preview || target.hidden || event.button !== 0) return;
    finishText(true);
    if (target.locked) {
      lastTextTap.current = null;
      event.preventDefault();
      event.stopPropagation();
      workspace.current?.focus({ preventScroll: true });
      onSelect(event.shiftKey ? [...new Set([...selected, target.id])] : [target.id]);
      return;
    }
    const previousTap = lastTextTap.current;
    lastTextTap.current = null;
    doubleClickText.current = null;
    const clicked = target.groupId
      ? page.elements
          .filter((item) => item.groupId === target.groupId && !item.hidden && !item.locked)
          .map((item) => item.id)
      : [target.id];
    const ids = event.shiftKey
      ? clicked.every((id) => selected.includes(id))
        ? selected.filter((id) => !clicked.includes(id))
        : [...new Set([...selected, ...clicked])]
      : selected.includes(target.id)
        ? [...new Set([...selected, ...clicked])]
        : clicked;
    onSelect(ids);
    if (ids.includes(target.id)) {
      startGesture(event, 'drag', ids);
      if (target.kind === 'text' && !event.shiftKey && gesture.current)
        gesture.current.textTap = {
          id: target.id, startedAt: performance.now(), clientX: event.clientX, clientY: event.clientY,
          pointerType: event.pointerType, moved: false, previous: previousTap,
        };
    }
    else {
      event.stopPropagation();
      event.preventDefault();
    }
  };
  const changeDuringGesture = (g: Gesture, elements: DesignElement[]) => {
    if (!g.checkpointed) {
      onCheckpoint();
      g.checkpointed = true;
    }
    onChangeElements(elements, false);
  };
  const eraseAt = (event: { clientX: number; clientY: number }) => {
    const current = drawing.current;
    if (!current || current.tool !== 'eraser') return;
    const previous = current.lastClient ?? { x: event.clientX, y: event.clientY };
    current.lastClient = { x: event.clientX, y: event.clientY };
    const steps = Math.min(64, Math.max(1, Math.ceil(Math.hypot(event.clientX - previous.x, event.clientY - previous.y) / 8)));
    const affected = new Set<string>();
    const offsets = [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7], [-5, -5], [5, 5], [-5, 5], [5, -5]];
    for (const item of elementsRef.current) {
      if (item.locked || item.hidden || item.kind !== 'vector' ||
        !(item.drawing || item.name === 'Desenho' || item.name === 'Marca-texto')) continue;
      const paths = svg.current?.querySelector(`[data-element-id="${CSS.escape(item.id)}"]`)?.querySelectorAll('path');
      if (!paths) continue;
      for (const path of paths) {
        const matrix = path.getScreenCTM();
        if (!matrix) continue;
        const inverse = matrix.inverse();
        for (let i = 0; i <= steps && !affected.has(item.id); i++) for (const [ox, oy] of offsets) {
          const point = new DOMPoint(previous.x + (event.clientX - previous.x) * i / steps + ox,
            previous.y + (event.clientY - previous.y) * i / steps + oy).matrixTransform(inverse);
          if (path.isPointInStroke(point)) { affected.add(item.id); break; }
        }
      }
    }
    if (!affected.size) return;
    if (!current.checkpointed) { onCheckpoint(); current.checkpointed = true; }
    const next = elementsRef.current.filter(item => !affected.has(item.id));
    elementsRef.current = next;
    onChangeElements(next, false);
  };
  const move = (event: ReactPointerEvent) => {
    const drawingGesture = drawing.current;
    if (drawingGesture && drawingGesture.pointerId === event.pointerId && !preview) {
      if (drawingGesture.tool === 'eraser') { eraseAt(event); event.preventDefault(); return; }
      const next = point(event);
      const previous = drawingGesture.points[drawingGesture.points.length - 1];
      if (!previous || Math.hypot(next.x - previous.x, next.y - previous.y) >= Math.max(1, 1.2 / zoom)) {
        if (drawingGesture.tool === 'line') drawingGesture.points = [drawingGesture.points[0], next];
        else drawingGesture.points.push(next);
        setDrawPreview([...drawingGesture.points]);
      }
      event.preventDefault();
      return;
    }
    const g = gesture.current;
    if (!g || g.pointerId !== event.pointerId || preview) return;
    if (g.backgroundTap && Math.hypot(event.clientX - g.backgroundTap.clientX, event.clientY - g.backgroundTap.clientY) >= 4)
      g.backgroundTap.moved = true;
    if (g.textTap && Math.hypot(event.clientX - g.textTap.clientX, event.clientY - g.textTap.clientY) >=
      (g.textTap.pointerType === 'touch' ? 6 : 2)) {
      g.textTap.moved = true;
      lastTextTap.current = null;
      doubleClickText.current = null;
    }
    const p = point(event);
    let dx = p.x - g.start.x,
      dy = p.y - g.start.y;
    if (g.resizePointer) {
      // Keep the gesture in its original screen coordinate system. Reflow can
      // move the centered page or its scrollbars while the finger stays still.
      const { inverse, clientX, clientY } = g.resizePointer;
      const screenX = event.clientX - clientX, screenY = event.clientY - clientY;
      dx = inverse.a * screenX + inverse.c * screenY;
      dy = inverse.b * screenX + inverse.d * screenY;
    }
    if (g.type === 'marquee') {
      setMarquee({ start: g.start, end: p });
      const box = {
        x: Math.min(p.x, g.start.x),
        y: Math.min(p.y, g.start.y),
        width: Math.abs(dx),
        height: Math.abs(dy),
      };
      const ids = g.base
        .filter((e) => {
          if (e.locked || e.hidden) return false;
          const b = bounds([e]);
          return (
            b.x + b.width >= box.x &&
            b.y + b.height >= box.y &&
            b.x <= box.x + box.width &&
            b.y <= box.y + box.height
          );
        })
        .map((e) => e.id);
      onSelect(g.additive ? [...new Set([...g.ids, ...ids])] : ids);
      return;
    }
    const threshold = g.type === 'resize' ? 0.5 : event.pointerType === 'touch' ? 6 : 2;
    if (!g.checkpointed && Math.hypot(dx, dy) * zoom < threshold) return;
    if (g.type === 'resize') setTextResizeHint(hint => hint ? { ...hint, ...resizeHintPosition(hint.id, event.clientX, event.clientY) } : null);
    const targets = g.base.filter((e) => g.ids.includes(e.id) && !e.locked && !e.hidden);
    if (!targets.length) return;
    if (g.type === 'drag') {
      if (event.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      const box = bounds(targets);
      const aligned = snapAlignment(
        { ...box, x: box.x + dx, y: box.y + dy },
        g.base.filter((item) => !g.ids.includes(item.id) && !item.hidden)
          .map((item) => ({ ...bounds([item]), kind: item.kind })),
        doc.width,
        doc.height,
        6 / zoom,
        event.shiftKey ? (Math.abs(dx) > Math.abs(dy) ? 'x' : 'y') : undefined,
        board,
      );
      dx += aligned.x;
      dy += aligned.y;
      setGuides(aligned.guides);
      changeDuringGesture(
        g,
        g.base.map((e) =>
          targets.some((t) => t.id === e.id) ? { ...e, x: e.x + dx, y: e.y + dy } : e,
        ),
      );
    } else if (g.type === 'rotate') {
      const e = targets[0];
      const center = g.box
        ? { x: g.box.x + g.box.width / 2, y: g.box.y + g.box.height / 2 }
        : { x: e.x + e.width / 2, y: e.y + e.height / 2 };
      const angle = Math.atan2(p.y - center.y, p.x - center.x);
      let delta = ((angle - (g.initialAngle ?? 0)) * 180) / Math.PI;
      if (event.shiftKey)
        delta = g.box
          ? Math.round(delta / 15) * 15
          : Math.round((e.rotation + delta) / 15) * 15 - e.rotation;
      showRotationHint(event, g.box ? delta : e.rotation + delta);
      changeDuringGesture(
        g,
        g.base.map((item) => {
          if (!targets.some((target) => target.id === item.id)) return item;
          const offset = rotate(
            { x: item.x + item.width / 2 - center.x, y: item.y + item.height / 2 - center.y },
            delta,
          );
          return {
            ...item,
            x: center.x + offset.x - item.width / 2,
            y: center.y + offset.y - item.height / 2,
            rotation: item.rotation + delta,
          };
        }),
      );
    } else if (g.type === 'corner') {
      const e = targets[0];
      if (!g.corner) return;
      const local = unskewVector(rotate({ x: dx, y: dy }, -e.rotation), e.skewX ?? 0, e.skewY ?? 0);
      const directionX = g.corner.endsWith('Left') ? 1 : -1;
      const directionY = g.corner.startsWith('top') ? 1 : -1;
      const radii = resolveCornerRadii(e);
      const radius = Math.max(0, Math.min(
        Math.min(e.width, e.height) / 2,
        radii[g.corner] + (directionX * local.x + directionY * local.y) / Math.SQRT2,
      ));
      changeDuringGesture(g, g.base.map(item => item.id === e.id
        ? { ...item, cornerRadii: { ...radii, [g.corner!]: radius }, cornerRoundingEnabled: true }
        : item));
    } else if (g.box) {
      // Scale a multiple selection as a unit; uniform scale preserves rotated artwork and text.
      const box = g.box,
        h = g.handle!;
      const west = h.includes('w'),
        east = h.includes('e'),
        north = h.includes('n'),
        south = h.includes('s');
      const sx = (box.width + (east ? dx : west ? -dx : 0)) / box.width;
      const sy = (box.height + (south ? dy : north ? -dy : 0)) / box.height;
      let scale =
        (east || west) && !(north || south)
          ? sx
          : (north || south) && !(east || west)
            ? sy
            : Math.abs(sx - 1) > Math.abs(sy - 1)
              ? sx
              : sy;
      scale = Math.max(scale, ...targets.map((item) => Math.max(2 / item.width, 2 / item.height)));
      const x = box.x + (west ? box.width * (1 - scale) : east ? 0 : (box.width * (1 - scale)) / 2);
      const y =
        box.y + (north ? box.height * (1 - scale) : south ? 0 : (box.height * (1 - scale)) / 2);
      changeDuringGesture(
        g,
        g.base.map((item) =>
          targets.some((target) => target.id === item.id)
            ? {
                ...item,
                x: x + (item.x - box.x) * scale,
                y: y + (item.y - box.y) * scale,
                width: item.width * scale,
                height: item.height * scale,
                ...(item.fontSize !== undefined ? { fontSize: item.fontSize * scale } : {}),
                ...(item.radius !== undefined ? { radius: item.radius * scale } : {}),
                ...(item.cornerRadii !== undefined ? { cornerRadii: {
                  topLeft: item.cornerRadii.topLeft * scale,
                  topRight: item.cornerRadii.topRight * scale,
                  bottomRight: item.cornerRadii.bottomRight * scale,
                  bottomLeft: item.cornerRadii.bottomLeft * scale,
                } } : {}),
                ...(item.strokeWidth !== undefined
                  ? { strokeWidth: item.strokeWidth * scale }
                  : {}),
                ...(item.letterSpacing !== undefined
                  ? { letterSpacing: item.letterSpacing * scale }
                  : {}),
                ...(item.note ? { note: { ...item.note, minHeight: item.note.minHeight * scale } } : {}),
              }
            : item,
        ),
      );
    } else {
      const e = targets[0],
        h = g.handle!;
      const local = unskewVector(rotate({ x: dx, y: dy }, -e.rotation), e.skewX ?? 0, e.skewY ?? 0);
      const west = h.includes('w'),
        east = h.includes('e'),
        north = h.includes('n'),
        south = h.includes('s');
      let width = Math.max(2, e.width + (east ? local.x : west ? -local.x : 0));
      let height = Math.max(2, e.height + (south ? local.y : north ? -local.y : 0));
      const plainText=e.kind==='text'&&!e.note&&!e.textCurve;
      const scaleText=plainText&&((east||west)&&(north||south)||!(east||west));
      if(plainText && !scaleText){
        width=Math.max(minimumTextWidth(e),width);
        height=fitTextElement({...e,textWidth:undefined,width}).height;
      }
      if (scaleText && (east || west) && (north || south)) {
        // Project the pointer onto the box diagonal. Choosing whichever axis
        // has the largest percentage change amplifies tiny vertical movements
        // by the aspect ratio of a wide title.
        const alongX = (east ? 1 : -1) * local.x;
        const alongY = (south ? 1 : -1) * local.y;
        const scale = Math.max(2 / e.width, 2 / e.height,
          1 + (alongX * e.width + alongY * e.height) / (e.width ** 2 + e.height ** 2));
        width = e.width * scale;
        height = e.height * scale;
      } else if ((event.shiftKey && !plainText) || scaleText || (e.kind === 'text' && !!e.textCurve)) {
        const ratio = e.width / e.height;
        if ((east || west) && !(north || south)) height = width / ratio;
        else if ((north || south) && !(east || west)) width = height * ratio;
        else if (Math.abs(width / e.width - 1) > Math.abs(height / e.height - 1))
          height = width / ratio;
        else width = height * ratio;
        const scale = Math.max(width / e.width, 2 / e.width, 2 / e.height);
        width = e.width * scale;
        height = e.height * scale;
      }
      const textScale=width/e.width;
      if(plainText&&scaleText)height=fitTextElement({...e,width,textWidth:undefined,fontSize:(e.fontSize??48)*textScale,letterSpacing:(e.letterSpacing??0)*textScale}).height;
      const offset = rotate(
        skewVector({
          x: ((east ? 1 : west ? -1 : 0) * (width - e.width)) / 2,
          y: ((south ? 1 : north ? -1 : plainText ? 1 : 0) * (height - e.height)) / 2,
        }, e.skewX ?? 0, e.skewY ?? 0),
        e.rotation,
      );
      const x = e.x + e.width / 2 + offset.x - width / 2;
      const y = e.y + e.height / 2 + offset.y - height / 2;
      changeDuringGesture(
        g,
        g.base.map((item) => (item.id === e.id ? fitTextElement({ ...item, x, y, width, height,
          ...(e.kind === 'text' && (e.textCurve || scaleText) ? {
            fontSize: (e.fontSize ?? 48) * textScale,
            ...(e.letterSpacing == null ? {} : { letterSpacing: e.letterSpacing * textScale }),
          } : {}),
          ...(plainText ? {textWidth:undefined}:{}),
          ...(item.note && (north || south) ? { note: { ...item.note, minHeight: height } } : {}),
        }) : item)),
      );
    }
  };
  const endGesture = (event?: ReactPointerEvent) => {
    const drawingGesture = drawing.current;
    if (drawingGesture && (!event || drawingGesture.pointerId === event.pointerId)) {
      const last = event ? point(event) : drawingGesture.points.at(-1);
      if (last) drawingGesture.points.push(last);
      const points = drawingGesture.points;
      drawing.current = null;
      if (drawingGesture.capture.hasPointerCapture(drawingGesture.pointerId))
        drawingGesture.capture.releasePointerCapture(drawingGesture.pointerId);
      setDrawPreview([]);
      if (event?.type === 'pointercancel') {
        if (drawingGesture.checkpointed && drawingGesture.base) onChangeElements(drawingGesture.base, false);
        return;
      }
      if (drawingGesture.tool === 'eraser') return;
      if (points.length > 1) {
        const padding = Math.max(2, drawWidth * 1.5);
        const minX = Math.min(...points.map((p) => p.x)) - padding;
        const minY = Math.min(...points.map((p) => p.y)) - padding;
        const width = Math.max(4, Math.max(...points.map((p) => p.x)) - minX + padding);
        const height = Math.max(4, Math.max(...points.map((p) => p.y)) - minY + padding);
        const factor = Math.max(1, width / 4096, height / 4096);
        const normalized = points.map(p => ({ x: (p.x - minX) / factor, y: (p.y - minY) / factor }));
        const d = drawingGesture.tool === 'line'
          ? `M${normalized[0].x} ${normalized[0].y}L${normalized.at(-1)!.x} ${normalized.at(-1)!.y}`
          : smoothStroke(normalized);
        onDrawElement(element('vector', {
          name: drawingGesture.tool === 'marker' ? 'Marca-texto' : drawingGesture.tool === 'line' ? 'Linha desenhada' : 'Desenho',
          drawing: true,
          x: minX,
          y: minY,
          width,
          height,
          fill: drawColor,
          opacity: drawingGesture.tool === 'marker' ? 0.55 : 1,
          strokeWidth: drawingGesture.tool === 'marker' ? drawWidth * 3 : drawWidth,
          vectorViewBox: [width / factor, height / factor],
          vectorPaths: [{ tag: 'path', attrs: { d } }],
          vectorStyle: 'outline',
        }));
      }
      onDrawingComplete();
      return;
    }
    const g = gesture.current;
    if (!g || (event && g.pointerId !== event.pointerId)) return;
    if (!board && g.backgroundTap && !g.backgroundTap.moved && !g.additive && event?.type === 'pointerup' &&
      Math.hypot(event.clientX - g.backgroundTap.clientX, event.clientY - g.backgroundTap.clientY) < 4)
      onSelectBackground?.();
    let editOnRelease: DesignElement | undefined;
    if (g.textTap) {
      const tap = g.textTap;
      const now = performance.now();
      const touch = tap.pointerType === 'touch';
      const cleanTap = event?.type === 'pointerup' && !g.checkpointed && !tap.moved &&
        (!touch || now - tap.startedAt <= 400) &&
        Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) < (touch ? 6 : 2);
      lastTextTap.current = cleanTap
        ? { id: tap.id, time: now, clientX: event!.clientX, clientY: event!.clientY, pointerType: tap.pointerType }
        : null;
      doubleClickText.current = null;
      const previous = tap.previous;
      if (cleanTap && previous?.id === tap.id && previous.pointerType === tap.pointerType &&
        tap.startedAt - previous.time <= (touch ? 450 : 2000) &&
        Math.hypot(tap.clientX - previous.clientX, tap.clientY - previous.clientY) <= 24) {
        if (touch) editOnRelease = elementsRef.current.find(e => e.id === tap.id && e.kind === 'text' && !e.locked && !e.hidden);
        else doubleClickText.current = { id: tap.id, time: now };
      }
    }
    gesture.current = null;
    if (event?.pointerType === 'touch') touchPoints.current.delete(event.pointerId);
    touchPoints.current.delete(g.pointerId);
    if (event?.type === 'pointercancel' && g.checkpointed) onChangeElements(g.base, false);
    if (g.capture.hasPointerCapture(g.pointerId)) g.capture.releasePointerCapture(g.pointerId);
    setMarquee(null);
    setGuides({});
    setRotationHint(null);
    setTextResizeHint(null);
    setMoving(false);
    if (editOnRelease) {
      // A completed, unmoved second tap distinguishes editing from a second-tap drag.
      // Focus synchronously in pointerup to keep the mobile keyboard user-activated.
      lastTextTap.current = null;
      event?.preventDefault();
      const next = { id: editOnRelease.id, text: editOnRelease.text ?? '' };
      flushSync(() => { onSelect([next.id]); editingRef.current = next; setEditing(next); });
      textarea.current?.focus({ preventScroll: true });
      textarea.current?.select();
    }
  };
  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (drawing.current) {
        const draw = drawing.current;
        drawing.current = null;
        if (draw.checkpointed && draw.base) callbacks.current.onChangeElements(draw.base, false);
        if (draw.capture.hasPointerCapture(draw.pointerId)) draw.capture.releasePointerCapture(draw.pointerId);
        setDrawPreview([]);
        onDrawingComplete(true);
        return;
      }
      if (!gesture.current) return;
      const g = gesture.current;
      if (g.checkpointed) callbacks.current.onChangeElements(g.base, false);
      gesture.current = null;
      setTextResizeHint(null);
      if (g.capture.hasPointerCapture(g.pointerId)) g.capture.releasePointerCapture(g.pointerId);
      setMarquee(null);
      setGuides({});
      setRotationHint(null);
      setMoving(false);
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [onDrawingComplete]);
  const handlePoints: [Handle, number, number][] = frame
    ? [
        ['nw', 0, 0],
        ['n', frame.width / 2, 0],
        ['ne', frame.width, 0],
        ['e', frame.width, frame.height / 2],
        ['se', frame.width, frame.height],
        ['s', frame.width / 2, frame.height],
        ['sw', 0, frame.height],
        ['w', 0, frame.height / 2],
      ]
    : [];
  const textHandles = single?.kind === 'text' && !single.note && !single.textCurve;
  const visibleHandles = textHandles ? handlePoints.filter(([handle]) => handle !== 'n' && handle !== 's') : handlePoints;
  const cornerRadiusHandlePoints: [CornerName, number, number][] = single && isCornerRoundingEnabled(single) &&
    ['rect', 'image', 'video'].includes(single.kind) && !single.imageFrame
    ? (() => {
        const radii = resolveCornerRadii(single);
        const inset = Math.min(14 / zoom, single.width / 6, single.height / 6);
        const offset = (radius: number, dimension: number) =>
          Math.min(inset + radius / Math.SQRT2, Math.max(0, dimension / 2 - 6 / zoom));
        return [
          ['topLeft', offset(radii.topLeft, single.width), offset(radii.topLeft, single.height)],
          ['topRight', single.width - offset(radii.topRight, single.width), offset(radii.topRight, single.height)],
          ['bottomRight', single.width - offset(radii.bottomRight, single.width),
            single.height - offset(radii.bottomRight, single.height)],
          ['bottomLeft', offset(radii.bottomLeft, single.width), single.height - offset(radii.bottomLeft, single.height)],
        ] as [CornerName, number, number][];
      })()
    : [];
  const contextItems = contextMenu
    ? page.elements.filter((item) => contextMenu.ids.includes(item.id))
    : [];
  const canDuplicate = contextItems.some((item) => !item.locked && !item.hidden);
  const canDelete = contextItems.some((item) => !item.locked);

  return (
    <div
      ref={stageRoot}
      className={`canvas-stage${preview ? ' stage-preview' : ''}${board ? ' whiteboard-stage' : ''}${(panMode || spacePan) ? ' stage-panning' : ''}${colorPickerActive ? ' stage-eyedropper' : ''}`}
      onPointerDownCapture={(event) => {
        if (colorPickerActive && onPickColor && !preview && svg.current) {
          const target = event.target instanceof Element ? event.target : null;
          if (target?.closest('.axis-eyedropper-bar, .floating-tools, .placement-hint')) return;
          event.preventDefault();
          event.stopPropagation();
          const elNode = target?.closest('[data-element-id]');
          const elementId = elNode?.getAttribute('data-element-id');
          const pickedEl = elementId ? elementsRef.current.find((item) => item.id === elementId) : undefined;
          const pt = point(event);
          if (pickedEl) {
            if (pickedEl.kind === 'image') {
              void sampleImagePixel(pickedEl, pt).then((sampled) => {
                const fallback = pickElementColorValue(pickedEl) ?? page.background;
                const hex = sampled ?? fallback;
                if (hex) {
                  onPickColor({
                    hex,
                    rgb: hexToRgbString(hex),
                    source: pickedEl.name || 'Imagem',
                  });
                }
              });
            } else {
              const hex = pickElementColorValue(pickedEl) ?? page.background;
              onPickColor({
                hex,
                rgb: hexToRgbString(hex),
                source: pickedEl.name || (pickedEl.kind === 'text' ? 'Texto' : 'Elemento'),
              });
            }
          } else if (target?.closest('.stage-canvas')) {
            const hex = page.background.toUpperCase();
            onPickColor({
              hex,
              rgb: hexToRgbString(hex),
              source: 'Fundo da página',
            });
          }
          return;
        }
        const target = event.target instanceof Element ? event.target : null;
        if (!target?.closest('.stage-element, .stage-element-locked')) {
          lastTextTap.current = null;
          doubleClickText.current = null;
        }
        if (!target?.closest('.stage-context-menu'))
          setContextMenu(null);
        if (
          !preview &&
          editingRef.current &&
          !target?.closest('.stage-text-editor, .stage-context-menu')
        ) {
          finishText(true);
          if (!target?.closest('.stage-element, .stage-element-locked, .stage-handle, .stage-rotate, .stage-corner-radius-handle'))
            onSelect([]);
        }
      }}
    >
      {toolbar}
      {placement && !preview && <div className="placement-hint">
        <span>Clique na página para colocar {placement.note ? 'a nota' : 'a assinatura'}</span>
        <button aria-label="Cancelar posicionamento" onClick={onCancelPlacement}><X size={14} /></button>
      </div>}
      <div
        ref={workspace}
        tabIndex={-1}
        className={`canvas-workspace${moving ? ' stage-moving' : ''}${drawingTool !== 'select' ? ' stage-drawing' : ''}${placement ? ' stage-placing' : ''}`}
        onScroll={event => {
          if (!board) return;
          const node = event.currentTarget;
          onViewCenter?.({ x: world.x + (node.scrollLeft + node.clientWidth / 2) / zoomRef.current, y: world.y + (node.scrollTop + node.clientHeight / 2) / zoomRef.current });
        }}
        onPointerMoveCapture={(event) => {
          const pan = mousePan.current;
          if (pan && event.pointerId === pan.id) {
            event.preventDefault(); event.stopPropagation();
            event.currentTarget.scrollLeft = pan.left - event.clientX + pan.x;
            event.currentTarget.scrollTop = pan.top - event.clientY + pan.y;
            return;
          }
          if (placement && svg.current) setPlacementPoint(point(event));
          handleTouchPointerMove(event);
        }}
        onPointerLeave={() => { if (placement) setPlacementPoint(null); }}
        onPointerUpCapture={event => {
          if (mousePan.current?.id === event.pointerId) { mousePan.current = null; setMoving(false); event.stopPropagation(); event.currentTarget.releasePointerCapture(event.pointerId); return; }
          handleTouchPointerEnd(event);
        }}
        onPointerCancelCapture={event => { mousePan.current = null; setMoving(false); handleTouchPointerEnd(event); }}
        onPointerMove={move}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onLostPointerCapture={() => endGesture()}
        onPointerDownCapture={(event) => {
          if (board && !preview && event.pointerType !== 'touch' && (event.button === 1 || (event.button === 0 && (panMode || spacePressed.current))) &&
            !(event.target as Element).closest('.stage-text-editor')) {
            event.preventDefault(); event.stopPropagation(); finishText(true);
            pendingBoardFit.current = null;
            mousePan.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, top: event.currentTarget.scrollTop };
            event.currentTarget.setPointerCapture(event.pointerId); setMoving(true); return;
          }
          if (handleTouchPointerDown(event)) return;
          if (!preview && placement && onPlaceElement && event.button === 0 && svg.current) {
            const location = point(event);
            if (!board && (location.x < 0 || location.x > doc.width || location.y < 0 || location.y > doc.height)) return;
            event.preventDefault(); event.stopPropagation(); finishText(true);
            const placed = placementAt(location)!;
            flushSync(() => onPlaceElement(placed));
            if (placed.note) {
              const next = { id: placed.id, text: placed.text ?? '' };
              flushSync(() => { editingRef.current = next; setEditing(next); });
              textarea.current?.focus({ preventScroll: true });
            }
            return;
          }
          if (preview || drawingTool === 'select' || event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation();
          finishText(true);
          onSelect([]);
          setContextMenu(null);
          const start = point(event);
          drawing.current = {
            pointerId: event.pointerId,
            capture: event.currentTarget,
            points: [start],
            tool: drawingTool,
            ...(drawingTool === 'eraser' ? { base: [...elementsRef.current], checkpointed: false } : {}),
          };
          if (drawingTool === 'eraser') eraseAt(event);
          else setDrawPreview([start]);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerDown={(event) => {
          if (event.target === event.currentTarget && !preview) {
            finishText(true);
            onSelect([]);
            event.currentTarget.focus({ preventScroll: true });
          }
        }}
        onContextMenu={event => {
          if (!(event.target as Element).closest('.stage-text-editor')) openContextMenu(event);
        }}
        onDragOver={event => {
          const id = (event.target as Element).closest('[data-element-id]')?.getAttribute('data-element-id');
          const frame = page.elements.find(item => item.id === id && item.imageFrame && !item.locked && !item.hidden);
          if (!preview && frame && onFrameImage && (event.dataTransfer.types.includes('Files') || event.dataTransfer.types.includes('application/x-axis-image'))) {
            event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDropFrameId(frame.id);
          } else setDropFrameId(null);
        }}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropFrameId(null); }}
        onDrop={event => {
          setDropFrameId(null);
          const id = (event.target as Element).closest('[data-element-id]')?.getAttribute('data-element-id');
          const frame = page.elements.find(item => item.id === id && item.imageFrame && !item.locked && !item.hidden);
          if (preview || !frame || !onFrameImage) return;
          event.preventDefault();
          const file = Array.from(event.dataTransfer.files).find(file => file.type.startsWith('image/'));
          if (file) { onSelect([frame.id]); onFrameImage(frame.id, file); return; }
          try {
            const image = JSON.parse(event.dataTransfer.getData('application/x-axis-image'));
            if (typeof image.src === 'string' && typeof image.name === 'string' &&
              (/^data:image\/(png|jpeg|webp|gif);base64,/i.test(image.src) || /^\/photos\/[a-z-]+\.jpg$/.test(image.src))) {
              onSelect([frame.id]); onFrameImage(frame.id, image);
            }
          } catch { /* Other drag payloads are not image assets. */ }
        }}
      >
        <div
          ref={stageSurface}
          className={`stage-surface${backgroundSelected && !preview && !board ? ' stage-background-selected' : ''}`}
          data-background-selected={backgroundSelected && !preview && !board ? 'true' : undefined}
          style={{ width: world.width * zoom, height: world.height * zoom }}
        >
          <svg
            ref={svg}
            xmlns="http://www.w3.org/2000/svg"
            className="stage-canvas"
            data-testid="design-canvas"
            viewBox={`${world.x} ${world.y} ${world.width} ${world.height}`}
            width={world.width * zoom}
            height={world.height * zoom}
            role="img"
            aria-label={board ? `${page.name}, quadro branco` : `${page.name}, ${doc.width} por ${doc.height} pixels`}
            style={{ background: page.background }}
            onPointerDown={(event) => {
              if (preview || event.button !== 0) return;
              finishText(true);
              if (!event.shiftKey) onSelect([]);
              startGesture(event, 'marquee', event.shiftKey ? selected : []);
            }}
          >
            <defs>
              <clipPath id={clipId}>
                <rect {...world} />
              </clipPath>
              <pattern id={gridId} width={board ? 20 / zoom : 40} height={board ? 20 / zoom : 40} patternUnits="userSpaceOnUse">
                {board ? <circle cx={2 / zoom} cy={2 / zoom} r={0.8 / zoom} fill="#c7d4e4" /> : <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="#807b96"
                  strokeOpacity=".17"
                  strokeWidth={1 / zoom}
                />}
              </pattern>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect data-testid="page-background" {...world} fill={page.background} />
              {board && showGrid && !preview && <rect {...world} fill={`url(#${gridId})`} pointerEvents="none" />}
              {page.elements
                .filter((e) => !e.hidden)
                .map((e) => (
                  <g
                    key={e.id}
                    id={e.id}
                    data-element-id={e.id}
                    data-image-frame={e.imageFrame}
                    data-kind={e.kind}
                    data-note={e.note ? 'true' : undefined}
                    data-locked={e.locked ? 'true' : 'false'}
                    className={
                      !preview ? `${e.locked ? 'stage-element-locked' : 'stage-element'}${dropFrameId === e.id ? ' stage-frame-drop' : ''}` : undefined
                    }
                    onPointerDown={(event) => {
                      selectElement(event, e);
                    }}
                    onContextMenu={(event) => openContextMenu(event, e)}
                    onDoubleClick={(event) => {
                      const target = e;
                      if (!preview && !target.locked && target.imageFrame) {
                        event.stopPropagation(); endGesture(); onSelect([target.id]); onEditFrame?.(target.id); return;
                      }
                      if (preview || target.locked || target.kind !== 'text') return;
                      event.stopPropagation();
                      if (editingRef.current?.id === target.id) return;
                      if (doubleClickText.current?.id !== target.id ||
                        performance.now() - doubleClickText.current.time > 1000) return;
                      doubleClickText.current = null;
                      lastTextTap.current = null;
                      endGesture();
                      onSelect([target.id]);
                      setEditing({ id: target.id, text: target.text ?? '' });
                    }}
                  >
                    {e.kind === 'video' && playingVideoId === e.id ? <g>
                      <defs><clipPath id={`video-edit-clip-${e.id}`}><path d={roundedRectPath(e.width, e.height, resolveCornerRadii(e))} /></clipPath></defs>
                      <foreignObject className="stage-video-playback" x={0} y={0} width={e.width} height={e.height}
                        opacity={e.opacity} clipPath={`url(#video-edit-clip-${e.id})`}
                        transform={`translate(${e.x} ${e.y}) rotate(${e.rotation} ${e.width / 2} ${e.height / 2}) ${skewTransform(e.width, e.height, e.skewX ?? 0, e.skewY ?? 0) ?? ''}`}>
                        <VideoPlayer element={e} editing scale={zoom} onClose={onStopVideo} />
                      </foreignObject>
                    </g> : <g visibility={editing?.id === e.id && !e.note ? 'hidden' : 'visible'}>
                      <ElementView e={editing?.id === e.id && e.note ? textElement! : e}
                        hideText={editing?.id === e.id && !!e.note} />
                    </g>}
                    {!preview && playingVideoId !== e.id && (
                      <rect
                        x={0}
                        y={0}
                        width={e.width}
                        height={editing?.id === e.id && e.note ? textElement!.height : e.height}
                        transform={`translate(${e.x} ${e.y}) rotate(${e.rotation} ${e.width / 2} ${e.height / 2}) ${skewTransform(e.width, e.height, e.skewX ?? 0, e.skewY ?? 0) ?? ''}`}
                        fill="transparent"
                        className="stage-hitarea"
                      />
                    )}
                    {e.kind === 'video' && single?.id === e.id && playingVideoId !== e.id && onPlayVideo && <g role="button" tabIndex={0} aria-label="Reproduzir vídeo no editor"
                      className="stage-video-play-action" transform={`translate(${e.x + e.width / 2} ${e.y + e.height / 2})`}
                      onPointerDown={event => { event.stopPropagation(); event.preventDefault(); }} onClick={event => { event.stopPropagation(); onPlayVideo(e.id); }}
                      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onPlayVideo(e.id); } }}>
                      <circle r={22 / zoom} fill="transparent" />
                    </g>}
                  </g>
                ))}
              {drawPreview.length > 0 && (
                <path
                  d={drawingTool === 'line'
                    ? drawPreview.map((p, index) => `${index ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
                    : smoothStroke(drawPreview)}
                  fill="none"
                  stroke={drawColor}
                  strokeWidth={drawingTool === 'marker' ? drawWidth * 3 : drawWidth}
                  strokeOpacity={drawingTool === 'marker' ? 0.55 : 1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
              )}
              {showGrid && !preview && !board && (
                <rect
                  width={doc.width}
                  height={doc.height}
                  fill={`url(#${gridId})`}
                  pointerEvents="none"
                />
              )}
              {placement && !preview && <g opacity={0.62} pointerEvents="none">
                <ElementView e={placementAt(placementPoint ?? { x: doc.width / 2, y: doc.height / 2 })!} />
              </g>}
            </g>
            {!preview && !editing && (
              <g className="stage-selection" fill="none" stroke="#7955e8" strokeWidth={1.5 / zoom}>
                {page.elements
                  .filter((e) => selected.includes(e.id) && e.locked && !e.hidden)
                  .map((e) => (
                    <g
                      key={e.id}
                      transform={`translate(${e.x} ${e.y}) rotate(${e.rotation} ${e.width / 2} ${e.height / 2}) ${skewTransform(e.width, e.height, e.skewX ?? 0, e.skewY ?? 0) ?? ''}`}
                    >
                      <rect
                        width={e.width}
                        height={e.height}
                        stroke="#8c95aa"
                        strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                        strokeWidth={1.5 / zoom}
                      />
                      <g
                        role="button"
                        tabIndex={0}
                        aria-label={`Desbloquear ${e.name} pela tela`}
                        transform={`translate(${Math.max(0, e.width - 22 / zoom)} ${-28 / zoom}) scale(${1 / zoom})`}
                        fill="#ffffff"
                        stroke="#8c95aa"
                        strokeWidth="1.5"
                        style={{ cursor: 'pointer', pointerEvents: 'all' }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          event.preventDefault();
                          onChangeElements(
                            page.elements.map((item) =>
                              item.id === e.id ? { ...item, locked: false } : item,
                            ),
                          );
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onChangeElements(
                              page.elements.map((item) =>
                                item.id === e.id ? { ...item, locked: false } : item,
                              ),
                            );
                          }
                        }}
                      >
                        <rect width="22" height="22" rx="5" />
                        <path d="M7 10V7a4 4 0 0 1 8 0v3M6 10h10v8H6z" fill="none" />
                      </g>
                    </g>
                  ))}
                {editable.length > 1 &&
                  editable.map((e) => (
                    <g key={e.id}
                      transform={`translate(${e.x} ${e.y}) rotate(${e.rotation} ${e.width / 2} ${e.height / 2}) ${skewTransform(e.width, e.height, e.skewX ?? 0, e.skewY ?? 0) ?? ''}`}>
                    <rect
                      x={0}
                      y={0}
                      width={e.width}
                      height={e.height}
                      strokeOpacity=".45"
                      pointerEvents="none"
                    />
                    </g>
                  ))}
                {frame && (
                  <g
                    transform={`translate(${frame.x} ${frame.y}) rotate(${single?.rotation ?? 0} ${frame.width / 2} ${frame.height / 2}) ${single ? skewTransform(frame.width, frame.height, single.skewX ?? 0, single.skewY ?? 0) ?? '' : ''}`}
                  >
                    <rect width={frame.width} height={frame.height} pointerEvents="none" />
                    <path d={`M ${frame.width / 2} 0 V ${-36 / zoom}`} pointerEvents="none" />
                    <g
                      transform={`translate(${frame.width / 2} ${-36 / zoom})`}
                      className="stage-rotate"
                      aria-label="Girar seleção"
                      data-testid="rotate-handle"
                      onPointerDown={(event) =>
                        startGesture(
                          event,
                          'rotate',
                          editable.map((item) => item.id),
                        )
                      }
                    >
                      <circle r={12 / zoom} fill="transparent" stroke="none" className="stage-control-hit stage-control-mouse" />
                      <circle r={18 / zoom} fill="transparent" stroke="none" className="stage-control-hit stage-control-touch" />
                      <circle r={6 / zoom} fill="white" className="stage-control-dot" pointerEvents="none" />
                    </g>
                    {visibleHandles.map(([handle, x, y]) => (
                      <g
                        key={handle}
                        transform={`translate(${x} ${y})`}
                        className={`stage-handle stage-handle-${handle}${textHandles ? ' stage-text-handle' : ''}`}
                        style={{ cursor: resizeCursor(handle, single?.rotation ?? 0) }}
                        aria-label={`Redimensionar ${handle}`}
                        onPointerDown={(event) =>
                          startGesture(
                            event,
                            'resize',
                            editable.map((item) => item.id),
                            handle,
                          )
                        }
                      >
                        {/* Grow outward from the border, keeping the interior easy to select and drag. */}
                        {([['mouse', 20], ['touch', 36]] as const).map(([device, size]) => {
                          const radiusX = Math.min(size / (2 * zoom), frame.width / 4);
                          const radiusY = Math.min(size / (2 * zoom), frame.height / 4);
                          const insideX = Math.min(5 / zoom, radiusX);
                          const insideY = Math.min(5 / zoom, radiusY);
                          const left = handle.includes('e') ? insideX : radiusX;
                          const right = handle.includes('w') ? insideX : radiusX;
                          const top = handle.includes('s') ? insideY : radiusY;
                          const bottom = handle.includes('n') ? insideY : radiusY;
                          return <rect key={device} x={-left} y={-top}
                            width={left + right} height={top + bottom} fill="transparent" stroke="none"
                            className={`stage-control-hit stage-control-${device}`} />;
                        })}
                        <rect x={(textHandles && (handle === 'e' || handle === 'w') ? -3 : -5) / zoom}
                          y={(textHandles && (handle === 'e' || handle === 'w') ? -10 : -5) / zoom}
                          width={(textHandles && (handle === 'e' || handle === 'w') ? 6 : 10) / zoom}
                          height={(textHandles && (handle === 'e' || handle === 'w') ? 20 : 10) / zoom}
                          rx={(textHandles ? 3 : 2) / zoom} fill="white" className="stage-control-dot" pointerEvents="none"
                          data-testid={`resize-${handle}`} />
                      </g>
                    ))}
                    {cornerRadiusHandlePoints.map(([corner, x, y]) => {
                      const element = single!;
                      const radii = resolveCornerRadii(element);
                      const radiusMax = Math.min(element.width, element.height) / 2;
                      const label = ({
                        topLeft: 'superior esquerdo',
                        topRight: 'superior direito',
                        bottomRight: 'inferior direito',
                        bottomLeft: 'inferior esquerdo',
                      } as const)[corner];
                      return <g
                        key={corner}
                        transform={`translate(${x} ${y})`}
                        className="stage-corner-radius-handle"
                        role="slider"
                        tabIndex={0}
                        aria-label={`Arredondamento do canto ${label}`}
                        aria-valuemin={0}
                        aria-valuemax={Math.round(radiusMax)}
                        aria-valuenow={Math.round(radii[corner])}
                        onPointerDown={event => startGesture(event, 'corner', [element.id], undefined, corner)}
                        onKeyDown={event => {
                          const step = event.shiftKey ? 10 : 1;
                          const direction = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1
                            : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
                          if (!direction) return;
                          event.preventDefault();
                          const radius = Math.max(0, Math.min(radiusMax, radii[corner] + direction * step));
                          onCheckpoint();
                          onChangeElements(page.elements.map(item => item.id === element.id
                            ? { ...item, cornerRadii: { ...radii, [corner]: radius }, cornerRoundingEnabled: true }
                            : item));
                        }}
                      >
                        <circle r={11 / zoom} fill="transparent" className="stage-control-hit stage-control-mouse" />
                        <circle r={20 / zoom} fill="transparent" className="stage-control-hit stage-control-touch" />
                        <circle r={5.5 / zoom} fill="white" stroke="#7955e8" className="stage-control-dot" pointerEvents="none" data-testid={`corner-radius-${corner}`} />
                      </g>;
                    })}
                  </g>
                )}
                {visibleGuides.x && (
                  <line
                    data-testid="alignment-guide-x"
                    x1={visibleGuides.x.value}
                    x2={visibleGuides.x.value}
                    y1={visibleGuides.x.from}
                    y2={visibleGuides.x.to}
                    stroke="#e75bb1"
                    strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                    pointerEvents="none"
                  />
                )}
                {visibleGuides.y && (
                  <line
                    data-testid="alignment-guide-y"
                    x1={visibleGuides.y.from}
                    x2={visibleGuides.y.to}
                    y1={visibleGuides.y.value}
                    y2={visibleGuides.y.value}
                    stroke="#e75bb1"
                    strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                    pointerEvents="none"
                  />
                )}
                {visibleGuides.x?.gap && guideBox && (
                  <GapGuide axis="x" guide={visibleGuides.x} box={guideBox} zoom={zoom} />
                )}
                {visibleGuides.y?.gap && guideBox && (
                  <GapGuide axis="y" guide={visibleGuides.y} box={guideBox} zoom={zoom} />
                )}
                {marquee && (
                  <rect
                    x={Math.min(marquee.start.x, marquee.end.x)}
                    y={Math.min(marquee.start.y, marquee.end.y)}
                    width={Math.abs(marquee.end.x - marquee.start.x)}
                    height={Math.abs(marquee.end.y - marquee.start.y)}
                    fill="#7955e8"
                    fillOpacity=".09"
                    strokeWidth={1 / zoom}
                    pointerEvents="none"
                  />
                )}
              </g>
            )}
          </svg>
          {textElement && editing && (
            <textarea
              ref={textarea}
              className="stage-text-editor"
              aria-label={textElement.note ? 'Editar nota adesiva' : 'Editar texto no design'}
              placeholder={textElement.note ? 'Adicionar texto' : undefined}
              maxLength={textElement.note ? 10000 : 100000}
              spellCheck={false}
              value={editing.text}
              style={
                {
                  left: (textElement.x - world.x) * zoom,
                  top: (textElement.y - world.y) * zoom,
                  width: textElement.width * zoom,
                  height: textElement.height * zoom,
                  transform: `rotate(${textElement.rotation}deg) skewX(${textElement.skewX ?? 0}deg) skewY(${textElement.skewY ?? 0}deg) scale(${textElement.flipX ? -1 : 1}, ${textElement.flipY ? -1 : 1})`,
                  color: textElement.fill,
                  fontSize: (textElement.fontSize ?? 48) * zoom,
                  fontFamily: textElement.fontFamily ?? 'DM Sans',
                  fontWeight: textElement.fontWeight ?? 400,
                  fontStyle: textElement.fontStyle,
                  lineHeight: textElement.lineHeight ?? 1.2,
                  letterSpacing: (textElement.letterSpacing ?? 0) * zoom,
                  textAlign: textElement.textAlign ?? 'left',
                  ...(textElement.note ? {
                    padding: `${notePadding(textElement) * zoom}px`,
                    paddingBottom: (notePadding(textElement) * 2 + (textElement.fontSize ?? 20) * 1.2 + 12) * zoom,
                    background: 'transparent', overflowWrap: 'anywhere',
                  } : {}),
                } as CSSProperties
              }
              onChange={(event) => {
                const next = { id: editing.id, text: event.target.value };
                editingRef.current = next;
                setEditing(next);
              }}
              onBlur={() => finishText(true)}
              onPointerDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Escape') {
                  event.preventDefault();
                  finishText(false);
                }
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  finishText(true);
                }
              }}
            />
          )}
        </div>
      </div>
      {rotationHint && !preview && (
        <output className="stage-rotation-hint" data-testid="rotation-angle" aria-label="Ângulo de rotação"
          style={{ left: rotationHint.x, top: rotationHint.y }}>
          {rotationHint.angle}°
        </output>
      )}
      {textResizeHint && single?.id === textResizeHint.id && !preview && (
        <output className="stage-text-resize-hint" data-testid="text-resize-hint" aria-label="Medidas do texto"
          style={{ left: Math.max(12, Math.min(textResizeHint.x - 88, window.innerWidth - 190)),
            top: Math.max(12, Math.min(textResizeHint.y - 76, window.innerHeight - 64)) }}>
          <strong>{textResizeHint.mode === 'width' ? 'Largura do texto' : 'Tamanho da fonte'}</strong>
          <span>{textResizeHint.mode === 'width' ? `${Math.round(single.width)} px` : `${Number((single.fontSize ?? 48).toFixed(1))}`}
            <small>{textResizeHint.mode === 'width' ? `${Math.round(single.height)} px de altura` : `${Math.round(single.width)} × ${Math.round(single.height)} px`}</small>
          </span>
        </output>
      )}
      {contextMenu && !preview && (
        <div
          className="stage-context-menu"
          role="menu"
          aria-label={contextMenu.ids.length ? 'Ações do elemento' : 'Ações do quadro'}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onPointerDown={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          {onPasteImage && <button role="menuitem" onClick={() => { setContextMenu(null); onPasteImage(); }}>
            <ClipboardPaste size={15} /><span>Colar imagem</span><kbd>Ctrl+V</kbd>
          </button>}
          {contextMenu.ids.length > 0 && <>
          <button role="menuitem" onClick={() => runContextAction('copy')}>
            <Copy size={15} />
            <span>Copiar</span>
            <kbd>Ctrl+C</kbd>
          </button>
          <button
            role="menuitem"
            disabled={!canDuplicate}
            onClick={() => runContextAction('duplicate')}
          >
            <CopyPlus size={15} />
            <span>Duplicar</span>
            <kbd>Ctrl+D</kbd>
          </button>
          <div className="stage-context-divider" />
          {onExportSelection && <button role="menuitem" onClick={() => { onExportSelection(contextMenu.ids); setContextMenu(null); }}><Download size={15} /><span>Exportar seleção</span></button>}
          <button
            role="menuitem"
            className="stage-context-danger"
            disabled={!canDelete}
            onClick={() => runContextAction('delete')}
          >
            <Trash2 size={15} />
            <span>Excluir</span>
            <kbd>Del</kbd>
          </button>
          </>}
        </div>
      )}
    </div>
  );
}
