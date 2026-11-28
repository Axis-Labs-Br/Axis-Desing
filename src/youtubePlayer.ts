export interface YouTubePlayer {
  playVideo(): void; pauseVideo(): void; seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number; getDuration(): number; getPlayerState(): number;
  mute(): void; unMute(): void; setVolume(volume: number): void;
  setPlaybackRate(rate: number): void; getAvailablePlaybackRates(): number[];
  destroy(): void;
}
export interface YouTubeAPI {
  Player: new (iframe: HTMLIFrameElement, options: { events: {
    onReady: (event: { target: YouTubePlayer }) => void;
    onStateChange: (event: { data: number }) => void;
    onError: (event: { data: number }) => void;
    onAutoplayBlocked: () => void;
  } }) => YouTubePlayer;
}
declare global {
  interface Window { YT?: YouTubeAPI; onYouTubeIframeAPIReady?: () => void }
}
let pending: Promise<YouTubeAPI> | undefined;

/** One official SDK per document, shared by editor previews and presentations. */
export function loadYouTubePlayer(): Promise<YouTubeAPI> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return pending ??= new Promise<YouTubeAPI>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    let script = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    const owned = !script;
    const cleanup = () => {
      clearTimeout(timer);
      script?.removeEventListener('error', fail);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
    };
    const fail = () => { cleanup(); if (owned) script?.remove(); reject(new Error('Não foi possível conectar ao player do YouTube.')); };
    const ready = () => {
      try { previous?.(); } finally {
        if (window.YT?.Player) { cleanup(); resolve(window.YT); }
        else fail();
      }
    };
    const timer = window.setTimeout(fail, 15000);
    window.onYouTubeIframeAPIReady = ready;
    if (!script) { script = document.createElement('script'); script.src = 'https://www.youtube.com/iframe_api'; script.async = true; }
    script.addEventListener('error', fail, { once: true });
    if (owned) document.head.append(script);
  }).catch(error => { pending = undefined; throw error; });
}
