import { useEffect, useRef, useState } from 'react';
import { Link2, Unlink } from 'lucide-react';
import type { CornerName, DesignElement } from './model';
import { isCornerRoundingEnabled, resolveCornerRadii } from './elementGeometry';
import { RangeInput } from './RangeInput';
import './corner-controls.css';

const corners: {name:CornerName;label:string;rotation:number}[] = [
  {name:'topLeft',label:'Superior esquerdo',rotation:0},
  {name:'topRight',label:'Superior direito',rotation:90},
  {name:'bottomLeft',label:'Inferior esquerdo',rotation:270},
  {name:'bottomRight',label:'Inferior direito',rotation:180},
];
export function CornerControls({element,onChange,onCheckpoint}:{element:DesignElement;onChange:(change:Partial<DesignElement>,commit?:boolean)=>void;onCheckpoint:()=>void}) {
  const radii=resolveCornerRadii(element);
  const enabled=isCornerRoundingEnabled(element);
  const maximum=Math.min(element.width,element.height)/2;
  const values=Object.values(radii);
  const average=values.reduce((a,b)=>a+b,0)/4;
  const percent=(radius:number)=>maximum>0?Math.round(radius/maximum*100):0;
  const [linked,setLinked]=useState(()=>!element.cornerRadii || values.every(value=>Math.abs(value-values[0])<.001));
  const dragging=useRef(false);
  useEffect(()=>{if(values.some(value=>Math.abs(value-values[0])>.001))setLinked(false);},[radii.topLeft,radii.topRight,radii.bottomLeft,radii.bottomRight]);
  const setUniform=(value:number,commit=true)=>{setLinked(true);onChange({radius:maximum*Math.max(0,Math.min(100,value))/100,cornerRadii:undefined,cornerRoundingEnabled:true},commit);};
  return <section className="corner-controls" aria-label="Cantos do elemento">
    <button type="button" className={`corner-rounding-toggle ${enabled?'active':''}`} aria-pressed={enabled} onClick={()=>onChange({cornerRoundingEnabled:!enabled})}>
      <span>Arredondar cantos</span><span className="corner-rounding-switch"><span>{enabled?'Ligado':'Desligado'}</span><i/></span>
    </button>
    {enabled && <>
      <div className="corner-controls-mode"><span>Cantos</span><button type="button" aria-label="Vincular os quatro cantos" aria-pressed={linked} onClick={()=>{if(linked)setLinked(false);else setUniform(percent(average));}} title={linked?'Alterar cada canto separadamente':'Aplicar o mesmo valor aos quatro cantos'}>{linked?<Link2 size={15}/>:<Unlink size={15}/>}<span>{linked?'Vinculados':'Independentes'}</span></button></div>
      <div className="corner-controls-grid">
        {corners.map(corner=><label key={corner.name} className="corner-control-field"><span><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" style={{transform:`rotate(${corner.rotation}deg)`}}><path d="M3 13V7a4 4 0 0 1 4-4h6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>{corner.label}</span><div><input type="number" inputMode="numeric" aria-label={`Canto ${corner.label.toLowerCase()} (%)`} min={0} max={100} step={1} value={percent(radii[corner.name])} onChange={event=>{
          const value=Number(event.target.value);if(!Number.isFinite(value))return;
          if(linked)setUniform(value);else onChange({cornerRadii:{...radii,[corner.name]:maximum*Math.max(0,Math.min(100,value))/100},cornerRoundingEnabled:true});
        }}/><small>%</small></div></label>)}
      </div>
      <label className="field-label corner-controls-general">Arredondamento geral <span>{percent(average)}%</span><RangeInput aria-label="Arredondamento geral dos cantos" min={0} max={100} value={percent(average)} onPointerDown={()=>{onCheckpoint();dragging.current=true;}} onPointerUp={()=>{dragging.current=false;}} onPointerCancel={()=>{dragging.current=false;}} onBlur={()=>{dragging.current=false;}} onChange={event=>setUniform(Number(event.target.value),!dragging.current)}/></label>
    </>}
  </section>;
}
