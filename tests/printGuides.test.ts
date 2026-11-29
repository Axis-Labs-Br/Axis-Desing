import { expect, it } from 'vitest';
import { printGuideRect } from '../src/PrintGuides';
it('converts independent A4 margins from millimeters without changing the page dimensions', () => {
  expect(printGuideRect(2100, 2970, {left: 3, right: 9, top: 7, bottom: 12})).toEqual({x:30,y:70,width:1980,height:2780});
  expect(printGuideRect(2100,2970,{left:0,right:0,top:0,bottom:0})).toEqual({x:0,y:0,width:2100,height:2970});
  const scaled = printGuideRect(4200,5940,{left:5,right:5,top:5,bottom:5});
  expect(scaled).toEqual({x:100,y:100,width:4000,height:5740});
});
