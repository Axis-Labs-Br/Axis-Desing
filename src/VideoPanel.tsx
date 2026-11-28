import { RangeInput } from './RangeInput';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clapperboard, Link, LoaderCircle, Plus, Trash2, UploadCloud } from 'lucide-react';
import type { DesignElement } from './model';
import { uid } from './model';
import { Shape } from './Scene';
import { Modal } from './ui';
import { uploadedVideo, youtubeElement } from './video';
import { videoDataPattern, youtubeIdPattern } from './videoValidation';
import { createVideoAsset, deleteVideoAsset, listVideoAssets, uploadVideoAsset } from './accountApi';
import './video.css';
interface Props {
  account: string; width: number; height: number;
  onAdd: (element: DesignElement) => void; toast: (message: string) => void;
  selected?: DesignElement; onChange: (patch: Partial<DesignElement>) => void;
}
export function VideoPanel({ account, width, height, onAdd, toast, selected, onChange }: Props) {
  const [link, setLink] = useState('');
  const [videos, setVideos] = useState<DesignElement[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ name: string; percent: number; phase: 'preparing' | 'uploading' } | null>(null);
  const [error, setError] = useState('');
  const [deleteVideo, setDeleteVideo] = useState<DesignElement | null>(null);
  const [deletingVideo, setDeletingVideo] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const known = useRef<DesignElement[]>([]);
  useEffect(() => {
    let active = true;
    setLoading(true); setVideos([]); setDeleteVideo(null); known.current = [];
    void listVideoAssets().then(({ videos: values }) => {
      const filtered = values.filter(item => item.kind === 'video' &&
        (item.video?.provider === 'youtube' ? youtubeIdPattern.test(item.video.youtubeId ?? '') : item.video?.provider === 'file' && videoDataPattern.test(item.src ?? '')));
      if (active) { known.current = filtered; setVideos(filtered); }
    })
      .catch(() => { if (active) setError('Não foi possível abrir os vídeos salvos. Você ainda pode adicionar um vídeo.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account]);
  const insert = (video: DesignElement) => {
    const scale = Math.min(width * 0.8 / video.width, height * 0.8 / video.height, 1);
    onAdd({ ...structuredClone(video), id: uid(), width: video.width * scale, height: video.height * scale,
      x: (width - video.width * scale) / 2, y: (height - video.height * scale) / 2, locked: false, hidden: false });
  };
  const remember = async (asset: DesignElement) => {
    const previous = known.current.find(video => asset.video?.provider === 'youtube'
      ? video.video?.provider === 'youtube' && video.video.youtubeId === asset.video.youtubeId && video.video.start === asset.video.start
      : video.src === asset.src);
    if (previous) return previous;
    const { video: saved } = await createVideoAsset(asset);
    known.current = [saved, ...known.current];
    setVideos(known.current);
    return saved;
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length || busy) return;
    setBusy(true); setError('');
    for (const file of Array.from(files).slice(0, 6)) {
      const id = uid();
      setUploadProgress({ name: file.name, percent: 0, phase: 'preparing' });
      try {
        const prepared = await uploadedVideo(file, false);
        const mime = file.type || (/\.mp4$/i.test(file.name) ? 'video/mp4' : 'video/webm');
        const asset: DesignElement = {
          ...prepared,
          id,
          src: `/api/videos/${id}/file`,
          video: { ...prepared.video!, assetId: id },
        };
        await createVideoAsset(asset, { mime, size: file.size });
        setUploadProgress({ name: file.name, percent: 0, phase: 'uploading' });
        await uploadVideoAsset(id, file, percent => setUploadProgress({ name: file.name, percent, phase: 'uploading' }));
        known.current = [asset, ...known.current];
        setVideos(known.current);
        toast(`“${file.name}” enviado e salvo no servidor.`);
      } catch (cause) {
        void deleteVideoAsset(id).catch(() => {});
        setError(cause instanceof Error ? cause.message : 'Não foi possível enviar o vídeo.');
      }
    }
    if (files.length > 6) toast('Envie até 6 vídeos por vez.');
    setBusy(false);
    setUploadProgress(null);
    if (input.current) input.current.value = '';
  };
  return <div className="video-panel-content">
    <form className="video-link-form" onSubmit={event => {
      event.preventDefault();
      if (busy || loading) return;
      setError('');
      try {
        const video = youtubeElement(link); setBusy(true);
        void remember(video).then(insert).catch(cause => setError(cause instanceof Error ? cause.message : 'Não foi possível salvar o link do vídeo.')).finally(() => setBusy(false)); setLink('');
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Link inválido.'); }
    }}>
      <label htmlFor="youtube-video-link"><Link size={15} /> Adicionar do YouTube</label>
      <input id="youtube-video-link" aria-label="Link do vídeo do YouTube" inputMode="url" value={link} placeholder="Cole o link do vídeo" onChange={event => setLink(event.target.value)} />
      <button type="submit" className="panel-primary" disabled={!link.trim() || busy || loading}><Plus size={17} /> Adicionar vídeo</button>
    </form>
    <input ref={input} className="panel-hidden-input" type="file" multiple accept="video/mp4,video/webm,.mp4,.webm" aria-label="Enviar vídeos do computador" onChange={event => void upload(event.target.files)} />
    <button className="secondary video-upload-button" disabled={busy || loading} onClick={() => input.current?.click()}>
      {busy ? <LoaderCircle size={17} className="spin" /> : <UploadCloud size={17} />}{busy ? (uploadProgress?.phase === 'uploading' ? `Enviando… ${uploadProgress.percent}%` : 'Preparando vídeo…') : 'Enviar vídeos'}
    </button>
    {uploadProgress && <div className="video-upload-progress" role="status" aria-live="polite">
      <div><span>{uploadProgress.phase === 'preparing' ? 'Preparando vídeo' : 'Enviando para sua conta'}</span><strong>{uploadProgress.percent}%</strong></div>
      <div className="video-upload-progress-track" role="progressbar" aria-label={`Envio de ${uploadProgress.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress.percent}><span style={{ width: `${uploadProgress.percent}%` }} /></div>
      <small>{uploadProgress.name}</small>
    </div>}
    <p className="panel-help">MP4 ou WebM · até 25 MB por arquivo. Clique em uma capa para adicionar ao design.</p>
    {error && <p role="alert" className="video-panel-error">{error}</p>}
    {selected?.kind === 'video' && selected.video && <section className="video-selected-settings">
      <h3>Vídeo selecionado</h3>
      <label>Nome<input aria-label="Nome do vídeo" maxLength={80} value={selected.name} disabled={selected.locked} onChange={event => onChange({ name: event.target.value })} /></label>
      <label><input type="checkbox" aria-label="Repetir vídeo" disabled={selected.locked} checked={selected.video.loop} onChange={event => onChange({ video: { ...selected.video!, loop: event.target.checked } })} /> Repetir vídeo</label>
      <label><input type="checkbox" aria-label="Vídeo sem som" disabled={selected.locked} checked={selected.video.muted} onChange={event => onChange({ video: { ...selected.video!, muted: event.target.checked, autoplay: event.target.checked && selected.video!.autoplay } })} /> Iniciar sem som</label>
      <label><input type="checkbox" aria-label="Reproduzir vídeo automaticamente" disabled={selected.locked} checked={selected.video.autoplay} onChange={event => onChange({ video: { ...selected.video!, autoplay: event.target.checked, muted: event.target.checked || selected.video!.muted } })} /> Reproduzir automaticamente, sem som</label>
      <label><input type="checkbox" aria-label="Mostrar controles na apresentação" disabled={selected.locked} checked={selected.video.controls ?? selected.video.provider === 'file'} onChange={event => onChange({ video: { ...selected.video!, controls: event.target.checked } })} /> Mostrar controles na apresentação</label>
      <label className="video-opacity-control"><span>Opacidade <strong>{Math.round(selected.opacity * 100)}%</strong></span><RangeInput aria-label="Opacidade do vídeo" min={0} max={100} value={Math.round(selected.opacity * 100)} disabled={selected.locked} onChange={event => onChange({ opacity: Number(event.target.value) / 100 })} /></label>
    </section>}
    <h3 className="panel-section-label">Seus vídeos {videos.length > 0 && `(${videos.length})`}</h3>
    {loading ? <p role="status" className="panel-help">Carregando vídeos…</p> : videos.length ? <div className="video-library-grid">
      {videos.map(video => <div className="video-library-item" key={video.id}>
        <button title={`Adicionar ${video.name}`} onClick={() => insert(video)}>
          <svg viewBox={`0 0 ${video.width} ${video.height}`} aria-hidden="true"><Shape e={video} /></svg>
          <span>{video.name}</span><small>{video.video?.provider === 'youtube' ? 'YouTube' : 'Arquivo enviado'}</small>
        </button>
        <button type="button" className="video-library-delete" title="Excluir da biblioteca"
          aria-label={`Remover ${video.name} dos vídeos`} onClick={() => setDeleteVideo(video)}><Trash2 size={15} /></button>
      </div>)}
    </div> : <div className="video-library-empty"><Clapperboard size={28} /><strong>Seu design também pode ter movimento</strong><span>Envie um vídeo ou cole um link do YouTube.</span></div>}
    <p className="panel-footnote">Selecione um vídeo e use Reproduzir vídeo para conferir diretamente no editor. A apresentação também reproduz os vídeos. Links do YouTube precisam de internet e de permissão de incorporação do autor.</p>
    {deleteVideo && createPortal(<Modal
      title="Excluir vídeo da biblioteca?"
      subtitle="O vídeo sai da biblioteca. Designs que já o usam continuam funcionando."
      onClose={() => { if (!deletingVideo) setDeleteVideo(null); }}
    >
      <div className="video-delete-summary">
        <svg viewBox={`0 0 ${deleteVideo.width} ${deleteVideo.height}`} aria-hidden="true"><Shape e={deleteVideo} /></svg>
        <div><strong>{deleteVideo.name}</strong><p>Este vídeo será removido da sua biblioteca.</p></div>
      </div>
      <div className="modal-footer">
        <button type="button" className="secondary" data-autofocus disabled={deletingVideo} onClick={() => setDeleteVideo(null)}>Cancelar</button>
        <button type="button" className="primary video-delete-confirm" disabled={deletingVideo} onClick={() => {
          if (deletingVideo) return;
          setDeletingVideo(true);
          void deleteVideoAsset(deleteVideo.id).then(({ keptForDesigns }) => {
            known.current = known.current.filter(item => item.id !== deleteVideo.id);
            setVideos(known.current); setDeleteVideo(null);
            toast(keptForDesigns ? 'Vídeo removido da biblioteca; o arquivo continua disponível para designs que já o usam.' : 'Vídeo removido da biblioteca e do armazenamento do servidor.');
          }).catch(() => toast('Não foi possível excluir este vídeo. Tente novamente.'))
            .finally(() => setDeletingVideo(false));
        }}>
          {deletingVideo ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}
          {deletingVideo ? 'Excluindo…' : 'Excluir vídeo'}
        </button>
      </div>
    </Modal>, document.body)}
  </div>;
}
