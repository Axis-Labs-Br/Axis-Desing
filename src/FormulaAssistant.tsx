import { useState } from 'react';
import { Modal } from './ui';
import { parseRange } from './spreadsheet';

const formulas=[['SOMA','Somar','Total de valores'],['MEDIA','Calcular média','Média dos números'],['MIN','Menor valor','Encontre o mínimo'],['MAX','Maior valor','Encontre o máximo'],['CONT.NUM','Contar números','Quantas células têm números']] as const;
export function FormulaAssistant({initialRange,target,onInsert,onClose}:{initialRange:string;target:string;onInsert:(formula:string)=>void;onClose:()=>void}){
  const [range,setRange]=useState(initialRange),[fn,setFn]=useState<string>('SOMA');
  const parsed=parseRange(range),destination=parseRange(target);
  const circular=!!parsed&&!!destination&&destination.start.row>=parsed.start.row&&destination.start.row<=parsed.end.row&&destination.start.column>=parsed.start.column&&destination.start.column<=parsed.end.column;
  const valid=!!parsed&&!circular;
  return <Modal title="Inserir uma fórmula" subtitle={`O resultado será colocado em ${target}.`} onClose={onClose}>
    <div className="formula-recipes">{formulas.map(([id,title,detail])=><button key={id} type="button" aria-pressed={fn===id} onClick={()=>setFn(id)}><strong>{title}</strong><small>{detail}</small></button>)}</div>
    <label className="field-label">Quais células entram no cálculo?<input className="text-input" aria-label="Intervalo da fórmula" placeholder="B2:B8" value={range} onChange={e=>setRange(e.target.value.toUpperCase())}/></label>
    <p className="formula-code">={fn}({range})</p>
    {circular&&<p role="alert">Escolha um intervalo que não inclua a célula {target}, onde ficará o resultado.</p>}
    <div className="modal-footer"><button className="secondary" onClick={onClose}>Cancelar</button><button className="primary" disabled={!valid} onClick={()=>{onInsert(`=${fn}(${range})`);onClose();}}>Inserir em {target}</button></div>
  </Modal>;
}
