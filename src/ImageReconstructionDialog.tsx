import { useEffect, useRef, useState } from 'react';
import { Layers, LoaderCircle, ScanLine } from 'lucide-react';
import { Modal } from './ui';
import { Scene, wrapText } from './Scene';
import { pageFontFaces } from './fontLibrary';
import type { DesignDocument } from './model';
import { buildReconstructedDocument, prepareReconstructionImage } from './imageReconstruction';
import type { ReconstructionPlan } from './imageReconstruction';
import './image-reconstruction.css';

export function ImageReconstructionDialog({src,onClose,onApply}: {
  src:string;
  onClose:()=>void;
  onApply:(document:DesignDocument)=>Promise<boolean>;
}) {
  const [busy,setBusy]=useState(false);
  const [opening,setOpening]=useState(false);
  const [phase,setPhase]=useState('');
  const [segment,setSegment]=useState(false);
  const [segmentationStatus,setSegmentationStatus]=useState<{available:boolean;message:string}|null>(null);
  const [error,setError]=useState('');
  const [result,setResult]=useState<{document:DesignDocument;plan:ReconstructionPlan}|null>(null);
  const request=useRef<AbortController|null>(null);
  const mounted=useRef(true);
  useEffect(()=>{
    mounted.current=true;
    setResult(null);setError('');setSegment(false);setSegmentationStatus(null);
    const statusRequest=new AbortController();
    fetch('/api/ai/segmentation/status',{credentials:'same-origin',signal:statusRequest.signal})
      .then(async response=>{if(!response.ok)throw new Error('Status indisponível.');return response.json();})
      .then(data=>{if(!statusRequest.signal.aborted)setSegmentationStatus({available:data.available===true,message:String(data.message || 'Segmentação opcional no servidor.')});})
      .catch(()=>{if(!statusRequest.signal.aborted)setSegmentationStatus({available:false,message:'Não foi possível verificar o SAM 2 no servidor.'});});
    return ()=>{mounted.current=false;request.current?.abort();statusRequest.abort();};
  },[src]);
  const close=()=>{if(opening)return;request.current?.abort();onClose();};
  async function analyze() {
    request.current?.abort();
    const controller=new AbortController();request.current=controller;
    const timer=setTimeout(()=>controller.abort(new Error('A análise demorou para responder. Tente uma imagem menor.')),360_000);
    setBusy(true);setResult(null);setError('');setPhase('Preparando uma cópia para análise…');
    try {
      const prepared=await prepareReconstructionImage(src,controller.signal);
      setPhase('Identificando textos, formas e regiões da imagem…');
      const response=await fetch('/api/ai/reconstruct',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...prepared,title:'Imagem reconstruída'}),signal:controller.signal});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error || 'Não foi possível analisar a imagem.');
      const plan=data as ReconstructionPlan;
      if(controller.signal.aborted)return;
      if(segment && segmentationStatus?.available) {
        setPhase('Separando os objetos com SAM 2…');
        const segmentationResponse=await fetch('/api/ai/segment-image',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...prepared,layers:plan.layers}),signal:controller.signal});
        const segmentation=await segmentationResponse.json();
        if(!segmentationResponse.ok)throw new Error(segmentation.error || 'Não foi possível separar os objetos com SAM 2.');
        if(!Array.isArray(segmentation.masks))throw new Error('A segmentação não retornou máscaras válidas.');
        for(const item of segmentation.masks) {
          if(!Number.isInteger(item.layerIndex) || !plan.layers[item.layerIndex] || plan.layers[item.layerIndex].kind!=='image' || typeof item.mask!=='string')
            throw new Error('A segmentação retornou uma camada inválida.');
          plan.layers[item.layerIndex].alphaMask=item.mask;
        }
        if(Array.isArray(segmentation.notes))plan.notes=[...(plan.notes || []),...segmentation.notes];
        const recovered=segmentation.masks.length;
        plan.notes=[...(plan.notes || []),`${recovered} ${recovered===1?'objeto recebeu':'objetos receberam'} máscara de transparência. Confira bordas e detalhes antes de aplicar.`];
      }
      setPhase('Montando as camadas editáveis…');
      const document=await buildReconstructedDocument(src,plan,controller.signal);
      document.fonts=await pageFontFaces(document.pages);
      const measurement=window.document.createElement('canvas').getContext('2d');
      let fitted=0;
      for(const layer of document.pages[0].elements) {
        if(layer.kind!=='text')continue;
        const before=layer.fontSize || 16;
        const minimum=Math.min(before,8);
        for(let attempt=0;attempt<100 && (layer.fontSize || 16)>minimum;attempt++) {
          const size=layer.fontSize || 16;
          const lines=wrapText(layer);
          if(measurement)measurement.font=`${layer.fontWeight || 400} ${size}px "${layer.fontFamily || 'Inter'}"`;
          const textWidth=measurement?Math.max(...lines.map(line=>measurement.measureText(line).width)):0;
          if(lines.length*size*(layer.lineHeight || 1.15)<=layer.height && textWidth<=layer.width)break;
          layer.fontSize=Math.max(minimum,size*.92);
        }
        if((layer.fontSize || 16)<before)fitted++;
      }
      if(fitted)plan.notes=[...(plan.notes || []),`O tamanho de ${fitted} ${fitted===1?'texto foi ajustado':'textos foram ajustados'} para caber nas caixas reconhecidas. Revise a tipografia no editor.`];
      if(mounted.current && !controller.signal.aborted)setResult({document,plan});
    } catch(err) {
      if(mounted.current && request.current===controller) {
        if(controller.signal.aborted && controller.signal.reason instanceof Error && controller.signal.reason.name!=='AbortError')setError(controller.signal.reason.message);
        else if(!controller.signal.aborted)setError(err instanceof Error?err.message:'Não foi possível reconstruir a imagem.');
      }
    } finally {
      clearTimeout(timer);
      if(mounted.current && request.current===controller)setBusy(false);
    }
  }
  async function apply() {
    if(!result || opening)return;
    setOpening(true);setError('');
    try {
      const applied=await onApply(result.document);
      if(applied && mounted.current)onClose();
      else if(!applied && mounted.current)setError('Não foi possível abrir o novo projeto. A prévia continua disponível.');
    } catch(err) {if(mounted.current)setError(err instanceof Error?err.message:'Não foi possível salvar a reconstrução.');}
    finally {if(mounted.current)setOpening(false);}
  }
  const layers=result?.document.pages[0].elements || [];
  const texts=layers.filter(layer=>layer.kind==='text').length;
  const shapes=layers.filter(layer=>layer.kind==='rect' || layer.kind==='ellipse').length;
  const crops=layers.filter(layer=>layer.kind==='image').length;
  return <Modal title="Transformar imagem em camadas" subtitle="Reconstrução assistida por IA. Confira a prévia antes de criar um novo projeto." onClose={close} wide className="image-reconstruction-modal">
    <div className="image-reconstruction">
      <section className="image-reconstruction-segmentation">
        <label className="checkbox-field"><input type="checkbox" checked={segment} disabled={busy || opening || !segmentationStatus?.available} onChange={event=>{setSegment(event.target.checked);setResult(null);setError('');}} />Separar objetos com SAM 2</label>
        <p className="field-hint">{segmentationStatus?.message || 'Verificando segmentação opcional no servidor…'}</p>
        {segment && <p className="field-hint">Objetos identificados recebem máscaras de transparência. O processamento pode demorar mais e o fundo oculto não é reconstruído.</p>}
      </section>
      <div className="image-reconstruction-comparison">
        <figure><figcaption>Imagem original</figcaption><div className="image-reconstruction-art checkerboard"><img src={src} alt="Imagem original para reconstrução" /></div></figure>
        <figure><figcaption>Reconstrução editável</figcaption><div className="image-reconstruction-art checkerboard" aria-busy={busy}>
          {result?<Scene page={result.document.pages[0]} width={result.document.width} height={result.document.height}/>:<div className="image-reconstruction-empty">{busy?<><LoaderCircle className="spin" size={28}/><span role="status">{phase}</span><small>A análise pode levar alguns minutos no modelo local.</small></>:<><ScanLine size={30}/><span>Analise a imagem para identificar camadas.</span></>}</div>}
        </div></figure>
      </div>
      {result && <section className="image-reconstruction-report" aria-label="Resultado da reconstrução">
        <strong><Layers size={17}/>{layers.length} camadas reconstruídas</strong>
        <div className="image-reconstruction-counts"><span>{texts} {texts===1?'texto':'textos'}</span><span>{shapes} {shapes===1?'forma':'formas'}</span><span>{crops} {crops===1?'recorte de imagem':'recortes de imagem'}</span></div>
        {result.plan.model && <small>Modelo: {result.plan.model}</small>}
        {Array.isArray(result.plan.notes) && result.plan.notes.length>0 && <ul>{result.plan.notes.slice(0,10).map((note,index)=><li key={index}>{String(note).slice(0,600)}</li>)}</ul>}
      </section>}
      <p className="image-reconstruction-limit">Textos reconhecidos e formas simples viram objetos nativos. Sem segmentação, fotos e ilustrações viram recortes retangulares. Com SAM 2, os objetos identificados podem virar imagens com transparência para mover e redimensionar separadamente; cada objeto ainda é raster, não vetor. O modelo pode omitir elementos. Fontes, posições e fundo são aproximações e podem precisar de ajuste. Não há recuperação garantida de todos os elementos nem do fundo escondido atrás deles.</p>
      <p className="field-hint">A análise usa a imagem selecionada e o modelo visual configurado no servidor. Ao aplicar, uma cópia separada é criada; a imagem original permanece no projeto atual.</p>
      {error && <p className="image-reconstruction-error" role="alert">{error}</p>}
      <div className="modal-footer"><button type="button" className="secondary" disabled={opening} onClick={close}>{busy?'Cancelar análise':'Cancelar'}</button>
        <button type="button" className={result?'secondary':'primary'} disabled={busy || opening} onClick={()=>void analyze()}>{busy?<LoaderCircle className="spin" size={16}/>:<ScanLine size={16}/>} {result?'Analisar novamente':'Analisar imagem'}</button>
        {result && <button type="button" className="primary" disabled={busy || opening} onClick={()=>void apply()}>{opening?<LoaderCircle className="spin" size={16}/>:<Layers size={16}/>} Criar projeto editável</button>}
      </div>
    </div>
  </Modal>;
}
