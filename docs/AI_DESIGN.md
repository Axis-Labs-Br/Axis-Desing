# Assistência de texto e MCP

A criação automática de posts/designs com IA local e a reconstrução de imagens em camadas com SAM foram removidas. A importação de imagens permanece disponível como imagem comum, nas dimensões originais.

## Texto selecionado

O editor mantém a ação de melhorar textos selecionados. Usa o Ollama no servidor, com `gemma3:1b` por padrão (`AXIS_AI_MODEL`). O endereço configurado é definido pelo servidor, nunca pelo navegador. Apenas o texto selecionado e a instrução são enviados ao modelo; a resposta pode ser revisada antes de aplicar.

## Documentos editáveis por MCP

Execute `npm run mcp` para iniciar o servidor por stdio. A integração permite compor documentos `.axis` com textos, formas e imagens em camadas independentes, sem reconstruir automaticamente uma imagem raster. Consulte os esquemas publicados pelo servidor para os argumentos disponíveis.

Uma imagem PNG/JPG importada permanece uma imagem: detalhes internos não se tornam textos ou vetores editáveis.
