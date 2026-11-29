import { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  LoaderCircle,
  ArrowUp,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import { Modal } from './ui';
import { Scene, wrapText } from './Scene';
import { parseDocument } from './model';
import type { DesignDocument } from './model';
import { pageFontFaces } from './fontLibrary';
import './ai-design.css';
type Status = { available: boolean; model: string; message: string };
const styles = [
  ['auto', 'Escolher por mim'],
  ['editorial', 'Editorial'],
  ['modern', 'Moderno'],
  ['bold', 'Marcante'],
  ['elegant', 'Elegante'],
  ['friendly', 'Descontraído'],
  ['classic', 'Clássico'],
];
async function jsonRequest(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, credentials: 'same-origin' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  return data;
}
export function AiDesignDialog({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (doc: DesignDocument) => Promise<void>;
}) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [pages, setPages] = useState(1);
  const [previewPage, setPreviewPage] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [prompt, setPrompt] = useState('');
  const [format, setFormat] = useState('post');
  const [style, setStyle] = useState('editorial');
  const [status, setStatus] = useState<Status | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [designs, setDesigns] = useState<DesignDocument[]>([]);
  const promptField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const field = promptField.current;
    if (!field) return;
    const resize = () => {
      field.style.height = 'auto';
      field.style.height = `${Math.min(180, Math.max(72, field.scrollHeight))}px`;
      field.style.overflowY = field.scrollHeight > 180 ? 'auto' : 'hidden';
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (field.parentElement) observer.observe(field.parentElement);
    return () => observer.disconnect();
  }, [prompt]);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const statusRequest = useRef<AbortController | null>(null);
  async function check() {
    statusRequest.current?.abort();
    const controller = new AbortController();
    statusRequest.current = controller;
    setChecking(true);
    try {
      const result = await jsonRequest('/api/ai/status', { signal: controller.signal });
      if (!controller.signal.aborted) setStatus(result);
    } catch {
      if (!controller.signal.aborted)
        setStatus({
          available: false,
          model: 'gemma3:1b',
          message: 'Não foi possível verificar a conexão. Tente novamente.',
        });
    } finally {
      if (!controller.signal.aborted) setChecking(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    void check();
    return () => {
      mounted.current = false;
      request.current?.abort();
      statusRequest.current?.abort();
    };
  }, []);
  async function generate() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    setDesigns([]);
    setExpanded(null);
    try {
      const result = await jsonRequest('/api/ai/designs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, format, style, pages }),
        signal: controller.signal,
      });
      if (!Array.isArray(result.designs) || result.designs.length !== 3)
        throw new Error('A resposta não contém três propostas válidas.');
      const docs: DesignDocument[] = result.designs.map(parseDocument);
      if (docs.some((doc) => doc.pages.length !== pages))
        throw new Error('A resposta não contém a quantidade de páginas solicitada.');
      setPreviewPage(0);
      await pageFontFaces(docs.flatMap((doc) => doc.pages));
      // Fit against actual browser font metrics after loading the selected fonts.
      for (const doc of docs)
        for (const page of doc.pages)
          for (const element of page.elements) {
            if (element.kind !== 'text') continue;
            while (
              (element.fontSize ?? 16) > 16 &&
              wrapText(element).length * (element.fontSize ?? 16) * (element.lineHeight ?? 1.2) >
                element.height
            )
              element.fontSize = (element.fontSize ?? 16) - 1;
          }
      if (!controller.signal.aborted && mounted.current) setDesigns(docs);
    } catch (err) {
      if (!controller.signal.aborted && mounted.current)
        setError(err instanceof Error ? err.message : 'Não foi possível criar. Tente novamente.');
    } finally {
      if (mounted.current && request.current === controller) setBusy(false);
    }
  }
  async function open(doc: DesignDocument) {
    setOpening(true);
    setError('');
    try {
      await onOpen(doc);
      if (mounted.current) onClose();
    } catch {
      if (mounted.current) setError('Não foi possível salvar a proposta. Tente novamente.');
    } finally {
      if (mounted.current) setOpening(false);
    }
  }
  const studioOpen = busy || designs.length > 0;
  const canGenerate =
    !busy && !opening && !checking && !!status?.available && prompt.trim().length >= 12;
  const formatLabel =
    format === 'post' ? 'Post / carrossel' : format === 'story' ? 'Story' : 'Apresentação';
  const styleLabel = styles.find(([value]) => value === style)?.[1] ?? 'Editorial';
  return (
    <Modal
      wide={studioOpen}
      className={`ai-design-dialog ${studioOpen ? 'is-studio' : 'is-compact'}`}
      title="Estúdio de criação com IA"
      subtitle={
        studioOpen
          ? 'Explore as propostas e escolha seu ponto de partida.'
          : 'Uma ideia é tudo que você precisa para começar.'
      }
      onClose={onClose}
    >
      <div className="ai-studio">
        <section className="ai-studio-brief" aria-label="Briefing do design">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (canGenerate) void generate();
            }}
          >
            <div className="ai-prompt-box">
              <label className="ai-prompt-label" htmlFor="ai-brief">
                <Sparkles size={16} /> O que vamos criar?
              </label>
              <textarea
                id="ai-brief"
                ref={promptField}
                rows={2}
                data-autofocus
                maxLength={2000}
                minLength={12}
                required
                value={prompt}
                disabled={busy || opening}
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    if (canGenerate) event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Descreva o design que você tem em mente…"
              />
              <div className="ai-prompt-footer">
                <button
                  type="button"
                  className="ai-options-toggle"
                  aria-label="Configurar formato, páginas e estilo"
                  aria-expanded={optionsOpen}
                  aria-controls="ai-generation-options"
                  disabled={busy || opening}
                  onClick={() => setOptionsOpen((value) => !value)}
                >
                  <SlidersHorizontal size={15} />
                  <span>
                    {formatLabel} · {pages} {pages === 1 ? 'página' : 'páginas'}
                  </span>
                  <ChevronDown size={13} />
                </button>
                <button
                  className="ai-send"
                  type="submit"
                  aria-label="Gerar três propostas"
                  title="Gerar três propostas"
                  disabled={!canGenerate}
                >
                  {busy ? <LoaderCircle className="ai-spin" size={20} /> : <ArrowUp size={22} />}
                </button>
              </div>
            </div>
            {optionsOpen && (
              <div className="ai-design-options" id="ai-generation-options">
                <label>
                  Formato
                  <select
                    aria-label="Formato"
                    value={format}
                    disabled={busy || opening}
                    onChange={(event) => setFormat(event.target.value)}
                  >
                    <option value="post">Post / carrossel · 1:1</option>
                    <option value="story">Story · 9:16</option>
                    <option value="landscape">Apresentação · 16:9</option>
                  </select>
                </label>
                <label>
                  Quantidade de páginas
                  <select
                    aria-label="Quantidade de páginas"
                    value={pages}
                    disabled={busy || opening}
                    onChange={(event) => setPages(Number(event.target.value))}
                  >
                    {Array.from({ length: 8 }, (_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {index + 1} {index === 0 ? 'página' : 'páginas'}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ai-style-option">
                  Direção visual
                  <select
                    aria-label="Direção visual"
                    value={style}
                    disabled={busy || opening}
                    onChange={(event) => setStyle(event.target.value)}
                  >
                    {styles.map(([value, name]) => (
                      <option key={value} value={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <div className="ai-prompt-meta">
              <span>{styleLabel}</span>
              <span>Enter para enviar · Shift + Enter para nova linha</span>
            </div>
            {busy && (
              <button
                className="ai-cancel"
                type="button"
                onClick={() => {
                  request.current?.abort();
                  setBusy(false);
                }}
              >
                Cancelar criação
              </button>
            )}
          </form>
          {!studioOpen && (
            <div className="ai-brief-examples" aria-label="Ideias para começar">
              {[
                'Apresentação de uma marca de arquitetura',
                'Carrossel com dicas de bem-estar',
                'Campanha para uma cafeteria artesanal',
              ].map((example) => (
                <button
                  type="button"
                  key={example}
                  disabled={opening}
                  onClick={() => setPrompt(example)}
                >
                  {example}
                </button>
              ))}
            </div>
          )}
          <div className="ai-connection" role="status">
            <span className={`ai-connection-dot ${status?.available ? 'is-ready' : ''}`} />
            <span>{checking ? 'Verificando conexão…' : status?.message}</span>
            <button
              type="button"
              aria-label="Verificar conexão com IA"
              disabled={busy || checking}
              onClick={() => void check()}
            >
              <RefreshCw size={13} />
            </button>
          </div>
          {!checking && !status?.available && (
            <p className="ai-setup">
              Inicie o Ollama no servidor com o modelo <code>{status?.model}</code>.{' '}
              <a href="https://ollama.com/download" target="_blank" rel="noreferrer">
                Instalar Ollama
              </a>
            </p>
          )}
          {error && (
            <p className="ai-error" role="alert">
              {error}
            </p>
          )}
          {busy && (
            <p className="ai-generation-status" role="status">
              Organizando conteúdo, fontes e páginas. Projetos maiores podem levar alguns minutos.
            </p>
          )}
        </section>
        {studioOpen && (
          <>
            <section className="ai-studio-output" aria-label="Prévia dos projetos">
              <div className="ai-output-heading">
                <div>
                  <span className="ai-overline">SUA DIREÇÃO CRIATIVA</span>
                  <h3>
                    {designs.length
                      ? 'Escolha por onde começar'
                      : 'Uma ideia. Muitas possibilidades.'}
                  </h3>
                </div>
                {!!designs.length && (
                  <span>
                    {designs[0].pages.length} {designs[0].pages.length === 1 ? 'página' : 'páginas'}{' '}
                    por proposta
                  </span>
                )}
              </div>
              {!designs.length ? (
                <div className="ai-studio-empty" aria-busy={busy}>
                  <div className="ai-paper-preview">
                    <span />
                    <strong>
                      Seu próximo
                      <br />
                      grande projeto.
                    </strong>
                    <i />
                  </div>
                  <h4>{busy ? 'Dando forma à sua ideia…' : 'Crie com intenção.'}</h4>
                  <p>
                    Tipografia, elementos e cores com uma identidade consistente. Você ajusta cada
                    detalhe no editor.
                  </p>
                </div>
              ) : (
                <>
                  {designs[0].pages.length > 1 && (
                    <nav className="ai-page-navigation" aria-label="Páginas das propostas">
                      {designs[0].pages.map((_, i) => (
                        <button
                          key={i}
                          aria-pressed={previewPage === i}
                          onClick={() => setPreviewPage(i)}
                        >
                          Página {i + 1}
                        </button>
                      ))}
                    </nav>
                  )}
                  {expanded !== null && (
                    <button
                      type="button"
                      className="ai-back-to-options"
                      onClick={() => setExpanded(null)}
                    >
                      ← Voltar às três propostas
                    </button>
                  )}
                  <div
                    className={`ai-design-results ${expanded !== null ? 'is-expanded' : ''}`}
                    aria-label="Propostas de design"
                  >
                    {designs.map((doc, index) =>
                      expanded !== null && expanded !== index ? null : (
                        <article key={doc.id}>
                          <div
                            className="ai-design-preview"
                            style={{ aspectRatio: `${doc.width} / ${doc.height}` }}
                          >
                            <Scene
                              page={doc.pages[Math.min(previewPage, doc.pages.length - 1)]}
                              width={doc.width}
                              height={doc.height}
                            />
                          </div>
                          <h3>
                            {index + 1}. {doc.title}
                          </h3>
                          {expanded === null && (
                            <button
                              type="button"
                              className="ai-enlarge"
                              onClick={() => setExpanded(index)}
                            >
                              Ampliar proposta {index + 1}
                            </button>
                          )}
                          <button
                            className="primary"
                            disabled={opening}
                            onClick={() => void open(doc)}
                          >
                            Editar proposta {index + 1}
                          </button>
                        </article>
                      ),
                    )}
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
