# AxisDesign

[![React](docs/badges/react.svg)](https://react.dev/)
[![TypeScript](docs/badges/typescript.svg)](https://www.typescriptlang.org/)
[![Vite](docs/badges/vite.svg)](https://vite.dev/)
[![Node.js](docs/badges/nodejs.svg)](https://nodejs.org/)
[![Interface em português](docs/badges/interface.svg)](#baixar-e-testar)

**Editor visual em português para criar designs, apresentações, documentos e planilhas no navegador.**

Do primeiro rascunho à exportação: comece com um modelo, personalize textos e imagens e organize suas ideias em um só lugar. O AxisDesign funciona em computadores e celulares e pode ser executado na sua própria máquina.

[**Baixar para testar**](https://github.com/Axis-Labs-Br/Axis-Desing/archive/refs/heads/main.zip) · [Reportar um problema](https://github.com/Axis-Labs-Br/Axis-Desing/issues) · [Conhecer os recursos](docs/DESCRICAO_DO_PROJETO.md)

![Editor visual do AxisDesign com apresentação editável, biblioteca de elementos e páginas](docs/screenshots/axis-editor-editorial.jpg)

## O que você pode criar

- **Designs e apresentações:** posts, stories, cartazes, materiais comerciais e slides com modelos editáveis.
- **Documentos:** textos com títulos, listas, imagens e tabelas, com exportação para Word e PDF.
- **Planilhas:** fórmulas, múltiplas abas, gráficos e modelos para organizar projetos e finanças.
- **Impressão A4:** medidas em centímetros, PDF de até 1200 dpi e PNG/JPG com resolução de impressão registrada.
- **Quadros brancos:** notas, desenhos, mapas de ideias e planejamentos em uma área livre.

O editor inclui mais de 600 fotografias locais com créditos, fontes, ícones, ilustrações, uploads, recorte de imagens, remoção de fundo com IA, camadas e edição de várias páginas. A ação **Tornar editável** reconstrói textos, formas e regiões de uma imagem em um novo projeto; o recorte opcional de objetos usa SAM 2 local e mantém transparência. A reconstrução é aproximada e requer revisão. Você também pode adicionar vídeos, salvar projetos por conta e compartilhar links de visualização.

Exporte suas criações como PNG, JPG, JPEG XL (`.jxl`), SVG, PDF ou no formato editável `.axis`. JPEG XL também pode ser importado; a biblioteca mantém uma cópia PNG compatível para edição. A importação de documentos varia conforme o formato e os recursos do arquivo original. [Veja as correções e os limites de impressão e imagens](docs/REVISAO_QUALIDADE.md).

## Por dentro do AxisDesign

### Planilhas com modelos e gráficos

![Planilha do AxisDesign com controle de orçamento, gráficos e galeria de modelos](docs/screenshots/axis-planilhas-revisado.jpg)

### Um espaço para organizar ideias

![Quadro branco do AxisDesign com notas e modelo de planejamento Kanban](docs/screenshots/whiteboard.png)

## Baixar e testar

Você precisa de **Node.js 22.19 ou superior** e npm.

```bash
git clone https://github.com/Axis-Labs-Br/Axis-Desing.git
cd Axis-Desing
npm ci
npm run dev
```

Abra **http://127.0.0.1:4332** e crie sua conta local para começar.

Prefere baixar sem Git? Use o [Download ZIP](https://github.com/Axis-Labs-Br/Axis-Desing/archive/refs/heads/main.zip), extraia a pasta e execute `iniciar-axisdesign.bat` no Windows. Em outros sistemas, abra o terminal na pasta extraída e execute `npm ci` e `npm run dev`.

Contas e projetos ficam na pasta local `.axis-data/`, que não é enviada ao GitHub. Cada instalação começa com seus próprios dados. Para compartilhar links pela internet, a aplicação e a API precisam estar hospedadas em um servidor acessível.

## Criar com IA

Descreva uma ideia e receba três propostas editáveis, com 1 a 8 páginas, fontes, formas e elementos da biblioteca. A criação usa **Gemma 3 1B via Ollama**, com execução no seu servidor. Inclui ferramentas **MCP** para outras IAs criarem projetos `.axis` com textos, imagens e formas em camadas. Imagens prontas em PNG/JPG continuam sendo uma camada de imagem; recuperar textos e objetos exige reconstruir a composição. [Veja como configurar](docs/AI_DESIGN.md).

## Como foi feito

Construído com **React, TypeScript e Vite**, com uma API em **Node.js** para contas, projetos e compartilhamento. A edição de documentos usa **Tiptap**; a importação e exportação contam com **PDF.js, jsPDF e docx**; a remoção de fundo utiliza **ONNX Runtime**.

O projeto combina componentes próprios de edição, modelos editáveis e bibliotecas de código aberto. Créditos, licenças e origem dos recursos estão em [THIRD_PARTY.md](THIRD_PARTY.md).

Para quem quiser explorar o código:

```bash
npm test          # Testes automatizados
npm run build    # Compilação de produção
```

## Participe

O AxisDesign está em desenvolvimento. Encontrou um erro ou tem uma ideia? [Abra uma issue](https://github.com/Axis-Labs-Br/Axis-Desing/issues) com uma descrição e, se possível, um print. Sugestões e pull requests são bem-vindos.

Se o projeto foi útil, deixe uma **estrela no GitHub** para ajudar outras pessoas a encontrá-lo.

---

*Visual design editor built with React and TypeScript. Create presentations, documents, spreadsheets and whiteboards with a Portuguese interface.*
