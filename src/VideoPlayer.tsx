import { RangeInput } from './RangeInput';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { LoaderCircle, Maximize, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type { DesignElement } from './model';
import { youtubeEmbedUrl } from './video';
import { loadYouTubePlayer } from './youtubePlayer';
import type { YouTubePlayer } from './youtubePlayer';
import './videoPlayer.css';

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds), hours = Math.floor(total / 3600);
  return `${hours ? hours + ':' : ''}${hours ? String(Math.floor(total / 60) % 60).padStart(2, '0') : Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
interface Props { element: DesignElement; editing?: boolean; scale?: number; onClose?: () => void }

export function VideoPlayer({ element, editing = false, scale = 1, onClose }: Props) {
  const video = element.video;
  const shell = useRef<HTMLDivElement>(null), native = useRef<HTMLVideoElement>(null), youtubeHost = useRef<HTMLDivElement>(null);
  const youtube = useRef<YouTubePlayer | null>(null);
  const [ready, setReady] = useState(false), [playing, setPlaying] = useState(false), [loading, setLoading] = useState(false);
  const [position, setPosition] = useState(0), [duration, setDuration] = useState(video?.duration ?? 0);
  const [muted, setMuted] = useState(video?.muted ?? false), [volume, setVolume] = useState(100), [rate, setRate] = useState(1);
  const [rates, setRates] = useState([0.5, 1, 1.25, 1.5, 2]);
  const [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [physicalWidth, setPhysicalWidth] = useState(element.width * scale);
  const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealControls = () => {
    setControlsVisible(true);
    if (controlsTimer.current) clearTimeout(controlsTimer.current);
    controlsTimer.current = setTimeout(() => setControlsVisible(false), 2000);
  };
  useEffect(() => () => { if (controlsTimer.current) clearTimeout(controlsTimer.current); }, []);
  useEffect(() => { if (playing) revealControls(); }, [playing]);
  useEffect(() => {
    const node = shell.current;
    if (!node) return;
    const measure = () => setPhysicalWidth(node.clientWidth * (document.fullscreenElement === node ? 1 : scale));
    measure();
    const observer = new ResizeObserver(measure); observer.observe(node);
    return () => observer.disconnect();
  }, [scale]);
  const controls = video?.controls ?? video?.provider === 'file';
  const customControls = editing || !controls;
  const autoplay = editing || video?.autoplay;
  const url = video?.provider === 'youtube' ? youtubeEmbedUrl(video, { controls: editing ? false : controls, autoplay }) : '';

  useEffect(() => {
    if (video?.provider !== 'youtube' || !youtubeHost.current || !url) return;
    let active = true, player: YouTubePlayer | null = null, timer = 0;
    const host = youtubeHost.current;
    setError(''); setReady(false); setLoading(true); setPlaying(false); setPosition(0); setRate(1);
    const frame = document.createElement('iframe');
    frame.title = element.name || 'Vídeo do YouTube'; frame.src = url; frame.className = 'design-video-player';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    host.replaceChildren(frame);
    void loadYouTubePlayer().then(api => {
      if (!active) return;
      player = new api.Player(frame, { events: {
        onReady: event => {
          if (!active) return;
          youtube.current = event.target; setReady(true); setLoading(false);
          setRates(event.target.getAvailablePlaybackRates().filter(value => value > 0));
          if (video.muted) event.target.mute(); else event.target.unMute();
          if (autoplay) event.target.playVideo();
          timer = window.setInterval(() => {
            if (!active || !youtube.current) return;
            const time = youtube.current.getCurrentTime(), length = youtube.current.getDuration();
            if (Number.isFinite(time)) setPosition(time);
            if (Number.isFinite(length) && length > 0) setDuration(length);
          }, 250);
        },
        onStateChange: event => { if (active) { setPlaying(event.data === 1); setLoading(event.data === 3); } },
        onError: event => { if (active) { setReady(false); setPlaying(false); setLoading(false); setError([101, 150].includes(event.data) ? 'O autor deste vídeo não permite reproduzi-lo em outros sites.' : 'Não foi possível reproduzir este vídeo do YouTube.'); } },
        onAutoplayBlocked: () => { if (active) { setPlaying(false); setLoading(false); } },
      } });
    }).catch(cause => { if (active) { setLoading(false); setError(cause instanceof Error ? cause.message : 'Não foi possível abrir o vídeo.'); } });
    return () => { active = false; clearInterval(timer); youtube.current = null; player?.destroy(); host.replaceChildren(); };
  }, [url, attempt]);

  useEffect(() => {
    const player = native.current;
    if (video?.provider !== 'file' || !player) return;
    setError(''); setPosition(0); setRate(1);
    player.playbackRate = 1;
    if (autoplay) void player.play().catch(() => { setPlaying(false); });
    return () => player.pause();
  }, [element.src, video?.provider, autoplay]);
  useEffect(() => {
    setMuted(video?.muted ?? false);
    if (native.current) native.current.muted = video?.muted ?? false;
    if (youtube.current) { if (video?.muted) youtube.current.mute(); else youtube.current.unMute(); }
  }, [video?.muted]);

  if (!video) return null;
  const seek = (seconds: number) => {
    const next = Math.max(0, Math.min(duration || Infinity, seconds));
    if (native.current) native.current.currentTime = next;
    youtube.current?.seekTo(next, true); setPosition(next);
  };
  const togglePlay = () => {
    if (playing) { native.current?.pause(); youtube.current?.pauseVideo(); }
    else { if (native.current) void native.current.play().catch(() => setError('Clique novamente em Reproduzir para iniciar o vídeo.')); youtube.current?.playVideo(); }
  };
  const toggleMute = () => {
    const next = !muted; setMuted(next);
    if (native.current) native.current.muted = next;
    if (next) youtube.current?.mute(); else youtube.current?.unMute();
  };
  const changeVolume = (next: number) => {
    setVolume(next); setMuted(next === 0);
    if (native.current) { native.current.volume = next / 100; native.current.muted = next === 0; }
    youtube.current?.setVolume(next);
    if (next) youtube.current?.unMute(); else youtube.current?.mute();
  };
  const speed = (next: number) => { setRate(next); if (native.current) native.current.playbackRate = next; youtube.current?.setPlaybackRate(next); };
  const nativeDuration = () => {
    const player = native.current;
    if (!player) return;
    if (Number.isFinite(player.duration)) setDuration(player.duration);
    setReady(true); setLoading(false);
  };
  return <div ref={shell} className={`video-player-shell${editing ? ' is-editor-playback' : ''}${playing ? ' is-playing' : ''}${controlsVisible ? ' controls-visible' : ''}${physicalWidth < 340 ? ' compact-controls' : ''}${physicalWidth < 230 ? ' small-controls' : ''}${physicalWidth < 160 ? ' tiny-controls' : ''}`}
    aria-label={`Reprodução de ${element.name}`} style={{ '--video-ui-scale': 1 / Math.max(0.01, scale), borderRadius: element.radius ?? 0 } as CSSProperties}
    onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} onPointerEnter={revealControls} onPointerMove={revealControls}>
    {video.provider === 'youtube' ? <div ref={youtubeHost} className="youtube-video-host"
      style={{ transform: `scale(${element.flipX ? -1 : 1}, ${element.flipY ? -1 : 1})` }} /> : <video ref={native} className="design-video-player"
      style={{ transform: `scale(${element.flipX ? -1 : 1}, ${element.flipY ? -1 : 1})` }}
      src={element.src} poster={video.poster} controls={!editing && controls} playsInline preload="metadata" autoPlay={autoplay} loop={video.loop} muted={video.muted}
      aria-label={element.name || 'Vídeo enviado'} onLoadedMetadata={nativeDuration} onDurationChange={nativeDuration} onLoadedData={nativeDuration}
      onPlay={() => { setPlaying(true); setError(''); }} onPause={() => setPlaying(false)} onWaiting={() => setLoading(true)} onPlaying={() => setLoading(false)}
      onTimeUpdate={event => setPosition(event.currentTarget.currentTime)} onEnded={event => { setPlaying(false); if (!duration) setDuration(event.currentTarget.currentTime); }}
      onError={() => { setReady(false); setPlaying(false); setLoading(false); setError('Não foi possível reproduzir este vídeo neste navegador.'); }} />}
    {editing && <div className="video-preview-heading"><span>PRÉVIA NO EDITOR</span><button type="button" aria-label="Voltar a editar vídeo" onClick={onClose}><X /></button></div>}
    {loading && !error && <span className="video-buffering" role="status" aria-label="Carregando vídeo"><LoaderCircle className="spin" /></span>}
    {error && <div className="video-playback-error" role="status"><span>{error}</span>{video.provider === 'youtube' && <button type="button" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button>}</div>}
    {customControls && <div className="video-player-controls" aria-label="Controles do vídeo">
      <RangeInput className="video-progress" aria-label="Posição do vídeo" min={0} max={duration || 1} step={0.1} value={Math.min(position, duration || 1)}
        disabled={!ready || !duration} onChange={event => seek(Number(event.target.value))} />
      <div className="video-controls-row">
        <button type="button" aria-label={playing ? 'Pausar' : 'Reproduzir'} disabled={!ready} onClick={togglePlay}>{playing ? <Pause /> : <Play />}</button>
        <button type="button" className="video-restart" aria-label="Reiniciar vídeo" disabled={!ready} onClick={() => seek(video.start ?? 0)}><RotateCcw /></button>
        <span className="video-time">{clock(position)} <span>/ {duration ? clock(duration) : '—:—'}</span></span>
        <button type="button" aria-label={muted ? 'Ativar som' : 'Silenciar'} disabled={!ready} onClick={toggleMute}>{muted ? <VolumeX /> : <Volume2 />}</button>
        <RangeInput className="video-volume" aria-label="Volume do vídeo" min={0} max={100} value={muted ? 0 : volume} disabled={!ready} onChange={event => changeVolume(Number(event.target.value))} />
        <select aria-label="Velocidade do vídeo" value={rate} disabled={!ready} onChange={event => speed(Number(event.target.value))}>
          {[...new Set([1, ...rates])].sort((a, b) => a - b).map(value => <option key={value} value={value}>{value}×</option>)}
        </select>
        <button type="button" className="video-fullscreen" aria-label="Vídeo em tela cheia" onClick={() => void shell.current?.requestFullscreen?.().catch(() => {})}><Maximize /></button>
      </div>
    </div>}
  </div>;
}
