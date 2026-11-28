import { expect, it } from 'vitest';
import { curvedTextLayout, fitCurvedText } from '../src/textCurvature';
import { element } from '../src/model';

it.each([-100, -60, -1, 1, 60, 100])('fits curved text inside its selectable box at %s', textCurve => {
  const original = element('text', { text: 'AURORA TAROT & DESTINO', textCurve, width: 400, height: 90, fontSize: 96, letterSpacing: 2 });
  const fitted = fitCurvedText(original);
  const layout = curvedTextLayout(fitted);
  const scale = Math.min(1, fitted.width / layout.width);
  expect([layout.width, layout.height, layout.left, layout.top, fitted.height, fitted.fontSize].every(Number.isFinite)).toBe(true);
  expect(layout.height * scale).toBeLessThanOrEqual(fitted.height);
  expect(fitted.text).toBe(original.text);
  expect(fitted.textCurve).toBe(textCurve);
  expect(fitCurvedText(fitted).height).toBe(fitted.height);
  expect(original.height).toBe(90);
});

it('keeps explicit line breaks in the model while curving a continuous line', () => {
  const original = element('text', { text: 'AURORA\nTAROT', textCurve: 50 });
  expect(curvedTextLayout(original).text).toBe('AURORA TAROT');
  expect(original.text).toBe('AURORA\nTAROT');
});

it('leaves straight text and sticky notes unchanged', () => {
  const original = element('text', { text: 'AURORA', textCurve: 0, height: 300 });
  expect(fitCurvedText(original)).toBe(original);
  const note = { ...original, textCurve: 50, note: { color: '#ffee88', author: 'Axis', minHeight: 200 } };
  expect(fitCurvedText(note)).toBe(note);
});
