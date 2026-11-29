import {expect,it} from 'vitest';
import {reconstructionBox} from '../src/imageReconstruction';
it('maps normalized analysis coordinates to original pixels independently of preview resolution',()=>{
 expect(reconstructionBox({x:250,y:100,width:500,height:800},4000,2000)).toEqual({x:1000,y:200,width:2000,height:1600});
 expect(()=>reconstructionBox({x:900,y:0,width:200,height:100},4000,2000)).toThrow();
 expect(()=>reconstructionBox({x:0,y:0,width:NaN,height:100},4000,2000)).toThrow();
 expect(()=>reconstructionBox({x:0,y:0,width:0,height:100},4000,2000)).toThrow();
});
