import https from 'node:https';
import {lookup} from 'node:dns/promises';
const resolve4=async host=>(await lookup(host,{family:4,all:true})).map(item=>item.address);
import {BlockList,isIP} from 'node:net';
import sharp from 'sharp';
const blocked=new BlockList();
for(const [ip,prefix]of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]])blocked.addSubnet(ip,prefix,'ipv4');
export const isPublicImageAddress=ip=>isIP(ip)===4&&!blocked.check(ip,'ipv4');
export async function downloadDesignImage(input,{resolve=resolve4}={}){
 const deadline=Date.now()+15000;
 async function fetchImage(value,hops=0){
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443')||url.hostname.endsWith('.')||url.hostname.length>253)throw new Error('Use uma URL HTTPS pública, sem credenciais ou porta personalizada.');
  const addresses=await Promise.race([isIP(url.hostname)?Promise.resolve([url.hostname]):resolve(url.hostname),new Promise((_,reject)=>{const t=setTimeout(()=>reject(new Error('DNS expirou.')),Math.max(1,deadline-Date.now()));t.unref();})]);
  if(!addresses.length||addresses.some(ip=>!isPublicImageAddress(ip)))throw new Error('Endereços privados, locais ou reservados não são permitidos.');
  if(Date.now()>=deadline)throw new Error('O download excedeu o tempo.');
  return new Promise((resolve,reject)=>{
   const request=https.get(url,{lookup:(_host,options,cb)=>options.all?cb(null,[{address:addresses[0],family:4}]):cb(null,addresses[0],4),headers:{Accept:'image/png,image/jpeg,image/webp','User-Agent':'AxisDesign-MCP/1.0'},timeout:Math.max(1,deadline-Date.now())},response=>{
    if([301,302,303,307,308].includes(response.statusCode)){
     response.resume();if(hops>=3||!response.headers.location)return reject(new Error('Redirecionamentos demais.'));
     fetchImage(new URL(response.headers.location,url).href,hops+1).then(resolve,reject);return;
    }
    if(response.statusCode!==200){response.resume();reject(new Error('Não foi possível baixar a imagem pública.'));return;}
    if(Number(response.headers['content-length'])>10000000){response.destroy();reject(new Error('Use uma imagem de até 10 MB.'));return;}
    const chunks=[];let size=0;response.on('data',chunk=>{size+=chunk.length;if(size>10000000){response.destroy();reject(new Error('Use uma imagem de até 10 MB.'));}else chunks.push(chunk);});response.on('end',()=>resolve(Buffer.concat(chunks)));response.on('error',reject);
   });request.on('timeout',()=>request.destroy(new Error('O download excedeu o tempo.')));request.on('error',reject);
  });
 }
 const data=await fetchImage(input);
 const image=sharp(data,{limitInputPixels:40000000,failOn:'error'}).timeout({seconds:10});
 const info=await image.metadata();
 if(!['png','jpeg','webp'].includes(info.format)||!info.width||!info.height||info.width>32767||info.height>32767)throw new Error('Use PNG, JPEG ou WebP válido, até 40 megapixels.');
 const normalized=await image.rotate().png().toBuffer();
 if(normalized.length>10000000)throw new Error('A imagem normalizada excede 10 MB. Escolha uma versão menor.');
 return `data:image/png;base64,${normalized.toString('base64')}`;
}
export async function resolveDesignImages(input,options){
 const output=structuredClone(input),cache=new Map();let count=0,total=0;
 for(const page of output.pages)for(const layer of page.layers){
  if(layer.kind!=='image'||!layer.url)continue;
  if(layer.src||layer.assetId)throw new Error('Use apenas url, src ou assetId para cada imagem.');
  if(!cache.has(layer.url)){if(++count>8)throw new Error('Use até 8 URLs diferentes por projeto.');const src=await downloadDesignImage(layer.url,options);total+=src.length;if(total>28000000)throw new Error('As imagens incorporadas excedem o limite do projeto.');cache.set(layer.url,src);}
  layer.src=cache.get(layer.url);delete layer.url;
 }
 return output;
}
