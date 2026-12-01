import {test} from 'node:test';import assert from 'node:assert/strict';
import {composeEditableDesign} from './editableComposition.mjs';import {getCatalog} from './catalog.mjs';import {renderPreview} from './preview.mjs';
test('free compositions support real catalog icons, custom curves and outlined shapes',async()=>{
 const catalog=await getCatalog(),icon=catalog.elements.find(e=>e.paths);
 const doc=composeEditableDesign({title:'Visual completo',width:1080,height:1350,pages:[{background:'#f4f7fc',layers:[{kind:'vector',name:'Ícone',assetId:icon.id,x:80,y:80,width:96,height:96,fill:'#1556f5'},{kind:'vector',name:'Onda',x:0,y:1150,width:1080,height:200,fill:'#1556f5',style:'solid',viewBox:[1080,200],paths:[{tag:'path',attrs:{d:'M0 200V150 Q540 0 1080 70V200Z'}}]},{kind:'ellipse',name:'Contorno',x:600,y:200,width:350,height:350,fill:'#ffffff',opacity:0.8,stroke:'#1556f5',strokeWidth:24}]}]},catalog);
 assert.equal(doc.pages[0].elements[0].kind,'vector');assert(doc.pages[0].elements[0].vectorPaths.length);
 const svg=await renderPreview(doc);assert(svg.includes('M0 200V150'));assert(svg.includes('stroke-width="24"'));
 assert.throws(()=>composeEditableDesign({title:'Unsafe',width:1080,height:1080,pages:[{layers:[{kind:'vector',x:0,y:0,width:20,height:20,fill:'#000000',paths:[{tag:'script',attrs:{}}]}]}]},catalog));
});
