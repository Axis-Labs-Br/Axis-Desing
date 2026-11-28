import type { CornerName, CornerRadii, DesignElement } from './model';

const corners: CornerName[] = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];

type CornerShape = Pick<DesignElement, 'width' | 'height' | 'radius' | 'cornerRadii' | 'cornerRoundingEnabled'>;

export function isCornerRoundingEnabled(element: CornerShape) {
  return element.cornerRoundingEnabled ?? (
    (element.radius ?? 0) > 0 || corners.some(corner => (element.cornerRadii?.[corner] ?? 0) > 0)
  );
}

export function resolveCornerRadii(element: CornerShape): CornerRadii {
  const max = Math.max(0, Math.min(element.width, element.height) / 2);
  if (!isCornerRoundingEnabled(element))
    return { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0 };
  const uniform = Math.max(0, Math.min(max, element.radius ?? 0));
  return Object.fromEntries(corners.map(corner => [
    corner,
    Math.max(0, Math.min(max, element.cornerRadii?.[corner] ?? uniform)),
  ])) as CornerRadii;
}

export function roundedRectPath(width: number, height: number, radii: CornerRadii) {
  const values = corners.map(corner => Math.max(0, radii[corner]));
  const [topLeft, topRight, bottomRight, bottomLeft] = values;
  const scale = Math.min(
    1,
    width / Math.max(1, topLeft + topRight),
    width / Math.max(1, bottomLeft + bottomRight),
    height / Math.max(1, topLeft + bottomLeft),
    height / Math.max(1, topRight + bottomRight),
  );
  const [tl, tr, br, bl] = values.map(value => Number((value * scale).toFixed(3)));
  const n = (value: number) => Number(value.toFixed(3));
  return [
    `M ${tl} 0`,
    `H ${n(width - tr)}`,
    tr ? `A ${tr} ${tr} 0 0 1 ${n(width)} ${tr}` : '',
    `V ${n(height - br)}`,
    br ? `A ${br} ${br} 0 0 1 ${n(width - br)} ${n(height)}` : '',
    `H ${bl}`,
    bl ? `A ${bl} ${bl} 0 0 1 0 ${n(height - bl)}` : '',
    'V ' + n(tl),
    tl ? `A ${tl} ${tl} 0 0 1 ${tl} 0` : '',
    'Z',
  ].filter(Boolean).join(' ');
}

export function skewTransform(width: number, height: number, skewX = 0, skewY = 0) {
  if (!skewX && !skewY) return undefined;
  const x = width / 2, y = height / 2;
  return `translate(${x} ${y}) skewX(${skewX}) skewY(${skewY}) translate(${-x} ${-y})`;
}

export function skewVector(vector: { x: number; y: number }, skewX = 0, skewY = 0) {
  const xTangent = Math.tan(skewX * Math.PI / 180);
  const yTangent = Math.tan(skewY * Math.PI / 180);
  return {
    x: vector.x + xTangent * (vector.y + yTangent * vector.x),
    y: vector.y + yTangent * vector.x,
  };
}

export function unskewVector(vector: { x: number; y: number }, skewX = 0, skewY = 0) {
  const xTangent = Math.tan(skewX * Math.PI / 180);
  const yTangent = Math.tan(skewY * Math.PI / 180);
  const x = vector.x - xTangent * vector.y;
  return { x, y: vector.y - yTangent * x };
}
