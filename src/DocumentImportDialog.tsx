import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  LoaderCircle,
  LockKeyhole,
  UploadCloud,
  X,
} from 'lucide-react';
import { Modal } from './ui';
import { ImageReconstructionDialog } from './ImageReconstructionDialog';
import type { ImportOptions, ImportProgress, ImportResult } from './import/documents';
import './document-import.css';

const formats =
  '.axis,.json,.pdf,.docx,.pptx,.odt,.txt,.md,.markdown,.html,.htm,.svg,.png,.jpg,.jpeg,.webp,.gif,.jxl';
const pdf = (file: File | null) => file?.name.toLowerCase().endsWith('.pdf') ?? false;

export function DocumentImportDialog({
  file: initialFile = null,
  onClose,
  onOpen,
}: {
  file?: File | null;
  onClose: () => void;
  onOpen: (result: ImportResult) => Promise<boolean>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(initialFile);
  const [pages, setPages] = useState('');
  const [password, setPassword] = useState('');
  const [appearanceOnly, setAppearanceOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [reconstruct, setReconstruct] = useState(false);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => { running.current?.abort(); }, []);
  const close = () => {
    running.current?.abort();
    onClose();
  };
  const prepare = async () => {
    if (running.current) return;
    if (!file) {
      input.current?.click();
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    setProgress(null);
    const controller = new AbortController();
    running.current = controller;
    try {
      const { importDocument } = await import('./import/documents');
      controller.signal.throwIfAborted();
      const options: ImportOptions = {
        pages, password, pdfAppearanceOnly: appearanceOnly, signal: controller.signal,
        onProgress: (next) => { if (!controller.signal.aborted) setProgress(next); },
      };
      const prepared = await importDocument(file, options);
      if (!controller.signal.aborted) setResult(prepared);
    } catch (issue) {
      if (!controller.signal.aborted) setError(issue instanceof Error ? issue.message : 'Não foi possível preparar esse arquivo.');
    } finally {
      if (running.current === controller) running.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  const imageSource = result?.document.pages[0]?.elements.find(layer => layer.kind === 'image')?.src;
  const isImage = file && /\.(png|jpe?g|webp|gif|jxl)$/i.test(file.name);
  if (reconstruct && imageSource) return <ImageReconstructionDialog
    src={imageSource}
    onClose={() => setReconstruct(false)}
    onApply={async document => {
      const layers = document.pages.flatMap(page => page.elements);
      return onOpen({
        document, warnings: [],
        details: {
          pages: document.pages.length,
          editableText: layers.filter(layer => layer.kind === 'text').length,
          images: layers.filter(layer => layer.kind === 'image').length,
          shapes: layers.filter(layer => layer.kind === 'rect' || layer.kind === 'ellipse').length,
        },
      });
    }}
  />;
  return (
    <Modal
      wide
      className="workspace-modal"
      title="Importar documento"
      subtitle="Escolha um arquivo e transforme suas páginas em um design do Axis."
      onClose={close}
    >
      <div className="document-import">
        <input
          ref={input}
          type="file"
          accept={formats}
          hidden
          onChange={(event) => {
            const chosen = event.target.files?.[0] ?? null;
            setFile(chosen);
            setPassword('');
            setPages('');
            setResult(null);
            setError('');
            event.target.value = '';
          }}
        />
        <button
          className={`document-drop ${file ? 'has-file' : ''}`}
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <span className="document-drop-icon">
            <UploadCloud size={23} />
          </span>
          <span className="document-drop-copy">
            <strong>{file?.name ?? 'Escolha um arquivo para importar'}</strong>
            <small>
              {file
                ? `${(file.size / 1024 / 1024).toFixed(2)} MB · clique para trocar`
                : 'PDF, Word, PowerPoint, ODT, texto, imagem ou projeto Axis'}
            </small>
          </span>
          {file ? <CheckCircle2 size={20} /> : <FileUp size={20} />}
        </button>
        {file && pdf(file) && !result && (
          <div className="document-import-options">
            <label className="field-label">
              Páginas do PDF
              <input
                className="text-input"
                placeholder="Todas (ou 1-3,5)"
                disabled={busy}
                value={pages}
                onChange={(event) => setPages(event.target.value)}
              />
            </label>
            <label className="field-label">
              Senha do PDF, se houver
              <input
                className="text-input"
                type="password"
                autoComplete="off"
                disabled={busy}
                placeholder="Opcional"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label className="document-check">
              <input
                type="checkbox"
                disabled={busy}
                checked={appearanceOnly}
                onChange={(event) => setAppearanceOnly(event.target.checked)}
              />
              <span>Importar como imagem, preservando a aparência original da página</span>
            </label>
            <p className="document-import-note">
              <LockKeyhole size={14} />
              {appearanceOnly
                ? 'As páginas serão imagens únicas, sem textos separados para edição. Desmarque para converter o texto em elementos editáveis.'
                : 'Os textos selecionáveis serão convertidos em caixas editáveis. Fontes e espaçamentos podem mudar. PDFs escaneados precisam de reconhecimento de texto (OCR).'}
            </p>
          </div>
        )}
        {busy && <div className="document-import-progress" role="status" aria-live="polite">
          <span><LoaderCircle className="spin" size={16} />{progress?.message ?? 'Preparando o leitor…'}</span>
          <progress aria-label="Progresso da importação" max={progress?.totalPages || 1} value={progress?.totalPages ? progress.completedPages : undefined} />
        </div>}
        {error && (
          <div role="alert" className="document-import-error">
            <AlertCircle size={18} />
            {error}
          </div>
        )}
        {result && (
          <div className="document-import-result">
            <div>
              <CheckCircle2 size={20} />
              <strong>Arquivo preparado para edição</strong>
            </div>
            <p>
              {result.details.pages} {pdf(file) ? 'páginas' : 'páginas'} ·{' '}
              {result.details.editableText} textos editáveis · {result.details.images} imagens ·{' '}
              {result.details.shapes} formas
            </p>
            {result.warnings.map((warning) => (
              <small key={warning}>
                <AlertCircle size={14} />
                {warning}
              </small>
            ))}
          </div>
        )}
        <div className="document-import-footer">
          <button className="secondary" onClick={close}>
            Cancelar
          </button>
          {result ? (
            <>
            {isImage && imageSource && <button className="secondary" onClick={() => setReconstruct(true)}>Separar em camadas</button>}
            <button className="primary" onClick={() => onOpen(result)}>
              Abrir no editor <FileUp size={16} />
            </button>
            </>
          ) : (
            <button className="primary" disabled={busy} onClick={() => void prepare()}>
              {busy ? (
                <>
                  <LoaderCircle className="spin" size={17} /> Preparando…
                </>
              ) : (
                'Preparar importação'
              )}
            </button>
          )}
        </div>
        <p className="document-import-formats">
          <X size={13} /> Documentos até 50 MB e 50 páginas; projetos .axis até 100 MB. Formatos: PDF, DOCX, PPTX, ODT, TXT,
          Markdown, HTML, SVG, PNG, JPG, WebP, GIF, JPEG XL e Axis.
        </p>
      </div>
    </Modal>
  );
}
