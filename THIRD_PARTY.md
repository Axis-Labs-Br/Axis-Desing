# Recursos e dependências

## Axis Iimage

O catálogo `public/elements/axis-iimage.json` contém 1.000 vetores com fundo transparente: 700 ícones preenchidos de `@phosphor-icons/core` 2.1.1 (MIT) e 300 logos de `simple-icons` 16.38.0 (CC0-1.0 para a coleção, com metadados específicos de cada marca preservados). Licenças em `public/licenses/phosphor-LICENSE.txt` e `public/licenses/simple-icons-LICENSE.txt`. Os logos representam suas respectivas marcas. O manifesto preserva fonte e orientações de uso quando fornecidas pelo projeto original. `public/elements/axis-iimage-provenance.json` registra versões e pacotes de origem. Importador: `scripts/import-axis-iimage.py`.

## Ilustrações Fluent Emoji

275 SVGs coloridos em `public/elements/creative` foram incorporados do repositório oficial https://github.com/microsoft/fluentui-emoji. Copyright (c) Microsoft Corporation. Licença MIT preservada em `public/licenses/fluent-emoji-LICENSE.txt`. Cada item de `public/elements/creative.json` registra a URL de origem e o crédito. Importador: `scripts/import-creative-assets.py`. Os SVGs mantêm suas cores originais e podem ser redimensionados no editor.

Os mascotes em `src/characterAssets.ts` e os modelos em `src/studioTemplates.ts` são composições originais do Axis Design.

## Imagens ilustradas e personagens

172 imagens completas em `public/elements/illustrations`: 139 ilustrações da coleção original de Vijay Verma, com a licença MIT publicada no arquivo histórico `https://github.com/realvjy/illlustrations/blob/master/license/index.html`, e 33 personagens Open Doodles de Pablo Stanley, sob CC0 conforme `https://www.opendoodles.com/about`. Os avisos estão em `public/licenses/illlustrations-LICENSE.txt` e `public/licenses/open-doodles.txt`. Não foram usados os packs premium atuais. O manifesto `public/elements/illustrations.json` mantém o autor, a licença e a URL de cada arquivo original. Importador: `scripts/import-illustration-scenes.py`.

## Ferramenta de investigação

REA: https://github.com/morluto/rea, commit `7e4eed9dd48485b6a7100300aa98401811c2deb9`; código próprio da REA sob MIT. O clone em `.tools/rea` preserva `LICENSE` e avisos de terceiros. A CLI foi adquirida do pacote oficial npm `rea-agents@6.5.0`. Consulte `research/REA.md` para evidências e proveniência.

As páginas, bundles e ilustrações da documentação Canva são evidências de referência conservadas em `research/`. Seus direitos permanecem com os respectivos titulares. Esses arquivos não integram os assets servidos pela aplicação.

## Fotografias

Oito arquivos em `public/photos` foram baixados de `images.unsplash.com` com parâmetros `auto=format&fit=crop&w=1400&q=85`. `scripts/download-photos.py` preserva os identificadores e o procedimento. Fonte e condições de uso: https://unsplash.com/license.

| Arquivo        | Identificador da fonte             |
| -------------- | ---------------------------------- |
| `coast.jpg`    | `photo-1518837695005-2083093ee35b` |
| `interior.jpg` | `photo-1600210492486-724fe5c67fb0` |
| `flowers.jpg`  | `photo-1490750967868-88aa4486c946` |
| `mountain.jpg` | `photo-1464822759023-fed622ff2c3b` |
| `portrait.jpg` | `photo-1534528741775-53994a69daeb` |
| `orange.jpg`   | `photo-1611080626919-7cf5a9dbab5b` |
| `leaves.jpg`   | `photo-1416879595882-3373a0480b5b` |
| `building.jpg` | `photo-1487958449943-2429e8be8625` |

## Fontes e ícones

- DM Sans e Manrope, distribuídas por Fontsource: SIL Open Font License 1.1. Os textos de licença são preservados em `public/licenses/` e nos pacotes npm.
- Lucide React: ISC; licença preservada em `public/licenses/` e no pacote npm.
- A biblioteca vetorial contém os 1.544 ícones canônicos do pacote Lucide instalado, extraídos sem executar os módulos, e 50 desenhos originais. O arquivo de licença inclui os avisos dos ícones derivados de Feather. Proveniência: `docs/ELEMENT_CATALOG.md`.
- O catálogo Fontsource contém 2.095 famílias de texto. Os 71 arquivos locais de 38 famílias possuem licenças originais em `public/licenses/fonts/` e URLs com versão exata em `public/fonts/provenance.json`. Outras famílias são adquiridas sob demanda a partir dos endpoints oficiais; as fontes mantêm suas licenças próprias. Detalhes: `docs/FONT_CATALOG.md`.
- O fixture ABeeZee usado nos testes foi adquirido do CDN oficial Fontsource, versão 5.3.0. Seu texto OFL original acompanha o arquivo em `tests/fixtures/ABeeZee-OFL.txt`.

## Runtime e ferramentas

React/React DOM, Vite, TypeScript, jsPDF, Playwright e Vitest são instalados pelo npm, com versões e integridades em `package-lock.json`. Os pacotes preservam seus textos de licença e avisos. `public/licenses/dependencies.json` registra nome, versão, licença e repositório dos pacotes de produção instalados.

O editor de documentos usa Tiptap e ProseMirror, publicados sob MIT, para edição de texto rico; `docx` gera arquivos Word OOXML editáveis sob MIT. DOMPurify higieniza o HTML salvo e compartilhado.

O recorte inteligente usa o modelo ONNX IS-Net de `Ko033/isnet-general-use-onnx`, publicado sob Apache 2.0. O arquivo quantizado é baixado sob demanda e mantido no cache local do servidor em `.axis-data/models`; ele não é incluído no repositório. A inferência no servidor usa `onnxruntime-node`; o worker com `onnxruntime-web` permanece como alternativa quando a API não estiver disponível. Consulte a [página do modelo](https://huggingface.co/Ko033/isnet-general-use-onnx) e o texto da [licença Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).

Os modelos em `src/templates.ts`, a identidade Axis Design e a implementação do editor foram criados para este projeto.
# Imagens de acervo para o modelo Da argila ao livro

- `public/photos/archive-book-of-hours.jpg` — [Book of Hours, Gilles Hardouyn, 1518–21](https://www.metmuseum.org/art/collection/search/468941). The Metropolitan Museum of Art, Open Access, domínio público.
- `public/photos/archive-cuneiform.jpg` — [Cuneiform tablet: school exercise tablet](https://www.metmuseum.org/art/collection/search/321985). The Metropolitan Museum of Art, Open Access, domínio público.
## Acervo editorial adicional — The Metropolitan Museum of Art

As imagens `met-436535.jpg`, `met-436532.jpg` e `met-437853.jpg` foram obtidas pela API oficial do The Met em 8 de dezembro de 2026, com `isPublicDomain: true`. São disponibilizadas pelo programa Open Access (CC0). Títulos, autores, URLs de origem e arquivos oficiais constam em `public/photos/met-open-access.json`.

Documentação do programa: https://www.metmuseum.org/about-the-met/policies-and-documents/open-access

Os ícones raster de formato do Axis em `public/ui/formats` foram gerados com a ferramenta integrada image_gen. Os prompts e hashes estão em `docs/format-icon-prompts.json`. As composições dos modelos Caderno de criação/Olhar a paisagem foram criadas para o projeto. Não foram extraídos assets do catálogo pago Iconly Pro.

## Papéis e texturas de colagem

17 imagens raster em `public/elements/paper`, com origem e licença por arquivo em `public/elements/paper.json`:

- 14 papéis e recortes transparentes de The Yesterday Times, disponibilizados sob CC0 em https://theyesterdaytimes.com/old-paper-background.
- 3 texturas de ambientCG (Paper002, Paper003 e Paper004), sob CC0 conforme https://docs.ambientcg.com/license/.

Os arquivos originais foram redimensionados para até 2400 px e convertidos para WebP, mantendo o canal de transparência dos recortes. Não são SVGs desenhados pelo Axis. O importador `scripts/import-paper-assets.py` reproduz o download e a otimização. A licença e as fontes estão registradas também em `public/licenses/paper-CC0.txt`.
