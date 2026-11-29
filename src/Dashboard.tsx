import './dashboard-showcase.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useHorizontalWheel } from './useHorizontalWheel';
import {
  Search,
  Plus,
  Home,
  FolderOpen,
  LayoutTemplate,
  Star,
  Trash2,
  ArrowUpRight,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Copy,
  Pencil,
  RotateCcw,
  Upload,
  Table2,
  Check,
  Grid2X2,
  CircleHelp,
  HardDrive,
  X,
  Share2,
  LogOut,
  LoaderCircle,
  ArrowRight,
  Type,
  Image as ImageIcon,
  Layers,
  MousePointer2,
  Presentation,
  FilePlus2,
  Printer,
} from 'lucide-react';
import type { DesignDocument, Template } from './model';
import type { AxisUser } from './accountApi';
import { formats } from './model';
import { formatIcons } from './formatIcons';
import { whiteboardView } from './whiteboard';
import { documentTemplates } from './documentTemplates';
import type { RichDocumentTemplate } from './documentTemplates';
import { displayCell } from './spreadsheet';
import { sanitizeDocumentHtml } from './documentSafety';
import { Scene } from './Scene';
import { isProjectSummary, projectPreview } from './projects';
import type { ProjectItem, ProjectMetadata } from './projects';
import { pageFontFaces } from './fontLibrary';
import { EmptyState, IconButton, Logo, Modal } from './ui';

type Section = 'home' | 'projects' | 'sheets' | 'templates' | 'favorites' | 'trash';
interface Props {
  projects: ProjectItem[];
  openingProjectId: string | null;
  projectsLoading: boolean;
  projectsError: string;
  onRetryProjects: () => void;
  user: AxisUser;
  onOpen: (doc: ProjectItem) => void;
  onCreate: () => void;
  onFormat: (width: number, height: number, title: string, mode?: 'whiteboard', printFormat?: 'a4') => void;
  onTemplate: (t: Template) => void;
  onDocumentTemplate: (t: RichDocumentTemplate) => void;
  onImport: (file: File) => void;
  onImportDocument: () => void;
  onUpdate: (doc: ProjectItem, metadata: ProjectMetadata) => void;
  onDuplicate: (doc: ProjectItem) => void;
  onDelete: (doc: ProjectItem) => void;
  onShare: (doc: ProjectItem) => void;
  onLogout: () => void;
  toast: (message: string) => void;
}
const normalizeSearch = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
export function Dashboard({
  projects,
  openingProjectId,
  projectsLoading,
  projectsError,
  onRetryProjects,
  user,
  onOpen,
  onCreate,
  onFormat,
  onTemplate,
  onDocumentTemplate,
  onImport,
  onImportDocument,
  onUpdate,
  onDuplicate,
  onDelete,
  onShare,
  onLogout,
  toast,
}: Props) {
  const [section, setSection] = useState<Section>('home');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [sort, setSort] = useState('recent');
  const categoryArea = useRef<HTMLDivElement | null>(null);
  const categoryWheel = useHorizontalWheel<HTMLDivElement>();
  const categoryAreaRef = useCallback((node: HTMLDivElement | null) => {
    categoryArea.current = node;
    categoryWheel(node);
  }, [categoryWheel]);
  const scrollCategories = (direction: number) => {
    const area = categoryArea.current;
    if (area) area.scrollBy({ left: direction * Math.max(180, area.clientWidth * .65), behavior: 'auto' });
  };
  const [menu, setMenu] = useState<string | null>(null);
  const menuAnchor = useRef<DOMRect | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    const scroll = (event: Event) => { if (!(event.target instanceof Element && event.target.closest('.project-menu'))) close(); };
    window.addEventListener('resize', close);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('keydown', escape);
    return () => { window.removeEventListener('resize', close); window.removeEventListener('scroll', scroll, true); window.removeEventListener('keydown', escape); };
  }, [menu]);
  const [rename, setRename] = useState<ProjectItem | null>(null);
  const [newName, setNewName] = useState('');
  const [help, setHelp] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
  const [projectLimit, setProjectLimit] = useState(24);
  const [catalog, setCatalog] = useState<Template[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const showingTemplates = section === 'templates' || (section === 'home' && category === 'Modelos');
  useEffect(() => { setProjectLimit(24); }, [section, search, sort]);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);
  const [, refreshTemplateFonts] = useState(0);
  useEffect(() => {
    if (!showingTemplates || catalog) return;
    let active = true;
    setCatalogError(false);
    void Promise.all([import('./templates'), import('./presentationTemplates')])
      .then(([{ templates }, { presentationTemplates }]) => {
        if (!active) return;
        const featured = presentationTemplates.filter((template) => template.featured);
        setCatalog([...featured, ...templates, ...presentationTemplates.filter((template) => !template.featured)]);
      })
      .catch(() => { if (active) setCatalogError(true); });
    return () => { active = false; };
  }, [showingTemplates, catalog, catalogAttempt]);
  useEffect(() => {
    if (!showingTemplates || !catalog) return;
    let active = true;
    void pageFontFaces(catalog.map((template) => template.page))
      .catch(() => [])
      .then(() => { if (active) refreshTemplateFonts((revision) => revision + 1); });
    return () => { active = false; };
  }, [showingTemplates, catalog]);
  const visible = projects
    .filter(
      (d) =>
        (section === 'trash' ? !!d.deletedAt : !d.deletedAt) &&
        (section !== 'sheets' || !!projectPreview(d).spreadsheet) &&
        (section !== 'favorites' || d.favorite) &&
        normalizeSearch(d.title).includes(normalizeSearch(search)),
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.title.localeCompare(b.title)
        : sort === 'old'
          ? a.updatedAt - b.updatedAt
          : b.updatedAt - a.updatedAt,
    );
  const orderedTemplates = catalog ?? [];
  const designCategories = [...new Set(orderedTemplates.map((template) => template.category))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const primaryTemplateCategories = ['Apresentações', 'Redes sociais', 'Stories', 'Cartazes', 'Cartões', 'YouTube'];
  const templateCategories = [
    'Todos',
    ...primaryTemplateCategories.filter((name) => designCategories.includes(name)),
    ...designCategories.filter((name) => !primaryTemplateCategories.includes(name)),
    'Documentos',
  ];
  const templateList = orderedTemplates.filter(
    (t) =>
      category !== 'Documentos' && (category === 'Todos' || category === 'Modelos' || t.category === category) &&
      normalizeSearch(`${t.title} ${t.category}`).includes(normalizeSearch(search)),
  );
  const documentTemplateList = (category === 'Todos' || category === 'Modelos' || category === 'Documentos')
    ? documentTemplates.filter((template) => normalizeSearch(`${template.title} ${template.category} ${template.description}`).includes(normalizeSearch(search)))
    : [];
  const nav = [
    { id: 'home', label: 'Início', icon: Home },
    { id: 'projects', label: 'Meus projetos', icon: FolderOpen },
    { id: 'sheets', label: 'Planilhas', icon: Table2 },
    { id: 'templates', label: 'Modelos', icon: LayoutTemplate },
    { id: 'favorites', label: 'Favoritos', icon: Star },
    { id: 'trash', label: 'Lixeira', icon: Trash2 },
  ] as const;
  const sectionName = {
    home: 'Início',
    projects: 'Meus projetos',
    sheets: 'Planilhas',
    templates: 'Modelos',
    favorites: 'Favoritos',
    trash: 'Lixeira',
  }[section];
  const navigate = (s: Section) => {
    setSection(s);
    setSearch('');
    setCategory('Todos');
    setMenu(null);
  };
  return (
    <div
      className="dashboard dashboard-showcase"
      onClick={() => {
        if (menu) setMenu(null);
      }}
    >
      <aside className="sidebar">
        <button
          className="logo-button"
          onClick={() => navigate('home')}
          aria-label="Axis Design início"
        >
          <Logo />
        </button>
        <nav aria-label="Navegação principal">
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-label={label}
              aria-current={section === id ? 'page' : undefined}
              className={`nav-item ${section === id ? 'active' : ''}`}
              onClick={() => navigate(id)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {id === 'favorites' &&
                projects.filter((p) => p.favorite && !p.deletedAt).length > 0 && (
                  <small className="nav-count">
                    {projects.filter((p) => p.favorite && !p.deletedAt).length}
                  </small>
                )}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-bottom">
          <button className="nav-item help-link" onClick={() => setHelp(true)}>
            <CircleHelp size={18} /> Ajuda e atalhos
          </button>
          <div className="profile">
            <span className="avatar" aria-hidden="true">
              {user.username.slice(0, 2).toUpperCase()}
            </span>
            <div className="profile-identity">
              <strong title={`@${user.username}`}>@{user.username}</strong>
              <small title={user.email}>{user.email}</small>
            </div>
            <button
              className="account-logout"
              aria-label="Sair da conta"
              title="Sair da conta"
              onClick={onLogout}
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>
      <main className="dashboard-main">
        <header className="dashboard-header">
          <button
            className="dashboard-mobile-brand"
            aria-label="Axis Design início"
            onClick={() => navigate('home')}
          >
            <Logo />
          </button>
          <div className="breadcrumb">
            Meu espaço <span>/</span>{' '}
            <strong>
              {section === 'home' ? 'Início' : section === 'templates' ? 'Modelos' : sectionName}
            </strong>
          </div>
          <label className="workspace-search">
            <Search size={18} />
            <input
              ref={searchRef}
              aria-label="Buscar no meu espaço"
              placeholder={
                section === 'templates'
                  ? 'Buscar modelos por nome ou categoria...'
                  : 'Buscar nos seus projetos...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search ? (
              <button aria-label="Limpar pesquisa do espaço" onClick={() => setSearch('')}>
                <X size={15} />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </label>
          <div className="header-actions">
            <button className="dashboard-help-button" type="button" aria-label="Ajuda do AxisDesign" onClick={() => setHelp(true)}><CircleHelp size={21}/></button>
            <button
              className="primary mobile-create-button"
              onClick={onCreate}
              aria-label="Criar um design"
            >
              <Plus size={18} />
              <span>Criar</span>
            </button>
            <button
              aria-label="Importar projeto .axis"
              className="text-button import-button"
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={16} />
              <span>Importar .axis</span>
            </button>
            <button
              aria-label="Importar documento"
              className="text-button import-button document-import-button"
              onClick={onImportDocument}
            >
              <Upload size={16} />
              <span>Importar documento</span>
            </button>
            <span className="header-divider" />
            <div className="account-menu-wrap">
              <button
                className="avatar avatar-button"
                aria-label={`Conta @${user.username}`}
                aria-expanded={accountMenu}
                onClick={() => setAccountMenu((open) => !open)}
              >
                {user.username.slice(0, 2).toUpperCase()}
              </button>
              {accountMenu && (
                <div className="dropdown account-menu">
                  <strong>@{user.username}</strong>
                  <small>{user.email}</small>
                  <div className="dropdown-line" />
                  <button onClick={() => { setAccountMenu(false); onLogout(); }}>
                    <LogOut size={16} /> Sair da conta
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <input
          ref={inputRef}
          type="file"
          accept=".axis,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImport(f);
            e.target.value = '';
          }}
        />
        <div className="dashboard-content">
          {section === 'home' && !search ? (
            <>
              <section className="workspace-hero" aria-labelledby="workspace-hero-title">
                <div className="workspace-hero-copy">
                  <span className="welcome-pill"><i/> SEU ESTÚDIO CRIATIVO</span>
                  <h1 id="workspace-hero-title">Crie, edite e realize<br/> suas <em>ideias.</em></h1>
                  <p>Da primeira ideia ao último detalhe. Crie apresentações, documentos e peças com a sua identidade.</p>
                  <div className="workspace-hero-actions">
                    <button type="button" className="primary" aria-label="Começar um novo design" onClick={onCreate}><Plus size={19}/> Criar um design</button>
                    <button type="button" className="secondary" aria-label="Importar arquivo para editar" onClick={onImportDocument}><Upload size={17}/> Importar documento</button>
                  </div>
                </div>
                <div className="workspace-hero-art" aria-hidden="true">
                  <div className="hero-orbit one"/><div className="hero-orbit two"/>
                  <div className="hero-floating-tools"><Type/><ImageIcon/><Layers/><span>Seu próximo projeto</span></div>
                  <div className="hero-photo-frame"><img src="/photos/mountain.jpg" alt=""/><span className="hero-photo-caption"><small>EXPLORE NOVAS PERSPECTIVAS</small><strong>Um mundo<br/>de ideias.</strong></span><i className="hero-handle"/><i className="hero-handle"/><i className="hero-handle"/><i className="hero-handle"/></div>
                  <div className="hero-palette"><i/><i/><i/><i/></div>
                  <MousePointer2 className="hero-cursor" size={48} fill="#10234b"/>
                </div>
              </section>
              <div className="workspace-quick-actions" role="group" aria-label="Comece a criar">
                {[
                  {label:'Design personalizado',icon:FilePlus2,action:onCreate},
                  {label:'Explorar modelos',icon:LayoutTemplate,action:()=>navigate('templates')},
                  {label:'Criar apresentação',icon:Presentation,action:()=>onFormat(1920,1080,'Apresentação')},
                  {label:'Impressão A4',icon:Printer,action:()=>onFormat(2100,2970,'Documento para impressão A4',undefined,'a4')},
                  {label:'Importar imagem ou documento',icon:Upload,action:onImportDocument},
                ].map(({label,icon:Icon,action})=><button className="quick-action" type="button" key={label} onClick={action}><span className="quick-action-icon"><Icon size={22}/></span><strong>{label}</strong><ArrowUpRight size={17}/></button>)}
              </div>
              <details className="workspace-more-formats"><summary>Mais formatos para criar</summary>
              <div className="format-list" aria-label="Formatos para criar" role="group">
                {formats.map((f) => {
                  const Icon = formatIcons[f.icon];
                  return (
                    <button
                      key={f.name}
                      className="format-card"
                      onClick={() => onFormat(f.width, f.height, f.name, f.mode, f.printFormat)}
                    >
                      <span className="format-icon">
                        <Icon size={22} strokeWidth={1.7} />
                      </span>
                      <strong>{f.label}</strong>
                      <small>
                        {f.printFormat ? '21 × 29,7 cm · Folha branca' : f.mode === 'whiteboard' ? 'Espaço para explorar' : `${f.width} × ${f.height} px`}
                      </small>
                    </button>
                  );
                })}
                <button className="format-card custom-format" onClick={onCreate}>
                  <span className="format-icon">
                    <Plus size={25} strokeWidth={1.5} />
                  </span>
                  <strong>Tamanho livre</strong>
                  <small>Do seu jeito</small>
                </button>
              </div>
              </details>
            </>
          ) : (
            <div className="page-intro">
              <h1>{section === 'home' && search ? 'Resultados da busca' : sectionName}</h1>
              {section === 'trash' && <p>Restaure projetos ou exclua-os permanentemente.</p>}
            </div>
          )}

          <div className="content-toolbar">
            <div className="content-tabs">
              {section === 'home' ? (
                <>
                  <button
                    className={category === 'Todos' ? 'selected' : ''}
                    onClick={() => setCategory('Todos')}
                  >
                    Projetos recentes
                  </button>
                  <button
                    className={category === 'Modelos' ? 'selected' : ''}
                    onClick={() => setCategory('Modelos')}
                  >
                    Modelos
                  </button>
                </>
              ) : (
                <h2>
                  {section === 'sheets'
                    ? `${visible.length} ${visible.length === 1 ? 'planilha' : 'planilhas'}`
                    : section === 'templates'
                    ? 'Feitos para inspirar'
                    : section === 'trash'
                      ? 'Projetos excluídos'
                      : `${visible.length} ${visible.length === 1 ? 'design' : 'designs'}`}
                </h2>
              )}
            </div>
            {!showingTemplates && (
              <div className="content-tools">
                {section === 'home' && !search && <button className="workspace-view-all text-button" onClick={() => navigate('projects')}>Ver todos <ArrowRight size={15}/></button>}
                <label className="sort-control">
                  <SlidersHorizontal size={16} />
                  <select
                    aria-label="Ordenar projetos"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="recent">Mais recentes</option>
                    <option value="old">Mais antigos</option>
                    <option value="name">Nome A–Z</option>
                  </select>
                  <ChevronDown size={13} className="sort-chevron" aria-hidden="true"/>
                </label>
              </div>
            )}
          </div>

          {section === 'templates' || (section === 'home' && category === 'Modelos') ? (
            <>
              {section === 'templates' && (
                <div className="category-filter-rail">
                <div className="category-chips" ref={categoryAreaRef} role="group" aria-label="Categorias de modelos">
                  {templateCategories.map((c) => (
                    <button
                      className={category === c ? 'active' : ''}
                      aria-pressed={category === c}
                      key={c}
                      onClick={() => setCategory(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="category-scroll-actions"><button type="button" aria-label="Categorias anteriores" title="Categorias anteriores" onClick={()=>scrollCategories(-1)}><ChevronLeft size={15}/></button><button type="button" aria-label="Próximas categorias" title="Próximas categorias" onClick={()=>scrollCategories(1)}><ChevronRight size={15}/></button></div>
                </div>
              )}
              {templateList.length > 0 && <>
                {category !== 'Todos' && category !== 'Modelos' && <h2 className="template-group-heading">{category}</h2>}
                {category === 'Todos' && <h2 className="template-group-heading">Apresentações profissionais e designs editáveis</h2>}
                <div className="project-grid template-grid">
                {templateList.map((t) => (
                  <button className="template-card" key={t.id} onClick={() => setPreviewTemplate(t)}>
                    <div className={`project-preview${t.category === 'Apresentações' ? ' presentation-template-cover' : ''}`} style={{ background: t.color }}>
                      <Scene page={t.page} width={t.width} height={t.height} />
                      <span className="template-use">
                        Ver modelo <ArrowUpRight size={16} />
                      </span>
                    </div>
                    <div className="template-info">
                      <strong>{t.title}</strong>
                      <small>
                        {t.category} · {t.width} × {t.height}
                        {t.pages && t.pages.length > 1 && ` · ${t.pages.length} slides`}
                      </small>
                    </div>
                  </button>
                ))}
                </div>
              </>}
              {documentTemplateList.length > 0 && <>
                <div className="template-section-heading">
                  <div>
                    <h2 className="template-group-heading">Documentos profissionais</h2>
                    <p>Propostas, relatórios, currículos e materiais prontos para personalizar.</p>
                  </div>
                </div>
                <div className="project-grid template-grid">
                  {documentTemplateList.map((t) => (
                    <button className="template-card" key={`document-${t.id}`} onClick={() => onDocumentTemplate(t)}>
                      <div className="project-preview document-template-preview">
                        <article className="template-document-sheet" style={{ background: t.paper, borderTopColor: t.accent }}>
                          <span className="template-document-category" style={{ color: t.accent }}>AXIS  /  {t.category.toLocaleUpperCase('pt-BR')}</span>
                          <strong style={{ color: t.accent }}>{t.title}</strong>
                          <i>{t.description}</i>
                          <span className="template-document-rule" style={{ background: t.accent }} />
                          <span className="template-document-line wide" />
                          <span className="template-document-line" />
                          <span className="template-document-line medium" />
                          <span className="template-document-section" style={{ background: `${t.accent}18` }} />
                          <span className="template-document-line wide" />
                          <span className="template-document-line" />
                          <small>MODELO EDITÁVEL  ·  A4</small>
                        </article>
                        <span className="template-use">Usar modelo <ArrowUpRight size={16} /></span>
                      </div>
                      <div className="template-info">
                        <strong>{t.title}</strong>
                        <small>{t.category} · Documento A4</small>
                      </div>
                    </button>
                  ))}
                </div>
              </>}
              {!catalog && (catalogError ? (
                <button className="secondary" onClick={() => setCatalogAttempt(attempt => attempt + 1)}>Recarregar modelos</button>
              ) : <p role="status">Carregando modelos…</p>)}
              {catalog && templateList.length === 0 && documentTemplateList.length === 0 && (
                <EmptyState
                  icon={<Search size={30} />}
                  title="Ainda não encontramos esse modelo"
                  description="Experimente outra palavra ou categoria."
                />
              )}
            </>
          ) : (
            <>
              {projectsError && <div className="projects-load-error" role="alert">
                <p>{projectsError}</p>
                <button className="secondary" onClick={onRetryProjects}>Tentar carregar projetos novamente</button>
              </div>}
              <div className="project-grid">
                {projectsLoading && visible.length === 0 && <>
                  <span className="sr-only" role="status">Carregando projetos…</span>
                  {Array.from({ length: 3 }, (_, index) => <div className="project-placeholder" key={index} aria-hidden="true">
                    <div /><span /><span />
                  </div>)}
                </>}
                {visible.slice(0, section === 'home' ? 8 : projectLimit).map((doc) => (
                  <article className="project-card" key={doc.id}>
                    <button
                      className="project-open"
                      onClick={() => {
                        if (!doc.deletedAt) onOpen(doc);
                      }}
                      aria-label={`Abrir ${doc.title}`}
                      aria-busy={openingProjectId === doc.id}
                      disabled={openingProjectId === doc.id}
                    >
                      <div className="project-preview">
                        <ProjectScene doc={doc} />
                        {openingProjectId === doc.id && <span className="project-opening" role="status"><LoaderCircle className="spin" size={18} /> Abrindo projeto…</span>}
                        {(isProjectSummary(doc) ? doc.pageCount : doc.pages.length) > 1 && (
                          <span className="pages-badge">
                            <Copy size={12} />
                            {isProjectSummary(doc) ? doc.pageCount : doc.pages.length} páginas
                          </span>
                        )}
                      </div>
                    </button>
                    <div className="project-info">
                      <div>
                        <button
                          className="project-title"
                          onClick={() => !doc.deletedAt && onOpen(doc)}
                        >
                          {doc.title}
                        </button>
                        <small>
                          {doc.deletedAt
                            ? 'Excluído'
                            : projectPreview(doc).documentContent ? 'Documento · Texto editável'
                            : projectPreview(doc).spreadsheet ? `Planilha · ${isProjectSummary(doc) ? doc.sheetCount : doc.spreadsheet!.sheets.length} ${(isProjectSummary(doc) ? doc.sheetCount : doc.spreadsheet!.sheets.length) === 1 ? 'aba' : 'abas'}`
                            : doc.mode === 'whiteboard' ? 'Quadro branco'
                            : doc.width === doc.height
                              ? 'Post para redes sociais'
                              : doc.width > doc.height
                                ? 'Design horizontal'
                                : 'Design vertical'}
                          <span>·</span>
                          {relativeDate(doc.updatedAt)}
                        </small>
                      </div>
                      <div className="project-actions">
                        {doc.favorite && !doc.deletedAt && (
                          <Star size={14} fill="#d9ac52" color="#d9ac52" />
                        )}
                        <IconButton
                          label={`Opções de ${doc.title}`}
                          className={menu === doc.id ? 'active' : ''}
                          onClick={(e) => {
                            e.stopPropagation();
                            menuAnchor.current = e.currentTarget.getBoundingClientRect();
                            setMenu(menu === doc.id ? null : doc.id);
                          }}
                        >
                          <MoreHorizontal size={19} />
                        </IconButton>
                      </div>
                      {menu === doc.id && (
                        <div className="dropdown project-menu" ref={(node) => {
                          const anchor = menuAnchor.current;
                          if (!node || !anchor) return;
                          const edge = 12, gap = 6;
                          node.style.maxHeight = `${Math.max(80, window.innerHeight - edge * 2)}px`;
                          const bounds = node.getBoundingClientRect();
                          const below = window.innerHeight - anchor.bottom - edge - gap;
                          const above = anchor.top - edge - gap;
                          const top = below >= bounds.height || below >= above ? anchor.bottom + gap : anchor.top - gap - bounds.height;
                          node.style.top = `${Math.max(edge, Math.min(top, window.innerHeight - bounds.height - edge))}px`;
                          node.style.left = `${Math.max(edge, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - edge))}px`;
                        }} onClick={(e) => e.stopPropagation()}>
                          {doc.deletedAt ? (
                            <>
                              <button
                                onClick={() => {
                                  onUpdate(doc, { deletedAt: undefined });
                                  toast('Projeto restaurado.');
                                  setMenu(null);
                                }}
                              >
                                <RotateCcw size={16} />
                                Restaurar
                              </button>
                              <button
                                className="danger-text"
                                onClick={() => {
                                  setDeleteTarget(doc);
                                  setMenu(null);
                                }}
                              >
                                <Trash2 size={16} />
                                Excluir permanentemente
                              </button>
                            </>
                          ) : (
                            <>
                              {!projectPreview(doc).spreadsheet && <button
                                onClick={() => {
                                  onShare(doc);
                                  setMenu(null);
                                }}
                              >
                                <Share2 size={16} />
                                Compartilhar e definir acesso
                              </button>}
                              {!projectPreview(doc).spreadsheet && <div className="dropdown-line" />}
                              <button
                                onClick={() => {
                                  setRename(doc);
                                  setNewName(doc.title);
                                  setMenu(null);
                                }}
                              >
                                <Pencil size={16} />
                                Renomear
                              </button>
                              <button
                                onClick={() => {
                                  onDuplicate(doc);
                                  setMenu(null);
                                }}
                              >
                                <Copy size={16} />
                                Fazer uma cópia
                              </button>
                              <button
                                onClick={() => {
                                  onUpdate(doc, { favorite: !doc.favorite });
                                  setMenu(null);
                                }}
                              >
                                <Star size={16} />
                                {doc.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                              </button>
                              <div className="dropdown-line" />
                              <button
                                className="danger-text"
                                onClick={() => {
                                  onUpdate(doc, { deletedAt: Date.now() });
                                  toast('Projeto movido para a lixeira.');
                                  setMenu(null);
                                }}
                              >
                                <Trash2 size={16} />
                                Mover para a lixeira
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              {!projectsLoading && section !== 'home' && visible.length > projectLimit && (
                <button className="secondary projects-load-more" onClick={() => setProjectLimit(limit => limit + 24)}>
                  Mostrar mais projetos
                </button>
              )}
              {!projectsLoading && !projectsError && visible.length === 0 && (
                <EmptyState
                  icon={
                    section === 'favorites' ? (
                      <Star size={30} />
                    ) : section === 'trash' ? (
                      <Trash2 size={30} />
                    ) : (
                      <FolderOpen size={30} />
                    )
                  }
                  title={
                    search
                      ? 'Nenhum design encontrado'
                      : section === 'sheets'
                        ? 'Sua próxima planilha começa aqui'
                      : section === 'favorites'
                        ? 'Suas ideias favoritas moram aqui'
                        : section === 'trash'
                          ? 'Tudo em seu lugar'
                          : 'Nenhum projeto ainda'
                  }
                  description={
                    search
                      ? 'Tente buscar por outro nome.'
                      : section === 'favorites'
                        ? 'Marque a estrela nas opções de um projeto para encontrá-lo aqui.'
                        : section === 'sheets'
                          ? 'Crie uma planilha em branco, importe um arquivo Excel ou comece por um CSV.'
                        : section === 'trash'
                          ? 'Você ainda não tem projetos na lixeira.'
                          : 'Crie um design para começar seu primeiro projeto.'
                  }
                  action={
                    !search && (section === 'projects' || section === 'home') ? (
                      <button className="primary" onClick={onCreate}>
                        <Plus size={16} />
                        Criar meu primeiro design
                      </button>
                    ) : undefined
                  }
                />
              )}
            </>
          )}

        </div>
      </main>
      {previewTemplate && (
        <TemplatePreview
          key={previewTemplate.id}
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
          onUse={() => { setPreviewTemplate(null); onTemplate(previewTemplate); }}
        />
      )}
      {rename && (
        <Modal title="Renomear projeto" onClose={() => setRename(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim()) {
                onUpdate(rename, { title: newName.trim() });
                setRename(null);
              }
            }}
          >
            <label className="field-label">
              Nome do design
              <input
                autoFocus
                className="text-input"
                value={newName}
                maxLength={200}
                onChange={(e) => setNewName(e.target.value)}
              />
            </label>
            <div className="modal-footer">
              <button type="button" className="secondary" onClick={() => setRename(null)}>
                Cancelar
              </button>
              <button className="primary" disabled={!newName.trim()}>
                <Check size={16} />
                Salvar nome
              </button>
            </div>
          </form>
        </Modal>
      )}
      {deleteTarget && (
        <Modal
          title="Excluir este projeto permanentemente?"
          subtitle={`“${deleteTarget.title}” será removido deste navegador. Essa ação não pode ser desfeita.`}
          onClose={() => setDeleteTarget(null)}
        >
          <div className="modal-footer">
            <button className="secondary" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </button>
            <button
              className="danger-button"
              onClick={() => {
                onDelete(deleteTarget);
                setDeleteTarget(null);
              }}
            >
              Excluir projeto
            </button>
          </div>
        </Modal>
      )}
      {help && (
        <Modal
          title="Um espaço que é seu"
          subtitle="Tudo que você precisa para começar no Axis Design."
          onClose={() => setHelp(false)}
        >
          <div className="help-content">
            <div>
              <HardDrive size={22} />
              <p>
                <strong>Seus projetos na sua conta</strong>O salvamento automático guarda os projetos na instalação do AxisDesign em que você entrou. Exporte um arquivo .axis para manter uma cópia ou continuar em outra instalação.
              </p>
            </div>
            <div>
              <Grid2X2 size={22} />
              <p>
                <strong>Um editor, muitas possibilidades</strong>Adicione textos, fotos e formas.
                Ajuste cada detalhe, organize camadas e crie várias páginas no mesmo projeto.
              </p>
            </div>
            <div>
              <Upload size={22} />
              <p>
                <strong>Leve suas ideias com você</strong>Exporte em PNG, JPG, SVG ou PDF. Importe
                arquivos .axis para continuar editando.
              </p>
            </div>
            <div className="shortcut-grid">
              <span>Buscar no espaço</span><kbd>Ctrl K</kbd>
              <span>Desfazer</span>
              <kbd>Ctrl Z</kbd>
              <span>Refazer</span>
              <kbd>Ctrl Shift Z</kbd>
              <span>Duplicar elemento</span>
              <kbd>Ctrl D</kbd>
              <span>Selecionar tudo</span>
              <kbd>Ctrl A</kbd>
              <span>Copiar / colar elementos</span>
              <kbd>Ctrl C / V</kbd>
              <span>Mover com precisão</span>
              <kbd>↑ ↓ ← →</kbd>
              <span>Movimento de 10 px</span>
              <kbd>Shift + seta</kbd>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
function ProjectScene({ doc: project }: { doc: ProjectItem }) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: '160px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div className="project-scene" ref={host}>{visible && <ProjectContent doc={projectPreview(project)} sheetCount={isProjectSummary(project) ? project.sheetCount : undefined} />}</div>;
}
function ProjectContent({ doc, sheetCount }: { doc: DesignDocument; sheetCount?: number }) {
  if (doc.documentContent) return <DocumentPreview doc={doc} />;
  if (doc.spreadsheet) return <SpreadsheetPreview doc={doc} sheetCount={sheetCount} />;
  const view = whiteboardView(doc);
  return <Scene page={view.pages[0]} width={view.width} height={view.height} />;
}
function TemplatePreview({ template, onClose, onUse }: {
  template: Template;
  onClose: () => void;
  onUse: () => void;
}) {
  const pages = template.pages?.length ? template.pages : [template.page];
  const [index, setIndex] = useState(0);
  const slide = pages[index];
  return (
    <Modal
      wide
      className="workspace-modal workspace-template-modal"
      title={template.title}
      subtitle={`${template.width} × ${template.height} px · ${pages.length} ${pages.length === 1 ? 'página editável' : 'páginas editáveis'}`}
      onClose={onClose}
    >
      <div className="workspace-template-stage" aria-label={slide.name}>
        <div style={{ aspectRatio: `${template.width} / ${template.height}`, width: `min(100%, ${38 * template.width / template.height}dvh)` }}>
          <Scene page={slide} width={template.width} height={template.height} />
        </div>
      </div>
      {pages.length > 1 && (
        <div className="workspace-template-pages" role="group" aria-label="Páginas do modelo">
          {pages.map((page, position) => (
            <button key={page.id} type="button" aria-label={`Página ${position + 1} — ${page.name}`}
              aria-pressed={position === index} onClick={() => setIndex(position)}>
              <Scene page={page} width={template.width} height={template.height} />
              <span>{position + 1}</span>
            </button>
          ))}
        </div>
      )}
      <div className="modal-footer">
        <button type="button" className="secondary" onClick={onClose}>Voltar</button>
        <button type="button" className="primary" onClick={onUse}>Usar modelo <ArrowUpRight size={16} /></button>
      </div>
    </Modal>
  );
}

function DocumentPreview({ doc }: { doc: DesignDocument }) {
  const parsed = new DOMParser().parseFromString(sanitizeDocumentHtml(doc.documentContent?.html ?? ''), 'text/html');
  const heading = parsed.body.querySelector('h1,h2')?.textContent?.trim() || doc.title;
  const summary = Array.from(parsed.body.querySelectorAll('p')).map((paragraph) => paragraph.textContent?.trim()).find(Boolean) ?? '';
  return <div className="dashboard-document-preview" aria-label="Prévia do documento">
    <span className="dashboard-document-brand">AXIS DOCUMENTO</span>
    <strong>{heading}</strong>
    {summary && <i>{summary}</i>}
    <small>Documento editável</small>
  </div>;
}
function SpreadsheetPreview({ doc, sheetCount = doc.spreadsheet?.sheets.length ?? 0 }: { doc: DesignDocument; sheetCount?: number }) {
  const sheet = doc.spreadsheet?.sheets.find((item) => item.id === doc.spreadsheet?.activeSheetId) ?? doc.spreadsheet?.sheets[0];
  if (!sheet) return null;
  const headers = ['A', 'B', 'C', 'D'];
  const rows = Array.from({ length: 5 }, (_, row) => Array.from({ length: headers.length }, (_, column) => {
    const address = `${headers[column]}${row + 1}`;
    const cell = sheet.cells[address];
    return cell ? displayCell(sheet, address, cell) : '';
  }));
  return <div className="dashboard-sheet-preview" aria-label="Prévia da planilha">
    <div className="dashboard-sheet-preview-top"><Table2 size={16} /><span>{sheetCount} {sheetCount === 1 ? 'aba' : 'abas'}</span></div>
    <div className="dashboard-sheet-preview-grid"><div className="dashboard-sheet-preview-head">{headers.map((header) => <span key={header}>{header}</span>)}</div>{rows.map((row, index) => <div className="dashboard-sheet-preview-row" key={index}>{row.map((value, column) => <span className={index === 0 ? 'header-cell' : ''} key={column}>{value}</span>)}</div>)}</div>
    <small>{sheet.name}</small>
  </div>;
}
function relativeDate(timestamp: number) {
  const days = Math.floor((Date.now() - timestamp) / 86400000);
  if (days < 1) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(timestamp);
}
