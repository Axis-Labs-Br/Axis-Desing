import { useId } from 'react';
import type { CSSProperties } from 'react';
import type { DesignElement } from './model';
import { curvedTextLayout } from './textCurvature';

export function CurvedText({ element }: { element: DesignElement }) {
  const pathId = `text-curve-${useId().replace(/[^a-z0-9_-]/gi, '')}`;
  const layout = curvedTextLayout(element);
  const scale = Math.min(1, element.width / layout.width);
  const space = Math.max(0, element.width - layout.width * scale);
  const offset = element.textAlign === 'center' ? space / 2 : element.textAlign === 'right' ? space : 0;
  return <g data-text-curve={element.textCurve} transform={`translate(${offset - layout.left * scale} ${-layout.top * scale}) scale(${scale})`}>
    <defs><path id={pathId} d={layout.path} /></defs>
    <text fill={element.fill} fontFamily={element.fontFamily ?? 'DM Sans'} fontSize={element.fontSize ?? 48}
      fontWeight={element.fontWeight ?? 400} fontStyle={element.fontStyle ?? 'normal'} letterSpacing={element.letterSpacing ?? 0}
      style={{ whiteSpace: 'pre', fontSynthesis: 'weight style' } as CSSProperties}>
      <textPath href={`#${pathId}`} startOffset="50%" textAnchor="middle">{layout.text || '\u00a0'}</textPath>
    </text>
  </g>;
}
