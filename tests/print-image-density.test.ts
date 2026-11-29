import {expect,test} from 'vitest';
import {imagePrintDensity} from '../src/printQuality';
test('physical image resolution changes with printed size, not export DPI',()=>{
 expect(imagePrintDensity(1000,2000,10,20)).toBeCloseTo(254);
 expect(imagePrintDensity(1000,2000,20,40)).toBeCloseTo(127);
 expect(imagePrintDensity(3000,2000,25.4,25.4)).toBeCloseTo(200);
 expect(imagePrintDensity(100,100,0,10)).toBeNull();
 expect(imagePrintDensity(100,100,Infinity,10)).toBeNull();
});
