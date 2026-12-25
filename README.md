# AxisDesign

**Crie posts, apresentações, documentos, planilhas e quadros brancos em um editor visual rápido, em português e pensado para computador e celular.** Comece do zero, personalize modelos prontos ou importe arquivos (PDF, Word, PowerPoint, ODT, SVG e imagens). Edite textos, cores, fotos, vídeos e páginas no mesmo lugar; depois exporte ou compartilhe um link de visualização.

Os projetos ficam **privados por padrão e separados por conta**. Modelos e elementos são originais; fotografias, fontes e dependências de terceiros estão documentadas em [`THIRD_PARTY.md`](THIRD_PARTY.md).

[Baixar em ZIP](https://github.com/Axis-Labs-Br/Axis-Desing/archive/refs/heads/main.zip) · [Abrir repositório no GitHub](https://github.com/Axis-Labs-Br/Axis-Desing)

---

## Prévia da interface

### Editor visual
![Editor do AxisDesign com apresentação editável, barra de páginas e controles arredondados](docs/screenshots/editor.png)

### Área de trabalho e projetos
![Painel inicial do AxisDesign com formatos, busca e projetos](docs/screenshots/dashboard.png)

### Acesso à conta
![Tela de login e cadastro do AxisDesign](docs/screenshots/login.png)

### Seletor de cores próprio e conta-gotas
| Seletor de cor (2D + HEX + RGB) | Conta-gotas direto no canvas |
| --- | --- |
| ![Modal próprio de escolha de cor com quadrado 2D, matiz, HEX e RGB](docs/screenshots/color-picker.png) | ![Barra flutuante do conta-gotas capturando cor diretamente de um elemento](docs/screenshots/eyedropper.png) |

### Experiência mobile
| Tela inicial | Criar design |
| --- | --- |
| ![Tela inicial do AxisDesign no celular](docs/screenshots/mobile-home.png) | ![Modal Criar design centralizado no celular](docs/screenshots/mobile-create.png) |

### Quadro branco
![Quadro branco do AxisDesign com modelo Kanban editável](docs/screenshots/whiteboard.png)

---

## Baixar e iniciar

Requisitos: **Node.js 22.19 ou superior** e npm.

```bash
git clone https://github.com/Axis-Labs-Br/Axis-Desing.git
cd Axis-Desing
npm ci
npm run dev
```

Abra **http://127.0.0.1:4332** no navegador e crie sua conta no primeiro acesso. Os dados ficam salvos localmente em `.axis-data/`.

### Versão de produção (recomendado para acesso remoto)

```bash
npm run build
npm run preview
```

O servidor `vite preview` já inclui a API local de contas, projetos e compartilhamento (`/api/*`), servindo o bundle minificado e otimizado em `http://127.0.0.1:4332`.

---

## Principais recursos

- **Interface refinada (desktop e mobile):** construída com **React 19**, **Radix UI** (`Dialog`, `Popover`, `Tooltip`), **Motion** (transições *spring* com suporte a `prefers-reduced-motion`), botões em pílula, selects arredondados, *bottom sheets* no celular e tela de carregamento dedicada.
- **Seletor de cores próprio e conta-gotas:**
  - Modal próprio com quadrado 2D de saturação/brilho, barra de matiz, prévia antes/depois, campo **HEX** editável, inputs **RGB**, cores recentes e paleta rápida.
  - Ferramenta **conta-gotas (`Pipette`)** que captura a cor de qualquer elemento (formas, textos, vetores, notas, fundo e **pixel exato de imagens**), copia o código HEX e aplica em um toque. Integração opcional com `window.EyeDropper` quando disponível no navegador.
- **Medidas em tempo real:** inspetor unificado com alternador **`px` | `cm`** (em folhas A4), atualização dinâmica ao digitar (aceitando `.` e `,`), rótulos de unidade inline e histórico de desfazer agrupado por edição.
- **Remover fundo aprimorado:** remoção automática com IA local ou recorte por cor uniforme, abas segmentadas, botões dedicados para **Apagar área** e **Restaurar área**, pincel com tamanho/dureza ajustáveis, comparação com o original, fundos de prévia e *bottom sheet* otimizado para celular.
- **Importação de PDF editável melhorada:** além do modo que preserva a aparência exata da página como imagem, o modo editável detecta melhor pesos e estilos de fonte (incluindo *SemiBold*, *Bold*, *ExtraBold* e *Italic*), agrupa linhas e parágrafos com maior tolerância de *baseline* e cor próxima, associa `Times New Roman` corretamente e ajusta automaticamente a largura da fonte substituta para evitar texto cortado na borda direita.
- **Quadro branco:** navegação livre, zoom por mouse ou pinça (com proteção contra zoom acidental ao arrastar alças de canto no celular), notas adesivas, desenhos e modelos editáveis de Kanban e planejamento.
- **Documentos e planilhas:** editor contínuo (TipTap) com exportação `.docx`/PDF e editor de planilhas com múltiplas abas, fórmulas, gráficos nativos, importação CSV/XLSX e exportação `.xlsx`.
- **Bibliotecas e mídias:** **2.095 famílias Fontsource** (com seleção local e upload WOFF2/WOFF/TTF/OTF), **1.544 ícones Lucide**, gráficos originais, molduras de imagem, vídeo MP4/WebM e YouTube.
- **Formatos e exportação:** PNG/JPG (1×, 2×, 3×), SVG, PDF multipágina, Word `.docx`, Excel `.xlsx` e projeto editável `.axis`.
- **Contas e compartilhamento:** senhas com `scrypt`, sessões via cookie HTTP-only, projetos privados por padrão, links somente leitura e importação de cópia de designs públicos.

---

## Atalhos do editor

| Ação | Atalho |
| --- | --- |
| Texto / retângulo / círculo / linha | `T` / `R` / `C` / `L` |
| Editar texto | Duplo clique |
| Salvar / cancelar edição de texto | `Ctrl Enter` / `Esc` |
| Desfazer / refazer | `Ctrl Z` / `Ctrl Shift Z` |
| Duplicar / selecionar tudo | `Ctrl D` / `Ctrl A` |
| Copiar / recortar / colar no editor | `Ctrl C` / `Ctrl X` / `Ctrl V` |
| Agrupar / desagrupar | `Ctrl G` / `Ctrl Shift G` |
| Selecionar vários | `Shift` + clique ou arraste no fundo |
| Mover 1 px / 10 px | Setas / `Shift` + setas |
| Proporção ao redimensionar / rotação em passos de 15° | `Shift` |
| Salvar agora | `Ctrl S` |
| Excluir / limpar seleção | `Delete` / `Esc` |

No macOS, `Cmd` substitui `Ctrl`.

---

## Stack técnica

- **Front-end:** React 19, TypeScript, Vite 6, Radix UI (`@radix-ui/react-dialog`, `@radix-ui/react-popover`, `@radix-ui/react-tooltip`), Motion, Lucide Icons.
- **Editores e importação/exportação:** TipTap 3, PDF.js, `docx`, `jspdf`, `html2canvas`, `fflate`, `marked`, `dompurify`.
- **Processamento de imagem:** `onnxruntime-web` / `onnxruntime-node`, `sharp`.
- **Back-end local:** plugin Vite / Node em `server/api.mjs` com persistência em `.axis-data/` (configurável por `AXIS_DATA_DIR`).

---

## Verificação

```bash
npm run build
npm test
npm run test:e2e
```

Os testes E2E do Playwright usam o Chrome instalado no caminho padrão do Windows quando disponível. Para usar outro binário, defina `PLAYWRIGHT_CHROMIUM_EXECUTABLE` ou execute `npx playwright install chromium`.

---

## Estrutura principal

| Arquivo | Responsabilidade |
| --- | --- |
| `src/App.tsx` | Sessão, roteamento e modal de criação de design |
| `src/AuthScreen.tsx` | Tela de login e cadastro com controle segmentado |
| `src/Dashboard.tsx` | Área de trabalho, busca, filtros e gerenciamento de projetos |
| `src/Editor.tsx` | Editor principal, barra superior, inspetor e conta-gotas |
| `src/CanvasStage.tsx` | Seleção, gestos touch/mouse, alças de canto e zoom |
| `src/ColorPickerModal.tsx` | Seletor de cores próprio (SV 2D, matiz, HEX, RGB, paletas) |
| `src/colorPicker.ts` | Conversão HEX/RGB e amostragem de cor em elementos e imagens |
| `src/BackgroundRemover.tsx` | Remoção de fundo com IA local e pincéis manuais |
| `src/DocumentEditor.tsx` | Editor de documentos contínuos (TipTap) |
| `src/SpreadsheetEditor.tsx` | Editor de planilhas, fórmulas e gráficos |
| `src/DocumentImportDialog.tsx` | Importação de PDF, DOCX, PPTX, ODT, SVG, TXT e `.axis` |
| `src/import/documents.ts` | Reconstrução editável de PDF e importadores de documentos |
| `src/PresentationView.tsx` | Visualização e apresentação em tela cheia |
| `src/ui.tsx` | Primitivos compartilhados (`Modal`, `IconButton`, `LoadingScreen`, `Logo`) |
| `src/designSystem.css` | Sistema visual unificado, *bottom sheets* e otimizações de performance |
| `server/api.mjs` | API local de contas, sessões, projetos e links compartilhados |

Proveniência e licenças de terceiros: [`THIRD_PARTY.md`](THIRD_PARTY.md).
