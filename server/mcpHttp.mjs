import {createMcpOAuth} from './mcpOAuth.mjs';
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual,createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {createAxisMcp} from './ai/mcp.mjs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
export function createAxisMcpHttp({token,allowedHosts=['127.0.0.1:4333','localhost:4333'],allowedOrigins=[],publicUrl}={}) {
 if(typeof token!=='string'||token.length<32)throw new Error('Configure AXIS_MCP_TOKEN com pelo menos 32 caracteres.');
 const origins=new Set([...allowedOrigins,...(publicUrl?[new URL(publicUrl).origin]:[])]);
 const artifacts=new Map();let active=0;
 const oauth=publicUrl?createMcpOAuth({issuer:publicUrl.replace(/\/$/,''),secret:token}):null;
 const reply=(res,status,message)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:message}));};
 return createServer(async(req,res)=>{
  if(!allowedHosts.includes(req.headers.host))return reply(res,403,'Host não permitido.');
  const url=new URL(req.url,'http://localhost');
  if(oauth && ['/register','/token'].includes(url.pathname) || oauth && url.pathname.startsWith('/.well-known/')) {if(await oauth.handle(req,res,url))return;}
  if(req.headers.origin&&!origins.has(req.headers.origin)){console.warn('MCP origin rejected',JSON.stringify({path:url.pathname,origin:req.headers.origin}));return reply(res,403,'Origem não permitida.');}
  if(req.headers.origin){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Expose-Headers','WWW-Authenticate,Mcp-Session-Id,Mcp-Protocol-Version');}
  if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Methods':'POST,GET,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type,Accept,Mcp-Protocol-Version,Mcp-Session-Id','Access-Control-Max-Age':'600'});res.end();return;}
  if(oauth && await oauth.handle(req,res,url))return;
  // A scoped expiring signature authorizes only this artifact, never MCP tools.
  if(req.method==='GET' && /^\/artifacts\/[0-9a-f-]{36}$/.test(url.pathname) && url.searchParams.has('signature')){
   const expires=Number(url.searchParams.get('expires')),signature=Buffer.from(url.searchParams.get('signature')||'');
   const expected=Buffer.from(createHmac('sha256',token).update(`${url.pathname}:${expires}`).digest('hex'));
   if(!Number.isSafeInteger(expires)||expires<Date.now()||expires>Date.now()+1800000||signature.length!==expected.length||!timingSafeEqual(signature,expected))return reply(res,403,'Link expirado ou inválido. Peça um novo download à IA.');
   const target=new URL(`../.axis-data/ai-exports/${url.pathname.slice(11)}.axis`,import.meta.url);
   try{const data=await readFile(target);res.writeHead(200,{'Content-Type':'application/json','Content-Disposition':'attachment; filename="design.axis"','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});res.end(data);}catch{reply(res,404,'Arquivo não encontrado.');}return;
  }
  const supplied=Buffer.from(req.headers.authorization?.replace(/^Bearer /,'')||'');const expected=Buffer.from(token);
  if(!(supplied.length===expected.length&&timingSafeEqual(supplied,expected))&&!oauth?.valid(supplied.toString())){res.setHeader('WWW-Authenticate',publicUrl?`Bearer resource_metadata="${publicUrl}/.well-known/oauth-protected-resource/mcp"`:'Bearer');return reply(res,401,'Token obrigatório.');}
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(req.method==='GET'&&pathname.startsWith('/artifacts/')) {
   const item=artifacts.get(pathname.slice(11));if(!item)return reply(res,404,'Arquivo não encontrado.');
   try{const data=await readFile(item);res.writeHead(200,{'Content-Type':'application/json','Content-Disposition':'attachment; filename="design.axis"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(data);}catch{return reply(res,404,'Arquivo não encontrado.');}
  }
  if(pathname!=='/mcp')return reply(res,404,'Rota não encontrada.');
  if(req.method!=='POST')return reply(res,405,'Use POST Streamable HTTP.');
  if(!req.headers['content-type']?.startsWith('application/json'))return reply(res,415,'Envie JSON.');
  if(active>=4)return reply(res,429,'Servidor ocupado.');
  active++;let server,transport;
  try{
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>24*1024*1024){reply(res,413,'Pedido muito grande.');return;}chunks.push(chunk);}
   let body;try{body=JSON.parse(Buffer.concat(chunks));}catch{return reply(res,400,'JSON inválido.');}
   server=createAxisMcp({onExport:async(doc,file)=>{const id=randomBytes(24).toString('hex');artifacts.set(id,file);if(artifacts.size>256)artifacts.delete(artifacts.keys().next().value);const pathname=`/artifacts/${doc.id}`,expires=Date.now()+1800000,signature=createHmac('sha256',token).update(`${pathname}:${expires}`).digest('hex');return {title:doc.title,document:doc,downloadUrl:`${publicUrl||''}${pathname}?expires=${expires}&signature=${signature}`,downloadExpiresAt:new Date(expires).toISOString(),authenticatedDownloadUrl:`${publicUrl||''}/artifacts/${id}`};}});
   transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
   await server.connect(transport);await transport.handleRequest(req,res,body);
  }catch{if(!res.headersSent)reply(res,500,'Não foi possível concluir a chamada MCP.');}
  finally{active--;await transport?.close();await server?.close();}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const port=Number(process.env.AXIS_MCP_PORT||4333);
 const server=createAxisMcpHttp({token:process.env.AXIS_MCP_TOKEN,allowedHosts:(process.env.AXIS_MCP_HOSTS||`127.0.0.1:${port},localhost:${port}`).split(','),allowedOrigins:(process.env.AXIS_MCP_ORIGINS||'').split(',').filter(Boolean),publicUrl:process.env.AXIS_MCP_PUBLIC_URL});
 server.requestTimeout=60000;server.headersTimeout=15000;
 server.listen(port,'127.0.0.1',()=>console.log(`Axis MCP: http://127.0.0.1:${port}/mcp`));
}
