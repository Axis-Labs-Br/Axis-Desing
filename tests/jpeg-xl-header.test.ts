import { expect,it } from 'vitest';
import { readJxlDimensions,validateJxlDimensions } from '../src/jpegXLHeader';
function header(width:number,height:number) {
  const bits:number[]=[];const append=(n:number,count:number)=>{for(let i=0;i<count;i++)bits.push(Math.floor(n/2**i)%2);};
  append(0,1);append(3,2);append(height-1,30);append(0,3);append(3,2);append(width-1,30);
  const raw=new Uint8Array(2+Math.ceil(bits.length/8));raw.set([255,10]);bits.forEach((b,i)=>raw[2+(i>>3)]|=b<<(i&7));return raw;
}
function boxed(type:string,data:Uint8Array){const bytes=new Uint8Array(data.length+8);new DataView(bytes.buffer).setUint32(0,bytes.length);bytes.set([...type].map(s=>s.charCodeAt(0)),4);bytes.set(data,8);return bytes;}
const signature=new Uint8Array([0,0,0,12,74,88,76,32,13,10,135,10]);
it('rejects oversized raw and container dimensions from their headers, before any codec runs',()=>{
  expect(readJxlDimensions(header(2100,2970).buffer)).toEqual({width:2100,height:2970});
  const box=boxed('jxlc',header(2100,2970));const container=new Uint8Array(signature.length+box.length);container.set(signature);container.set(box,12);
  expect(readJxlDimensions(container.buffer)).toEqual({width:2100,height:2970});
  expect(()=>readJxlDimensions(header(10000,5000).buffer)).toThrow(/40 megapixels/);
  expect(()=>validateJxlDimensions(32768,1)).toThrow(/32.767/);
  expect(()=>readJxlDimensions(new Uint8Array([255,10]).buffer)).toThrow(/inválido|incompleto/);
  new DataView(container.buffer).setUint32(12,0xffffffff);
  expect(()=>readJxlDimensions(container.buffer)).toThrow(/inválido|incompleto/);
});
it('handles a codestream header split across ordered jxlp boxes',()=>{
  const raw=header(640,480);
  const first=new Uint8Array(7);first.set(raw.subarray(0,3),4);
  const last=new Uint8Array(4+raw.length-3);new DataView(last.buffer).setUint32(0,0x80000001);last.set(raw.subarray(3),4);
  const a=boxed('jxlp',first),b=boxed('jxlp',last);const container=new Uint8Array(12+a.length+b.length);container.set(signature);container.set(a,12);container.set(b,12+a.length);
  expect(readJxlDimensions(container.buffer)).toEqual({width:640,height:480});
  new DataView(container.buffer).setUint32(12+a.length+8,0x80000003);
  expect(()=>readJxlDimensions(container.buffer)).toThrow(/inválido|incompleto/);
});
