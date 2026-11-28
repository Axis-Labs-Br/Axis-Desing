import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import type { SpreadsheetData, SpreadsheetTab } from '../src/model';
import { createDocument, parseDocument } from '../src/model';
import { chartValueScale, createSpreadsheetTemplateData, evaluateCell, exportSpreadsheetXlsx, spreadsheetChartData, spreadsheetTemplates } from '../src/spreadsheet';

describe('chart data and scales', () => {
  const sheet: SpreadsheetTab = { id: 'sales', name: 'Vendas', cells: {
    A1: { value: 'Mês' }, B1: { value: 'Receita' }, C1: { value: 'Variação' },
    A2: { value: 'Jan' }, B2: { value: '1.250,50', format: 'currency' }, C2: { value: '-10' },
    A3: { value: 'Fev' }, B3: { value: '' }, C3: { value: '0' },
    A4: { value: 'Mar' }, B4: { value: '=B2*2' }, C4: { value: '#ERRO!' },
  } };
  it('uses every numeric column and preserves blanks, real zeros, formula results and negatives', () => {
    const result = spreadsheetChartData(sheet, { id: 'c', title: '', range: 'A1:C8', type: 'line' })!;
    expect(result.categories).toEqual(['Jan', 'Fev', 'Mar']);
    expect(result.series.map((series) => series.name)).toEqual(['Receita', 'Variação']);
    expect(result.series[0].values).toEqual([1250.5, null, 2501]);
    expect(result.series[0].format).toBe('currency');
    expect(result.series[1].values).toEqual([-10, 0, null]);
  });
  it('supports ranges without a header and does not treat empty tables as numeric zeros', () => {
    expect(spreadsheetChartData(sheet, { id: 'c', title: '', range: 'A2:B4', type: 'bar', headerRow: false })?.series[0].values).toEqual([1250.5, null, 2501]);
    expect(spreadsheetChartData({ ...sheet, cells: {} }, { id: 'c', title: '', range: 'A1:B5', type: 'bar' })?.hasData).toBe(false);
    expect(spreadsheetChartData(sheet, { id: 'c', title: '', range: 'A1:A5', type: 'bar' })).toBeNull();
  });
  it('includes zero and negative values in a readable non-degenerate axis', () => {
    const scale = chartValueScale([-23, 0, 76, null]);
    expect(scale.min).toBeLessThanOrEqual(-23);
    expect(scale.max).toBeGreaterThanOrEqual(76);
    expect(scale.ticks).toContain(0);
    expect(chartValueScale([0, null]).max).toBeGreaterThan(0);
  });
  it('does not create fictitious series from columns containing only text', () => {
    const data = spreadsheetChartData({ ...sheet, cells: { ...sheet.cells, D1: { value: 'Situação' }, D2: { value: 'Concluído' }, D3: { value: 'Aberto' } } }, { id: 'c', title: '', range: 'A1:D4', type: 'bar' })!;
    expect(data.series.map((series) => series.name)).toEqual(['Receita', 'Variação']);
  });
});

describe('exportSpreadsheetXlsx', () => {
  it('exports pictures as native drawings even on sheets without charts', () => {
    const src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const files = unzipSync(exportSpreadsheetXlsx({ version: 1, activeSheetId: 's', sheets: [{ id: 's', name: 'Catálogo', cells: {}, images: [{ id: 'i', name: 'Produto & detalhes', src, x: 296, y: 145, width: 240, height: 160 }] }] }));
    expect(files['xl/media/image1-1.png']).toBeDefined();
    const drawing = strFromU8(files['xl/drawings/drawing1.xml']);
    expect(drawing).toContain('<xdr:col>2</xdr:col>');
    expect(drawing).toContain('<xdr:row>3</xdr:row>');
    expect(drawing).toContain('name="Produto &amp; detalhes"');
    expect(drawing).toContain('r:embed="imageRId1"');
    expect(strFromU8(files['xl/worksheets/sheet1.xml'])).toContain('<drawing r:id="rId1"/>');
    expect(strFromU8(files['xl/drawings/_rels/drawing1.xml.rels'])).toContain('Target="../media/image1-1.png"');
  });
  it('preserves text identifiers, true dates, formula strings, errors and Portuguese functions', () => {
    const files = unzipSync(exportSpreadsheetXlsx({ version: 1, activeSheetId: 's', sheets: [{ id: 's', name: 'Dados', cells: {
      A1: { value: '12345678901234567890', format: 'text' }, A2: { value: '18/10/2026', format: 'date' },
      B1: { value: '=SE(10>5;"Aprovado";"Rever")' }, B2: { value: '=ARRED(12.345;2)' }, B3: { value: '=1/0' },
    } }] }));
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
    expect(sheet).toMatch(/<c r="A1"[^>]*t="inlineStr"/);
    expect(sheet).toContain('12345678901234567890');
    expect(sheet).toContain('<v>46313</v>');
    expect(sheet).toContain('IF(10&gt;5,&quot;Aprovado&quot;,&quot;Rever&quot;)');
    expect(sheet).toContain('<v>Aprovado</v>');
    expect(sheet).toContain(' t="str"');
    expect(sheet).toContain('<f>ROUND(12.345,2)</f><v>12.35</v>');
    expect(sheet).toContain('t="e"><f>1/0</f><v>#DIV/0!</v>');
  });
  it('keeps multiple series, gaps, chart settings and resized anchors in the Excel package', () => {
    const files = unzipSync(exportSpreadsheetXlsx({ version: 1, activeSheetId: 's', sheets: [{
      id: 's', name: 'Comparativo', freezeTopRow: false,
      cells: { A1: { value: 'Mês' }, B1: { value: 'Plano' }, C1: { value: 'Real' }, A2: { value: 'Jan' }, B2: { value: '100' }, C2: { value: '-20' }, A3: { value: 'Fev' }, B3: { value: '' }, C3: { value: '=C2+20' } },
      charts: [{ id: 'c', title: 'Resultado', type: 'bar', range: 'A1:C3', palette: 'teal', width: 620, height: 400, showLegend: true, showValues: true, x: 48, y: 34 }],
    }] }));
    const chart = strFromU8(files['xl/charts/chart1.xml']);
    expect(chart.match(/<c:ser>/g)).toHaveLength(2);
    expect(chart).toContain('$C$2:$C$3');
    expect(chart).toContain('168A80');
    expect(chart).toContain('<c:showVal val="1"/>');
    expect(chart).toContain('<c:legend>');
    const firstSeries = chart.match(/<c:ser>(.*?)<\/c:ser>/)?.[1] ?? '';
    const numericCache = firstSeries.match(/<c:numCache>(.*?)<\/c:numCache>/)?.[1] ?? '';
    expect(numericCache).toContain('<c:ptCount val="2"/>');
    expect(numericCache).not.toContain('<c:pt idx="1">');
    expect(chart).toContain('<c:v>-20</c:v>');
    expect(chart).toContain('<c:v>0</c:v>');
    expect(strFromU8(files['xl/drawings/drawing1.xml'])).toContain('<xdr:ext cx="5905500" cy="3810000"/>');
    expect(strFromU8(files['xl/worksheets/sheet1.xml'])).not.toContain('state="frozen"');
  });
  it('exports floating charts as linked Excel chart parts with numeric data', () => {
    const workbook: SpreadsheetData = {
      version: 1,
      activeSheetId: 'sales',
      sheets: [{
        id: 'sales',
        name: "Dados d'Ana",
        cells: {
          A1: { value: 'Mês' }, B1: { value: 'Receita & custos' },
          A2: { value: 'São Paulo & Rio' }, B2: { value: '1.250,50' },
          A3: { value: 'Curitiba' }, B3: { value: '2300' },
          C1: { value: 'Total' }, C2: { value: '=SOMA(B2:B3)' },
        },
        charts: [
          { id: 'bar', title: 'Receita mensal', type: 'bar', range: 'A1:B3', x: 274, y: 145 },
          { id: 'line', title: 'Tendência', type: 'line', range: 'A1:B3' },
          { id: 'pie', title: 'Distribuição', type: 'pie', range: 'A1:B3' },
        ],
      }],
    };

    const files = unzipSync(exportSpreadsheetXlsx(workbook));
    const read = (path: string) => {
      expect(files[path], `missing xlsx part: ${path}`).toBeDefined();
      return strFromU8(files[path]!);
    };
    const contentTypes = read('[Content_Types].xml');
    const worksheet = read('xl/worksheets/sheet1.xml');
    const worksheetRelationships = read('xl/worksheets/_rels/sheet1.xml.rels');
    const drawing = read('xl/drawings/drawing1.xml');
    const drawingRelationships = read('xl/drawings/_rels/drawing1.xml.rels');
    const bar = read('xl/charts/chart1.xml');
    const line = read('xl/charts/chart2.xml');
    const doughnut = read('xl/charts/chart3.xml');

    expect(contentTypes).toContain('application/vnd.openxmlformats-officedocument.drawing+xml');
    expect(contentTypes).toContain('application/vnd.openxmlformats-officedocument.drawingml.chart+xml');
    expect(worksheet).toContain('<drawing r:id="rId1"/>');
    expect(worksheet).toContain('<c r="B2"');
    expect(worksheet).toContain('<v>1250.5</v>');
    expect(worksheet).toContain('<f>SUM(B2:B3)</f><v>3550.5</v>');
    expect(worksheetRelationships).toContain('Target="../drawings/drawing1.xml"');
    expect(drawing.match(/<xdr:oneCellAnchor/g)).toHaveLength(3);
    expect(drawingRelationships.match(/relationships\/chart/g)).toHaveLength(3);
    expect(drawingRelationships).toContain('Target="../charts/chart1.xml"');
    expect(bar).toContain('<c:barChart>');
    expect(bar).toContain('&apos;Dados d&apos;&apos;Ana&apos;!$A$2:$A$3');
    expect(bar).toContain('<c:v>São Paulo &amp; Rio</c:v>');
    expect(bar).toContain('<c:v>1250.5</c:v>');
    expect(line).toContain('<c:lineChart>');
    expect(doughnut).toContain('<c:doughnutChart>');
    const barSeries = bar.match(/<c:ser>(.*?)<\/c:ser>/)?.[1] ?? '';
    const lineSeries = line.match(/<c:ser>(.*?)<\/c:ser>/)?.[1] ?? '';
    const doughnutSeries = doughnut.match(/<c:ser>(.*?)<\/c:ser>/)?.[1] ?? '';
    const inOrder = (xml: string, elements: string[]) => elements.map((element) => xml.indexOf(`<c:${element}`));
    expect(inOrder(barSeries, ['idx', 'order', 'tx', 'spPr', 'cat', 'val']).every((position, index, positions) => position >= 0 && (index === 0 || position > positions[index - 1]))).toBe(true);
    expect(inOrder(lineSeries, ['idx', 'order', 'tx', 'spPr', 'marker', 'cat', 'val', 'smooth']).every((position, index, positions) => position >= 0 && (index === 0 || position > positions[index - 1]))).toBe(true);
    expect(inOrder(doughnutSeries, ['idx', 'order', 'tx', 'dPt', 'cat', 'val']).every((position, index, positions) => position >= 0 && (index === 0 || position > positions[index - 1]))).toBe(true);
  });

  it('preserves budget chart proportions, top legend and the editor scale instead of Excel defaults', () => {
    const cells: SpreadsheetTab['cells'] = { A1: { value: 'Categoria' }, B1: { value: 'Orçamento' } };
    ['Moradia', 'Alimentação', 'Transporte', 'Contas', 'Lazer'].forEach((category, index) => {
      cells[`A${index + 2}`] = { value: category };
      cells[`B${index + 2}`] = { value: String([2800, 1200, 650, 780, 500][index]), format: 'currency' };
    });
    const files = unzipSync(exportSpreadsheetXlsx({ version: 1, activeSheetId: 's', sheets: [{ id: 's', name: 'Orçamento', cells,
      charts: [{ id: 'c', title: 'Resumo dos dados', range: 'A1:B6', type: 'bar', x: 544, y: 34, width: 520, height: 340 }],
    }] }));
    const chart = strFromU8(files['xl/charts/chart1.xml']);
    expect(chart).toContain('<c:max val="3000"/><c:min val="0"/>');
    expect(chart).toContain('<c:majorUnit val="1000"/>');
    expect(chart).toContain('<c:legendPos val="t"/>');
    expect(chart).toContain('<a:pPr algn="l">');
    const drawing = strFromU8(files['xl/drawings/drawing1.xml']);
    expect(drawing).toContain('<xdr:oneCellAnchor><xdr:from><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row>');
    expect(drawing).toContain('<xdr:ext cx="4953000" cy="3238500"/>');
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
    expect(sheet).toContain('defaultRowHeight="27.75" customHeight="1"');
    expect(sheet).toContain('<row r="1" ht="27.75" customHeight="1">');
  });
});

describe('Excel-compatible template formulas', () => {
  it('builds six complete layouts with valid merged cells and native chart data', () => {
    const featured = spreadsheetTemplates.filter((template) => template.featured);
    expect(featured).toHaveLength(6);
    for (const template of featured) {
      const workbook = createSpreadsheetTemplateData(template.id);
      const doc = { ...createDocument(template.title, 1920, 1080), spreadsheet: workbook };
      expect(() => parseDocument(doc)).not.toThrow();
      const sheet = workbook.sheets[0];
      expect(sheet.merges).toContain('A1:H2');
      expect(sheet.cells.A1.fontSize).toBe(30);
      const parts = unzipSync(exportSpreadsheetXlsx(workbook));
      expect(strFromU8(parts['xl/worksheets/sheet1.xml'])).toContain('<mergeCell ref="A1:H2"/>');
      expect(strFromU8(parts['xl/styles.xml'])).toContain('<sz val="22.5"/>');
      for (const chart of sheet.charts ?? []) expect(spreadsheetChartData(sheet, chart)?.hasData).toBe(true);
    }
    const dashboard = createSpreadsheetTemplateData('dashboard-budget').sheets[0];
    expect(dashboard.charts).toHaveLength(2);
    expect(evaluateCell(dashboard, 'D6')).toBe(16334);
    expect(evaluateCell(dashboard, 'G6')).toBe(2116);
  });
  it('calculates every formula in every template without Axis-only functions', () => {
    expect(spreadsheetTemplates.length).toBeGreaterThanOrEqual(17);
    for (const template of spreadsheetTemplates) {
      const sheet = createSpreadsheetTemplateData(template.id).sheets[0];
      for (const [address, cell] of Object.entries(sheet.cells)) if (cell.value.startsWith('=')) {
        const result = evaluateCell(sheet, address);
        expect(typeof result, `${template.id}:${address} = ${result}`).toBe('number');
        expect(Number.isFinite(result), `${template.id}:${address}`).toBe(true);
      }
    }
  });
  it('supports common Excel conditions, rounding, percentages and text concatenation', () => {
    const sheet: SpreadsheetTab = { id: 's', name: 'Dados', cells: {
      A1: { value: '=SE(12>=10;"Sim";"Não")' }, A2: { value: '=SEERRO(1/0;0)' },
      A3: { value: '=ARRED(-2.345;2)' }, A4: { value: '=200*15%' }, A5: { value: '="Pedido "&123' },
    } };
    expect(evaluateCell(sheet, 'A1')).toBe('Sim');
    expect(evaluateCell(sheet, 'A2')).toBe(0);
    expect(evaluateCell(sheet, 'A3')).toBe(-2.35);
    expect(evaluateCell(sheet, 'A4')).toBe(30);
    expect(evaluateCell(sheet, 'A5')).toBe('Pedido 123');
  });
});
