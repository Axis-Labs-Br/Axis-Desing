import type { SpreadsheetCell, SpreadsheetData, SpreadsheetTab } from './model';

export const designedSpreadsheetTemplates = [
  { id: 'dashboard-budget', title: 'Controle de orçamento · Dashboard', description: 'Indicadores, comparação mensal e distribuição dos gastos', category: 'Finanças', accent: '#4056cf', headers: ['Categoria', 'Jan', 'Fev', 'Mar'], rows: [], featured: true },
  { id: 'studio-pricing', title: 'Calculadora de preços · Studio', description: 'Custos detalhados, margem e preço de venda com fórmulas', category: 'Negócios', accent: '#7041ad', headers: ['Produto', 'Materiais', 'Mão de obra', 'Preço'], rows: [], featured: true },
  { id: 'expense-tracker', title: 'Rastreador de despesas · Executivo', description: 'Despesas organizadas por categoria, pagamento e situação', category: 'Finanças', accent: '#17355c', headers: ['Data', 'Descrição', 'Categoria', 'Valor'], rows: [], featured: true },
  { id: 'team-checklist', title: 'Checklist · Equipe', description: 'Tarefas, prioridades, responsáveis e status com cores', category: 'Planejamento', accent: '#087b48', headers: ['Tarefa', 'Prioridade', 'Responsável', 'Status'], rows: [], featured: true },
  { id: 'marketing-planner', title: 'Orçamento de marketing · Planejamento', description: 'Campanhas, investimento, resultado e retorno calculado', category: 'Marketing', accent: '#008564', headers: ['Campanha', 'Canal', 'Previsto', 'Realizado'], rows: [], featured: true },
  { id: 'product-catalog', title: 'Lista de produtos · Catálogo', description: 'Catálogo trimestral com códigos, preços e estoque', category: 'Negócios', accent: '#ef712d', headers: ['Código', 'Produto', 'Categoria', 'Preço'], rows: [], featured: true },
];

export function createDesignedSpreadsheet(id: string): SpreadsheetData | null {
  const template = designedSpreadsheetTemplates.find((item) => item.id === id);
  if (!template) return null;
  const sheet: SpreadsheetTab = { id: crypto.randomUUID(), name: 'Visão geral', cells: {}, merges: [], charts: [] };
  const address = (row: number, column: number) => `${String.fromCharCode(65 + column)}${row}`;
  const set = (row: number, column: number, value: string, style: Partial<SpreadsheetCell> = {}) => {
    sheet.cells[address(row, column)] = { value, fontSize: 12, color: '#334155', ...style };
  };
  const merge = (range: string, value: string, style: Partial<SpreadsheetCell>) => {
    sheet.merges!.push(range); sheet.cells[range.split(':')[0]] = { value, fontSize: 12, color: '#334155', ...style };
  };
  const banner = (title: string, subtitle: string, soft: string) => {
    merge('A1:H2', title, { fontSize: 30, bold: true, color: '#ffffff', background: template.accent });
    merge('A3:H3', subtitle, { fontSize: 13, background: soft, color: template.accent });
  };
  const headers = (row: number, values: string[]) => values.forEach((value, col) => set(row, col, value, { bold: true, color: '#ffffff', background: template.accent, fontSize: 12 }));
  const record = (row: number, values: string[], formats: Record<number, SpreadsheetCell['format']> = {}) => values.forEach((value, col) => set(row, col, value, { background: row % 2 ? '#f4f7fa' : '#ffffff', ...(formats[col] ? { format: formats[col] } : {}) }));
  const total = (row: number, values: string[], formats: Record<number, SpreadsheetCell['format']> = {}) => values.forEach((value, col) => set(row, col, value, { bold: true, color: template.accent, background: '#eaf0f5', ...(formats[col] ? { format: formats[col] } : {}) }));
  const badge = (row: number, col: number, value: string, color: string, background: string) => set(row, col, value, { bold: true, align: 'center', fontSize: 11, color, background });
  const note = (range: string, value: string) => merge(range, value, { fontSize: 11, color: '#7a8798', background: '#f8fafc' });
  const money = { 1: 'currency', 2: 'currency', 3: 'currency', 4: 'currency', 5: 'currency', 6: 'currency', 7: 'currency' } as const;

  if (id === 'dashboard-budget') {
    banner('Controle de orçamento', 'VISÃO FINANCEIRA  /  1º TRIMESTRE 2026  /  valores em reais', '#ecedff');
    for (const [labelRange, valueRange, label, formula] of [
      ['A5:B5', 'A6:B7', 'ORÇAMENTO DO TRIMESTRE', '=SOMA(G19:G23)'],
      ['D5:E5', 'D6:E7', 'TOTAL REALIZADO', '=SOMA(E19:E23)'],
      ['G5:H5', 'G6:H7', 'SALDO DISPONÍVEL', '=A6-D6'],
    ]) {
      merge(labelRange, label, { fontSize: 10, bold: true, color: '#6572a0', background: '#f1f3ff' });
      merge(valueRange, formula, { fontSize: 27, bold: true, color: template.accent, background: '#f1f3ff', format: 'currency' });
    }
    headers(18, ['Categoria', 'Jan', 'Fev', 'Mar', 'Trimestre', 'Média/mês', 'Orçamento', 'Disponível']);
    [['Moradia', 2800, 2800, 2800, 9000], ['Alimentação', 986, 1120, 1050, 3600], ['Transporte', 482, 540, 510, 1950], ['Contas', 721, 690, 740, 2400], ['Lazer', 315, 420, 360, 1500]].forEach(([name, jan, feb, mar, budget], index) => {
      const row = 19 + index;
      record(row, [String(name), String(jan), String(feb), String(mar), `=SOMA(B${row}:D${row})`, `=MEDIA(B${row}:D${row})`, String(budget), `=G${row}-E${row}`], money);
    });
    total(24, ['TOTAL', '=SOMA(B19:B23)', '=SOMA(C19:C23)', '=SOMA(D19:D23)', '=SOMA(E19:E23)', '=MEDIA(B24:D24)', '=SOMA(G19:G23)', '=G24-E24'], money);
    sheet.charts = [
      { id: crypto.randomUUID(), title: 'Gastos por categoria e mês', type: 'bar', range: 'A18:D23', x: 48, y: 34 + 8 * 37, width: 585, height: 296, palette: 'teal', showLegend: true },
      { id: crypto.randomUUID(), title: 'Distribuição em janeiro', type: 'pie', range: 'A18:B23', x: 48 + 5 * 124, y: 34 + 8 * 37, width: 372, height: 296, palette: 'teal', showLegend: true },
    ];
    note('A26:H26', 'Edite os valores da tabela. Os indicadores e gráficos acompanham as alterações.');
  }
  if (id === 'studio-pricing') {
    banner('CALCULADORA DE PREÇOS', 'STUDIO  /  custos, margem e rentabilidade por produto', '#f0eafa');
    note('A5:H5', 'Preencha os custos e a margem desejada. O preço sugerido e o lucro são calculados automaticamente.');
    headers(7, ['Produto', 'Materiais', 'Mão de obra', 'Logística', 'Custo total', 'Margem', 'Preço sugerido', 'Lucro']);
    [['Caderno artesanal', 18, 12, 4, .35], ['Planner semanal', 24, 18, 5, .4], ['Kit de papelaria', 38, 22, 8, .38], ['Agenda premium', 42, 28, 8, .42], ['Bloco personalizado', 12, 8, 3, .35], ['Caixa presente', 32, 16, 6, .4], ['Cartão especial', 4, 5, 1, .45], ['Kit corporativo', 65, 35, 12, .4]].forEach(([name, material, labor, shipping, margin], index) => {
      const row = index + 8;
      record(row, [String(name), String(material), String(labor), String(shipping), `=SOMA(B${row}:D${row})`, String(margin), `=ARRED(E${row}/(1-F${row});2)`, `=G${row}-E${row}`], { ...money, 5: 'percent' });
      sheet.cells[`G${row}`] = { ...sheet.cells[`G${row}`], background: '#eee7f7', color: '#663d99', bold: true };
    });
    total(16, ['TOTAIS', '=SOMA(B8:B15)', '=SOMA(C8:C15)', '=SOMA(D8:D15)', '=SOMA(E8:E15)', '', '=SOMA(G8:G15)', '=SOMA(H8:H15)'], money);
    note('A18:H18', 'Margem é a participação do lucro no preço de venda. Exemplo: 35% corresponde ao valor 0,35.');
  }
  if (id === 'expense-tracker') {
    banner('Rastreador de despesas', 'CONTROLE FINANCEIRO  /  outubro de 2026  /  despesas e pagamentos', '#eaf0f7');
    headers(6, ['Data', 'Descrição', 'Categoria', 'Fornecedor', 'Valor', 'Pagamento', 'Responsável', 'Situação']);
    const entries = [
      ['03/10/2026', 'Materiais do estúdio', 'Operação', 'Papel & Co.', '456.8', 'Pix', 'Marina', 'Pago'],
      ['05/10/2026', 'Software de gestão', 'Assinaturas', 'Nuvem', '129.9', 'Cartão', 'Rafael', 'Pago'],
      ['07/10/2026', 'Internet', 'Estrutura', 'Conecta', '119.9', 'Débito', 'Ana', 'Pago'],
      ['09/10/2026', 'Anúncios da campanha', 'Marketing', 'Mídia Online', '680', 'Cartão', 'João', 'Pendente'],
      ['12/10/2026', 'Entrega de pedidos', 'Logística', 'Entrega Fácil', '184.5', 'Pix', 'Marina', 'Pago'],
      ['15/10/2026', 'Produção fotográfica', 'Marketing', 'Luz Studio', '950', 'Transferência', 'João', 'Agendado'],
      ['18/10/2026', 'Impressão de catálogo', 'Produção', 'Gráfica Norte', '420', 'Pix', 'Ana', 'Pendente'],
      ['21/10/2026', 'Embalagens', 'Operação', 'Papel & Co.', '276.4', 'Cartão', 'Rafael', 'Agendado'],
    ];
    entries.forEach((entry, index) => {
      const row = index + 7; record(row, entry, { 0: 'date', 4: 'currency' });
      badge(row, 2, entry[2], '#326b83', '#eaf3f8');
      badge(row, 7, entry[7], entry[7] === 'Pago' ? '#13704a' : '#9b6a16', entry[7] === 'Pago' ? '#e5f4eb' : '#fff2d9');
    });
    total(15, ['TOTAL DO PERÍODO', '', '', '', '=SOMA(E7:E14)', '', '', ''], { 4: 'currency' });
    note('A17:H17', 'Mantenha os lançamentos atualizados e use as cores para acompanhar os pagamentos.');
  }
  if (id === 'team-checklist') {
    banner('CHECKLIST', 'EQUIPE & OPERAÇÕES  /  acompanhe as entregas da semana', '#e5f4eb');
    headers(6, ['Tarefa', '', '', 'Prioridade', 'Responsável', 'Prazo', 'Status', 'Concluído']);
    sheet.merges!.push('A6:C6');
    const tasks = ['Atualizar o calendário de conteúdo', 'Revisar o relatório da campanha', 'Organizar os arquivos da equipe', 'Conferir os pedidos da semana', 'Aprovar os materiais de lançamento', 'Agendar reunião de alinhamento', 'Enviar propostas aos clientes', 'Preparar o fechamento mensal'];
    tasks.forEach((task, index) => {
      const row = index + 7, done = index === 1 || index === 2 || index === 5;
      record(row, [task, '', '', index % 3 === 0 ? 'Alta' : 'Média', ['Marina', 'Rafael', 'Ana', 'João'][index % 4], `${19 + index}/10/2026`, done ? 'Concluído' : index % 3 === 0 ? 'Em andamento' : 'Planejado', done ? 'Sim' : 'Não'], { 5: 'date' });
      sheet.merges!.push(`A${row}:C${row}`);
      badge(row, 3, index % 3 === 0 ? 'Alta' : 'Média', index % 3 === 0 ? '#b34850' : '#4a6b99', index % 3 === 0 ? '#fdebed' : '#edf3fd');
      badge(row, 6, done ? 'Concluído' : index % 3 === 0 ? 'Em andamento' : 'Planejado', done ? '#13704a' : '#947019', done ? '#e5f4eb' : '#fff5dd');
    });
    note('A17:H17', 'Edite os responsáveis e os prazos. Use Sim ou Não na última coluna para registrar a conclusão.');
  }
  if (id === 'marketing-planner') {
    banner('Controle de orçamento de marketing', 'PLANEJAMENTO DE CAMPANHAS  /  investimento, receita e retorno', '#e4f3ec');
    headers(7, ['Campanha', 'Canal', 'Responsável', 'Previsto', 'Realizado', 'Receita', 'Disponível', 'Retorno']);
    [['Lançamento', 'Instagram', 'Marina', 2500, 2280, 11200], ['Pesquisa', 'Google', 'Rafael', 1800, 1650, 8600], ['Remarketing', 'Meta Ads', 'João', 1200, 1120, 5800], ['Conteúdo', 'LinkedIn', 'Ana', 900, 780, 3200], ['Relacionamento', 'E-mail', 'Marina', 600, 490, 2800], ['Influenciadores', 'Instagram', 'João', 1400, 1250, 6400]].forEach((entry, index) => {
      const row = index + 8;
      record(row, [...entry.map(String), `=D${row}-E${row}`, `=(F${row}-E${row})/E${row}`], { 3: 'currency', 4: 'currency', 5: 'currency', 6: 'currency', 7: 'percent' });
      sheet.cells[`H${row}`] = { ...sheet.cells[`H${row}`], background: '#e5f4eb', color: '#13704a', bold: true };
    });
    total(14, ['TOTAL', '', '', '=SOMA(D8:D13)', '=SOMA(E8:E13)', '=SOMA(F8:F13)', '=D14-E14', '=(F14-E14)/E14'], { 3: 'currency', 4: 'currency', 5: 'currency', 6: 'currency', 7: 'percent' });
    merge('A5:C5', 'INVESTIMENTO REALIZADO', { fontSize: 11, bold: true, color: '#13704a', background: '#e5f4eb' });
    merge('D5:E5', '=E14', { fontSize: 19, bold: true, format: 'currency', color: '#13704a', background: '#e5f4eb' });
    merge('F5:H5', 'Acompanhe o retorno por campanha', { fontSize: 12, color: '#658377', background: '#e5f4eb' });
    sheet.charts = [{ id: crypto.randomUUID(), title: 'Planejado × realizado', type: 'bar', range: 'A7:E13', x: 48, y: 34 + 16 * 37, width: 620, height: 296, palette: 'teal', showLegend: true }];
    note('F18:H20', 'Retorno = (receita − investimento) / investimento.');
  }
  if (id === 'product-catalog') {
    banner('Lista de produtos', 'PERÍODO: 1º TRIMESTRE 2026  /  catálogo & disponibilidade', '#fff0d8');
    headers(6, ['Código', 'Produto', '', 'Categoria', 'Preço unitário', 'Estoque', 'Valor em estoque', 'Situação']);
    sheet.merges!.push('B6:C6');
    [['AX-1001', 'Caderno capa dura', 'Papelaria', 48, 42], ['AX-1002', 'Planner semanal', 'Organização', 69, 28], ['AX-1003', 'Kit de escrita', 'Papelaria', 89, 16], ['AX-1004', 'Agenda premium', 'Organização', 119, 12], ['AX-1005', 'Bloco de notas', 'Papelaria', 24, 55], ['AX-1006', 'Pasta executiva', 'Escritório', 79, 20], ['AX-1007', 'Estojo essencial', 'Acessórios', 39, 8], ['AX-1008', 'Caixa organizadora', 'Escritório', 59, 25]].forEach(([code, name, category, price, stock], index) => {
      const row = index + 7;
      record(row, [String(code), String(name), '', String(category), String(price), String(stock), `=E${row}*F${row}`, Number(stock) <= 10 ? 'Estoque baixo' : 'Disponível'], { 4: 'currency', 6: 'currency' });
      sheet.merges!.push(`B${row}:C${row}`);
      badge(row, 7, Number(stock) <= 10 ? 'Estoque baixo' : 'Disponível', Number(stock) <= 10 ? '#ac631b' : '#23634e', Number(stock) <= 10 ? '#fff0d8' : '#e9f4ec');
    });
    total(15, ['TOTAL', '', '', '', '', '=SOMA(F7:F14)', '=SOMA(G7:G14)', ''], { 6: 'currency' });
    note('A17:H17', 'Adicione fotos pelo botão Imagem e mantenha códigos, preços e quantidades atualizados.');
  }
  return { version: 1, activeSheetId: sheet.id, sheets: [sheet] };
}
