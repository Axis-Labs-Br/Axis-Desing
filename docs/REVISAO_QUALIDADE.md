# Revisão de qualidade — 28/11/2026

Revisão dos fluxos de imagem, impressão, importação, persistência e composição por MCP. O escopo não equivale a uma auditoria completa de segurança nem garante reprodução de cor em qualquer impressora.

## Correções verificadas

- A4: referência física preservada no PDF completo e na exportação somente da seleção. A seleção mantém o mesmo tamanho dos objetos; sua área exportada inclui o respiro de enquadramento.
- Formato pronto Documento A4 no redimensionamento: 2100 × 2970 unidades internas e metadado físico de 21 × 29,7 cm, inclusive quando a origem é um post.
- PNG/JPG A4: resolução registrada nos metadados, além da quantidade correta de pixels. Em 600 dpi, a folha tem 4961 × 7016 pixels. O arredondamento para pixels inteiros pode produzir uma diferença física submilimétrica.
- PDF A4: até 1200 dpi, renderizado em faixas para limitar a memória dos canvases intermediários. PNG, JPG e JPEG XL: até 600 dpi no A4. Mais DPI não recupera detalhes ausentes no original.
- Uploads do editor visual: removida a redução silenciosa para 3000 pixels. Preserva o arquivo original, dentro dos limites de 15 MB de entrada, 40 megapixels e tamanho permitido para o projeto.
- Documentos e planilhas: removidas as conversões silenciosas de imagens transparentes para JPEG e a redução automática para 1800/1600 pixels. Imagens que excedem o limite de armazenamento agora produzem uma mensagem, sem inserir uma versão degradada. A planilha admite até 3 MB de data URI por imagem; o documento respeita seu orçamento total de HTML.
- JPEG XL: codificação/decodificação local por worker WASM, preservando transparência. Importação normaliza para PNG compatível com o editor. O encoder usado não grava DPI; para tamanho físico previsível, use PDF ou confira as dimensões no programa de impressão.
- Colunas: arraste ajustado ao zoom, histórico por gesto, largura persistida no projeto e no XLSX. Âncoras de imagens e gráficos usam as larguras acumuladas ao exportar/importar Excel.
- Guias A4: desligadas e com zero milímetros por padrão. Não entram no conteúdo exportado e não modificam a margem física da impressora.

## Composição editável via MCP

A ferramenta `axis_create_editable_design` recebe páginas e camadas independentes de texto, retângulos, elipses e imagens. Aceita imagens PNG/JPEG incorporadas ou recursos do catálogo. Exporta `.axis` e prévias SVG sem depender do Ollama e sem acessar contas ou publicar projetos. Veja exemplos e limites em [AI_DESIGN.md](AI_DESIGN.md).

A ferramenta `axis_reconstruct_image` e a ação **Tornar editável** analisam uma imagem por um modelo local de visão, reconhecem textos e formas e geram uma reconstrução parcial. O SAM 2 opcional aplica máscaras de transparência às regiões de objetos detectadas. Fotos e objetos recortados continuam raster: seus detalhes internos não são vetores editáveis. O fundo oculto não é recuperado. Fontes, posições, textos reconhecidos e bordas precisam de revisão; não há garantia de separação de todos os elementos.

## Validação

- Testes unitários do editor, impressão, imagens, fórmulas e persistência.
- Testes de serviço de IA e cliente MCP real por stdio, com rejeição de fontes indisponíveis, caminhos, URLs remotas e dados raster inválidos.
- Compatibilidade do documento em camadas com o importador nativo `.axis`.
- Testes de navegador: A4, resolução de PNG/JPG, transparência, exportação da seleção, JPEG XL, largura das colunas e round trip do Excel.
- Compilação de produção. Testes de JPEG XL também executados no bundle de produção.

A impressão exige tamanho real/100% para manter as medidas. O driver, o papel, a tinta e a resolução da imagem original continuam influenciando o resultado físico.


## Atualização de interface e bibliotecas

- Home adaptada para computador/celular, ações reais de criação e busca por Ctrl+K; arquivos `.axis` têm importação identificada separadamente.
- Imagem importada na home pode seguir para **Separar em camadas**, sem criar um formato antes. O projeto tem o tamanho personalizado da imagem original. O SAM é usado automaticamente quando pronto.
- Coordenadas de reconstrução que cruzam a borda são limitadas à área visível, preservando as outras camadas.
- Remoção de fundo: modal maior, zoom por roda, mão/Espaço para arrastar e pincéis que podem ser desativados. Mover a imagem não pinta a máscara.
- Cantos da seleção de texto escalam a fonte; alças laterais reorganizam linhas e ajustam a altura. Escalas de fonte e geometria respeitam os limites do projeto.
- Biblioteca **Minhas fontes** local ao dispositivo, separada do catálogo e incorporada ao projeto ao usar uma fonte.
- Criação usa `gemma3:1b`, exemplos curtos e campo que cresce até o limite antes de rolar. Não há alça de redimensionamento manual.
- 600 fotografias Commons distintas adicionais, registradas em `public/photos/stock-catalog.json`, e 30 ilustrações vetoriais originais sem fundo em `public/elements/objects.json`. Créditos/licenças das fotos devem ser mantidos no uso dos recursos.
- Revisadas capas de Balanço trimestral, Nexus e Atlas, preservando páginas internas. Adicionados dois conjuntos profissionais de seis páginas.
- SAM residente: processo/modelo reutilizado; o teste local de duas inferências mediu 2308 ms e 125 ms após aquecimento. Cancelamento encerra o processo e permite inicialização posterior.
