<div align="center">

# AxisDesign

**Suíte criativa visual em português para computador e celular.**  
Crie posts, apresentações, documentos, planilhas, formulários visuais e quadros brancos — com privacidade por conta e sem depender de serviços externos.

<p>
  <img src="https://img.shields.io/badge/React-19-175CD3?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Radix_UI-Primitives-111827?style=flat-square" alt="Radix UI" />
  <img src="https://img.shields.io/badge/Motion-Spring_UI-0EA5E9?style=flat-square" alt="Motion" />
  <img src="https://img.shields.io/badge/Node.js-22.19+-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22.19+" />
</p>

[Visão geral](#-visão-geral) · [Início rápido](#-início-rápido) · [Arquitetura](#-arquitetura) · [Atalhos](#-atalhos) · [Baixar ZIP](https://github.com/Axis-Labs-Br/Axis-Desing/archive/refs/heads/main.zip)

<br />

<img src="docs/screenshots/hero-overview.png" alt="AxisDesign em execução no desktop e no celular" width="100%" />

</div>

---

## Visão geral

O AxisDesign reúne criação gráfica, documentos contínuos, planilhas e organização visual em uma única aplicação web responsiva. A interface usa primitivos acessíveis (**Radix UI**), transições suaves (**Motion**) e otimizações voltadas para fluidez real em dispositivos móveis.

| Módulo | O que oferece |
| --- | --- |
| **Editor visual** | Posts, stories, cartazes, apresentações multipágina, cartões, capas e formatos personalizados (100–8.000 px) com guias de alinhamento, camadas, agrupamento, texto curvo e cantos independentes. |
| **Formulários visuais** | 6 modelos editáveis com visual editorial (newsletter, contato, quiz, verdadeiro ou falso, confirmação de presença e avaliação). |
| **Quadro branco** | Espaço livre com zoom/pinça, notas adesivas expansíveis, lápis, marca-texto, borracha, tabelas e 12 modelos de Kanban e planejamento. |
| **Documentos** | Editor contínuo em TipTap com títulos, listas, tabelas, imagens, assinaturas e exportação para Word (`.docx`) e PDF. |
| **Planilhas** | Múltiplas abas, fórmulas, formatação de intervalos, gráficos nativos editáveis, importação CSV/XLSX e exportação Excel (`.xlsx`). |
| **Cores e mídia** | Seletor próprio com quadrado 2D, matiz, HEX e RGB; conta-gotas direto no canvas (inclusive pixel de imagens); remoção de fundo com IA local + pincel manual; vídeos MP4/WebM e YouTube. |

---

## Destaques técnicos

- **Pronto para desktop e celular:** cabeçalhos e ações em formato pílula, *bottom sheets* redimensionáveis, navegação inferior dedicada e remoção automática de efeitos pesados de blur em telas touch.
- **Medidas dinâmicas (`px` e `cm`):** inspetor unificado com atualização em tempo real ao digitar, suporte a vírgula e ponto decimal e desfazer agrupado por edição.
- **Importação inteligente de documentos:** suporte a PDF, DOCX, PPTX, ODT, TXT, Markdown, HTML, SVG, imagens e projetos `.axis`. No modo editável de PDF, preserva alinhamentos, pesos tipográficos (`400–800`), itálico e escala horizontal para evitar texto cortado nas margens.
- **Bibliotecas locais:** **2.095 famílias Fontsource** (com cache em IndexedDB e incorporação ao `.axis`), **1.544 ícones Lucide**, gráficos vetoriais originais e upload de fontes próprias.
- **Privacidade por padrão:** cadastro e login com `scrypt`, sessões HTTP-only, projetos isolados por conta e compartilhamento somente leitura revogável a qualquer momento.

---

## Arquitetura

```mermaid
flowchart LR
  subgraph Client["Front-end (React 19 + TypeScript + Vite 6)"]
    UI["Radix UI + Motion + Design System"]
    Stage["CanvasStage + Scene (DOM/SVG)"]
    Docs["DocumentEditor (TipTap)"]
    Sheets["SpreadsheetEditor"]
    Tools["ColorPicker · Conta-gotas · Remover fundo (ONNX)"]
  end

  subgraph IO["Importação & Exportação (Client-side)"]
    Imp["PDF.js · DOCX · PPTX · ODT · SVG · CSV/XLSX"]
    Exp["PNG/JPG · SVG · PDF · DOCX · XLSX · .axis"]
  end

  subgraph Server["API Local (server/api.mjs)"]
    Auth["Auth (scrypt + cookies HTTP-only)"]
    Store["Projetos & Links (.axis-data/)"]
  end

  UI --> Stage & Docs & Sheets & Tools
  Stage & Docs & Sheets --> IO
  Client <-->|"/api/*"| Server
  Auth --- Store
```

---

## Início rápido

### Requisitos
- **Node.js 22.19+** e npm

### Desenvolvimento

```bash
git clone https://github.com/Axis-Labs-Br/Axis-Desing.git
cd Axis-Desing
npm ci
npm run dev
```

Acesse **http://127.0.0.1:4332** e crie uma conta local. Os projetos e sessões são salvos em `.axis-data/` (configurável via `AXIS_DATA_DIR`).

### Build e prévia de produção

```bash
npm run build
npm run preview
```

O comando `npm run preview` sobe o bundle compilado em `http://127.0.0.1:4332` já com toda a API `/api/*` ativa — recomendado para testes em celular ou túneis remotos.

---

## Atalhos do editor

| Ação | Atalho |
| --- | --- |
| Texto / retângulo / círculo / linha | `T` / `R` / `C` / `L` |
| Editar texto | Duplo clique |
| Confirmar / cancelar edição de texto | `Ctrl Enter` / `Esc` |
| Desfazer / refazer | `Ctrl Z` / `Ctrl Shift Z` |
| Duplicar / selecionar tudo | `Ctrl D` / `Ctrl A` |
| Copiar / recortar / colar | `Ctrl C` / `Ctrl X` / `Ctrl V` |
| Agrupar / desagrupar | `Ctrl G` / `Ctrl Shift G` |
| Seleção múltipla | `Shift` + clique ou arraste no fundo |
| Mover 1 px / 10 px | Setas / `Shift` + setas |
| Manter proporção / girar em passos de 15° | `Shift` |
| Salvar agora / excluir seleção | `Ctrl S` / `Delete` |

No macOS, use `Cmd` no lugar de `Ctrl`.

---

## Verificação

```bash
npm run build      # Checagem TypeScript + build de produção
npm test           # Testes unitários (Vitest)
npm run test:e2e   # Testes E2E (Playwright)
```

---

## Estrutura do projeto

```text
├── server/
│   └── api.mjs                 # API local de contas, projetos e compartilhamento
├── src/
│   ├── App.tsx                 # Sessão, roteamento e modal de criação
│   ├── AuthScreen.tsx          # Login e cadastro
│   ├── Dashboard.tsx           # Área de trabalho, busca e projetos
│   ├── Editor.tsx              # Coordenação do editor e conta-gotas
│   ├── CanvasStage.tsx         # Gestos, seleção, alças e zoom touch/mouse
│   ├── ColorPickerModal.tsx    # Seletor próprio de cor (SV 2D, matiz, HEX, RGB)
│   ├── BackgroundRemover.tsx   # Remoção de fundo com IA local e pincéis
│   ├── DocumentEditor.tsx      # Editor contínuo de documentos (TipTap)
│   ├── SpreadsheetEditor.tsx   # Planilhas, fórmulas e gráficos
│   ├── DocumentImportDialog.tsx# Modal de importação de arquivos
│   ├── import/documents.ts     # Reconstrução editável de PDF e importadores
│   ├── templates.ts            # Catálogo de modelos e formulários visuais
│   ├── ui.tsx                  # Primitivos Radix UI + Motion
│   └── designSystem.css        # Tokens, bottom sheets e otimizações mobile
├── docs/screenshots/           # Capturas e banner de visão geral
└── tests/                      # Suítes Vitest e Playwright
```

---

## Créditos e licenças

As fontes, fotografias, ícones e bibliotecas de terceiros utilizados neste projeto estão documentados em [`THIRD_PARTY.md`](THIRD_PARTY.md). As composições e a identidade visual são próprias do AxisDesign.
