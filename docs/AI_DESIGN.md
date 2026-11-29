# Integração MCP

As funções de geração local de posts, assistência de texto com IA e reconstrução de imagens com SAM foram removidas. A importação de imagens permanece disponível como imagem comum, nas dimensões originais.

## Documentos editáveis por MCP

Execute `npm run mcp` para iniciar o servidor por stdio. A integração permite compor documentos `.axis` com textos, formas e imagens em camadas independentes, sem reconstruir automaticamente uma imagem raster. Consulte os esquemas publicados pelo servidor para os argumentos disponíveis.

Uma imagem PNG/JPG importada permanece uma imagem: detalhes internos não se tornam textos ou vetores editáveis.
