import type { ImageFrameShape } from './imageFrames';

/** Original shapes in a normalized 100 × 100 space, shared by previews and exports. */
export function FrameGeometry({ shape }: { shape: ImageFrameShape }) {
  switch (shape) {
    case 'circle': case 'oval': return <ellipse cx="50" cy="50" rx="50" ry="50" />;
    case 'rounded': return <rect width="100" height="100" rx="15" />;
    case 'triangle': return <path d="M50 0 100 100H0Z" />;
    case 'diamond': return <path d="M50 0 100 50 50 100 0 50Z" />;
    case 'hexagon': return <path d="M25 0H75L100 50 75 100H25L0 50Z" />;
    case 'star': return <path d="M50 0 62 34 98 35 70 57 80 94 50 73 20 94 30 57 2 35 38 34Z" />;
    case 'heart': return <path d="M50 98C36 84 0 59 0 29C0-1 35-10 50 17C65-10 100-1 100 29C100 59 64 84 50 98Z" />;
    case 'arch': return <path d="M0 100V50A50 50 0 0 1 100 50V100Z" />;
    case 'blob': return <path d="M53 1C78-5 100 17 99 44C103 68 89 99 63 99C42 103 9 95 3 72C-8 49 8 34 15 19C24 4 36 7 53 1Z" />;
    case 'polaroid': return <rect x="6" y="5" width="88" height="76" />;
    default: return <rect width="100" height="100" />;
  }
}

export function FramePlaceholder({ width, height }: { width: number; height: number }) {
  return <g transform={`scale(${width / 100} ${height / 100})`} aria-hidden="true">
    <rect width="100" height="100" fill="#dceef5" />
    <circle cx="73" cy="26" r="10" fill="#fff9e8" />
    <path d="M0 66Q24 40 54 66T110 60V100H0Z" fill="#bdd690" />
    <path d="M0 83Q35 59 62 82T110 70V100H0Z" fill="#79a66c" />
  </g>;
}
