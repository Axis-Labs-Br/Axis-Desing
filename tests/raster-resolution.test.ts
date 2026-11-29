import {expect,it} from 'vitest';
import {withPrintResolution} from '../src/rasterResolution';
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
function chunks(bytes:Uint8Array){const result:Record<string,Uint8Array[]>={};const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(let offset=8;offset<bytes.length;){const size=view.getUint32(offset);const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));(result[type]??=[]).push(bytes.slice(offset+8,offset+8+size));offset+=size+12;}return result;}
it('stores 600dpi in PNG and replaces prior density without changing compressed pixels',async()=>{
 const source=new Uint8Array(Buffer.from(png,'base64'));
 const blob=await withPrintResolution(new Blob([source],{type:'image/png'}),300);
 const result=new Uint8Array(await(await withPrintResolution(blob,600)).arrayBuffer());
 const parsed=chunks(result);expect(parsed.pHYs).toHaveLength(1);
 const density=new DataView(parsed.pHYs[0].buffer);expect(density.getUint32(0)).toBe(23622);expect(density.getUint32(4)).toBe(23622);expect(density.getUint8(8)).toBe(1);
 expect(parsed.IDAT).toEqual(chunks(source).IDAT);
});
it('adds and updates JPEG JFIF print density without changing image data',async()=>{
 const minimal=new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'});
 const first=await withPrintResolution(minimal,300);
 const bytes=new Uint8Array(await(await withPrintResolution(first,600)).arrayBuffer());
 expect(bytes.length).toBe(22);expect(String.fromCharCode(...bytes.slice(6,11))).toBe('JFIF\0');expect(bytes[13]).toBe(1);
 expect((bytes[14]<<8)|bytes[15]).toBe(600);expect((bytes[16]<<8)|bytes[17]).toBe(600);
 expect([...bytes.slice(-2)]).toEqual([255,217]);
});
