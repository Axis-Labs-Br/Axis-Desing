import {createMcpOAuth} from './mcpOAuth.mjs';
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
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
  // Browser navigation cannot attach the MCP Authorization header.
  // Ask for the private key only for an existing artifact, never expose files publicly.
  const artifact=url.pathname.startsWith('/artifacts/')?artifacts.get(url.pathname.slice(11)):null;
  if(artifact && req.method==='GET' && !req.headers.authorization){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"});
   res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Baixar projeto Axis</title><style>body{font:16px system-ui;max-width:440px;margin:12vh auto;padding:24px;color:#17305a;background:#f4f7ff}input,button{box-sizing:border-box;width:100%;padding:14px;margin:12px 0;border:1px solid #b9cbed;border-radius:12px}button{background:#1556f5;color:white}</style><h1>Baixar projeto Axis</h1><p>Informe a chave privada do MCP para baixar este projeto editável.</p><form method="post"><label>Chave do MCP<input type="password" name="key" required autocomplete="off"></label><button>Baixar .axis</button></form>');return;
  }
  if(artifact && req.method==='POST' && req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')){
   let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return reply(res,413,'Pedido muito grande.');}
   const key=Buffer.from(new URLSearchParams(body).get('key')?.trim()||''),expected=Buffer.from(token);
   if(key.length!==expected.length||!timingSafeEqual(key,expected))return reply(res,403,'Chave incorreta. Volte e tente novamente.');
   try{const data=await readFile(artifact);res.writeHead(200,{'Content-Type':'application/json','Content-Disposition':'attachment; filename="design.axis"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);}catch{reply(res,404,'Arquivo não encontrado.');}return;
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
   server=createAxisMcp({onExport:async(doc,file)=>{const id=randomBytes(24).toString('hex');artifacts.set(id,file);if(artifacts.size>256)artifacts.delete(artifacts.keys().next().value);return {title:doc.title,document:doc,downloadUrl:`${publicUrl||''}/artifacts/${id}`};}});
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
