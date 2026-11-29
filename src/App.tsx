import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Plus, ArrowUpRight, X, Upload, Table2, FileText } from 'lucide-react';
import { AuthScreen } from './AuthScreen';
import './creation-studio.css';
import { LoadingScreen, Modal } from './ui';
import { clonePage, createDocument, duplicateDocument, formats, parseDocument } from './model';
import { formatIcons } from './formatIcons';
import type { DesignDocument, Template } from './model';
import { allProjects } from './storage';
import { deleteDesign, getDesign, getPublicDesign, getSession, listProjects, loginAccount, logoutAccount, registerAccount, saveDesign } from './accountApi';
import { isProjectSummary } from './projects';
import type { ProjectItem } from './projects';
import type { AxisUser } from './accountApi';
import { ShareDialog } from './ShareDialog';
import { DocumentImportDialog } from './DocumentImportDialog';
import type { ImportResult } from './import/documents';
import { createSpreadsheetDocument } from './spreadsheet';
import { createRichDocument } from './documentTemplates';
import type { RichDocumentTemplate } from './documentTemplates';
const loadEditor = () => import('./Editor');
const Editor = lazy(() => loadEditor().then((module) => ({ default: module.Editor })));
const Dashboard = lazy(() => import('./Dashboard').then((module) => ({ default: module.Dashboard })));
const SharedView = lazy(() => import('./SharedView').then((module) => ({ default: module.SharedView })));
const activeDesignStorageKey = 'axis-active-design';

function clearRememberedDesign() {
  try { sessionStorage.removeItem(activeDesignStorageKey); } catch { /* Storage may be unavailable in private browsing. */ }
}

function WorkspaceApp() {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [openingProjectId, setOpeningProjectId] = useState<string | null>(null);
  const openingProject = useRef<AbortController | null>(null);
  const [active, setActive] = useState<DesignDocument | null>(null);
  const [user, setUser] = useState<AxisUser | null>(null);
  const userIdRef = useRef<string | null>(null);
  userIdRef.current = user?.id ?? null;
  const [sessionReady, setSessionReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState('');
  const loadedProjectsOwner = useRef<string | null>(null);
  const [connectionRetry, setConnectionRetry] = useState(0);
  const [pendingPublicCopy, setPendingPublicCopy] = useState(() => {
    try {
      return sessionStorage.getItem('axis-pending-public-copy') ?? '';
    } catch {
      return '';
    }
  });
  const pendingCopyInProgress = useRef(false);
  const requestedOpenId = useRef<string | null>((() => {
    const fromUrl = new URLSearchParams(location.search).get('open');
    if (fromUrl) return fromUrl;
    try { return sessionStorage.getItem(activeDesignStorageKey); }
    catch { return null; }
  })());
  const [restoringDesign, setRestoringDesign] = useState(!!requestedOpenId.current);
  const [fatal, setFatal] = useState('');
  const [shareTarget, setShareTarget] = useState<DesignDocument | null>(null);
  const [create, setCreate] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [custom, setCustom] = useState(false);
  const [width, setWidth] = useState('1080');
  const [height, setHeight] = useState('1080');
  const [title, setTitle] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((text: string) => {
    setMessage(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 4500);
  }, []);
  const retryConnection = useCallback(() => {
    setFatal('');
    setLoading(true);
    setConnectionRetry((attempt) => attempt + 1);
  }, []);
  useEffect(() => {
    let canceled = false;
    const controller = new AbortController();
    getSession(controller.signal)
      .then(({ user: current }) => {
        if (!canceled) {
          setUser(current);
          setSessionReady(true);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!canceled) {
          setFatal('Não foi possível conectar ao serviço de contas. Verifique se o AxisDesign está iniciado e tente novamente.');
          setSessionReady(true);
          setLoading(false);
        }
      });
    return () => {
      canceled = true;
      controller.abort();
    };
  }, [connectionRetry]);
  useEffect(() => {
    if (!user || active || restoringDesign || loadedProjectsOwner.current === user.id) return;
    let canceled = false;
    const controller = new AbortController();
    setProjectsLoading(true);
    setProjectsError('');
    (async () => {
      const { projects: designs } = await listProjects(controller.signal);
      if (canceled || userIdRef.current !== user.id) return;
      const items = designs.filter((doc) => doc.ownerId === user.id);
      loadedProjectsOwner.current = user.id;
      setProjects((previous) => {
        const merged = new Map<string, ProjectItem>(items.map((doc) => [doc.id, doc]));
        for (const doc of previous) {
          if (doc.ownerId === user.id && doc.updatedAt >= (merged.get(doc.id)?.updatedAt ?? 0)) merged.set(doc.id, doc);
        }
        return [...merged.values()];
      });
      setProjectsLoading(false);
      // Migrate local projects after the workspace is usable.
      if (!localStorage.getItem('axis-legacy-projects-owner')) {
        if (items.length === 0) {
          const legacy = await allProjects().catch(() => []);
          for (const doc of legacy) {
            if (userIdRef.current !== user.id) return;
            const { document } = await saveDesign({ ...doc, visibility: 'private' });
            if (userIdRef.current !== user.id) return;
            setProjects((previous) => [...previous.filter((entry) => entry.id !== document.id), document]);
          }
        }
        localStorage.setItem('axis-legacy-projects-owner', user.id);
      }
    })().catch(() => {
      if (!canceled && loadedProjectsOwner.current !== user.id) {
        setProjectsError('Não foi possível carregar seus projetos. Verifique a conexão e tente novamente.');
        setProjectsLoading(false);
      }
    });
    return () => { canceled = true; controller.abort(); };
  }, [connectionRetry, user?.id, active?.id, restoringDesign]);
  useEffect(() => {
    if (!fatal) return;
    const retryWhenOnline = () => {
      if (navigator.onLine) retryConnection();
    };
    const retryWhenVisible = () => {
      if (document.visibilityState === 'visible') retryWhenOnline();
    };
    window.addEventListener('online', retryWhenOnline);
    document.addEventListener('visibilitychange', retryWhenVisible);
    return () => {
      window.removeEventListener('online', retryWhenOnline);
      document.removeEventListener('visibilitychange', retryWhenVisible);
    };
  }, [fatal, retryConnection]);
  useEffect(() => {
    if (!user || loading || !pendingPublicCopy || pendingCopyInProgress.current) return;
    let canceled = false;
    const ownerId = user.id;
    pendingCopyInProgress.current = true;
    void (async () => {
      try {
        const { document: source } = await getPublicDesign(pendingPublicCopy);
        const copy = duplicateDocument(source);
        copy.title = `${source.title} (cópia)`;
        delete copy.ownerId;
        delete copy.visibility;
        delete copy.shareId;
        const { document: saved } = await saveDesign(copy);
        if (canceled || userIdRef.current !== ownerId) return;
        setProjects((previous) => [...previous.filter((entry) => entry.id !== saved.id), saved]);
        setActive(saved);
        toast('Cópia criada na sua conta. Você já pode editar.');
        sessionStorage.removeItem('axis-pending-public-copy');
        setPendingPublicCopy('');
        const url = new URL(location.href);
        url.searchParams.delete('importPublic');
        history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      } catch (reason) {
        if (canceled) return;
        toast(reason instanceof Error ? reason.message : 'Não foi possível importar este design público.');
        sessionStorage.removeItem('axis-pending-public-copy');
        setPendingPublicCopy('');
      } finally {
        pendingCopyInProgress.current = false;
      }
    })();
    return () => {
      canceled = true;
    };
  }, [loading, pendingPublicCopy, toast, user]);
  useEffect(() => {
    if (!user || !requestedOpenId.current) return;
    let canceled = false;
    const controller = new AbortController();
    setRestoringDesign(true);
    void loadEditor().catch(() => {});
    void getDesign(requestedOpenId.current, controller.signal).then(({ document: design }) => {
      if (canceled || userIdRef.current !== user.id || design.ownerId !== user.id) return;
      setActive(design);
      setProjects((previous) => [...previous.filter((entry) => entry.id !== design.id), design]);
    }).catch(() => {
      if (!canceled) {
        clearRememberedDesign();
        toast('Não foi possível reabrir o último projeto. Você pode tentar pela lista de projetos.');
      }
    }).finally(() => {
      if (canceled) return;
      requestedOpenId.current = null;
      setRestoringDesign(false);
      const url = new URL(location.href);
      url.searchParams.delete('open');
      history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    });
    return () => { canceled = true; controller.abort(); };
  }, [connectionRetry, user?.id, toast]);
  useEffect(() => {
    if (!active) return;
    try { sessionStorage.setItem(activeDesignStorageKey, active.id); } catch { /* The current session still works without storage. */ }
  }, [active?.id]);
  const persist = useCallback(async (doc: DesignDocument) => {
    const ownerId = user?.id;
    if (!ownerId) throw new Error('Entre na sua conta para salvar este projeto.');
    const { document } = await saveDesign(doc);
    if (userIdRef.current === ownerId && document.ownerId === ownerId)
      setProjects((prev) => [...prev.filter((p) => p.id !== document.id), document]);
  }, [user?.id]);
  const fullProject = async (project: ProjectItem): Promise<DesignDocument> => {
    if (!isProjectSummary(project)) return project;
    const { document } = await getDesign(project.id);
    if (document.ownerId !== userIdRef.current) throw new Error('Entre na sua conta para abrir este projeto.');
    return document;
  };
  const openProject = async (project: ProjectItem) => {
    openingProject.current?.abort();
    const controller = new AbortController();
    openingProject.current = controller;
    const ownerId = userIdRef.current;
    setOpeningProjectId(project.id);
    void loadEditor().catch(() => {});
    try {
      const document = isProjectSummary(project) ? (await getDesign(project.id, controller.signal)).document : project;
      if (!controller.signal.aborted && ownerId === userIdRef.current && document.ownerId === ownerId) setActive(document);
    } catch (error) {
      if (!controller.signal.aborted && ownerId === userIdRef.current)
        toast(error instanceof Error ? error.message : 'Não foi possível abrir o projeto. Tente novamente.');
    } finally {
      if (openingProject.current === controller) setOpeningProjectId(null);
    }
  };
  const login = async (email: string, password: string) => {
    const { user: current } = await loginAccount({ email, password });
    clearRememberedDesign();
    requestedOpenId.current = null;
    setRestoringDesign(false);
    userIdRef.current = current.id;
    setProjects([]);
    setActive(null);
    setUser(current);
    setLoading(false);
  };
  const register = async (username: string, email: string, password: string) => {
    const { user: current } = await registerAccount({ username, email, password });
    clearRememberedDesign();
    requestedOpenId.current = null;
    setRestoringDesign(false);
    userIdRef.current = current.id;
    setProjects([]);
    setActive(null);
    setUser(current);
    setLoading(false);
  };
  const logout = async () => {
    try {
      await logoutAccount();
      clearRememberedDesign();
      requestedOpenId.current = null;
      userIdRef.current = null;
      setUser(null);
      loadedProjectsOwner.current = null;
      openingProject.current?.abort();
      setOpeningProjectId(null);
      setProjects([]);
      setActive(null);
      setShareTarget(null);
      setLoading(false);
    } catch {
      toast('Não foi possível sair agora. Tente novamente.');
    }
  };
  const openNew = async (doc: DesignDocument) => {
    try {
      await persist(doc);
      setActive(doc);
      setCreate(false);
    } catch {
      toast('Não foi possível salvar o projeto. Verifique o espaço do navegador.');
    }
  };
  const fromTemplate = (t: Template) => {
    const doc = createDocument(t.title, t.width, t.height, t.page, t.mode);
    if (t.pages?.length) doc.pages = t.pages.map(clonePage);
    void openNew(doc);
  };
  const fromDocumentTemplate = (template: RichDocumentTemplate) => {
    void openNew(createRichDocument(template));
  };
  const importProject = async (file: File) => {
    try {
      if (file.size > 100 * 1024 * 1024) throw new Error('O projeto .axis deve ter até 100 MB.');
      const doc = parseDocument(JSON.parse(await file.text()));
      const { prepareDocumentFonts } = await import('./fontLibrary');
      await prepareDocumentFonts(doc);
      await openNew(doc);
      toast('Projeto importado. Tudo pronto para continuar!');
    } catch (error) {
      toast(
        error instanceof Error ? error.message : 'Arquivo inválido. Selecione um projeto .axis.',
      );
    }
  };
  const openImport = () => {
    setImportFile(null);
    setImportOpen(true);
  };
  const openImportFile = (file: File) => {
    setImportFile(file);
    setImportOpen(true);
  };
  const finishImport = async (result: ImportResult) => {
    try {
      const { prepareDocumentFonts } = await import('./fontLibrary');
      await prepareDocumentFonts(result.document);
      await persist(result.document);
      setActive(result.document);
      setCreate(false);
      setImportOpen(false);
      setImportFile(null);
      const count = result.warnings.length;
      toast(
        count
          ? `Documento aberto. ${count} observação${count === 1 ? '' : 'ões'} sobre a importação.`
          : 'Documento aberto no editor.',
      );
      return true;
    } catch {
      toast(
        'Não foi possível salvar o documento importado. Libere espaço no navegador e tente novamente.',
      );
      return false;
    }
  };
  const validDimensions =
    Number(width) >= 100 &&
    Number(width) <= 8000 &&
    Number(height) >= 100 &&
    Number(height) <= 8000 &&
    Number.isInteger(Number(width)) &&
    Number.isInteger(Number(height));
  if (!sessionReady || loading)
    return <LoadingScreen label="Preparando seu espaço criativo" />;
  if (fatal)
    return (
      <div className="app-loading">
        <h1>Não foi possível abrir seu espaço</h1>
        <p>{fatal}</p>
        <button className="primary" onClick={retryConnection}>
          Tentar novamente
        </button>
      </div>
    );
  return (
    <>
      {!user ? (
        <AuthScreen
          onLogin={login}
          onRegister={register}
          pendingPublicImport={new URLSearchParams(location.search).get('importPublic') === '1'}
        />
      ) : restoringDesign ? <LoadingScreen label="Reabrindo seu design" /> : active ? (
        <Suspense
          fallback={<LoadingScreen label="Abrindo seu design" />}
        >
          <Editor
            key={active.id}
            initial={active}
            onSave={persist}
            onCreateCopy={persist}
            onOpenTemplate={fromTemplate}
            onExit={() => {
              clearRememberedDesign();
              requestedOpenId.current = null;
              setActive(null);
            }}
            onNew={() => setCreate(true)}
            onImport={openImport}
            onShare={setShareTarget}
            accountName={user.username}
            toast={toast}
          />
        </Suspense>
      ) : (
        <Suspense fallback={<LoadingScreen label="Abrindo seu espaço criativo" />}><Dashboard
          projects={projects}
          projectsLoading={projectsLoading}
          projectsError={projectsError}
          openingProjectId={openingProjectId}
          onRetryProjects={() => {
            loadedProjectsOwner.current = null;
            setConnectionRetry((attempt) => attempt + 1);
          }}
          user={user}
          onOpen={(project) => void openProject(project)}
          onCreate={() => setCreate(true)}
          onFormat={(w, h, t, mode, printFormat) => void openNew(createDocument(t, w, h, undefined, mode, printFormat))}
          onTemplate={fromTemplate}
          onDocumentTemplate={fromDocumentTemplate}
          onImport={(file) => void importProject(file)}
          onImportDocument={openImport}
          onUpdate={(doc, metadata) =>
            void fullProject(doc).then(document => persist({ ...document, ...metadata }))
              .catch(() => toast('Não foi possível salvar a alteração.'))
          }
          onDuplicate={(doc) =>
            void fullProject(doc).then(document => persist(duplicateDocument(document)))
              .then(() => toast('Cópia criada.'))
              .catch(() => toast('Não foi possível duplicar.'))
          }
          onDelete={(doc) =>
            void deleteDesign(doc.id)
              .then(() => {
                setProjects((prev) => prev.filter((p) => p.id !== doc.id));
                toast('Projeto excluído.');
              })
              .catch(() => toast('Não foi possível excluir.'))
          }
          onShare={(doc) => void fullProject(doc).then(setShareTarget).catch(() => toast('Não foi possível abrir o compartilhamento.'))}
          onLogout={() => void logout()}
          toast={toast}
        /></Suspense>
      )}
      {shareTarget && (
        <ShareDialog
          document={shareTarget}
          onClose={() => setShareTarget(null)}
          onUpdated={(doc) => {
            if (doc.ownerId !== userIdRef.current) return;
            setShareTarget(doc);
            setProjects((prev) => [...prev.filter((entry) => entry.id !== doc.id), doc]);
            if (active?.id === doc.id) setActive(doc);
          }}
          toast={toast}
        />
      )}
      {create && (
        <Modal
          wide
          className="workspace-modal create-design-modal"
          title="Criar design"
          subtitle="Um espaço em branco, pronto para a sua próxima ideia."
          onClose={() => {
            setCreate(false);
            setCustom(false);
          }}
        >
          <div className="creation-scroll-body">
          <div className="creation-section-heading"><div><span>COMECE PELO FORMATO</span><h3>O que vamos criar?</h3></div><small>{formats.length + 2} formatos</small></div>
          <div className="create-formats">
            {formats.map((f) => {
              const Icon = formatIcons[f.icon];
              return (
              <button
                key={f.name}
                className={f.printFormat ? 'create-format-print' : undefined}
                onClick={() => void openNew(createDocument(f.name, f.width, f.height, undefined, f.mode, f.printFormat))}
              >
                <span className="create-format-symbol">
                  <Icon size={21} strokeWidth={1.7} />
                </span>
                <span className="create-format-caption">{f.printFormat ? 'IMPRESSÃO' : f.mode === 'whiteboard' ? 'IDEIAS E PLANEJAMENTO' : f.icon === 'presentation' ? 'APRESENTAÇÕES' : 'DESIGN DIGITAL'}</span>
                <strong>{f.name}</strong>
                <small>
                  {f.printFormat ? '21 × 29,7 cm · Tamanho real' : f.mode === 'whiteboard' ? 'Área livre para suas ideias' : `${f.width} × ${f.height} px`}
                </small>
                <ArrowUpRight size={17} />
              </button>
              );
            })}
            <button
              className="create-format-spreadsheet"
              aria-label="Criar planilha"
              onClick={() => void openNew(createSpreadsheetDocument())}
            >
              <span className="create-format-symbol">
                <Table2 size={21} />
              </span>
              <strong>Planilha</strong>
              <small>Dados, fórmulas e gráficos</small>
              <ArrowUpRight size={17} />
            </button>
            <button
              className="create-format-spreadsheet create-format-document"
              aria-label="Criar documento"
              onClick={() => void openNew(createRichDocument())}
            >
              <span className="create-format-symbol">
                <FileText size={21} />
              </span>
              <strong>Documento</strong>
              <small>Texto, imagens e modelos</small>
              <ArrowUpRight size={17} />
            </button>
          </div>
          <aside className="creation-print-note"><span className="creation-paper-symbol" aria-hidden="true">A4</span><div><strong>Vai imprimir? Comece com a folha A4.</strong><p>21 × 29,7 cm. Ajuste as imagens em centímetros no editor e escolha a resolução ao exportar. PDF até 1200 dpi; imagens até 600 dpi. Mais dpi não recupera detalhes de uma foto pequena.</p></div></aside>
          <button
            className={`custom-size-toggle ${custom ? 'active' : ''}`}
            aria-expanded={custom}
            onClick={() => setCustom(!custom)}
          >
            <Plus size={17} />
            Usar tamanho personalizado<span>Pixels · px</span>
          </button>
          {custom && (
            <form
              className="custom-size-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (validDimensions)
                  void openNew(
                    createDocument(
                      title.trim() || 'Design sem título',
                      Number(width),
                      Number(height),
                    ),
                  );
              }}
            >
              <div className="creation-custom-heading"><div><strong>Tamanho personalizado</strong><small>Defina as dimensões da sua próxima criação.</small></div><span className="creation-unit-badge">Unidade · px</span></div>
              <div className="creation-size-presets" role="group" aria-label="Proporções rápidas">{[{label:'Quadrado',w:1080,h:1080},{label:'Vertical',w:1080,h:1920},{label:'Horizontal',w:1920,h:1080}].map(size=><button key={size.label} type="button" aria-pressed={Number(width)===size.w&&Number(height)===size.h} onClick={()=>{setWidth(String(size.w));setHeight(String(size.h));}}>{size.label}<small>{size.w} × {size.h}</small></button>)}</div>
              <label className="field-label">
                Nome do design
                <input
                  className="text-input"
                  placeholder="Minha próxima ideia"
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <div className="dimension-fields">
                <label className="field-label">
                  Largura (px)
                  <input
                    aria-label="Largura do design"
                    className="text-input"
                    type="number"
                    min="100"
                    max="8000"
                    step="1"
                    inputMode="numeric"
                    required
                    aria-invalid={!validDimensions}
                    aria-describedby="custom-dimensions-hint"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                </label>
                <X size={17} />
                <label className="field-label">
                  Altura (px)
                  <input
                    aria-label="Altura do design"
                    className="text-input"
                    type="number"
                    min="100"
                    max="8000"
                    step="1"
                    inputMode="numeric"
                    required
                    aria-invalid={!validDimensions}
                    aria-describedby="custom-dimensions-hint"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                  />
                </label>

              </div>
              <div className="creation-custom-footer">
              <small id="custom-dimensions-hint" className={`field-hint ${!validDimensions ? 'creation-dimension-error' : ''}`} aria-live="polite">{validDimensions ? `${Number(width).toLocaleString('pt-BR')} × ${Number(height).toLocaleString('pt-BR')} px · Use o formato A4 para medidas de impressão em centímetros.` : 'Use números inteiros entre 100 e 8.000 px em cada dimensão.'}</small>
              <button className="primary" disabled={!validDimensions}>Criar design <ArrowUpRight size={16} /></button>
              </div>
            </form>
          )}
          <div className="create-import">
            <Upload size={16} />
            <span>Continuar um projeto Axis</span>
            <label>
              Importar .axis
              <input
                type="file"
                accept=".axis,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importProject(f);
                }}
              />
            </label>
          </div>
          <div className="create-import">
            <Upload size={16} />
            <span>PDF, imagem ou outro documento</span>
            <label>
              Escolher arquivo
              <input
                type="file"
                accept=".pdf,.docx,.pptx,.odt,.txt,.md,.markdown,.html,.htm,.svg,.png,.jpg,.jpeg,.webp,.gif,.jxl"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) openImportFile(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          </div>
        </Modal>
      )}
      {importOpen && (
        <DocumentImportDialog
          file={importFile}
          onClose={() => {
            setImportOpen(false);
            setImportFile(null);
          }}
          onOpen={finishImport}
        />
      )}
      {message && (
        <div role="status" className="toast">
          <CheckCircle2 size={19} />
          <span>{message}</span>
          <button onClick={() => setMessage('')} aria-label="Fechar notificação">
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}

export default function App() {
  if (location.pathname.startsWith('/share/') || location.pathname.startsWith('/public/'))
    return <Suspense fallback={<LoadingScreen label="Abrindo design compartilhado" />}><SharedView /></Suspense>;
  return <WorkspaceApp />;
}
