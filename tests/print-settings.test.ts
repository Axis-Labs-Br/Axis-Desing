import { describe, expect, it } from 'vitest';
import { printSize, printPixels, withPrintDensity } from '../src/printSettings';
import { createDocument, parseDocument } from '../src/model';

describe('physical print output',()=>{
  it('keeps A4 dimensions independent of pixel resolution and validates document metadata',()=>{
    const doc=createDocument('A4',2100,2970);
    expect(printSize(parseDocument(doc))).toEqual({width:210,height:297});
    expect(printPixels(210,600)).toBe(4961);
    expect(printPixels(297,1200)).toBe(14031);
    expect(printSize({...doc,printFormat:undefined,width:1080,height:1080})).toBeNull();
    expect(()=>parseDocument({...doc,width:1080,height:1080})).toThrow();
  });
  it('writes one correct PNG density chunk even after changing DPI twice',async()=>{
    const source=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
    const first=await withPrintDensity(new Blob([source],{type:'image/png'}),600);
    const result=new Uint8Array(await (await withPrintDensity(first,1200)).arrayBuffer());
    let count=0;
    for(let pos=8;pos+12<=result.length;){
      const view=new DataView(result.buffer,pos);
      if(String.fromCharCode(...result.subarray(pos+4,pos+8))==='pHYs'){
        count++;expect(view.getUint32(8)).toBe(47244);expect(view.getUint32(12)).toBe(47244);expect(result[pos+16]).toBe(1);
      }
      pos+=view.getUint32(0)+12;
    }
    expect(count).toBe(1);
  });
  it('replaces JFIF density without changing the compressed JPEG payload',async()=>{
    const jpeg=new Blob([new Uint8Array([255,216,255,224,0,16,74,70,73,70,0,1,1,0,0,1,0,1,0,0,255,218,1,2,3,255,217])],{type:'image/jpeg'});
    const bytes=new Uint8Array(await (await withPrintDensity(jpeg,600)).arrayBuffer());
    expect(bytes[13]).toBe(1);
    expect((bytes[14]<<8)|bytes[15]).toBe(600);
    expect((bytes[16]<<8)|bytes[17]).toBe(600);
    expect([...bytes.slice(20)]).toEqual([255,218,1,2,3,255,217]);
  });
});
