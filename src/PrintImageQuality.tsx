import {useEffect,useState} from 'react';
import {imagePrintDensity} from './printQuality';
export function PrintImageQuality({src,widthCm,heightCm,cropped=false}:{src:string;widthCm:number;heightCm:number;cropped?:boolean}) {
 const [pixels,setPixels]=useState<{width:number;height:number}|null>(null);
 useEffect(()=>{let active=true;setPixels(null);const image=new Image();image.onload=()=>{if(active)setPixels({width:image.naturalWidth,height:image.naturalHeight})};image.src=src;return()=>{active=false;image.onload=null;};},[src]);
 if(!pixels)return null;
 const density=imagePrintDensity(pixels.width,pixels.height,widthCm,heightCm);
 return <div className="print-image-quality" role="status"><strong>Imagem original · {pixels.width} × {pixels.height} px</strong>{!cropped&&density!==null&&<span>Resolução nesta medida: aproximadamente {Math.round(density)} ppi.</span>}<small>{cropped?'O recorte e a ampliação afetam a resolução final.':'O tamanho em centímetros muda a densidade de pixels na impressão.'} Exportar com mais DPI não cria detalhes na foto.</small></div>;
}
