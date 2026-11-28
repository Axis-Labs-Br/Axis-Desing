import type { DesignElement } from './model';
import { element } from './model';
import { youtubeIdPattern } from './videoValidation';

export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

export function youtubeVideo(link: string): { id: string; start: number } | null {
  const input = link.trim();
  if (youtubeIdPattern.test(input)) return { id: input, start: 0 };
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || (url.port && url.port !== '443')) return null;
    const host = url.hostname.toLowerCase();
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'www.youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    const id = host.endsWith('youtu.be') ? parts[0] : parts[0] === 'watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live'].includes(parts[0]) ? parts[1] : null;
    if (!id || !youtubeIdPattern.test(id)) return null;
    const time = url.searchParams.get('t') ?? url.searchParams.get('start') ?? '';
    const units = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    const seconds = /^\d+$/.test(time) ? Number(time) : units ? Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0) : 0;
    return { id, start: Math.max(0, Math.min(86400, seconds)) };
  } catch { return null; }
}

export function youtubeEmbedUrl(video: NonNullable<DesignElement['video']>, options: { controls?: boolean; autoplay?: boolean } = {}) {
  if (!video.youtubeId || !youtubeIdPattern.test(video.youtubeId)) return '';
  const controls = options.controls ?? video.controls ?? false;
  const params = new URLSearchParams({ playsinline: '1', rel: '0', controls: controls ? '1' : '0', enablejsapi: '1', fs: controls ? '1' : '0' });
  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) params.set('origin', location.origin);
  if (video.start) params.set('start', String(video.start));
  if (options.autoplay ?? video.autoplay) params.set('autoplay', '1');
  if (video.muted) params.set('mute', '1');
  if (video.loop) { params.set('loop', '1'); params.set('playlist', video.youtubeId); }
  return `https://www.youtube-nocookie.com/embed/${video.youtubeId}?${params}`;
}

export function youtubeElement(link: string): DesignElement {
  const parsed = youtubeVideo(link);
  if (!parsed) throw new Error('Cole um link válido do YouTube, Shorts ou youtu.be.');
  return element('video', { name: 'Vídeo do YouTube', x: 0, y: 0, width: 640, height: 360,
    video: { provider: 'youtube', youtubeId: parsed.id, start: parsed.start, autoplay: false, loop: false, muted: false, controls: false } });
}

export async function uploadedVideo(file: File, includeFileData = true): Promise<DesignElement> {
  const type = file.type || (/\.mp4$/i.test(file.name) ? 'video/mp4' : /\.webm$/i.test(file.name) ? 'video/webm' : '');
  if (!['video/mp4', 'video/webm'].includes(type) || file.size > MAX_VIDEO_BYTES)
    throw new Error('Escolha um vídeo MP4 ou WebM de até 25 MB.');
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true; video.preload = 'auto'; video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('O vídeo demorou para abrir. Tente outro arquivo.')), 20000);
      video.onloadeddata = () => { clearTimeout(timer); resolve(); };
      video.onerror = () => { clearTimeout(timer); reject(new Error('Este vídeo não é compatível com o navegador. Use MP4 H.264 ou WebM.')); };
      video.src = url;
    });
    if (!video.videoWidth || !video.videoHeight || (Number.isFinite(video.duration) && (video.duration <= 0 || video.duration > 86400)))
      throw new Error('Não foi possível identificar a duração ou as dimensões do vídeo.');
    // Some WebM recordings expose an infinite duration until the index is read.
    if (!Number.isFinite(video.duration)) await new Promise<void>(resolve => {
      const finish = () => { clearTimeout(timer); video.removeEventListener('durationchange', changed); video.removeEventListener('seeked', changed); resolve(); };
      const changed = () => { if (Number.isFinite(video.duration)) finish(); };
      const timer = setTimeout(finish, 1500);
      video.addEventListener('durationchange', changed); video.addEventListener('seeked', changed);
      video.currentTime = 86400;
    });
    if (Number.isFinite(video.duration) && (video.duration <= 0 || video.duration > 86400))
      throw new Error('Não foi possível identificar a duração ou as dimensões do vídeo.');
    if (video.duration > 0.1) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 2000);
        video.onseeked = () => { clearTimeout(timer); resolve(); };
        video.currentTime = Number.isFinite(video.duration) ? Math.min(1, video.duration / 10) : 0.1;
      });
    }
    const scale = Math.min(1, 640 / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar a capa do vídeo.');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const src = includeFileData ? await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).replace(/^data:[^;]+;/, `data:${type};`));
      reader.onerror = () => reject(new Error('Não foi possível ler o vídeo.'));
      reader.readAsDataURL(file);
    }) : '';
    return element('video', { name: file.name.slice(0, 80), src, x: 0, y: 0, width: video.videoWidth, height: video.videoHeight,
      video: { provider: 'file', poster: canvas.toDataURL('image/jpeg', 0.85), duration: Number.isFinite(video.duration) ? video.duration : undefined, autoplay: false, loop: false, muted: false } });
  } finally {
    video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url);
  }
}
