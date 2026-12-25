import { element, uid } from './model';
import type { DesignElement, DesignPage, Template } from './model';

const ink='#26372e',paper='#f3eee1',blue='#254d96';
const text=(value:string,x:number,y:number,width:number,size:number,extra:Partial<DesignElement>={})=>element('text',{name:value.split('\n')[0],text:value,x,y,width,height:size*1.35*value.split('\n').length,fontSize:size,fontFamily:'Georgia',fill:ink,lineHeight:1.15,...extra});
const paperImage=(id:string,x:number,y:number,width:number,height:number,extra:Partial<DesignElement>={})=>
  element('image',{name:'Papel de colagem',src:`/elements/paper/${id}.webp`,x,y,width,height,imageFit:'stretch',...extra});
const page=(name:string,elements:DesignElement[],background=paper):DesignPage=>({id:uid(),name,background,elements});
const caption=(value:string,x:number,y:number,width=700)=>text(value,x,y,width,24,{fontFamily:'DM Sans',fill:'#586257'});
const photos=(id:string,x:number,y:number,width:number,height:number)=>element('image',{name:'Obra do acervo aberto do Met',src:`/photos/met-${id}.jpg`,x,y,width,height,imageFit:'cover'});

const notebook=[
  page('Capa',[
    paperImage('paper003',0,0,1920,1080,{opacity:.18}),
    paperImage('torn-notebook-page',1140,125,605,820,{rotation:-5}),
    text('Caderno\nde criação',125,250,950,132,{letterSpacing:-3}),
    caption('Uma ideia ganha forma quando sai do papel.',130,650,850),
    paperImage('thin-torn-strip-cream',1260,145,350,35,{rotation:-5}),
    text('Observar\nTestar\nEditar',1220,345,450,58,{fontFamily:'Caveat',rotation:-5}),
    caption('Processo criativo · Oficina',130,950),
  ]),
  page('Observar',[
    caption('Comece pelo que chama sua atenção',120,95),
    text('Antes da solução,\numa boa pergunta.',115,205,1460,96),
    paperImage('torn-strip-white',105,545,840,233),
    text('O que vale\na pena investigar?',165,585,710,52,{fontFamily:'Caveat'}),
    text('Reúna referências. Anote o que funciona em cada uma: o ritmo, o enquadramento, o material ou a escolha das palavras.',1010,530,715,42,{fontFamily:'DM Sans',height:300,lineHeight:1.4}),
    caption('Uma referência é um ponto de partida, não uma resposta.',120,960,1500),
  ]),
  page('Testar',[
    text('Faça pequeno.\nMude uma coisa.',115,150,1500,110),
    ...[['Uma hipótese','O que você quer descobrir?'],['Um rascunho','Teste a ideia com o mínimo necessário.'],['Uma conversa','Peça a alguém para dizer o que entendeu.']].flatMap(([title,body],i)=>[
      paperImage('paper002',120+i*570,520,520,310,{opacity:.75}),
      text(title,155+i*570,565,450,49,{fontFamily:'Caveat'}),
      text(body,155+i*570,660,430,29,{fontFamily:'DM Sans',height:130,lineHeight:1.4}),
    ]),
  ]),
  page('Editar',[
    paperImage('corner-off',1370,130,440,740,{opacity:.65,rotation:5}),
    text('O que fica?\nO que sai?',115,235,1180,130),
    text('Guarde o que sustenta a ideia.\nRetire o que só ocupa espaço.',125,630,1000,45,{fontFamily:'DM Sans',lineHeight:1.4}),
    caption('Próximo passo: uma versão que possa ser mostrada.',125,960,1400),
  ]),
];
const landscapes=[
  page('Capa',[
    photos('436535',850,70,960,815),
    paperImage('torn-edge-cream',710,70,160,815),
    text('Olhar a\npaisagem',100,220,650,106,{fill:blue}),
    caption('Cor, movimento e distância na pintura.',110,785,640),
    caption('Vincent van Gogh · Campo de trigo com ciprestes · 1889 · The Met, CC0',850,915,960),
  ]),
  page('Cor e movimento',[
    photos('436535',105,100,1000,760),
    text('O céu também\nse move.',1200,160,610,72,{fill:blue}),
    text('Observe as curvas das nuvens e as linhas do campo. Procure onde o olhar desacelera e onde ele ganha velocidade.',1200,415,580,36,{fontFamily:'DM Sans',height:340,lineHeight:1.4}),
    caption('Que parte da pintura você percebeu primeiro?',110,940,1400),
  ]),
  page('Luz e distância',[
    text('Veneza, entre\na água e a luz.',110,130,1650,90,{fill:blue}),
    photos('437853',105,420,1060,560),
    text('Compare os planos da imagem: a margem próxima, a cidade e o céu. Como a cor muda a sensação de distância?',1280,490,500,39,{fontFamily:'DM Sans',height:360,lineHeight:1.4}),
    caption('J. M. W. Turner · Veneza, vista da Salute · 1840 · The Met, CC0',110,1005,1300),
  ]),
];
export const collagePresentationTemplates:Template[]=[
 {id:'axis-notebook-workshop',title:'Caderno de criação · Oficina de ideias',category:'Apresentações',width:1920,height:1080,color:paper,page:notebook[0],pages:notebook,featured:true},
 {id:'axis-landscape-study',title:'Olhar a paisagem · Arte e observação',category:'Apresentações',width:1920,height:1080,color:paper,page:landscapes[0],pages:landscapes,featured:true},
];
