import type { VectorPath } from './vectorTypes';

const line = (d: string, strokeWidth = 2): VectorPath =>
  ({ tag: 'path', attrs: { d, fill: 'none', stroke: 'currentColor', strokeWidth } });
const shape = (d: string, opacity = 1): VectorPath =>
  ({ tag: 'path', attrs: { d, fill: 'currentColor', opacity } });
const dot = (cx: number, cy: number, r: number): VectorPath =>
  ({ tag: 'circle', attrs: { cx, cy, r, fill: 'currentColor' } });

function graphic(id: string, name: string, tags: string, paths: VectorPath[], viewBox: [number, number] = [120, 120]) {
  return {
    id: `studio-graphic-${id}`, name, category: 'Composição', paths, viewBox,
    tags: [...tags.split(' '), 'editorial', 'composição', 'apresentação'],
    defaultColor: '#5d4839', style: 'solid' as const, source: 'graphic' as const,
  };
}

const grid = (size: number, both: boolean) => Array.from({ length: size }, (_, i) => {
  const offset = 8 + i * 104 / Math.max(1, size - 1);
  return line(`M8 ${offset}H112${both ? `M${offset} 8V112` : ''}`, .65);
});

const collageAccents = [
  graphic('filmstrip','Tira de filme','filme cinema colagem vintage', [shape('M0 0H120V66H0Z'),{tag:'rect',attrs:{x:9,y:13,width:102,height:40,fill:'#f5f0e5'}},...Array.from({length:10},(_,i)=>({tag:'rect' as const,attrs:{x:3+i*12,y:3,width:6,height:6,fill:'#f5f0e5'}})),...Array.from({length:10},(_,i)=>({tag:'rect' as const,attrs:{x:3+i*12,y:57,width:6,height:6,fill:'#f5f0e5'}}))],[120,66]),
  graphic('postmark','Carimbo postal','carimbo postal selo vintage', [line('M55 30a25 25 0 1 1-50 0 25 25 0 1 1 50 0 M50 30a20 20 0 1 1-40 0 20 20 0 1 1 40 0 M61 14Q75 8 89 14T119 14 M61 25Q75 19 89 25T119 25 M61 36Q75 30 89 36T119 36 M61 47Q75 41 89 47T119 47',1)],[120,60]),
  graphic('photo-corners','Cantos de álbum','fotografia album colagem vintage cantos', [shape('M0 25V0H25ZM95 0H120V25ZM120 95V120H95ZM25 120H0V95Z')]),
  graphic('stitch','Costura pontilhada','costura papel colagem linha vintage', Array.from({length:18},(_,i)=>line(`M${i*7} 4v8`,1)),[126,16]),
];
export const editorialElements = [
  ...collageAccents,
  graphic('grid', 'Grade editorial fina', 'grade grid linhas geometria', grid(11, true)),
  graphic('grid-wide', 'Grade modular larga', 'grade grid módulos linhas', grid(6, true), [120, 120]),
  graphic('dots', 'Matriz de pontos', 'textura grade pontos pontilhado',
    Array.from({ length: 49 }, (_, i) => dot(12 + i % 7 * 16, 12 + Math.floor(i / 7) * 16, 1.5))),
  graphic('crosshatch', 'Hachura diagonal', 'textura hachura linhas diagonal',
    Array.from({ length: 11 }, (_, i) => line(`M${Math.max(0, i * 17 - 80)} ${Math.min(80, i * 17)}L${Math.min(110, i * 17)} ${Math.max(0, i * 17 - 110)}`, 1.4)), [120, 82]),
  graphic('chevrons', 'Sequência de chevrons', 'seta chevron direção sequência',
    Array.from({ length: 5 }, (_, i) => line(`M${6+i*25} 8l11 10-11 10h7l11-10-11-10Z`, 1.6)), [132, 36]),
  graphic('arrow', 'Seta editorial longa', 'seta arrow direção reta', [line('M5 20h130m-18-13 18 13-18 13', 2.2)], [142, 40]),
  graphic('arrow-double', 'Seta de comparação', 'seta arrow dupla comparação distância', [line('M10 21h112M26 9 10 21l16 12m80-24 16 12-16 12')], [132, 42]),
  graphic('arrow-bend', 'Conector em ângulo', 'seta conector fluxograma diagrama', [line('M10 8v32q0 14 14 14h81M93 43l12 11-12 11', 2.4)], [116, 72]),
  graphic('arrow-curve', 'Seta curva de anotação', 'seta rabisco curva anotação', [line('M9 71C15 22 46 13 98 31M82 13l16 18-24 9', 2.2)], [110, 83]),
  graphic('arrow-dashed', 'Seta tracejada', 'seta pontilhada tracejada percurso',
    [line('M7 18h11m7 0h11m7 0h11m7 0h11m7 0h11m7 0h14m-10-9 10 9-10 9', 1.8)], [120, 36]),
  graphic('brackets', 'Colchetes de enquadramento', 'moldura enquadramento cantos', [line('M8 38V9h29m48 0h29v29m0 47v29H85m-48 0H8V85', 2.5)]),
  graphic('crop', 'Marcas de corte', 'gráfica corte cantos registro',
    [line('M13 2v20M2 13h20m86-11v20M98 13h20M13 98v20M2 108h20m86-10v20m-10-10h20', 1.5)]),
  graphic('frame', 'Moldura editorial dupla', 'moldura borda quadro filete', [line('M7 6h130v78H7zM13 12h118v66H13z', 1.15)], [144, 90]),
  graphic('divider', 'Filete com losango', 'linha divisória divisor ornamento',
    [line('M4 15h57m22 0h57', 1.3), shape('M63 15l9-8 9 8-9 8Z')], [144, 30]),
  graphic('timeline', 'Linha do tempo de quatro etapas', 'timeline linha tempo processo marcos',
    [line('M11 21h150', 1.6), ...[12, 62, 112, 162].map(x => dot(x, 21, 4))], [174, 42]),
  graphic('underline', 'Grifo de marcador', 'grifo marca sublinhado marcador pincelada',
    [shape('M4 15 23 12l23 1 30-4 31 1 32-4 16 1-5 8 5 6-34-1-37 4-42 1-31 2 3-5-9-1z', .62)], [160, 36]),
  graphic('paper-edge', 'Borda de papel recortada', 'papel recorte colagem rasgo textura',
    [shape('M4 14l14-1 10 3 14-7 13 3 19-6 14 3 10-4 17 4 20-3 14 4 10-1v32l-12-2-11 4-12-3-18 2-11-2-16 3-17-4-12 2-14-5-14 3-15-2Z', .75)], [162, 52]),
  graphic('quotation', 'Aspas editoriais', 'citação aspas quote destaque',
    [shape('M13 65C13 41 27 21 52 17v9c-14 6-21 17-22 27h23v34H13Zm55 0c0-24 14-44 39-48v9c-14 6-21 17-22 27h23v34H68Z')], [120, 102]),
  graphic('brush', 'Traço de pincel seco', 'pincel brush papel textura tinta',
    [shape('M5 25 20 21l23 1 16-5 26 1 30-6 37 2-9 5 11 4-14 3 8 3-38 2-34 4-34-2-32 5 8-7-12 1 8-5Z'),
      line('M17 39l45-4m21 2 48-6m-100-12 35-4', .85)], [160, 50]),
  graphic('wave', 'Linhas topográficas', 'onda mapa topografia curvas linhas',
    Array.from({ length: 8 }, (_, i) => line(`M4 ${15+i*12}c35-30 63 26 112-8`, 1))),
  graphic('orbit', 'Órbita dupla', 'orbita círculo linhas elipse',
    [line('M77 7C36 6 8 27 8 56c0 27 31 46 62 45 33-2 49-24 42-53C105 18 82 6 46 16c-33 10-42 38-20 61 19 20 63 17 79-4', 1.4)]),
  graphic('burst', 'Raios de destaque', 'raios brilho destaque anotação',
    [line('M58 45 37 12m33 34 4-35m6 44 29-22M51 55 13 45m35 23-31 17m72-16 25 8', 2.2)]),
  graphic('band', 'Faixa diagonal graduada', 'degrade gradiente faixas sombra diagonal',
    Array.from({ length: 12 }, (_, i) => shape(`M${i * 11} 52l29-47h11L${i * 11 + 11} 52Z`, (i + 1) / 14)), [162, 56]),
];
