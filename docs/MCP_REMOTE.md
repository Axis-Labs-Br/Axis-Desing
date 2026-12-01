# Axis MCP por URL

O servidor usa Streamable HTTP em `/mcp`, com token Bearer obrigatório. Uma IA externa escolhe fontes, fotos, elementos e posições e cria um `.axis` com camadas editáveis. Não existe modelo de IA rodando dentro do Axis.

## Iniciar

No PowerShell, dentro do repositório:

```powershell
$env:AXIS_MCP_TOKEN = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
npm run mcp:http
```

Guarde o token em um gerenciador de segredos. Ele não aparece no log. O endereço local é `http://127.0.0.1:4333/mcp`. Configure o mesmo token no cliente. O processo precisa permanecer aberto.

## OpenCode

Configuração para OpenCode V2 (`opencode.jsonc`):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "axis": {
        "type": "remote",
        "url": "http://127.0.0.1:4333/mcp",
        "oauth": false,
        "headers": { "Authorization": "Bearer {env:AXIS_MCP_TOKEN}" }
      }
    }
  }
}
```

Execute `opencode mcp list`. Em versões V1, o objeto `axis` fica diretamente em `mcp`, sem `servers`. Consulte a documentação da sua versão: https://opencode.ai/docs/mcp-servers/ . Outros clientes precisam suportar Streamable HTTP e cabeçalho Authorization; não há OAuth nesta implementação.

## Endereço externo

Hospede o processo atrás de HTTPS ou de um túnel para a porta 4333. Configure antes de iniciar:

```powershell
$env:AXIS_MCP_HOSTS = 'mcp.seudominio.com'
$env:AXIS_MCP_PUBLIC_URL = 'https://mcp.seudominio.com'
```

O endereço do cliente passa a ser `https://mcp.seudominio.com/mcp`. `AXIS_MCP_HOSTS` contém hosts exatos separados por vírgula (inclua a porta quando não padrão). Não use curingas. `AXIS_MCP_ORIGINS` permite origens exatas de clientes web, separadas por vírgula; por padrão nenhuma origem de navegador é aceita. Clientes CLI não precisam de Origin. O bind local permanece 127.0.0.1, apropriado para um proxy/túnel na mesma máquina. Não publique o token na URL.

Esta mudança fornece o servidor; não provisiona domínio nem túnel público automaticamente.

## Ferramentas e resultado

- `axis_catalog`: fontes, paletas e formatos.
- `axis_search_elements`: buscar fotos, ícones e ilustrações do catálogo.
- `axis_compose_design`: composição guiada por plano.
- `axis_render_preview`: composição e prévia SVG.
- `axis_create_editable_design`: posicionar livremente textos, formas e imagens em várias páginas.

Peça à IA: “Use o Axis MCP. Consulte o catálogo, busque fotos de arquitetura e crie uma apresentação de 4 páginas, com textos editáveis, hierarquia clara e margens consistentes.”

O resultado contém `files[].document`, o projeto completo, e `files[].downloadUrl`. O cliente pode salvar o documento como JSON com extensão `.axis`, ou abrir o downloadUrl diretamente no navegador (link assinado válido por 30 minutos). Importe o arquivo no Axis por **Importar .axis**. Não escreve na conta nem altera projetos existentes. Previews SVG retornam como conteúdo, não caminhos privados do servidor.

Os links assinados concedem acesso ao arquivo específico por 30 minutos: quem possui o link pode baixar nesse período. Não compartilhe links de arquivos privados. authenticatedDownloadUrl exige o token do servidor. Use uma instância/token por pessoa ou ambiente de confiança: ainda não existe autorização por conta. São mantidos até 256 endereços de download na memória; reiniciar invalida esses endereços. Os arquivos persistem em `.axis-data/ai-exports` e devem ser limpos pelo administrador conforme necessidade. Limites: 4 chamadas simultâneas e 24 MiB por pedido. Não há publicação automática nem recuperação de camadas de imagem raster.

## Validar

`npm run test:mcp:http` exercita conexão com o cliente MCP oficial, autenticação, bloqueio de origem externa, listagem de ferramentas, criação editável e download privado. `npm run mcp` continua disponível para clientes stdio locais.

## Claude: conector personalizado

Use a mesma URL `/mcp`. Nas opções OAuth do Claude, selecione **Registrar automaticamente**. O servidor oferece descoberta OAuth, cadastro dinâmico e Authorization Code com PKCE S256. Ao abrir a tela Axis, use a chave privada do MCP e autorize. Não use a senha da conta Axis: esta instância autentica o administrador pela chave MCP. A chave está no arquivo local ignorado `.tools/mcp-connection.private.json`, campo `token`.

Tokens OAuth expiram em uma hora, não há refresh token; reconecte quando expirar. Reiniciar o processo invalida clientes/códigos/tokens OAuth. O fluxo é para uma instância pessoal, sem autorização por conta. Para clientes que usam a identidade publicada CIMD, escolha cadastro automático (DCR) nesta versão.

Os links assinados sobrevivem a reinícios enquanto a chave e o domínio permanecerem iguais e o arquivo existir. Tokens OAuth continuam sujeitos à validade da sessão descrita acima.

## Imagens da internet e direção de arte

Em `axis_create_editable_design`, uma camada de imagem pode usar `url` em vez de `src` ou `assetId`:

```json
{"kind":"image","name":"Foto principal","x":540,"y":0,"width":540,"height":1080,"url":"https://site-publico.example/foto.jpg","imageFit":"cover"}
```

A URL precisa apontar diretamente para PNG/JPEG/WebP, sem login. A IA cliente pode usar sua própria busca na web para encontrar a imagem; o MCP não fornece busca geral na internet. Use apenas imagens com permissão e informe autoria/licença ao usuário. URLs não são publicadas no lugar dos pixels: o servidor baixa, corrige orientação e incorpora PNG no projeto, que continua independente do site. Limites: 10 MB por arquivo baixado/normalizado, 40 MP, 8 URLs distintas e 28 milhões de caracteres de imagens incorporadas por projeto. Redirecionamentos são limitados e revalidados; DNS é fixado à conexão após checagem, bloqueando endereços locais/privados/reservados. Apenas HTTPS público IPv4 é suportado nesta versão.

Antes de criar, consulte `axis_design_guide`: orientações de hierarquia, margens, grids editoriais e apresentação multipágina. Consulte também `axis_catalog` para usar fontes existentes. As instruções do servidor pedem revisão das prévias, mas a qualidade final continua dependendo da composição feita pela IA cliente.

Prompt sugerido: “Use axis_design_guide e axis_catalog. Crie uma composição editorial premium com duas fontes, amplo espaço negativo, margens consistentes e uma imagem de arquitetura obtida na internet com licença conhecida. Incorpore a foto por url, mantenha o texto editável e revise a prévia antes de entregar.”

## Composições visuais mais completas

A composição livre também aceita `kind: "vector"` com `assetId` de um ícone/ilustração retornado por `axis_search_elements`. Alternativamente, forneça `paths` SVG seguros, `viewBox: [largura, altura]`, `style: "solid"` ou `"outline"`, `fill` e `strokeWidth`. Isso permite ondas, divisores, emblemas e símbolos sem rasterizar o texto. Retângulos/elipses aceitam `stroke` e `strokeWidth` para bordas. Todos permanecem camadas nativas editáveis. Nunca use paths com scripts, imagens externas ou atributos ativos.

Peça à IA para usar uma imagem principal e ícones vetoriais, e não substituir tudo por cartões numerados. Uma imagem gerada por um modelo de imagens pode conter textura, iluminação e fotografia sintetizadas que composição de camadas não reproduz automaticamente. O MCP fornece recursos para aproximar o acabamento com fotos e vetores, sem garantir equivalência estética com geração raster.
