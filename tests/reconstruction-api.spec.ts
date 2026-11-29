import {expect,test,request} from '@playwright/test';
test('reconstruction endpoints require login, same origin and bounded valid JSON',async({page})=>{
 const anonymous=await request.newContext({baseURL:'http://127.0.0.1:4332',storageState:{cookies:[],origins:[]}});
 try{expect((await anonymous.post('/api/ai/reconstruct',{data:{}})).status()).toBe(401);expect((await anonymous.post('/api/ai/segment-image',{data:{}})).status()).toBe(401);}finally{await anonymous.dispose();}
 for(const endpoint of ['/api/ai/reconstruct','/api/ai/segment-image']){
  expect((await page.request.post(endpoint,{headers:{Origin:'https://invalid.example'},data:{}})).status()).toBe(403);
  expect((await page.request.post(endpoint,{headers:{'Content-Type':'text/plain'},data:'{}'})).status()).toBe(415);
  expect((await page.request.post(endpoint,{data:{image:'https://invalid.example/image.png',width:100,height:100,layers:[]}})).status()).toBe(400);
 }
});
