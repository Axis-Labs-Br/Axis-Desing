# AxisDesign

**Crie posts, apresentações, documentos e outros materiais em um editor simples, em português e pronto para computador e celular.** Comece com uma tela em branco, personalize um modelo ou importe um arquivo. Edite textos, fotos, formas e páginas no mesmo lugar; depois exporte o projeto ou compartilhe um link de visualização.

O AxisDesign mantém os projetos privados e separados por conta por padrão. Modelos e elementos são originais, e as fotografias, fontes e dependências de terceiros estão documentadas em [`THIRD_PARTY.md`](THIRD_PARTY.md).

[Baixar o projeto em ZIP](https://github.com/Axis-Labs-Br/Axis-Desing/archive/refs/heads/main.zip) · [Abrir o repositório no GitHub](https://github.com/Axis-Labs-Br/Axis-Desing)

![Painel inicial do AxisDesign, com formatos, modelos e projetos](docs/screenshots/dashboard.png)

## Baixar e iniciar

Você pode baixar o projeto pelo botão **Code → Download ZIP** nesta página do GitHub ou cloná-lo pelo terminal. Para clonar, instalar e iniciar o servidor de desenvolvimento:

```bash
git clone https://github.com/Axis-Labs-Br/Axis-Desing.git
cd Axis-Desing
npm ci
npm run dev
```

Abra **http://127.0.0.1:4332** no navegador. Requisitos: **Node.js 22.19 ou superior**, npm e conexão com a internet para instalar as dependências. No primeiro uso, crie uma conta para salvar seus designs.

Também é possível baixar o ZIP, extrair a pasta, abrir um terminal dentro dela e executar `npm ci` e `npm run dev`. Não é necessário ter Git instalado nesse caso.

O servidor de desenvolvimento inclui a API de contas, projetos e compartilhamento. Os dados criados são gravados localmente em `.axis-data/`; essa pasta não vem no GitHub. Cada instalação começa com um espaço vazio e independente.

### Criar uma versão de produção

```bash
npm run build
npm run preview
```

Abra **http://127.0.0.1:4332** para usar a versão compilada localmente. O comando de desenvolvimento ou de prévia deve permanecer rodando no terminal enquanto você usa a aplicação. Para publicar o AxisDesign na internet, hospede a interface e a API juntas e configure armazenamento persistente; `npm run preview` sozinho serve apenas para testar a versão de produção na sua máquina.

## O que é possível fazer

- Criar posts, stories, apresentações, cartazes, capas para YouTube, cartões, convites, materiais comerciais e outros designs personalizados.
- Organizar ideias no **Quadro branco**, com navegação livre, zoom por mouse ou toque e 12 modelos editáveis de Kanban, mapas mentais e planejamento. Exporte todo o conteúdo ou somente a seleção, sem a grade do editor.
- Montar formulários visuais com modelos editáveis para contato, newsletter, atividades e eventos. Eles são peças de design e não coletam respostas.
- Começar com modelos editáveis, inclusive apresentações de várias páginas com imagens de fundo, ou construir uma arte do zero.
- Escrever documentos em página contínua, aplicar seis modelos e formatar títulos, trechos, listas, imagens e tabelas; exportar como Word `.docx` ou PDF.
- Usar oito apresentações profissionais em 16:9, com oito slides cada: negócios, editorial, tecnologia, consultoria, educação, sustentabilidade, proposta comercial e portfólio. Textos, fotos, gráficos ilustrativos e formas permanecem editáveis.
- Adicionar títulos, textos, fontes, fotografias, imagens enviadas, ícones vetoriais, ilustrações, formas, linhas e tabelas.
- Recortar imagens com remoção de fundo assistida por IA e pincéis de tamanho e dureza ajustáveis para apagar ou restaurar áreas, com prévia ao vivo, comparação com o original e desfazer/refazer as correções; trocar, espelhar, redimensionar e arredondar imagens.
- Criar notas adesivas que aumentam conforme o texto, desenhar com lápis e marca-texto e inserir assinaturas digitadas, desenhadas ou enviadas como imagem.
- Organizar elementos em camadas, agrupar objetos, trabalhar com várias páginas, usar guias de alinhamento e desfazer ou refazer alterações.
- Importar projetos `.axis`, PDF, DOCX, PPTX, ODT, TXT, Markdown, HTML, SVG e imagens. A edição possível depende dos recursos do arquivo original.
- Exportar PNG, JPG, SVG, PDF de várias páginas ou um projeto `.axis` editável.
- Criar conta, manter designs privados, compartilhar links de visualização e importar uma cópia de um design público para editar na própria conta.
- Apresentar todas as páginas em tela cheia, com navegação por teclado ou gestos e controles que se recolhem.
- Adicionar vídeos MP4/WebM de até 25 MB e links do YouTube em qualquer design, ajustar o tamanho e a posição e reproduzir no próprio editor, na apresentação ou em links compartilhados. O player do YouTube fica sem controles visíveis por padrão durante a apresentação. Exportações de imagem e PDF usam capas estáticas; o `.axis` mantém os vídeos enviados e as referências ao YouTube.

Veja [a descrição completa do projeto](docs/DESCRICAO_DO_PROJETO.md) para o guia de recursos, compatibilidade de documentos e limitações conhecidas.

## Editor

Os painéis de design, texto, elementos, formulários, uploads, fotografias, marca e camadas dão acesso às ferramentas sem esconder a página em edição. No celular, os painéis e a navegação se adaptam à tela sensível ao toque.

![Editor do AxisDesign com painel de modelos e uma arte editável](docs/screenshots/editor.png)

## Quadro branco

Escolha **Criar um design → Quadro branco**, ou o formato **Quadro** na página inicial. Use um dos 12 modelos de organização ou monte o seu com textos, notas, fotos, desenhos e vídeos. Adicionar um modelo mantém o conteúdo existente.

No computador, segure **Espaço + arrastar**, use o botão do meio do mouse ou ative **Mover quadro**. O zoom usa **Ctrl + roda do mouse**. No celular, arraste o fundo e aproxime ou afaste dois dedos. **Ajustar à tela** reenquadra as ideias. Ao exportar, escolha todo o conteúdo ou somente a seleção; a grade fica apenas no editor. O `.axis` guarda o quadro completo e editável.

![Quadro branco do AxisDesign com modelo Kanban editável e galeria de modelos](docs/screenshots/whiteboard.png)

## O que funciona

- **Espaço de projetos:** criar, pesquisar, ordenar, renomear, duplicar, favoritar, mover à lixeira e restaurar. Exclusão permanente exige confirmação dentro da aplicação.
- **Contas:** cadastro com nome de usuário, e-mail e senha; login e saída. Senhas são armazenadas com scrypt e as sessões usam cookie HTTP-only.
- **Privacidade e links:** cada projeto novo começa privado. O proprietário pode permitir visualização para qualquer pessoa com link ou publicar um endereço público. A prévia compartilhada é somente leitura; voltar para privado revoga o acesso.
- **Formatos:** seis tamanhos predefinidos, Quadro branco com área livre e dimensões personalizadas de 100 a 8.000 px. Redimensionamento das páginas de design com ajuste opcional dos elementos.
- **Modelos:** 12 composições originais editáveis, com categorias e busca. Aplicação adaptada ao tamanho do documento e confirmação antes de substituir uma página preenchida.
- **Texto:** edição por duplo clique, tamanho, negrito, itálico, alinhamento, entrelinhas, espaçamento, cor e opacidade. Catálogo de **2.095 famílias Fontsource**, busca, categorias, prévia e favoritos; 16 famílias populares incluídas localmente e upload de WOFF2/WOFF/TTF/OTF.
- **Planilhas:** criação pelo menu Criar, edição com um clique ou toque, atalhos de teclado, múltiplas abas, fórmulas, formatação de intervalos, desfazer/refazer e zoom. Galeria com 23 modelos, busca e categorias, incluindo seis layouts completos com títulos grandes, células mescladas, indicadores, tabelas coloridas e gráficos. Imagens por upload ou colagem, com arraste e redimensionamento. Gráficos de colunas, linhas e rosca com várias séries e dados vinculados. Importação CSV/XLSX e exportação Excel com imagens, gráficos nativos editáveis, células mescladas, tamanhos de fonte, datas e fórmulas compatíveis com os recursos suportados pelo editor.
- **Elementos:** biblioteca local de **1.544 ícones Lucide e 50 gráficos originais**, além das formas básicas. Busca em português/inglês, categorias e favoritos. Cor, tamanho e rotação editáveis; a geometria acompanha o projeto e a exportação vetorial.
- **Formas e fotos:** retângulo, círculo, triângulo, estrela, linha, cartões e contornos. Oito fotos locais e upload de PNG/JPG/WebP/GIF de até 15 MB. Imagens grandes são reduzidas para até 3.000 px.
- **Transformações:** arrastar, oito alças de tamanho, rotação, encaixe ao centro da página, seleção por área, seleção múltipla, agrupamento e transformação conjunta.
- **Organização:** camadas com ordem, visibilidade e bloqueio; duplicação, copiar/colar elementos dentro do editor e alinhamento à página pelo inspetor.
- **Páginas:** adicionar, duplicar, excluir e navegar; visualização de todas as páginas com teclado.
- **Marca:** nome e paleta próprios, guardados no navegador.
- **Histórico:** desfazer/refazer com até 80 operações. Um arrasto corresponde a uma operação.
- **Exportação real:** PNG/JPG em 1×, 2× ou 3×, SVG, PDF e `.axis` editável. Documentos também exportam para Word `.docx`; planilhas exportam para Excel `.xlsx`. Fundo transparente em PNG/SVG. Arquivos `.axis` incluem as mídias do projeto, permitindo transporte entre navegadores.
- **Importação de documentos:** PDF, DOCX, PPTX, ODT, TXT, Markdown, HTML, SVG e imagens, além de projetos `.axis`. O PDF preserva o visual de cada página por padrão, incluindo recortes e rotação. A conversão em textos editáveis é opcional e pode alterar fontes e espaçamentos. Word e PowerPoint trazem texto e imagens/formatos básicos para objetos do editor.
- **Desbloqueio no canvas:** elementos bloqueados continuam selecionáveis; o botão de cadeado na moldura e as camadas permitem desbloqueá-los sem precisar recriar o texto.
- **Persistência:** documentos e contas são salvos pela API local em `.axis-data/`, separados pelo identificador da conta. Os projetos antigos do IndexedDB são migrados para a primeira conta que entrar neste navegador.
- **Responsividade:** interface adaptada para desktop e telas estreitas, com atalhos, rótulos acessíveis e navegação de diálogos por teclado.
- **Página inicial:** busca global sem distinção de acentos, layout para monitores amplos e notebooks, barra inferior com cinco destinos no celular, criação no cabeçalho e controles organizados para toque.

Os modelos ficam na galeria; usar um deles cria uma cópia privada na conta atual.

## Atalhos do editor

| Ação                                                  | Atalho                                |
| ----------------------------------------------------- | ------------------------------------- |
| Texto / retângulo / círculo / linha                   | `T` / `R` / `C` / `L`                 |
| Editar texto                                          | Duplo clique                          |
| Salvar / cancelar edição de texto                     | `Ctrl Enter` / `Esc`                  |
| Desfazer / refazer                                    | `Ctrl Z` / `Ctrl Shift Z`             |
| Duplicar / selecionar tudo                            | `Ctrl D` / `Ctrl A`                   |
| Copiar / recortar / colar no editor                   | `Ctrl C` / `Ctrl X` / `Ctrl V`        |
| Agrupar / desagrupar                                  | `Ctrl G` / `Ctrl Shift G`             |
| Selecionar vários                                     | `Shift` + clique, ou arraste no fundo |
| Mover com precisão / mover 10 px                      | Setas / `Shift` + setas               |
| Proporção ao redimensionar / rotação em passos de 15° | `Shift`                               |
| Salvar agora                                          | `Ctrl S`                              |
| Excluir / limpar seleção                              | `Delete` / `Esc`                      |

No macOS, `Cmd` substitui `Ctrl`.

## Dados e limites desta versão

Contas, sessões e projetos ficam em `.axis-data/` no servidor AxisDesign. Defina `AXIS_DATA_DIR` para usar outro diretório persistente. Faça cópias desse diretório para backup. Preferências de marca e favoritos de bibliotecas continuam no navegador. A biblioteca de uploads é mantida durante a edição; imagens usadas ficam incorporadas ao projeto.

O compartilhamento funciona para qualquer pessoa que consiga acessar o mesmo endereço do servidor. O padrão local é `127.0.0.1:4332`, acessível apenas na máquina em que o AxisDesign roda. Para compartilhar pela internet, publique a aplicação junto com a API em um servidor acessível e use armazenamento persistente. A versão local não envia e-mails de confirmação ou recuperação de senha; configure um serviço de e-mail antes de oferecer cadastro público na internet.

O PDF exportado contém imagens renderizadas das páginas. Por padrão, a importação mantém cada página do PDF como imagem, preservando fontes, tabelas, recortes e rotação; novos elementos podem ser adicionados por cima. Ao desmarcar a preservação visual, textos selecionáveis são convertidos em caixas editáveis com fontes próximas (Arial, Georgia ou Courier New), o que pode alterar a composição. PDFs digitalizados e texto OCR invisível entram como imagem; não há OCR. Recortes tipográficos especiais também são preservados como imagem. Até 50 páginas e 50 MB por arquivo; o Axis reduz a resolução total se necessário. É possível abrir uma senha conhecida e escolher páginas específicas. O SVG enviado é rasterizado após remover conteúdo ativo. GIFs não recebem uma linha do tempo de animação.

DOCX e PPTX preservam texto, imagens raster e formas básicas, mas podem simplificar paginação do Word, efeitos, SmartArt, animações, transições e gráficos avançados. ODT traz títulos e texto; imagens incorporadas ainda não são incluídas. HTML importa texto, sem scripts, estilos ou imagens externas. TXT e Markdown viram texto editável. A importação acontece localmente no navegador.

O catálogo de fontes fica no projeto; famílias além da seleção local precisam de internet no primeiro uso. As variantes baixadas ficam em IndexedDB e as utilizadas são incorporadas ao `.axis`, permitindo reabrir o projeto em outro navegador sem baixar a mesma fonte. A seleção local inclui 71 arquivos de 38 famílias. O carregamento prioriza o subconjunto latino; cobertura de outros sistemas de escrita depende dos subconjuntos disponíveis. Fontes personalizadas aceitam arquivos de até 10 MB e são validadas pelo navegador.

Sincronização em nuvem gerenciada, confirmação e recuperação por e-mail, colaboração simultânea, comentários compartilhados, edição de vídeo em linha do tempo e exportação MP4, geração de conteúdo por IA, catálogo remoto e impressão comercial permanecem fora desta versão. A paridade integral com o Canva não foi estabelecida.

## Verificação

```powershell
npm test
npm run test:e2e
npm run build
npm audit
```

Os testes de navegador usam Chrome instalado no caminho padrão do Windows, quando disponível. Para outro executável, defina `PLAYWRIGHT_CHROMIUM_EXECUTABLE`; alternativamente instale o Chromium de testes com `npx playwright install chromium`.

Veja [docs/VALIDATION.md](docs/VALIDATION.md) para a execução verificada e [docs/screenshots](docs/screenshots) para as capturas.

## Estrutura do projeto

| Arquivo                   | Responsabilidade                                                   |
| ------------------------- | ------------------------------------------------------------------ |
| `src/model.ts`            | Documento, páginas, objetos, identidades e validação de importação |
| `server/api.mjs`          | Cadastro, sessões, isolamento de projetos e permissões de link     |
| `src/accountApi.ts`       | Cliente da API de conta e projetos                                  |
| `src/AuthScreen.tsx`      | Cadastro e login                                                     |
| `src/ShareDialog.tsx`     | Privacidade, links e publicação                                      |
| `src/SharedView.tsx`      | Visualização somente leitura de designs compartilhados              |
| `src/storage.ts`          | Leitura única de projetos legados para migração                      |
| `src/history.ts`          | Snapshots e histórico de edição                                    |
| `src/Scene.tsx`           | Renderização vetorial compartilhada entre prévia e exportação      |
| `src/CanvasStage.tsx`     | Seleção, gestos, transformações e edição direta                    |
| `src/Editor.tsx`          | Coordenação do editor, propriedades, páginas e exportação          |
| `src/EditorPanels.tsx`    | Bibliotecas, uploads, marca e camadas                              |
| `src/export.tsx`          | Arquivos portáteis, SVG, raster e PDF carregado sob demanda        |
| `src/templates.ts`        | Composições e catálogo local                                       |
| `src/Dashboard.tsx`       | Espaço de projetos e modelos                                       |
| `src/FontPicker.tsx`      | Catálogo pesquisável, prévias, favoritos e upload de fontes        |
| `src/fontLibrary.ts`      | Carregamento, cache, validação e incorporação de fontes            |
| `src/ElementsLibrary.tsx` | Catálogo vetorial com busca, categorias e favoritos                |
| `src/vectorTypes.ts`      | Limites de geometria e atributos permitidos na importação          |

Catálogos e proveniência: [fontes](docs/FONT_CATALOG.md) e [elementos](docs/ELEMENT_CATALOG.md). Para atualizá-los, execute `node scripts/update-font-catalog.mjs` e `node scripts/build-element-catalog.mjs`.

As imagens de referência do Canva ficam apenas em `research/`; a interface usa identidade, modelos e recursos próprios. Proveniência e licenças dos recursos: [THIRD_PARTY.md](THIRD_PARTY.md).
