import type { ComponentPropsWithoutRef, CSSProperties } from 'react';

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'value'> & {
  value: number;
};

export function RangeInput({ min = 0, max = 100, value, className, style, ...props }: Props) {
  const span = Number(max) - Number(min);
  const progress = span > 0 ? Math.max(0, Math.min(100, (value - Number(min)) * 100 / span)) : 0;
  return <input {...props} type="range" min={min} max={max} value={value}
    className={className ? `axis-range ${className}` : 'axis-range'}
    style={{ ...style, '--range-progress': `${progress}%` } as CSSProperties} />;
}
