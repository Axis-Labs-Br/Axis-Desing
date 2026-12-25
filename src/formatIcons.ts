import { createElement } from 'react';
import type { LucideProps } from 'lucide-react';

// Generated raster artwork; utility controls still use the existing UI icons.
const icon = (name: string) => ({ size = 48, className }: LucideProps) =>
  createElement('img', {
    src: `/ui/formats/${name}.webp`, width: size, height: size, alt: '',
    'aria-hidden': true, draggable: false, decoding: 'async',
    className: `format-artwork${className ? ` ${className}` : ''}`,
  });

export const formatIcons = {
  instagram: icon('instagram'), presentation: icon('presentation'),
  smartphone: icon('smartphone'), poster: icon('poster'),
  youtube: icon('youtube'), card: icon('card'), board: icon('board'),
  spreadsheet: icon('spreadsheet'), print: icon('print'),
};
