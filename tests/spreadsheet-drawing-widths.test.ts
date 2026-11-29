import { expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { exportSpreadsheetXlsx } from '../src/spreadsheet';
import type { SpreadsheetTab } from '../src/model';

it('keeps chart and image anchors at the same pixel positions when earlier columns have custom widths', () => {
  const sheet: SpreadsheetTab = {id: 's', name: 'Vendas', columnWidths: {'0':300,'1':80}, cells: {
    A1:{value:'Produto'}, B1:{value:'Total'}, A2:{value:'Café'}, B2:{value:'20'},
  }, charts:[{id:'chart',title:'Vendas',range:'A1:B2',type:'bar',x:398,y:71,width:480,height:330}],
  images:[{id:'image',name:'Produto',src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8gAAAABJRU5ErkJggg==',x:428,y:71,width:120,height:80}]};
  const files = unzipSync(exportSpreadsheetXlsx({version:1,activeSheetId:'s',sheets:[sheet]}));
  const drawing = strFromU8(files['xl/drawings/drawing1.xml']);
  // Chart is 350px from A: column B starts at 300px and has an offset of 50px.
  expect(drawing).toContain('<xdr:col>1</xdr:col><xdr:colOff>476250</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff>');
  // Image falls exactly on column C, after 300px + 80px.
  expect(drawing).toContain('<xdr:col>2</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff>');
  expect(drawing).toContain('<xdr:ext cx="4572000" cy="3143250"/>');
  expect(drawing).toContain('<xdr:ext cx="1143000" cy="762000"/>');
});
