import {expect,it} from 'vitest';
import {parseDocument} from '../src/model';
import {composeEditableDesign} from '../server/ai/editableComposition.mjs';
import {getCatalog} from '../server/ai/catalog.mjs';
it('imports MCP layer projects through the real editor document validator',async()=>{
 const doc=composeEditableDesign({title:'Arquitetura',width:2100,height:2970,printFormat:'a4',pages:[{background:'#ffffff',layers:[
  {kind:'text',x:100,y:100,width:1200,height:300,text:'Espaço para viver',fontFamily:'Inter',fontSize:96,fontWeight:'700',fill:'#242735'},
  {kind:'rect',x:100,y:500,width:500,height:10,fill:'#8E3152'},
  {kind:'image',x:100,y:600,width:1000,height:1000,src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='},
 ]}]},await getCatalog());
 const parsed=parseDocument(JSON.parse(JSON.stringify(doc)));
 expect(parsed.printFormat).toBe('a4');expect(parsed.pages[0].elements.map(e=>e.kind)).toEqual(['text','rect','image']);
 expect(parsed.pages[0].elements[0].fontWeight).toBe(700);
 expect(parsed.pages[0].elements.every(e=>!e.locked && !e.hidden)).toBe(true);
});
