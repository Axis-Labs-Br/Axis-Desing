import { columnWidth, columnOffset, clampColumnWidth } from './spreadsheetColumns';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { createDocument } from './model';
import { createDesignedSpreadsheet, designedSpreadsheetTemplates } from './spreadsheetDesignedTemplates';
import type { DesignDocument, SpreadsheetCell, SpreadsheetChart, SpreadsheetData, SpreadsheetFormat, SpreadsheetImage, SpreadsheetTab } from './model';

export interface SpreadsheetTemplate {
  id: string;
  title: string;
  description: string;
  headers: string[];
  rows: string[][];
  formats?: Record<number, SpreadsheetFormat>;
  total?: string[];
  category?: string;
  accent?: string;
  featured?: boolean;
}

export const spreadsheetTemplates: SpreadsheetTemplate[] = [
  ...designedSpreadsheetTemplates,
  {
    id: 'budget', title: 'Orçamento mensal', description: 'Previsto, realizado e saldo calculado',
    headers: ['Categoria', 'Orçamento', 'Realizado', 'Saldo'],
    rows: [['Moradia', '2800', '2650', '=B2-C2'], ['Alimentação', '1200', '986.4', '=B3-C3'], ['Transporte', '650', '482', '=B4-C4'], ['Contas', '780', '721.35', '=B5-C5'], ['Lazer', '500', '315', '=B6-C6'], ['Outros', '350', '184.5', '=B7-C7']],
    formats: { 1: 'currency', 2: 'currency', 3: 'currency' },
    total: ['TOTAL DO MÊS', '=SOMA(B2:B7)', '=SOMA(C2:C7)', '=B8-C8'],
  },
  {
    id: 'expenses', title: 'Controle de despesas', description: 'Acompanhe gastos, categorias e pagamentos',
    headers: ['Data', 'Descrição', 'Categoria', 'Valor', 'Pagamento'],
    rows: [['05/10/2026', 'Mercado da semana', 'Alimentação', '286.4', 'Cartão'], ['07/10/2026', 'Internet', 'Moradia', '119.9', 'Débito automático'], ['09/10/2026', 'Transporte', 'Mobilidade', '82', 'Cartão'], ['11/10/2026', 'Cinema', 'Lazer', '76', 'Crédito'], ['14/10/2026', 'Farmácia', 'Saúde', '54.5', 'Pix']],
    formats: { 3: 'currency' },
    total: ['TOTAL', '', '', '=SOMA(D2:D6)', ''],
  },
  {
    id: 'sales', title: 'Vendas e resultados', description: 'Receita por produto com totais automáticos',
    headers: ['Data', 'Produto', 'Unidades', 'Preço unitário', 'Faturamento'],
    rows: [['01/10/2026', 'Kit essencial', '12', '89.9', '=C2*D2'], ['03/10/2026', 'Edição premium', '8', '149', '=C3*D3'], ['06/10/2026', 'Acessório', '17', '39.5', '=C4*D4'], ['09/10/2026', 'Kit essencial', '10', '89.9', '=C5*D5'], ['13/10/2026', 'Edição premium', '5', '149', '=C6*D6']],
    formats: { 3: 'currency', 4: 'currency' },
    total: ['TOTAL', '', '=SOMA(C2:C6)', '', '=SOMA(E2:E6)'],
  },
  {
    id: 'inventory', title: 'Controle de estoque', description: 'Produtos, níveis mínimos e reposição',
    headers: ['Produto', 'Código', 'Em estoque', 'Estoque mínimo', 'Repor'],
    rows: [['Caderno A5', 'CAD-105', '42', '12', '=MAX(0,D2-C2)'], ['Caneta azul', 'CAN-210', '18', '20', '=MAX(0,D3-C3)'], ['Pasta executiva', 'PAS-032', '26', '8', '=MAX(0,D4-C4)'], ['Bloco de notas', 'BLO-512', '9', '15', '=MAX(0,D5-C5)'], ['Marcador', 'MAR-024', '36', '10', '=MAX(0,D6-C6)']],
    formats: { 2: 'number', 3: 'number', 4: 'number' },
  },
  {
    id: 'projects', title: 'Acompanhamento de projetos', description: 'Responsáveis, prioridades e prazos em um só lugar',
    headers: ['Projeto', 'Responsável', 'Prioridade', 'Início', 'Prazo', 'Status'],
    rows: [['Nova identidade', 'Marina Costa', 'Alta', '01/10/2026', '18/10/2026', 'Em andamento'], ['Campanha de lançamento', 'Rafael Lima', 'Alta', '04/10/2026', '24/10/2026', 'Planejamento'], ['Site institucional', 'João Mendes', 'Média', '08/10/2026', '02/11/2026', 'Em andamento'], ['Relatório trimestral', 'Ana Souza', 'Média', '10/10/2026', '28/10/2026', 'Não iniciado'], ['Kit de redes sociais', 'Marina Costa', 'Baixa', '12/10/2026', '30/10/2026', 'Revisão']],
  },
  {
    id: 'leads', title: 'CRM de oportunidades', description: 'Organize contatos, etapas e valores em negociação',
    headers: ['Empresa', 'Contato', 'E-mail', 'Etapa', 'Próximo passo', 'Valor'],
    rows: [['Ateliê Norte', 'Camila Rocha', 'camila@atelienorte.com', 'Reunião marcada', 'Apresentar proposta', '4800'], ['Mosaico Studio', 'Pedro Alves', 'pedro@mosaico.studio', 'Qualificação', 'Enviar portfólio', '3200'], ['Casa Amora', 'Lívia Barros', 'livia@casaamora.com', 'Proposta enviada', 'Retornar na sexta', '6500'], ['Vértice Café', 'Daniel Reis', 'daniel@vertice.cafe', 'Novo contato', 'Agendar conversa', '2100'], ['Origem Co.', 'Bia Martins', 'bia@origem.co', 'Em negociação', 'Revisar escopo', '8200']],
    formats: { 5: 'currency' },
  },
  {
    id: 'content', title: 'Calendário de conteúdo', description: 'Planeje publicações por canal, data e status',
    headers: ['Conteúdo', 'Canal', 'Data', 'Formato', 'Responsável', 'Status'],
    rows: [['Manifesto da marca', 'Instagram', '19/10/2026', 'Carrossel', 'Marina', 'Em criação'], ['Bastidores do estúdio', 'TikTok', '20/10/2026', 'Vídeo curto', 'Rafael', 'Pendente'], ['Dica da semana', 'LinkedIn', '21/10/2026', 'Publicação', 'Ana', 'Aprovado'], ['Coleção nova', 'Instagram', '23/10/2026', 'Stories', 'João', 'Em criação'], ['Resumo mensal', 'Newsletter', '26/10/2026', 'E-mail', 'Bia', 'Planejamento']],
  },
  { id: 'cashflow', title: 'Fluxo de caixa', category: 'Finanças', accent: '#176b58', description: 'Entradas, saídas e saldo acumulado por período',
    headers: ['Período', 'Entradas', 'Saídas', 'Saldo acumulado'], rows: [['Semana 1', '6200', '4100', '=B2-C2'], ['Semana 2', '4800', '3250', '=D2+B3-C3'], ['Semana 3', '7100', '5200', '=D3+B4-C4'], ['Semana 4', '5900', '3850', '=D4+B5-C5']], formats: { 1: 'currency', 2: 'currency', 3: 'currency' }, total: ['TOTAL', '=SOMA(B2:B5)', '=SOMA(C2:C5)', '=D5'] },
  { id: 'pricing', title: 'Calculadora de preços', category: 'Negócios', accent: '#725940', description: 'Custos, margem e preço de venda calculado',
    headers: ['Produto', 'Custo', 'Margem desejada', 'Preço de venda'], rows: [['Produto essencial', '48', '.35', '=B2/(1-C2)'], ['Produto premium', '92', '.4', '=B3/(1-C3)'], ['Kit presente', '120', '.32', '=B4/(1-C4)'], ['Acessório', '18', '.45', '=B5/(1-C5)']], formats: { 1: 'currency', 2: 'percent', 3: 'currency' } },
  { id: 'goals', title: 'Metas e indicadores', category: 'Negócios', accent: '#245f9e', description: 'Metas, resultados e percentual de conclusão',
    headers: ['Indicador', 'Meta', 'Realizado', 'Conclusão'], rows: [['Novos clientes', '40', '28', '=C2/B2'], ['Propostas enviadas', '100', '86', '=C3/B3'], ['Pedidos entregues', '250', '224', '=C4/B4'], ['Atendimentos', '500', '468', '=C5/B5']], formats: { 3: 'percent' } },
  { id: 'travel', title: 'Planejamento de viagem', category: 'Pessoal', accent: '#b65e42', description: 'Compare o orçamento e os gastos da viagem',
    headers: ['Item', 'Previsto', 'Gasto', 'Disponível'], rows: [['Passagens', '1800', '1650', '=B2-C2'], ['Hospedagem', '2400', '2200', '=B3-C3'], ['Alimentação', '900', '720', '=B4-C4'], ['Passeios', '600', '450', '=B5-C5']], formats: { 1: 'currency', 2: 'currency', 3: 'currency' }, total: ['TOTAL', '=SOMA(B2:B5)', '=SOMA(C2:C5)', '=B6-C6'] },
  { id: 'study', title: 'Plano de estudos', category: 'Educação', accent: '#346a61', description: 'Disciplinas, horas planejadas e progresso',
    headers: ['Disciplina', 'Horas previstas', 'Horas estudadas', 'Progresso'], rows: [['Matemática', '12', '8', '=C2/B2'], ['Português', '10', '7', '=C3/B3'], ['História', '8', '6', '=C4/B4'], ['Inglês', '6', '4', '=C5/B5']], formats: { 3: 'percent' }, total: ['TOTAL', '=SOMA(B2:B5)', '=SOMA(C2:C5)', '=C6/B6'] },
  { id: 'grades', title: 'Boletim de notas', category: 'Educação', accent: '#946b24', description: 'Notas por etapa com média automática',
    headers: ['Aluno', 'Etapa 1', 'Etapa 2', 'Etapa 3', 'Média'], rows: [['Ana', '8.5', '9', '8', '=MEDIA(B2:D2)'], ['Bruno', '7', '8', '8.5', '=MEDIA(B3:D3)'], ['Carla', '9', '9.5', '10', '=MEDIA(B4:D4)'], ['Diego', '8', '7.5', '9', '=MEDIA(B5:D5)']], formats: { 1: 'number', 2: 'number', 3: 'number', 4: 'number' } },
  { id: 'event', title: 'Organização de evento', category: 'Planejamento', accent: '#98526d', description: 'Etapas, responsáveis, custos e andamento',
    headers: ['Etapa', 'Responsável', 'Prazo', 'Orçamento', 'Status'], rows: [['Reserva do espaço', 'Ana', '04/11/2026', '2800', 'Confirmado'], ['Catering', 'Rafael', '08/11/2026', '4200', 'Em negociação'], ['Identidade visual', 'Marina', '10/11/2026', '1200', 'Em criação'], ['Divulgação', 'João', '14/11/2026', '800', 'Planejado']], formats: { 3: 'currency' }, total: ['TOTAL', '', '', '=SOMA(D2:D5)', ''] },
  { id: 'team', title: 'Planejamento da equipe', category: 'Planejamento', accent: '#455b7c', description: 'Distribua atividades e acompanhe a capacidade',
    headers: ['Pessoa', 'Atividade', 'Horas disponíveis', 'Horas alocadas', 'Horas livres'], rows: [['Ana', 'Relatórios', '40', '32', '=C2-D2'], ['Rafael', 'Produção', '40', '36', '=C3-D3'], ['Marina', 'Design', '40', '30', '=C4-D4'], ['João', 'Desenvolvimento', '40', '38', '=C5-D5']], total: ['TOTAL', '', '=SOMA(C2:C5)', '=SOMA(D2:D5)', '=C6-D6'] },
  { id: 'habits', title: 'Rotina e hábitos', category: 'Pessoal', accent: '#687947', description: 'Registre dias cumpridos e acompanhe a consistência',
    headers: ['Hábito', 'Meta de dias', 'Dias cumpridos', 'Consistência'], rows: [['Ler por 20 minutos', '20', '14', '=C2/B2'], ['Caminhar', '16', '12', '=C3/B3'], ['Estudar um idioma', '24', '18', '=C4/B4'], ['Organizar a semana', '4', '3', '=C5/B5']], formats: { 3: 'percent' } },
  { id: 'campaign', title: 'Resultados de campanhas', category: 'Marketing', accent: '#a34b36', description: 'Investimento, receita e retorno por campanha',
    headers: ['Campanha', 'Investimento', 'Receita', 'Retorno'], rows: [['Lançamento', '2500', '11200', '=(C2-B2)/B2'], ['Remarketing', '1200', '5800', '=(C3-B3)/B3'], ['Pesquisa', '1800', '8600', '=(C4-B4)/B4'], ['Conteúdo', '900', '3200', '=(C5-B5)/B5']], formats: { 1: 'currency', 2: 'currency', 3: 'percent' }, total: ['TOTAL', '=SOMA(B2:B5)', '=SOMA(C2:C5)', '=(C6-B6)/B6'] },
];

const originalTemplateCategories: Record<string, string> = { budget: 'Finanças', expenses: 'Finanças', sales: 'Negócios', inventory: 'Negócios', projects: 'Planejamento', leads: 'Negócios', content: 'Marketing' };
export const spreadsheetTemplateCategory = (template: SpreadsheetTemplate) => template.category ?? originalTemplateCategories[template.id] ?? 'Negócios';

export function createSpreadsheetTemplateData(templateId: string): SpreadsheetData {
  const designed = createDesignedSpreadsheet(templateId);
  if (designed) return designed;
  const template = spreadsheetTemplates.find((item) => item.id === templateId);
  if (!template) throw new Error('Este modelo de planilha não está disponível.');
  const id = makeId();
  const cells: Record<string, SpreadsheetCell> = {};
  const set = (row: number, column: number, value: string, cell: Partial<SpreadsheetCell> = {}) => {
    cells[addressOf(row, column)] = { value, ...cell };
  };
  template.headers.forEach((value, column) => set(0, column, value, { bold: true, color: '#ffffff', background: template.accent ?? '#20375d' }));
  template.rows.forEach((values, row) => values.forEach((value, column) => set(row + 1, column, value, {
    ...(/^\d{2}\/\d{2}\/\d{4}$/.test(value) ? { format: 'date' as const } : {}),
    ...(template.formats?.[column] ? { format: template.formats[column] } : {}),
    ...(row % 2 === 1 ? { background: '#f3f6fa' } : {}),
  })));
  if (template.total) {
    const row = template.rows.length + 1;
    template.total.forEach((value, column) => set(row, column, value, { bold: true, background: '#e8eef6', ...(template.formats?.[column] ? { format: template.formats[column] } : {}) }));
  }
  return { version: 1, activeSheetId: id, sheets: [{ id, name: 'Visão geral', cells, charts: [], freezeTopRow: true }] };
}

const makeId = () => globalThis.crypto?.randomUUID?.() ?? `sheet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export function createSpreadsheetDocument(title = 'Planilha sem título'): DesignDocument {
  const doc = createDocument(title, 1200, 760);
  const sheetId = makeId();
  doc.spreadsheet = { version: 1, activeSheetId: sheetId, sheets: [{ id: sheetId, name: 'Planilha 1', cells: {}, charts: [] }] };
  return doc;
}

export function columnName(column: number): string {
  let value = column + 1;
  let result = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

export function addressOf(row: number, column: number): string {
  return `${columnName(column)}${row + 1}`;
}

export function parseAddress(address: string): { row: number; column: number } | null {
  const match = /^\$?([A-Z]{1,3})\$?([1-9]\d*)$/i.exec(address.trim());
  if (!match) return null;
  let column = 0;
  for (const char of match[1].toUpperCase()) column = column * 26 + char.charCodeAt(0) - 64;
  const row = Number(match[2]);
  if (column > 18278 || row > 99999) return null;
  return { row: row - 1, column: column - 1 };
}

export function parseRange(range: string): { start: { row: number; column: number }; end: { row: number; column: number } } | null {
  const [startText, endText] = range.replaceAll('$', '').toUpperCase().split(':');
  const start = parseAddress(startText || '');
  const end = parseAddress(endText || '');
  if (!start || !end) return null;
  const top = Math.min(start.row, end.row);
  const bottom = Math.max(start.row, end.row);
  const left = Math.min(start.column, end.column);
  const right = Math.max(start.column, end.column);
  if ((bottom - top + 1) * (right - left + 1) > 10000) return null;
  return { start: { row: top, column: left }, end: { row: bottom, column: right } };
}

type FormulaValue = string | number | FormulaValue[];
const numeric = (value: FormulaValue): number => {
  if (Array.isArray(value)) return numeric(value[0] ?? 0);
  if (typeof value === 'number') return value;
  if (!value.trim()) return 0;
  const normalized = value.includes(',') && value.includes('.')
    ? value.replaceAll('.', '').replace(',', '.')
    : value.replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
};

/** Evaluates a small, safe spreadsheet formula language; no JavaScript eval is used. */
export function evaluateCell(sheet: SpreadsheetTab, address: string, trail = new Set<string>()): FormulaValue {
  const cell = sheet.cells[address.toUpperCase()];
  if (!cell) return '';
  if (!cell.value.startsWith('=')) return cell.value;
  const key = address.toUpperCase();
  if (trail.has(key)) return '#CIRC!';
  const nextTrail = new Set(trail);
  nextTrail.add(key);
  const source = cell.value.slice(1);
  const tokens = source.match(/\s*(?:\$?[A-Z]{1,3}\$?[1-9]\d*|(?:\d+(?:\.\d*)?|\.\d+)|"(?:[^"]|"")*"|[A-ZÀ-ÿ_.]+|>=|<=|<>|[()+\-*/^,:;%&=<>]|.)/gi) ?? [];
  const clean = tokens.map((token) => token.trim()).filter(Boolean);
  let cursor = 0;
  const current = () => clean[cursor] ?? '';
  const consume = () => clean[cursor++] ?? '';
  const readCell = (ref: string): FormulaValue => evaluateCell(sheet, ref.replaceAll('$', '').toUpperCase(), nextTrail);
  const readRange = (range: string): FormulaValue[] => {
    const parsed = parseRange(range);
    if (!parsed) return ['#REF!'];
    const values: FormulaValue[] = [];
    for (let row = parsed.start.row; row <= parsed.end.row; row++)
      for (let column = parsed.start.column; column <= parsed.end.column; column++)
        values.push(readCell(addressOf(row, column)));
    return values;
  };
  const parseExpression = (): FormulaValue => {
    let value = parseConcat();
    while (['=', '<>', '<', '>', '<=', '>='].includes(current())) {
      const operator = consume(), right = parseConcat();
      const leftNumber = numeric(value), rightNumber = numeric(right);
      const a = Number.isFinite(leftNumber) && Number.isFinite(rightNumber) ? leftNumber : String(value).toLowerCase();
      const b = Number.isFinite(leftNumber) && Number.isFinite(rightNumber) ? rightNumber : String(right).toLowerCase();
      value = Number(operator === '=' ? a === b : operator === '<>' ? a !== b : operator === '<' ? a < b : operator === '>' ? a > b : operator === '<=' ? a <= b : a >= b);
    }
    return value;
  };
  const parseConcat = (): FormulaValue => {
    let value = parseAddition();
    while (current() === '&') { consume(); value = String(value) + String(parseAddition()); }
    return value;
  };
  const parseAddition = (): FormulaValue => {
    let value = parseTerm();
    while (current() === '+' || current() === '-') {
      const operator = consume();
      const right = parseTerm();
      const leftNumber = numeric(value);
      const rightNumber = numeric(right);
      value = Number.isNaN(leftNumber) || Number.isNaN(rightNumber) ? '#VALOR!' : operator === '+' ? leftNumber + rightNumber : leftNumber - rightNumber;
    }
    return value;
  };
  const parseTerm = (): FormulaValue => {
    let value = parsePower();
    while (current() === '*' || current() === '/') {
      const operator = consume();
      const right = parsePower();
      const leftNumber = numeric(value);
      const rightNumber = numeric(right);
      value = Number.isNaN(leftNumber) || Number.isNaN(rightNumber)
        ? '#VALOR!'
        : operator === '/' && rightNumber === 0 ? '#DIV/0!' : operator === '*' ? leftNumber * rightNumber : leftNumber / rightNumber;
    }
    return value;
  };
  const parsePower = (): FormulaValue => {
    let value = parseUnary();
    if (current() === '^') {
      consume();
      const result = Math.pow(numeric(value), numeric(parsePower()));
      value = Number.isFinite(result) ? result : '#VALOR!';
    }
    return value;
  };
  const parseUnary = (): FormulaValue => {
    if (current() === '+') { consume(); return numeric(parseUnary()); }
    if (current() === '-') { consume(); return -numeric(parseUnary()); }
    let value = parseAtom();
    while (current() === '%') { consume(); value = numeric(value) / 100; }
    return value;
  };
  const parseAtom = (): FormulaValue => {
    const token = consume();
    if (!token) return '#ERRO!';
    if (token === '(') {
      const value = parseExpression();
      if (current() === ')') consume();
      return value;
    }
    if (/^"/.test(token)) return token.slice(1, -1).replaceAll('""', '"');
    if (['TRUE', 'VERDADEIRO'].includes(token.toUpperCase())) return 1;
    if (['FALSE', 'FALSO'].includes(token.toUpperCase())) return 0;
    if (/^(?:\d|\.)/.test(token)) return Number(token);
    if (/^\$?[A-Z]{1,3}\$?[1-9]\d*$/i.test(token)) {
      if (current() === ':') {
        consume();
        const end = consume();
        return readRange(`${token}:${end}`);
      }
      return readCell(token);
    }
    if (/^[A-ZÀ-ÿ_.]+$/i.test(token) && current() === '(') {
      consume();
      const args: FormulaValue[] = [];
      if (current() !== ')') {
        do {
          args.push(parseExpression());
          if (current() !== ',' && current() !== ';') break;
          consume();
        } while (current());
      }
      if (current() === ')') consume();
      const name = token.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      if (['IF', 'SE'].includes(name)) return numeric(args[0] ?? 0) ? args[1] ?? 0 : args[2] ?? 0;
      if (['IFERROR', 'SEERRO'].includes(name)) return String(args[0]).startsWith('#') ? args[1] ?? '' : args[0] ?? '';
      if (['ABS'].includes(name)) return Math.abs(numeric(args[0] ?? 0));
      if (['ROUND', 'ARRED'].includes(name)) {
        const power = 10 ** numeric(args[1] ?? 0), value = numeric(args[0] ?? 0);
        return Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * power) / power;
      }
      const values: Array<string | number> = [];
      const pending = [...args];
      while (pending.length) {
        const value = pending.pop()!;
        if (Array.isArray(value)) pending.push(...value);
        else values.push(value);
      }
      const numbers = values.map(numeric).filter(Number.isFinite);
      if (name === 'SUM' || name === 'SOMA') return numbers.reduce((sum, item) => sum + item, 0);
      if (name === 'AVERAGE' || name === 'AVERAGEA' || name === 'MEDIA') return numbers.length ? numbers.reduce((sum, item) => sum + item, 0) / numbers.length : '#DIV/0!';
      if (name === 'MIN') return numbers.length ? Math.min(...numbers) : 0;
      if (name === 'MAX') return numbers.length ? Math.max(...numbers) : 0;
      if (name === 'COUNT' || name === 'CONT.NUM') return numbers.length;
      if (name === 'COUNTA' || name === 'CONT.VALORES') return values.filter((item) => item !== '').length;
      return '#NOME?';
    }
    return '#NOME?';
  };
  try {
    const result = parseExpression();
    return cursor < clean.length ? '#ERRO!' : result;
  } catch {
    return '#ERRO!';
  }
}

export function displayCell(sheet: SpreadsheetTab, address: string, cell?: SpreadsheetCell): string {
  const rawValue = evaluateCell(sheet, address);
  const value = typeof rawValue === 'string' && cell?.format && cell.format !== 'text' && rawValue.trim()
    ? (() => {
        const normalized = rawValue.includes(',') && rawValue.includes('.') ? rawValue.replaceAll('.', '').replace(',', '.') : rawValue.replace(',', '.');
        const number = Number(normalized);
        return Number.isFinite(number) ? number : rawValue;
      })()
    : rawValue;
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value);
  const format = cell?.format ?? 'number';
  if (format === 'percent') return new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 }).format(value);
  if (format === 'currency') return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  if (format === 'date') {
    if (value === 60) return '29/02/1900';
    const date = new Date(Date.UTC(1899, 11, 31) + (value >= 60 ? value - 1 : value) * 86400000);
    return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(date);
  }
  if (format === 'number') return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 10 }).format(value);
  return String(value);
}

export function parseCsv(text: string): string[][] {
  text = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((item) => item !== '') || i < text.length - 1) rows.push(row);
      row = [];
    } else field += char;
    if (rows.length > 10000 || row.length > 500 || field.length > 10000) throw new Error('Este arquivo tem mais dados do que a planilha pode importar.');
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  if (rows.length * Math.max(1, ...rows.map((item) => item.length)) > 50000) throw new Error('A planilha pode importar até 50.000 células por aba.');
  return rows;
}

export async function parseSpreadsheetFile(file: File): Promise<SpreadsheetData> {
  if (file.size > 25 * 1024 * 1024) throw new Error('A planilha deve ter até 25 MB.');
  const lowerName = file.name.toLocaleLowerCase('pt-BR');
  if (lowerName.endsWith('.csv') || file.type === 'text/csv') {
    const rows = parseCsv(await file.text());
    const cells: Record<string, SpreadsheetCell> = {};
    rows.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
      if (value !== '') cells[addressOf(rowIndex, columnIndex)] = { value };
    }));
    const id = makeId();
    return { version: 1, activeSheetId: id, sheets: [{ id, name: file.name.replace(/\.csv$/i, '').slice(0, 40) || 'Importado', cells, charts: [] }] };
  }
  if (!lowerName.endsWith('.xlsx')) throw new Error('Escolha um arquivo .xlsx ou .csv.');
  const archiveBytes = new Uint8Array(await file.arrayBuffer());
  checkZipLimits(archiveBytes);
  const archive = unzipSync(archiveBytes);
  const getText = (path: string) => archive[path] ? strFromU8(archive[path]) : '';
  const parseXml = (path: string) => {
    const xml = getText(path);
    if (!xml) return null;
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('O arquivo Excel contém uma planilha inválida.');
    return doc;
  };
  const workbook = parseXml('xl/workbook.xml');
  const relationships = parseXml('xl/_rels/workbook.xml.rels');
  if (!workbook || !relationships) throw new Error('Este arquivo não parece ser uma pasta de trabalho Excel válida.');
  const targets = new Map<string, string>();
  for (const relation of Array.from(relationships.getElementsByTagNameNS('*', 'Relationship'))) {
    const id = relation.getAttribute('Id');
    const target = relation.getAttribute('Target');
    if (id && target && !relation.getAttribute('TargetMode')) targets.set(id, resolveZipPath('xl/workbook.xml', target));
  }
  const shared = parseXml('xl/sharedStrings.xml');
  const sharedStrings = shared ? Array.from(shared.getElementsByTagNameNS('*', 'si')).map((item) => item.textContent ?? '') : [];
  const styleXml = parseXml('xl/styles.xml');
  const numberFormats = new Map<number, string>();
  for (const item of Array.from(styleXml?.getElementsByTagNameNS('*', 'numFmt') ?? [])) {
    const id = Number(item.getAttribute('numFmtId'));
    if (Number.isFinite(id)) numberFormats.set(id, item.getAttribute('formatCode') ?? '');
  }
  const cellXfs = styleXml?.getElementsByTagNameNS('*', 'cellXfs')[0];
  const styleDefinitions = cellXfs ? Array.from(cellXfs.getElementsByTagNameNS('*', 'xf')).map((item) => ({ font: Number(item.getAttribute('fontId') ?? 0), fill: Number(item.getAttribute('fillId') ?? 0), format: Number(item.getAttribute('numFmtId') ?? 0), align: item.getElementsByTagNameNS('*', 'alignment')[0]?.getAttribute('horizontal') })) : [];
  const fonts = styleXml ? Array.from(styleXml.getElementsByTagNameNS('*', 'font')).map((item) => ({
    bold: item.getElementsByTagNameNS('*', 'b').length > 0,
    color: item.getElementsByTagNameNS('*', 'color')[0]?.getAttribute('rgb')?.slice(-6),
    size: Number(item.getElementsByTagNameNS('*', 'sz')[0]?.getAttribute('val') ?? 11),
  })) : [];
  const fills = styleXml ? Array.from(styleXml.getElementsByTagNameNS('*', 'fill')).map((item) => item.getElementsByTagNameNS('*', 'fgColor')[0]?.getAttribute('rgb')?.slice(-6)) : [];
  const formatForStyle = (styleId: number): SpreadsheetFormat | undefined => {
    const style = styleDefinitions[styleId];
    if (!style) return undefined;
    if ([9, 10].includes(style.format)) return 'percent';
    if ([14, 15, 16, 17, 22].includes(style.format)) return 'date';
    if ([4, 37, 38, 39, 40].includes(style.format)) return 'number';
    if (style.format === 164 || /(?:R\$|\$|€|£)/i.test(numberFormats.get(style.format) ?? '')) return 'currency';
    const code = numberFormats.get(style.format) ?? '';
    if (code.includes('%')) return 'percent';
    if (/[ymd]/i.test(code)) return 'date';
    return undefined;
  };
  const sheetNodes = Array.from(workbook.getElementsByTagNameNS('*', 'sheet'));
  if (!sheetNodes.length || sheetNodes.length > 20) throw new Error('O arquivo Excel precisa ter entre 1 e 20 abas.');
  const sheets: SpreadsheetTab[] = sheetNodes.map((node, index) => {
    const relId = node.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || node.getAttribute('r:id');
    const path = relId ? targets.get(relId) : undefined;
    if (!path) throw new Error('Não foi possível localizar uma das abas do Excel.');
    const xml = parseXml(path);
    if (!xml) throw new Error('Uma das abas do Excel está vazia ou inválida.');
    const cells: Record<string, SpreadsheetCell> = {};
    for (const node of Array.from(xml.getElementsByTagNameNS('*', 'c'))) {
      const address = (node.getAttribute('r') ?? '').toUpperCase();
      if (!parseAddress(address)) continue;
      const type = node.getAttribute('t');
      const value = node.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
      const formula = node.getElementsByTagNameNS('*', 'f')[0]?.textContent;
      const inline = node.getElementsByTagNameNS('*', 'is')[0]?.textContent;
      const content = formula != null ? `=${formula}` : type === 's' ? sharedStrings[Number(value)] ?? '' : type === 'inlineStr' ? inline ?? '' : value;
      const style = styleDefinitions[Number(node.getAttribute('s') ?? 0)];
      const fontColor = style ? fonts[style.font]?.color : undefined;
      const fillColor = style ? fills[style.fill] : undefined;
      const cell: SpreadsheetCell = {
        value: content,
        ...(formatForStyle(Number(node.getAttribute('s') ?? 0)) ? { format: formatForStyle(Number(node.getAttribute('s') ?? 0)) } : {}),
        ...(style && fonts[style.font]?.bold ? { bold: true } : {}),
        ...(fontColor && /^[0-9a-f]{6}$/i.test(fontColor) ? { color: `#${fontColor}` } : {}),
        ...(fillColor && /^[0-9a-f]{6}$/i.test(fillColor) ? { background: `#${fillColor}` } : {}),
        ...(style && fonts[style.font]?.size !== 11 ? { fontSize: Math.max(8, Math.min(48, (fonts[style.font]?.size ?? 11) / .75)) } : {}),
        ...(style?.align && ['left', 'center', 'right'].includes(style.align) ? { align: style.align as SpreadsheetCell['align'] } : {}),
      };
      if (content !== '' || cell.bold || cell.color || cell.background || cell.format) cells[address] = cell;
      if (Object.keys(cells).length > 50000) throw new Error('Cada aba pode conter até 50.000 células.');
    }
    const columnWidths: Record<string, number> = {};
    for (const col of Array.from(xml.getElementsByTagNameNS('*', 'col'))) {
      const first = Number(col.getAttribute('min')), last = Number(col.getAttribute('max')), width = Number(col.getAttribute('width'));
      if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first || !col.hasAttribute('width') || !Number.isFinite(width) || width <= 0) continue;
      const pixels = clampColumnWidth(width * 7);
      for (let index = first - 1; index < Math.min(last, 702); index++) {
        if (pixels !== 124) columnWidths[index] = pixels;
        else delete columnWidths[index];
      }
    }
    const drawing = importSpreadsheetDrawing(path, xml, archive, parseXml, columnWidths);
    return { id: makeId(), name: (node.getAttribute('name') || `Planilha ${index + 1}`).slice(0, 40), cells, ...drawing, ...(Object.keys(columnWidths).length ? {columnWidths} : {}),
      merges: Array.from(xml.getElementsByTagNameNS('*', 'mergeCell')).map((item) => item.getAttribute('ref') ?? '').filter((ref) => !!parseRange(ref)).slice(0, 100),
      freezeTopRow: Number(xml.getElementsByTagNameNS('*', 'pane')[0]?.getAttribute('ySplit')) === 1 };
  });
  return { version: 1, activeSheetId: sheets[0].id, sheets };
}

function importSpreadsheetDrawing(sheetPath: string, sheetXml: Document, archive: Record<string, Uint8Array>, parseXml: (path: string) => Document | null, columnWidths?: SpreadsheetTab['columnWidths']) {
  const drawingSheet: SpreadsheetTab = {id: '', name: '', cells: {}, columnWidths};
  const relationsFor = (path: string) => {
    const slash = path.lastIndexOf('/');
    const xml = parseXml(`${path.slice(0, slash)}/_rels/${path.slice(slash + 1)}.rels`);
    return new Map(Array.from(xml?.getElementsByTagNameNS('*', 'Relationship') ?? []).filter((relation) => !relation.getAttribute('TargetMode')).map((relation) => [relation.getAttribute('Id'), resolveZipPath(path, relation.getAttribute('Target') ?? '')]));
  };
  const namespace = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const drawingId = sheetXml.getElementsByTagNameNS('*', 'drawing')[0]?.getAttributeNS(namespace, 'id');
  const drawingPath = drawingId ? relationsFor(sheetPath).get(drawingId) : null;
  const drawing = drawingPath ? parseXml(drawingPath) : null;
  const charts: SpreadsheetChart[] = [], images: SpreadsheetImage[] = [];
  if (!drawing || !drawingPath) return { charts, images };
  const relations = relationsFor(drawingPath);
  for (const anchor of Array.from(drawing.documentElement.children)) {
    const from = anchor.getElementsByTagNameNS('*', 'from')[0];
    if (!from) continue;
    const marker = (name: string) => Number(from.getElementsByTagNameNS('*', name)[0]?.textContent ?? 0);
    const x = Math.max(48, Math.min(100000, 48 + columnOffset(drawingSheet, Math.max(0, Math.min(16383, marker('col')))) + marker('colOff') / 9525));
    const y = Math.max(34, Math.min(100000, 34 + marker('row') * 37 + marker('rowOff') / 9525));
    const ext = anchor.getElementsByTagNameNS('*', 'ext')[0];
    const width = Number(ext?.getAttribute('cx') ?? 0) / 9525;
    const height = Number(ext?.getAttribute('cy') ?? 0) / 9525;
    const blip = anchor.getElementsByTagNameNS('*', 'blip')[0];
    const imagePath = blip ? relations.get(blip.getAttributeNS(namespace, 'embed')) : null;
    const bytes = imagePath ? archive[imagePath] : null;
    if (bytes && bytes.length <= 2200000 && images.length < 30 && /\.(png|jpe?g)$/i.test(imagePath!)) {
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      const name = anchor.getElementsByTagNameNS('*', 'cNvPr')[0]?.getAttribute('name') ?? 'Imagem importada';
      images.push({ id: makeId(), name: name.slice(0, 200), src: `data:image/${/\.png$/i.test(imagePath!) ? 'png' : 'jpeg'};base64,${btoa(binary)}`, x, y, width: Math.max(20, Math.min(3000, width || 240)), height: Math.max(20, Math.min(3000, height || 160)) });
    }
    const chartId = anchor.getElementsByTagNameNS('*', 'chart')[0]?.getAttributeNS(namespace, 'id');
    const chartPath = chartId ? relations.get(chartId) : null;
    const chartXml = chartPath ? parseXml(chartPath) : null;
    if (!chartXml || charts.length >= 50) continue;
    const chartType = chartXml.getElementsByTagNameNS('*', 'barChart').length ? 'bar' : chartXml.getElementsByTagNameNS('*', 'lineChart').length ? 'line' : chartXml.getElementsByTagNameNS('*', 'doughnutChart').length || chartXml.getElementsByTagNameNS('*', 'pieChart').length ? 'pie' : null;
    if (!chartType) continue;
    const series = Array.from(chartXml.getElementsByTagNameNS('*', 'ser'));
    const refs = series.flatMap((item) => Array.from(item.getElementsByTagNameNS('*', 'f')).map((ref) => ref.textContent?.split('!').pop() ?? '').map((ref) => parseRange(ref) ?? (parseAddress(ref) ? { start: parseAddress(ref)!, end: parseAddress(ref)! } : null)).filter((ref): ref is NonNullable<typeof ref> => !!ref));
    if (!refs.length) continue;
    const startRow = Math.min(...refs.map((ref) => ref.start.row)), startColumn = Math.min(...refs.map((ref) => ref.start.column));
    const endRow = Math.max(...refs.map((ref) => ref.end.row)), endColumn = Math.max(...refs.map((ref) => ref.end.column));
    const range = `${addressOf(startRow, startColumn)}:${addressOf(endRow, endColumn)}`;
    if (!parseRange(range)) continue;
    const title = Array.from(chartXml.getElementsByTagNameNS('*', 'title')[0]?.getElementsByTagNameNS('*', 't') ?? []).map((item) => item.textContent).join('') || 'Gráfico importado';
    const color = series[0]?.getElementsByTagNameNS('*', 'srgbClr')[0]?.getAttribute('val')?.toLowerCase();
    const palette = (Object.keys(chartPalettes) as Array<keyof typeof chartPalettes>).find((key) => chartPalettes[key][0].slice(1).toLowerCase() === color) ?? 'blue';
    charts.push({ id: makeId(), title: title.slice(0, 100), type: chartType, range, x, y, width: Math.max(300, Math.min(1200, width || 480)), height: Math.max(260, Math.min(900, height || 330)), palette,
      headerRow: !!series[0]?.getElementsByTagNameNS('*', 'tx')[0]?.getElementsByTagNameNS('*', 'strRef').length,
      showLegend: !!chartXml.getElementsByTagNameNS('*', 'legend').length,
      showValues: Array.from(chartXml.getElementsByTagNameNS('*', 'showVal')).some((value) => value.getAttribute('val') === '1') });
  }
  return { charts, images };
}

function resolveZipPath(base: string, target: string): string {
  const parts = (target.startsWith('/') ? target.slice(1) : `${base.slice(0, base.lastIndexOf('/') + 1)}${target}`).split('/');
  const result: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') result.pop(); else result.push(part);
  }
  return result.join('/');
}

function checkZipLimits(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const earliest = Math.max(0, bytes.length - 22 - 65535);
  let endRecord = -1;
  for (let offset = bytes.length - 22; offset >= earliest; offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) { endRecord = offset; break; }
  }
  if (endRecord < 0) throw new Error('O arquivo Excel está corrompido ou não é um arquivo .xlsx.');
  const entries = view.getUint16(endRecord + 10, true);
  let cursor = view.getUint32(endRecord + 16, true);
  if (entries > 10000 || cursor >= bytes.length) throw new Error('O arquivo Excel tem estrutura inválida ou muitas partes.');
  let expandedSize = 0;
  for (let index = 0; index < entries; index++) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) throw new Error('O arquivo Excel contém uma estrutura ZIP inválida.');
    const partSize = view.getUint32(cursor + 24, true);
    const nameSize = view.getUint16(cursor + 28, true);
    const extraSize = view.getUint16(cursor + 30, true);
    const commentSize = view.getUint16(cursor + 32, true);
    if (partSize === 0xffffffff) throw new Error('Arquivos Excel Zip64 grandes não são suportados.');
    expandedSize += partSize;
    if (expandedSize > 100 * 1024 * 1024) throw new Error('O arquivo Excel descompactado excede o limite seguro de 100 MB.');
    cursor += 46 + nameSize + extraSize + commentSize;
  }
}

const xmlEscape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

export function parseSpreadsheetNumber(value: string): number | null {
  let normalized = value.trim();
  if (!normalized || /^[+-]?0\d+/.test(normalized)) return null;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.lastIndexOf(',') > normalized.lastIndexOf('.')
      ? normalized.replaceAll('.', '').replace(',', '.')
      : normalized.replaceAll(',', '');
  } else if (normalized.includes(',')) normalized = normalized.replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

const parseExportNumber = parseSpreadsheetNumber;

export const chartPalettes = {
  blue: ['#3974cf', '#20a394', '#8c6cce', '#e6a446', '#dc7188', '#5b9fbc', '#a49a61', '#797db9'],
  teal: ['#168a80', '#57b6a2', '#347da4', '#a3bb64', '#a98dbb', '#d19d61', '#6d8d9b', '#cf7e8c'],
  warm: ['#d37a4b', '#e5b452', '#b4657f', '#527e86', '#999c5d', '#8474a8', '#78a598', '#a88266'],
};

export function spreadsheetChartData(sheet: SpreadsheetTab, chart: SpreadsheetChart) {
  const range = parseRange(chart.range);
  if (!range || range.end.column <= range.start.column) return null;
  const hasHeader = chart.headerRow !== false;
  const firstRow = range.start.row + (hasHeader ? 1 : 0);
  if (firstRow > range.end.row) return null;
  let lastRow = range.end.row;
  // Trim unused trailing rows; retain internal gaps and real zeros.
  while (lastRow >= firstRow && Array.from({ length: range.end.column - range.start.column + 1 }, (_, offset) =>
    sheet.cells[addressOf(lastRow, range.start.column + offset)]?.value.trim() ?? '',
  ).every((value) => !value)) lastRow--;
  const rowCount = Math.max(0, lastRow - firstRow + 1);
  const categories = Array.from({ length: rowCount }, (_, offset) => {
    const address = addressOf(firstRow + offset, range.start.column);
    return displayCell(sheet, address, sheet.cells[address]) || `Linha ${firstRow + offset + 1}`;
  });
  const series = Array.from({ length: range.end.column - range.start.column }, (_, offset) => {
    const column = range.start.column + offset + 1;
    const headerAddress = addressOf(range.start.row, column);
    const values = Array.from({ length: rowCount }, (_, rowOffset) => {
      const value = evaluateCell(sheet, addressOf(firstRow + rowOffset, column));
      return typeof value === 'number' ? (Number.isFinite(value) ? value : null) : typeof value === 'string' ? parseSpreadsheetNumber(value) : null;
    });
    const firstNumeric = values.findIndex((value) => value != null);
    const format = sheet.cells[addressOf(firstRow + Math.max(0, firstNumeric), column)]?.format;
    return { column, name: hasHeader ? displayCell(sheet, headerAddress, sheet.cells[headerAddress]) || columnName(column) : columnName(column), values, format };
  }).filter((series) => series.values.some((value) => value != null));
  return { range, firstRow, lastRow, categories, series, hasData: series.length > 0 };
}

export function formatChartNumber(value: number, format?: SpreadsheetCell['format'], compact = false) {
  return new Intl.NumberFormat('pt-BR', {
    ...(format === 'currency' ? { style: 'currency', currency: 'BRL' } : format === 'percent' ? { style: 'percent' } : {}),
    ...(compact && Math.abs(value) >= 1000 && format !== 'percent' ? { notation: 'compact' } : {}),
    maximumFractionDigits: 2,
  }).format(value);
}

export function chartValueScale(values: Array<number | null>) {
  let min = 0, max = 0;
  for (const value of values) if (value != null) { min = Math.min(min, value); max = Math.max(max, value); }
  if (min === max) max = min + 1;
  const rough = (max - min) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const unit = rough / magnitude;
  const step = (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * magnitude;
  const bottom = Math.floor(min / step) * step;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, index) => Number((bottom + index * step).toPrecision(12)));
  return { min: bottom, max: top, step, ticks };
}

function excelFormula(formula: string): string {
  const functions: Record<string, string> = {
    SOMA: 'SUM', MEDIA: 'AVERAGE', AVERAGEA: 'AVERAGEA',
    'CONT.NUM': 'COUNT', 'CONT.VALORES': 'COUNTA',
    SE: 'IF', SEERRO: 'IFERROR', ARRED: 'ROUND', VERDADEIRO: 'TRUE', FALSO: 'FALSE',
  };
  let result = '';
  let quoted = false;
  for (let index = 0; index < formula.length;) {
    const char = formula[index];
    if (char === '"') {
      result += char;
      if (quoted && formula[index + 1] === '"') { result += '"'; index += 2; continue; }
      quoted = !quoted;
      index++;
      continue;
    }
    if (!quoted && char === ';') { result += ','; index++; continue; }
    if (!quoted && /[A-ZÀ-ÿ_.]/i.test(char)) {
      let end = index + 1;
      while (end < formula.length && /[A-ZÀ-ÿ_.]/i.test(formula[end])) end++;
      const token = formula.slice(index, end);
      let next = end;
      while (/\s/.test(formula[next] ?? '')) next++;
      const normalized = token.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      result += formula[next] === '(' || ['VERDADEIRO', 'FALSO'].includes(normalized) ? functions[normalized] ?? token : token;
      index = end;
      continue;
    }
    result += char;
    index++;
  }
  return result;
}

function chartRangeFormula(sheetName: string, column: number, firstRow: number, lastRow: number) {
  const escapedSheet = `'${sheetName.replaceAll("'", "''")}'`;
  const columnRef = `$${columnName(column)}$`;
  return `${escapedSheet}!${columnRef}${firstRow + 1}:${columnRef}${lastRow + 1}`;
}

function chartReferenceCache(sheet: SpreadsheetTab, column: number, firstRow: number, lastRow: number, kind: 'string' | 'number') {
  const points: string[] = [];
  for (let row = firstRow; row <= lastRow; row++) {
    const address = addressOf(row, column);
    if (kind === 'string') {
      const value = displayCell(sheet, address, sheet.cells[address]);
      points.push(`<c:pt idx="${row - firstRow}"><c:v>${xmlEscape(value)}</c:v></c:pt>`);
    } else {
      const evaluated = evaluateCell(sheet, address);
      const number = typeof evaluated === 'number' ? evaluated : parseExportNumber(String(evaluated));
      if (number != null) points.push(`<c:pt idx="${row - firstRow}"><c:v>${number}</c:v></c:pt>`);
    }
  }
  const count = lastRow - firstRow + 1;
  return kind === 'string'
    ? `<c:strCache><c:ptCount val="${count}"/>${points.join('')}</c:strCache>`
    : `<c:numCache><c:formatCode>${xmlEscape(chartNumberFormat(sheet.cells[addressOf(firstRow, column)]?.format))}</c:formatCode><c:ptCount val="${count}"/>${points.join('')}</c:numCache>`;
}

function chartNumberFormat(format?: SpreadsheetCell['format']) {
  return format === 'currency' ? '"R$" #,##0.00' : format === 'percent' ? '0.##%' : '#,##0.##';
}

function chartTextProperties(size = 800, color = '69778D') {
  return `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${size}" b="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Arial"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>`;
}

function chartManualLayout(x: number, y: number, width: number, height: number, inner = false) {
  return `<c:layout><c:manualLayout>${inner ? '<c:layoutTarget val="inner"/>' : ''}<c:xMode val="edge"/><c:yMode val="edge"/><c:wMode val="factor"/><c:hMode val="factor"/><c:x val="${x}"/><c:y val="${y}"/><c:w val="${width}"/><c:h val="${height}"/></c:manualLayout></c:layout>`;
}

function spreadsheetChartXml(chart: SpreadsheetChart, sheet: SpreadsheetTab, sheetName: string, chartIndex: number): string {
  const data = spreadsheetChartData(sheet, chart);
  if (!data) throw new Error(`O intervalo do gráfico “${chart.title}” é inválido.`);
  const { range, firstRow } = data;
  const lastRow = Math.max(firstRow, data.lastRow);
  const categoryColumn = range.start.column;
  const categoryFormula = chartRangeFormula(sheetName, categoryColumn, firstRow, lastRow);
  const axisCategory = 48650112 + chartIndex * 2;
  const axisValue = axisCategory + 1;
  const categories = `<c:cat><c:strRef><c:f>${xmlEscape(categoryFormula)}</c:f>${chartReferenceCache(sheet, categoryColumn, firstRow, lastRow, 'string')}</c:strRef></c:cat>`;
  const colors = chartPalettes[chart.palette ?? 'blue'].map((color) => color.slice(1).toUpperCase());
  const seriesXml = (series: typeof data.series[number], index: number) => {
    const titleFormula = chartRangeFormula(sheetName, series.column, range.start.row, range.start.row);
    const seriesTitle = chart.headerRow === false ? `<c:v>${xmlEscape(series.name)}</c:v>` : `<c:strRef><c:f>${xmlEscape(titleFormula)}</c:f>${chartReferenceCache(sheet, series.column, range.start.row, range.start.row, 'string')}</c:strRef>`;
    const header = `<c:idx val="${index}"/><c:order val="${index}"/><c:tx>${seriesTitle}</c:tx>`;
    const values = `<c:val><c:numRef><c:f>${xmlEscape(chartRangeFormula(sheetName, series.column, firstRow, lastRow))}</c:f>${chartReferenceCache(sheet, series.column, firstRow, lastRow, 'number')}</c:numRef></c:val>`;
    const color = colors[index % colors.length];
    if (chart.type === 'pie') {
      const points = Array.from({ length: lastRow - firstRow + 1 }, (_, point) => `<c:dPt><c:idx val="${point}"/><c:spPr><a:solidFill><a:srgbClr val="${colors[point % colors.length]}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr></c:dPt>`).join('');
      return `<c:ser>${header}${points}${categories}${values}</c:ser>`;
    }
    const shape = chart.type === 'line' ? `<c:spPr><a:ln w="28575"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:ln></c:spPr>` : `<c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr>`;
    return `<c:ser>${header}${shape}${chart.type === 'line' ? '<c:marker><c:symbol val="circle"/><c:size val="5"/></c:marker>' : ''}${categories}${values}${chart.type === 'line' ? '<c:smooth val="0"/>' : ''}</c:ser>`;
  };
  const allSeries = (chart.type === 'pie' ? data.series.slice(0, 1) : data.series).map(seriesXml).join('');
  const labels = chart.showValues && data.categories.length * data.series.length <= 24 && chart.type !== 'pie' ? '<c:dLbls><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/></c:dLbls>' : '';
  const title = `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr algn="l"><a:defRPr/></a:pPr><a:r><a:rPr lang="pt-BR" sz="1125" b="1"><a:solidFill><a:srgbClr val="25354B"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>${xmlEscape(chart.title || 'Gráfico')}</a:t></a:r><a:endParaRPr lang="pt-BR"/></a:p></c:rich></c:tx>${chartManualLayout(.04, .04, .9, .1)}<c:overlay val="1"/></c:title>`;
  // Use the same bounds and tick spacing as the editor instead of Excel's automatic scale.
  const scale = chartValueScale(data.series.flatMap((series) => series.values));
  const noTicks = '<c:majorTickMark val="none"/><c:minorTickMark val="none"/>';
  const axisLine = '<c:spPr><a:ln><a:noFill/></a:ln></c:spPr>';
  const gridLines = '<c:majorGridlines><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="EDF1F6"/></a:solidFill><a:prstDash val="dash"/></a:ln></c:spPr></c:majorGridlines>';
  const axes = `<c:catAx><c:axId val="${axisCategory}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/>${noTicks}<c:tickLblPos val="low"/>${axisLine}${chartTextProperties()}<c:crossAx val="${axisValue}"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx><c:valAx><c:axId val="${axisValue}"/><c:scaling><c:orientation val="minMax"/><c:max val="${scale.max}"/><c:min val="${scale.min}"/></c:scaling><c:delete val="0"/><c:axPos val="l"/>${gridLines}<c:numFmt formatCode="${xmlEscape(chartNumberFormat(data.series[0]?.format))}" sourceLinked="0"/>${noTicks}<c:tickLblPos val="nextTo"/>${axisLine}${chartTextProperties()}<c:crossAx val="${axisCategory}"/><c:crosses val="autoZero"/><c:crossBetween val="between"/><c:majorUnit val="${scale.step}"/></c:valAx>`;
  let plot: string;
  if (chart.type === 'pie') {
    if (data.series[0]?.values.some((value) => value != null && value < 0)) throw new Error(`O gráfico de rosca “${chart.title}” contém valores negativos. Troque o tipo para colunas ou linhas.`);
    plot = `<c:doughnutChart><c:varyColors val="1"/>${allSeries}<c:firstSliceAng val="270"/><c:holeSize val="64"/></c:doughnutChart>`;
  } else if (chart.type === 'line') {
    plot = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${allSeries}${labels}<c:marker val="1"/><c:smooth val="0"/><c:axId val="${axisCategory}"/><c:axId val="${axisValue}"/></c:lineChart>`;
  } else {
    plot = `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${allSeries}${labels}<c:gapWidth val="90"/><c:overlap val="0"/><c:axId val="${axisCategory}"/><c:axId val="${axisValue}"/></c:barChart>`;
  }
  const axisBlock = chart.type === 'pie' ? '' : axes;
  const legend = chart.showLegend === false ? '' : `<c:legend><c:legendPos val="t"/>${chartManualLayout(.15, .17, .8, .08)}<c:overlay val="1"/>${chartTextProperties()}</c:legend>`;
  const plotLayout = chart.type === 'pie' ? chartManualLayout(.1, .29, .8, .61, true) : chartManualLayout(.19, .3, .77, .57, true);
  const whiteBackground = '<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr>';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:date1904 val="0"/><c:lang val="pt-BR"/><c:roundedCorners val="0"/><c:chart>${title}<c:plotArea>${plotLayout}${plot}${axisBlock}${whiteBackground}</c:plotArea>${legend}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>${whiteBackground}${chartTextProperties()}</c:chartSpace>`;
}

function drawingColumnMarker(sheet: SpreadsheetTab, pixels: number) {
  let column = 0, offset = Math.max(0, pixels);
  while (column < 16383 && offset >= columnWidth(sheet, column)) {
    offset -= columnWidth(sheet, column);
    column++;
  }
  return { column, offset };
}
function chartAnchor(chart: SpreadsheetChart, chartId: number, sheet: SpreadsheetTab): string {
  const x = Math.max(48, chart.x ?? 160) - 48;
  const y = Math.max(34, chart.y ?? 85) - 34;
  const excelRowHeight = 37;
  const marker = (px: number, py: number) => {
    const {column: col, offset} = drawingColumnMarker(sheet, px);
    const row = Math.floor(py / excelRowHeight);
    return `<xdr:col>${col}</xdr:col><xdr:colOff>${Math.round(offset * 9525)}</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>${Math.round((py - row * excelRowHeight) * 9525)}</xdr:rowOff>`;
  };
  const from = marker(x, y);
  // A physical extent preserves the chart's size even when Excel recalculates cell dimensions.
  const cx = Math.round((chart.width ?? 480) * 9525), cy = Math.round((chart.height ?? 330) * 9525);
  return `<xdr:oneCellAnchor><xdr:from>${from}</xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${chartId + 1}" name="${xmlEscape(chart.title || `Gráfico ${chartId + 1}`)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${chartId + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>`;
}

function spreadsheetImageAnchor(image: SpreadsheetImage, index: number, sheet: SpreadsheetTab) {
  const x = image.x - 48, y = image.y - 34;
  const {column: col, offset} = drawingColumnMarker(sheet, x);
  const row = Math.floor(y / 37);
  const cx = Math.round(image.width * 9525), cy = Math.round(image.height * 9525);
  return `<xdr:oneCellAnchor><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>${Math.round(offset * 9525)}</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>${Math.round((y - row * 37) * 9525)}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${10001 + index}" name="${xmlEscape(image.name)}" descr="${xmlEscape(image.name)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="imageRId${index + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
}

function excelDateNumber(value: string): number | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return parseSpreadsheetNumber(value);
  const [, day, month, year] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1 || year < 1900) return null;
  // Excel includes a fictitious leap day in 1900.
  return (date.getTime() - Date.UTC(1899, 11, 31)) / 86400000 + (date.getTime() >= Date.UTC(1900, 2, 1) ? 1 : 0);
}

export function exportSpreadsheetXlsx(data: SpreadsheetData): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  const put = (path: string, content: string) => { files[path] = strToU8(content); };
  const styleKeys = new Map<string, number>();
  const styleValues: Array<{ font: number; fill: number; numFmtId: number; align?: SpreadsheetCell['align'] }> = [{ font: 0, fill: 0, numFmtId: 0 }];
  const fonts = ['<font><sz val="11"/><color theme="1"/><name val="Calibri"/></font>'];
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const fontIds = new Map<string, number>();
  const fillIds = new Map<string, number>();
  const numFormats: Array<[number, string]> = [[164, '"R$" #,##0.00']];
  const styleFor = (cell: SpreadsheetCell): number => {
    const key = `${cell.format ?? ''}|${cell.bold ? 1 : 0}|${cell.color ?? ''}|${cell.background ?? ''}|${cell.fontSize ?? ''}|${cell.align ?? ''}`;
    const known = styleKeys.get(key);
    if (known != null) return known;
    const fontKey = `${cell.bold ? 1 : 0}|${cell.color ?? ''}|${cell.fontSize ?? ''}`;
    let fontId = fontIds.get(fontKey);
    if (fontId == null) {
      fontId = fonts.length;
      fontIds.set(fontKey, fontId);
      fonts.push(`<font>${cell.bold ? '<b/>' : ''}<sz val="${cell.fontSize ? cell.fontSize * .75 : 11}"/><color ${cell.color ? `rgb="FF${cell.color.slice(1).toUpperCase()}"` : 'theme="1"'}/><name val="Calibri"/></font>`);
    }
    let fillId = 0;
    if (cell.background) {
      const color = cell.background.toUpperCase();
      const existing = fillIds.get(color);
      if (existing != null) fillId = existing;
      else { fillId = fills.length; fillIds.set(color, fillId); fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${color.slice(1)}"/><bgColor indexed="64"/></patternFill></fill>`); }
    }
    const numFmtId = cell.format === 'currency' ? 164 : cell.format === 'percent' ? 10 : cell.format === 'date' ? 14 : cell.format === 'number' ? 4 : 0;
    const index = styleValues.length;
    styleValues.push({ font: fontId, fill: fillId, numFmtId, align: cell.align });
    styleKeys.set(key, index);
    return index;
  };
  const usedNames = new Set<string>();
  const sheetNames = data.sheets.slice(0, 20).map((sheet, index) => {
    const clean = sheet.name.replace(/[\\/*?:\[\]]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || `Planilha ${index + 1}`;
    let name = clean;
    let suffix = 2;
    while (usedNames.has(name.toLocaleLowerCase('pt-BR'))) {
      const ending = ` ${suffix++}`;
      name = `${clean.slice(0, 31 - ending.length)}${ending}`;
    }
    usedNames.add(name.toLocaleLowerCase('pt-BR'));
    return name;
  });
  const sheets = data.sheets.slice(0, 20);
  const drawingSheets = new Set<number>();
  let chartCount = 0;
  sheets.forEach((sheet, sheetIndex) => {
    const charts = sheet.charts ?? [];
    const images = sheet.images ?? [];
    if (!charts.length && !images.length) return;
    drawingSheets.add(sheetIndex);
    const parts = charts.map((chart) => ({ chart, chartIndex: chartCount++ }));
    const anchors = parts.map(({ chart, chartIndex }) => chartAnchor(chart, chartIndex, sheet)).join('') + images.map((image, index) => spreadsheetImageAnchor(image, index, sheet)).join('');
    const imageRelations = images.map((image, index) => {
      const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+=*)$/.exec(image.src);
      if (!match) throw new Error(`A imagem “${image.name}” não está em um formato compatível com o Excel.`);
      const name = `image${sheetIndex + 1}-${index + 1}.${match[1]}`;
      files[`xl/media/${name}`] = Uint8Array.from(atob(match[2]), (character) => character.charCodeAt(0));
      return `<Relationship Id="imageRId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>`;
    }).join('');
    const relationships = parts.map(({ chartIndex }) => `<Relationship Id="rId${chartIndex + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartIndex + 1}.xml"/>`).join('') + imageRelations;
    parts.forEach(({ chart, chartIndex }) => put(`xl/charts/chart${chartIndex + 1}.xml`, spreadsheetChartXml(chart, sheet, sheetNames[sheetIndex], chartIndex)));
    put(`xl/drawings/drawing${sheetIndex + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchors}</xdr:wsDr>`);
    put(`xl/drawings/_rels/drawing${sheetIndex + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationships}</Relationships>`);
  });
  const chartContentTypes = [...Array.from({ length: sheets.length }, (_, index) => drawingSheets.has(index) ? `<Override PartName="/xl/drawings/drawing${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` : ''), ...Array.from({ length: chartCount }, (_, index) => `<Override PartName="/xl/charts/chart${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`)];
  const contentTypes = ['<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>', '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>', ...sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`), ...chartContentTypes];
  put('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>${contentTypes.join('')}</Types>`);
  put('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  put('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetNames.map((name, index) => `<sheet name="${xmlEscape(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>`);
  put('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  sheets.forEach((sheet, sheetIndex) => {
    const byRow = new Map<number, Array<[number, string, SpreadsheetCell]>>();
    for (const [address, cell] of Object.entries(sheet.cells)) {
      const parsed = parseAddress(address);
      if (!parsed) continue;
      const row = byRow.get(parsed.row) ?? [];
      row.push([parsed.column, address, cell]);
      byRow.set(parsed.row, row);
    }
    const rows = [...byRow.entries()].sort((a, b) => a[0] - b[0]).map(([rowIndex, cells]) => `<row r="${rowIndex + 1}" ht="27.75" customHeight="1">${cells.sort((a, b) => a[0] - b[0]).map(([, address, cell]) => {
      const style = styleFor(cell);
      if (cell.value.startsWith('=')) {
        const evaluated = evaluateCell(sheet, address);
        const errors: Record<string, string> = { '#DIV/0!': '#DIV/0!', '#REF!': '#REF!', '#NOME?': '#NAME?', '#VALOR!': '#VALUE!', '#CIRC!': '#REF!', '#ERRO!': '#VALUE!' };
        const numericResult = typeof evaluated === 'number' && Number.isFinite(evaluated);
        const error = typeof evaluated === 'string' ? errors[evaluated] : undefined;
        const cache = numericResult ? String(evaluated) : xmlEscape(error ?? String(evaluated));
        return `<c r="${address}" s="${style}"${numericResult ? '' : error ? ' t="e"' : ' t="str"'}><f>${xmlEscape(excelFormula(cell.value.slice(1)))}</f><v>${cache}</v></c>`;
      }
      const numeric = cell.format === 'text' ? null : cell.format === 'date' ? excelDateNumber(cell.value) : parseExportNumber(cell.value);
      if (numeric != null) return `<c r="${address}" s="${style}"><v>${numeric}</v></c>`;
      return `<c r="${address}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(cell.value)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const hasDrawing = drawingSheets.has(sheetIndex);
    const drawingMarkup = hasDrawing ? '<drawing r:id="rId1"/>' : '';
    const cols: string[] = [];
    let nextColumn = 1;
    for (const [index, pixels] of Object.entries(sheet.columnWidths ?? {}).sort((a,b) => Number(a[0])-Number(b[0]))) {
      const column = Number(index) + 1;
      if (column > nextColumn) cols.push(`<col min="${nextColumn}" max="${column - 1}" width="17.7109375" customWidth="1"/>`);
      cols.push(`<col min="${column}" max="${column}" width="${Math.floor(pixels / 7 * 256) / 256}" customWidth="1"/>`);
      nextColumn = column + 1;
    }
    if (nextColumn <= 16384) cols.push(`<col min="${nextColumn}" max="16384" width="17.7109375" customWidth="1"/>`);
    const mergeMarkup = sheet.merges?.length ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map((range) => `<mergeCell ref="${xmlEscape(range)}"/>`).join('')}</mergeCells>` : '';
    put(`xl/worksheets/sheet${sheetIndex + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0">${sheet.freezeTopRow ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="27.75" customHeight="1" defaultColWidth="17"/><cols>${cols.join('')}</cols><sheetData>${rows}</sheetData>${mergeMarkup}${drawingMarkup}</worksheet>`);
    if (hasDrawing) put(`xl/worksheets/_rels/sheet${sheetIndex + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${sheetIndex + 1}.xml"/></Relationships>`);
  });
  const xfs = styleValues.map((style) => `<xf numFmtId="${style.numFmtId}" fontId="${style.font}" fillId="${style.fill}" borderId="0" xfId="0" applyAlignment="1"${style.numFmtId ? ' applyNumberFormat="1"' : ''}${style.font ? ' applyFont="1"' : ''}${style.fill ? ' applyFill="1"' : ''}><alignment vertical="center"${style.align ? ` horizontal="${style.align}"` : ''}/></xf>`).join('');
  put('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="${numFormats.length}">${numFormats.map(([id, code]) => `<numFmt numFmtId="${id}" formatCode="${xmlEscape(code)}"/>`).join('')}</numFmts><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${styleValues.length}">${xfs}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  return zipSync(files, { level: 6 });
}

export function exportSpreadsheetCsv(sheet: SpreadsheetTab): string {
  const cells = Object.keys(sheet.cells).map(parseAddress).filter((item): item is { row: number; column: number } => !!item);
  const maxRow = Math.max(0, ...cells.map((item) => item.row));
  const maxColumn = Math.max(0, ...cells.map((item) => item.column));
  if (cells.length > 50000) throw new Error('A exportação CSV é limitada a 50.000 células.');
  const rows: string[] = [];
  for (let row = 0; row <= maxRow; row++) {
    const fields: string[] = [];
    for (let column = 0; column <= maxColumn; column++) {
      const address = addressOf(row, column);
      const value = displayCell(sheet, address, sheet.cells[address]);
      fields.push(/[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
    }
    rows.push(fields.join(','));
  }
  return `\uFEFF${rows.join('\r\n')}`;
}

export function setCellValue(sheet: SpreadsheetTab, address: string, value: string): SpreadsheetTab {
  const cells = { ...sheet.cells };
  const previous = cells[address];
  if (!value.trim() && !previous?.format && !previous?.bold && !previous?.color && !previous?.background) delete cells[address];
  else cells[address] = { ...previous, value };
  return { ...sheet, cells };
}

export function applyFormat(sheet: SpreadsheetTab, address: string, patch: Partial<Pick<SpreadsheetCell, 'format' | 'bold' | 'color' | 'background'>>): SpreadsheetTab {
  const cells = { ...sheet.cells };
  const previous = cells[address] ?? { value: '' };
  cells[address] = { ...previous, ...patch };
  return { ...sheet, cells };
}

export function sortSheetByColumn(sheet: SpreadsheetTab, column: number, direction: 1 | -1): SpreadsheetTab {
  const rowIndexes = Object.keys(sheet.cells).map(parseAddress).filter((item): item is { row: number; column: number } => !!item).map((item) => item.row);
  const maxRow = Math.max(0, ...rowIndexes);
  if (maxRow < 2) return sheet;
  const rows = Array.from({ length: maxRow }, (_, index) => index + 1);
  rows.sort((a, b) => {
    const left = sheet.cells[addressOf(a, column)]?.value ?? '';
    const right = sheet.cells[addressOf(b, column)]?.value ?? '';
    const ln = Number(left.replace(',', '.'));
    const rn = Number(right.replace(',', '.'));
    const compared = Number.isFinite(ln) && Number.isFinite(rn) ? ln - rn : left.localeCompare(right, 'pt-BR', { numeric: true, sensitivity: 'base' });
    return compared * direction;
  });
  const cells: Record<string, SpreadsheetCell> = {};
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const oldRow = rows[rowIndex];
    for (const [address, cell] of Object.entries(sheet.cells)) {
      const parsed = parseAddress(address);
      if (!parsed || parsed.row !== oldRow) continue;
      cells[addressOf(rowIndex + 1, parsed.column)] = cell;
    }
  }
  for (const [address, cell] of Object.entries(sheet.cells)) {
    const parsed = parseAddress(address);
    if (parsed?.row === 0) cells[address] = cell;
  }
  return { ...sheet, cells };
}

export function workbookWithImportedData(original: SpreadsheetData, imported: SpreadsheetData): SpreadsheetData {
  const usedNames = new Set<string>();
  const cleanSheets = imported.sheets.map((sheet, index) => {
    const base = sheet.name.replace(/[\\/*?:\[\]]/g, ' ').trim().slice(0, 40) || `Planilha ${index + 1}`;
    let name = base;
    let suffix = 2;
    while (usedNames.has(name.toLocaleLowerCase('pt-BR'))) {
      const ending = ` ${suffix++}`;
      name = `${base.slice(0, 40 - ending.length)}${ending}`;
    }
    usedNames.add(name.toLocaleLowerCase('pt-BR'));
    return { ...sheet, id: makeId(), name };
  });
  return { version: 1, activeSheetId: cleanSheets[0]?.id ?? original.activeSheetId, sheets: cleanSheets };
}

export function addSheet(data: SpreadsheetData): SpreadsheetData {
  if (data.sheets.length >= 20) return data;
  let index = data.sheets.length + 1;
  const names = new Set(data.sheets.map((sheet) => sheet.name.toLocaleLowerCase('pt-BR')));
  while (names.has(`planilha ${index}`.toLocaleLowerCase('pt-BR'))) index++;
  const sheet: SpreadsheetTab = { id: makeId(), name: `Planilha ${index}`, cells: {}, charts: [] };
  return { ...data, activeSheetId: sheet.id, sheets: [...data.sheets, sheet] };
}

export function normalizeFormat(value: string): SpreadsheetFormat {
  if (['text', 'number', 'currency', 'percent', 'date'].includes(value)) return value as SpreadsheetFormat;
  return 'text';
}
