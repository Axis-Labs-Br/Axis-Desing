import {expect,it} from 'vitest';
import {clipboardImageFile} from '../src/clipboardImages';
it('recognizes a JPEG XL clipboard file even when the source supplies an empty MIME type',()=>{
 const file = new File([new Uint8Array([255,10])],'foto.JXL',{type:''});
 const transfer={items:[],files:[file]} as unknown as DataTransfer;
 expect(clipboardImageFile(transfer)).toBe(file);
 const other=new File(['text'],'anotacoes.txt');
 expect(clipboardImageFile({items:[],files:[other]} as unknown as DataTransfer)).toBeNull();
});
