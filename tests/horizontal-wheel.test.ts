import { describe, expect, it } from 'vitest';
import { horizontalWheelOffset } from '../src/useHorizontalWheel';
const wheel = (override = {}) => ({
  deltaX: 0,
  deltaY: 60,
  deltaMode: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...override,
});
const area = { scrollLeft: 100, scrollWidth: 1000, clientWidth: 400 };
describe('horizontal toolbar wheel', () => {
  it('converts pixel, line and page wheels and clamps to available space', () => {
    expect(horizontalWheelOffset(wheel(), area)).toBe(60);
    expect(horizontalWheelOffset(wheel({ deltaMode: 1, deltaY: 3 }), area, 20)).toBe(60);
    expect(horizontalWheelOffset(wheel({ deltaMode: 2, deltaY: 1 }), area)).toBe(400);
    expect(horizontalWheelOffset(wheel({ deltaY: 900 }), area)).toBe(500);
    expect(horizontalWheelOffset(wheel({ deltaY: -900 }), area)).toBe(-100);
  });
  it('leaves native trackpad X, shifted wheel and zoom gestures alone', () => {
    for (const override of [
      { deltaX: 35 },
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
    ])
      expect(horizontalWheelOffset(wheel(override), area)).toBe(0);
  });
  it('does not consume vertical scrolling at an edge or without overflow', () => {
    expect(horizontalWheelOffset(wheel(), { ...area, scrollLeft: 600 })).toBe(0);
    expect(horizontalWheelOffset(wheel({ deltaY: -60 }), { ...area, scrollLeft: 0 })).toBe(0);
    expect(horizontalWheelOffset(wheel(), { ...area, scrollWidth: 400 })).toBe(0);
    expect(horizontalWheelOffset(wheel({ deltaY: Number.NaN }), area)).toBe(0);
  });
});
