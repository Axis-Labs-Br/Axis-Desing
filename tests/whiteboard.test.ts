import { describe, expect, it } from 'vitest';
import { createDocument, element, parseDocument } from '../src/model';
import { contentBounds, exportPhysicalSize, whiteboardView } from '../src/whiteboard';
import { whiteboardTemplates } from '../src/whiteboardTemplates';

describe('whiteboard documents and export framing', () => {
  it('keeps negative and distant coordinates in editable projects', () => {
    const doc = createDocument('Quadro', 1920, 1080, undefined, 'whiteboard');
    doc.pages[0].elements = [element('text', { x: -50000, y: 45000, text: 'Uma ideia distante' })];
    expect(parseDocument(doc).pages[0].elements[0].x).toBe(-50000);
    expect(parseDocument(doc).mode).toBe('whiteboard');
    expect(() => parseDocument({ ...doc, mode: undefined })).toThrow('Elemento inválido');
    expect(() => parseDocument({ ...doc, mode: 'unknown' })).toThrow();
  });

  it('includes rotated corners and strokes without framing hidden artwork', () => {
    const rotated = element('rect', { x: -200, y: -100, width: 100, height: 40, rotation: 90, strokeWidth: 8 });
    const hidden = element('rect', { x: 50000, y: 50000, hidden: true });
    expect(contentBounds([rotated, hidden], 0)).toEqual({ x: -174, y: -134, width: 48, height: 108 });
  });

  it('frames every visible object without mutating saved coordinates, layers or video settings', () => {
    const doc = createDocument('Quadro', 1920, 1080, undefined, 'whiteboard');
    const text = element('text', { x: -300, y: -100, width: 200, height: 100, text: 'Olá' });
    const video = element('video', { x: 500, y: 300, width: 400, height: 200, video: { provider: 'youtube', youtubeId: 'M7lc1UVf-VE', autoplay: false, muted: false, loop: true } });
    doc.pages[0].elements = [text, video];
    const original = structuredClone(doc), view = whiteboardView(doc);
    expect(view.width).toBe(1264); expect(view.height).toBe(664);
    expect(view.pages[0].elements.map(item => [item.id, item.x, item.y])).toEqual([[text.id, 32, 32], [video.id, 832, 432]]);
    expect(view.pages[0].elements[1].video).toEqual(video.video);
    expect(doc).toEqual(original);
  });

  it('exports the selected objects from the correct page only', () => {
    const doc = createDocument('Quadro', 1920, 1080, undefined, 'whiteboard');
    const selected = element('rect', { x: -800, y: 2000, width: 200, height: 100 });
    doc.pages.push({ ...doc.pages[0], id: 'second', elements: [selected, element('rect', { x: 20000, y: 10000 })] });
    const view = whiteboardView(doc, { pageIndex: 1, ids: [selected.id] });
    expect(view.pages).toHaveLength(1); expect(view.pages[0].elements).toHaveLength(1);
    expect([view.width, view.height]).toEqual([264, 164]);
    expect([view.pages[0].elements[0].x, view.pages[0].elements[0].y]).toEqual([32, 32]);
  });

  it('opens empty boards with a usable view and leaves regular designs unchanged', () => {
    const doc = createDocument(); expect(whiteboardView(doc)).toBe(doc);
    const empty = createDocument('Quadro', 1920, 1080, undefined, 'whiteboard');
    expect([whiteboardView(empty).width, whiteboardView(empty).height]).toEqual([1920, 1080]);
  });

  it('ships twelve original editable boards accepted by the project importer', () => {
    expect(whiteboardTemplates).toHaveLength(12);
    for (const template of whiteboardTemplates) {
      const doc = parseDocument(createDocument(template.title, template.width, template.height, template.page, template.mode));
      expect(doc.mode).toBe('whiteboard');
      expect(doc.pages[0].elements.some(item => item.kind === 'text' && item.note)).toBe(template.category !== 'Mapa mental');
      expect(doc.pages[0].elements.every(item => item.kind !== 'image')).toBe(true);
    }
  });
});


it('preserves the real size of A4 artwork in cropped exports without marking the crop as a full A4 sheet',()=>{
  const doc=createDocument('A4',2100,2970,undefined,undefined,'a4');
  const item=element('rect',{x:100,y:100,width:500,height:300,strokeWidth:0});
  doc.pages[0].elements=[item];
  const view=whiteboardView(doc,{pageIndex:0,ids:[item.id]});
  expect(view.printFormat).toBeUndefined();
  expect(view.width).toBe(564);expect(view.height).toBe(364);
  expect(exportPhysicalSize(view)?.width).toBeCloseTo(56.4);
  expect(exportPhysicalSize(view)?.height).toBeCloseTo(36.4);
  expect(item.width/view.width*exportPhysicalSize(view)!.width).toBeCloseTo(50);
  expect(doc.printFormat).toBe('a4');expect(doc).not.toHaveProperty('exportSizeMm');
});
