# Criação com IA e MCP

O AxisDesign usa o Ollama com `gemma3:1b` para transformar um briefing em três composições editáveis. Prioriza fontes locais, formas, paletas e ilustrações da biblioteca. Não gera fotografias nem busca imagens na internet.

## Usar no editor

1. Instale o Ollama e execute `ollama pull gemma3:1b` caso ainda não tenha o modelo.
2. Mantenha o Ollama em execução na mesma máquina do servidor AxisDesign.
3. Execute `npm run dev`, entre na sua conta e escolha **Criar → Criar com IA**.
4. Escreva a ideia no campo arredondado e envie pela seta ou com Enter. Use Shift+Enter para quebrar linha. Abra as configurações para escolher formato, direção visual e quantidade de páginas (1 a 8).
5. Escolha **Editar proposta** para salvar uma cópia privada e abrir o editor.

As propostas ainda não escolhidas ficam apenas na janela de prévia. Fechar ou cancelar interrompe a solicitação. Revise textos e informações antes de compartilhar. O primeiro carregamento pode demorar conforme CPU, GPU e memória disponíveis.

## Melhorar um texto com IA

Selecione uma caixa de texto no design ou um trecho no documento e use a ação **IA**. Escreva a alteração desejada ou escolha uma sugestão, como corrigir, resumir ou melhorar o tom. A resposta aparece para revisão; o conteúdo só é substituído depois de aplicar.

O destino da alteração fica vinculado à seleção original. Se o texto tiver sido alterado enquanto a IA respondia, a aplicação pede uma nova seleção para não substituir uma edição mais recente. A ação usa o histórico normal do editor e pode ser desfeita.

## Contexto do catálogo

A busca indexa ícones vetoriais, fotografias locais, ilustrações, formas e outros elementos. Recupera até 24 recursos relevantes ao pedido, com normalização de termos, sinônimos em português e inglês e diversificação dos tipos encontrados. O modelo recebe um resumo das categorias, as 38 famílias de fontes disponíveis localmente e os candidatos com identificadores. Essa recuperação de contexto não altera nem treina os pesos do Gemma. O modelo continua rodando no Ollama; as fontes e os elementos são fornecidos pelo AxisDesign.

## Configuração do servidor

Variáveis opcionais, definidas no processo do servidor:

- `AXIS_AI_MODEL`: padrão `gemma3:1b`.
- `AXIS_OLLAMA_URL`: padrão `http://127.0.0.1:11434`.

O navegador nunca escolhe o endereço do Ollama. Em uma instalação remota, o modelo roda na máquina do servidor; não no computador de quem visita a página. O briefing ou o texto selecionado e a instrução são enviados ao Ollama configurado. O modelo não recebe contas, senhas nem outros projetos.

## Conectar uma IA por MCP

O MCP usa transporte stdio. Depois de `npm ci`, configure no cliente compatível, adaptando o caminho absoluto:

```json
{
  "mcpServers": {
    "axis-design": {
      "command": "node",
      "args": ["D:/AxisDesing/server/ai/mcp.mjs"]
    }
  }
}
```

Também pode iniciar com `npm run mcp`. O servidor escreve apenas mensagens do protocolo em stdout.

Ferramentas disponíveis:

- `axis_catalog`: fontes locais, paletas e combinações tipográficas.
- `axis_search_elements`: busca na biblioteca de ilustrações.
- `axis_ai_status`: disponibilidade do modelo.
- `axis_generate_designs`: três composições feitas com o Gemma.
- `axis_compose_design`: composição determinística a partir de um plano, sem depender de um modelo específico.
- `axis_render_preview`: prévia SVG com fontes e elementos incorporados.
- `axis_create_editable_design`: páginas e camadas livres de texto, formas e imagens, sem Ollama.
- `axis_reconstruct_image`: interpretar uma imagem pronta com visão no Ollama e exportar uma reconstrução aproximada em camadas, prévia e relatório.

Os arquivos `.axis` e SVG são gravados em `.axis-data/ai-exports/`, com nomes aleatórios. Importe o `.axis` no aplicativo para editar. O MCP não lê sessões de usuários, não publica projetos e não aceita caminhos de gravação fornecidos pelo modelo.

## Uma criação da IA como projeto editável

Um cliente MCP externo pode montar um design diretamente com `axis_create_editable_design`. A IA envia a composição, em vez de achatar tudo em uma imagem: texto em caixas independentes, formas e uma fotografia ou ilustração gerada como camada de imagem. O Gemma não participa dessa chamada.

Fluxo sugerido:

1. Consultar `axis_catalog` e `axis_search_elements` para selecionar fontes e recursos existentes.
2. Gerar ou obter a fotografia/ilustração, quando necessária, e fornecer seus bytes como `data:image/png;base64,...` ou `data:image/jpeg;base64,...`. O MCP não lê arquivos indicados pelo cliente nem baixa URLs.
3. Enviar páginas com camadas em ordem de fundo para frente. Todas as coordenadas usam pixels da página, independentemente do zoom do editor.
4. Inspecionar os SVG retornados. Se necessário, reenviar uma composição ajustada; cada chamada cria um novo projeto local.
5. Importar o `.axis` retornado no aplicativo. As camadas podem ser selecionadas, movidas, redimensionadas e editadas individualmente. O MCP não publica o projeto nem abre uma sessão de usuário automaticamente.

Exemplo de argumentos, sem imagem externa:

```json
{
  "title": "Uma pausa bem feita",
  "width": 1080,
  "height": 1080,
  "pages": [{
    "name": "Capa",
    "background": "#F5EDE0",
    "layers": [
      { "kind": "rect", "name": "Acento", "x": 72, "y": 120, "width": 80, "height": 8, "fill": "#9B432C" },
      { "kind": "text", "name": "Título", "x": 72, "y": 180, "width": 650, "height": 360, "text": "Uma pausa bem feita", "fontFamily": "Inter", "fontSize": 96, "fontWeight": "700", "fill": "#32231F" }
    ]
  }]
}
```

Uma camada de imagem usa `kind: "image"`, uma caixa `x/y/width/height` e exatamente um entre `src` (PNG/JPEG incorporado) e `assetId` (retornado pelo catálogo). `imageFit` aceita `cover` ou `stretch`. A caixa inteira deve ficar dentro da página. Fontes precisam estar em `axis_catalog`; o texto pode receber quebras e ajuste de tamanho para caber na caixa. Formas disponíveis: `rect` e `ellipse`.

São aceitas até 8 páginas, 80 camadas por página, 30 MB por composição e 10 MB por imagem incorporada, limitada a 40 megapixels. Para impressão A4 vertical, use `width: 2100`, `height: 2970` e `printFormat: "a4"`. As prévias SVG são de conferência; o `.axis` é o arquivo que preserva os objetos do editor.

**Uma imagem pronta não contém suas camadas originais.** `axis_create_editable_design` não interpreta o conteúdo interno de um PNG. Para criar desde o início com maior fidelidade, gere a arte visual sem texto e envie os textos como camadas separadas. Para uma imagem já pronta, use a reconstrução descrita abaixo; ela pode aproximar a composição, mas exige revisão.

## Reconstruir uma imagem pronta em camadas

`axis_reconstruct_image` recebe uma imagem PNG/JPEG incorporada, solicita a análise a um modelo local com visão e gera um novo `.axis` para revisar:

```json
{
  "image": "data:image/png;base64,...",
  "title": "Minha imagem reconstruída",
  "segmentObjects": false
}
```

O original não é alterado. O MCP não aceita URLs nem caminhos de arquivo do cliente e não publica o resultado. São aceitos até 10 MB e 40 megapixels na imagem de origem. A análise usa uma prévia de até 1600 pixels por lado. Os recortes são extraídos localmente da imagem original, sem usar a prévia reduzida como arquivo de saída. O projeto tem no máximo 40 camadas identificadas, e a exportação continua sujeita ao limite de 30 MB da composição.

A resposta inclui `files` (projeto `.axis`), `preview` (SVG), `report` (JSON), `coverage: "partial"`, `notes` e a lista de camadas. Textos reconhecidos tornam-se caixas de texto nativas; formas simples tornam-se retângulos ou elipses; fotos e ilustrações permanecem recortes raster retangulares que podem ser movidos e redimensionados. O relatório acompanha as aproximações de fonte, leitura e composição.

É necessário um modelo instalado no Ollama que anuncie a capacidade `vision`. `AXIS_VISION_MODEL` escolhe explicitamente o modelo; quando essa variável não está definida, o servidor procura um modelo com visão entre os já instalados. Não há download automático. `AXIS_AI_MODEL` continua controlando a geração textual de designs.

A reconstrução não é recuperação perfeita: letras ilegíveis podem ficar ausentes, fontes e cores são aproximadas, fundos com textura/degradê podem perder detalhes e o conteúdo escondido atrás dos objetos não é recuperado. Não há inpainting ou vetorização de cada objeto dentro de fotografias. A segmentação opcional abaixo pode remover o fundo de uma região, mas não garante separar todos os objetos. Um recorte pode conter vários objetos que permanecem unidos. Compare a prévia com o original antes de usar o projeto; o serviço sempre informa cobertura parcial, mesmo quando o resultado parece próximo.


## Direção de arte do modelo

O system prompt completo está em `server/ai/prompts/art-direction.md`, dividido em 11 blocos: prioridades visuais, interpretação do briefing, conteúdo, tipografia, cor, imagens e ícones, composição, narrativa de apresentação, variação entre propostas, checklist e contrato de saída.

`server/ai/designPrompt.mjs` acrescenta formato, quantidade de páginas, estilo escolhido, título obrigatório, candidatos do catálogo e schema. O catálogo e o schema aparecem uma única vez para preservar espaço de contexto. A configuração reserva espaço para a resposta, considerando o tamanho das instruções e a quantidade de páginas.

O prompt é carregado ao iniciar o servidor. Reinicie o AxisDesign depois de editar o arquivo de direção de arte. A checklist orienta o planejamento textual; ela não substitui uma inspeção visual da renderização, que ainda não ocorre automaticamente.

## Estrutura e limites

`server/ai/composer.mjs` é o motor compartilhado pela API e pelo MCP. Recebe um plano validado, escolhe fontes e recursos de uma lista permitida e calcula posições, quebras e dimensões. O modelo escolhe recursos e fontes locais, alinhamento, lado da arte e escala do título. O motor converte essas escolhas em posições válidas, sem aceitar HTML, JavaScript, URLs ou coordenadas arbitrárias. A interface carrega as fontes e ajusta o texto às métricas reais do navegador.

A primeira versão oferece posts, stories, carrosséis e apresentações, seis direções tipográficas e seis paletas. Gera de 1 a 8 páginas por proposta, incluindo apresentações em 16:9 e carrosséis. As apresentações usam grades próprias para capa, agenda, seção, conteúdo, ideia central e encerramento, em vez de ampliar a composição de um post. Em projetos com várias páginas, o conteúdo é distribuído em sequência, com paleta e fontes consistentes. Cada servidor processa até duas criações simultâneas, uma por conta; respostas inválidas têm uma tentativa de correção. Cada chamada ao Ollama tem limite de três a seis minutos, conforme a quantidade de páginas. A qualidade editorial e a precisão do texto continuam exigindo revisão humana.

## Validação

```bash
npm run test:ai
npm test
npm run build
npx playwright test ai-design.spec.ts ai-text.spec.ts
```

Os testes unitários de integração usam respostas controladas do Ollama; os testes de interface não exigem o modelo instalado. Testes reais de geração devem usar o Ollama local.


## Recortar objetos com SAM 2 local

A reconstrução pode usar o [SAM 2.1 Hiera Tiny oficial da Meta](https://huggingface.co/facebook/sam2.1-hiera-tiny), sob Apache 2.0, para criar transparência nas camadas de imagem indicadas pelo modelo de visão. O objeto continua uma camada raster, mas pode ser movido sem o fundo do recorte. Não é vetorização, preenchimento generativo nem reconstrução de partes escondidas.

Preparação opcional, no servidor:

```bash
python -m pip install -r scripts/requirements-segmentation.txt
python scripts/segment_objects.py --setup
```

O setup baixa aproximadamente 156 MB de pesos safetensors e configurações da revisão fixa `de431c4043854a71d8101e17995dfe596bf101a5`. Os pesos ficam em `.axis-data/models/sam2-tiny`, fora do Git. A inferência usa exclusivamente arquivos locais e não baixa modelos durante uma solicitação. O programa Python recebe a imagem e as caixas por stdin; não aceita caminhos de imagem do usuário.

- `AXIS_PYTHON`: executável Python do ambiente preparado, padrão `python`.
- `AXIS_SAM2_PATH`: pasta local dos pesos e configurações.
- `AXIS_SEGMENTATION_DEVICE`: `cpu` ou `cuda`; sem essa variável, usa CUDA quando disponível e há pelo menos 1,5 GiB livres, caso contrário CPU.

No MCP, informe `segmentObjects: true` em `axis_reconstruct_image`. Se o ambiente não estiver preparado, a chamada retorna erro explícito; não substitui a segmentação por uma falsa separação. São processadas até 16 caixas de imagem, identificadas na etapa de visão, em uma solicitação. Uma segmentação vazia mantém o recorte retangular e registra o fato no relatório. No editor, a operação é opcional e tem prévia antes de criar o novo projeto.

O backend processa uma segmentação por vez, com timeout e cancelamento. GPU ou CPU influenciam o tempo; há apenas processamento local. SAM 2 pode juntar objetos, perder cabelos/transparências e errar a borda. Confira o original, use o pincel de remoção de fundo para refinar e mantenha a reconstrução marcada como parcial.

Nos testes locais, o modelo de visão pequeno reconheceu textos corretamente, mas variou em posições, tamanhos e detecção de elementos. Ele pode omitir objetos; SAM 2 só recebe as caixas identificadas na etapa anterior. A comparação visual e a revisão manual são necessárias.


## Fluxo pela tela inicial

Em **Importar documento**, escolha uma imagem e prepare a prévia. Use **Separar em camadas** para reconstruir textos, formas e objetos em um projeto do tamanho da imagem, sem criar um post antes. A importação comum continua disponível. O SAM 2 é utilizado automaticamente quando o ambiente local está pronto.

O SAM 2 permanece residente em um processo Python dedicado, reutilizando modelo e processador entre imagens. O servidor aquece esse processo ao iniciar; cancelar uma segmentação encerra o processo e a próxima operação o reinicializa. O script `node scripts/check_sam_resident.mjs` verifica duas inferências, transparência e cancelamento/reinício. Em teste local, a segunda inferência levou cerca de 125 ms após o aquecimento; outros computadores e imagens podem ter tempos diferentes.

Gemma 3 1B é o modelo padrão para criar designs. A reconstrução de imagens seleciona um modelo **com visão** disponível localmente; o Gemma 3 1B instalado não substitui essa capacidade e o Qwen3.5 2B pode ser usado separadamente. Fontes pessoais são importadas na seção **Minhas fontes** e guardadas neste dispositivo, com incorporação ao projeto ao serem utilizadas.
