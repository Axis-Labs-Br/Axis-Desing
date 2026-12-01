import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
export function createMcpOAuth({issuer,secret}) {
 let attempts=0,windowStart=Date.now();
 const clients=new Map(),pending=new Map(),codes=new Map(),tokens=new Map();
 const id=()=>randomBytes(32).toString('base64url');
 const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 const clean=map=>{for(const [key,value]of map)if(value.expires<Date.now())map.delete(key);};
 const parse=async(req)=>{let body='';for await(const chunk of req){body+=chunk;if(body.length>16384)throw new Error('large');}return req.headers['content-type']?.startsWith('application/json')?JSON.parse(body):Object.fromEntries(new URLSearchParams(body));};
 return {valid(token){clean(tokens);return tokens.has(token);},async handle(req,res,url){
 const p=url.pathname;
 if(!['/.well-known/oauth-protected-resource','/.well-known/oauth-protected-resource/mcp','/.well-known/oauth-authorization-server','/register','/authorize','/approve','/token'].includes(p))return false;
 if(p.startsWith('/.well-known/oauth-protected-resource')){json(res,200,{resource:issuer+'/mcp',authorization_servers:[issuer],scopes_supported:['design:create']});return true;}
 if(p==='/.well-known/oauth-authorization-server'){json(res,200,{issuer,authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token',registration_endpoint:issuer+'/register',response_types_supported:['code'],grant_types_supported:['authorization_code'],token_endpoint_auth_methods_supported:['none'],code_challenge_methods_supported:['S256'],scopes_supported:['design:create']});return true;}
 try{
 if(p==='/register'&&req.method==='POST'){
  if(clients.size>=128){json(res,429,{error:'temporarily_unavailable'});return true;}
  const body=await parse(req);if(!Array.isArray(body.redirect_uris)||!body.redirect_uris.length||body.redirect_uris.length>8||body.redirect_uris.some(uri=>{try{const u=new URL(uri);return u.protocol!=='https:'||!!u.hash||!!u.username||!!u.password;}catch{return true;}})){json(res,400,{error:'invalid_redirect_uri'});return true;}
  const client_id=id();clients.set(client_id,{redirects:body.redirect_uris});json(res,201,{client_id,redirect_uris:body.redirect_uris,token_endpoint_auth_method:'none',grant_types:['authorization_code'],response_types:['code']});return true;
 }
 if(p==='/authorize'&&req.method==='GET'){
  clean(pending);const q=Object.fromEntries(url.searchParams),client=clients.get(q.client_id);
  if(!client?.redirects.includes(q.redirect_uri)||q.response_type!=='code'||q.code_challenge_method!=='S256'||!/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge||'')||(q.resource&&q.resource!==issuer+'/mcp')||(q.scope&&q.scope!=='design:create')||pending.size>=128){json(res,400,{error:'invalid_request'});return true;}
  const request=id();pending.set(request,{...q,expires:Date.now()+300000});res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':`default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${new URL(q.redirect_uri).origin}; frame-ancestors 'none'`,'Referrer-Policy':'same-origin'});
  const host=new URL(q.redirect_uri).hostname;
  res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>Conectar Axis MCP</title><style>body{font:16px system-ui;background:#f4f7ff;color:#17305a;max-width:440px;margin:12vh auto;padding:24px}input,button{box-sizing:border-box;width:100%;padding:14px;margin:12px 0;border:1px solid #b9cbed;border-radius:12px}button{background:#1556f5;color:white}</style><h1>Conectar Axis MCP</h1><p>Você está autorizando ${host.replace(/[<>&\"]/g,'')} a criar designs e baixar arquivos nesta instância. Não dá acesso às contas do editor.</p><form method="POST" action="/approve"><input type="hidden" name="request" value="${request}"><label>Chave privada do Axis MCP<input name="secret" type="password" required autocomplete="off"></label><button>Autorizar conexão</button></form>`);return true;
 }
 if(p==='/approve'&&req.method==='POST'){
  if(Date.now()-windowStart>60000){windowStart=Date.now();attempts=0;}if(++attempts>20){json(res,429,{error:'temporarily_unavailable'});return true;}
  clean(pending);const body=await parse(req),request=pending.get(body.request),a=Buffer.from(body.secret||''),b=Buffer.from(secret);
  if(!request||a.length!==b.length||!timingSafeEqual(a,b)){json(res,403,{error:'access_denied'});return true;}
  pending.delete(body.request);clean(codes);const code=id();codes.set(code,{...request,expires:Date.now()+60000});const target=new URL(request.redirect_uri);target.searchParams.set('code',code);if(request.state)target.searchParams.set('state',request.state);res.writeHead(302,{Location:target.href,'Cache-Control':'no-store'});res.end();return true;
 }
 if(p==='/token'&&req.method==='POST'){
  clean(codes);clean(tokens);const body=await parse(req),code=codes.get(body.code);
  if(!code||body.grant_type!=='authorization_code'||body.client_id!==code.client_id||body.redirect_uri!==code.redirect_uri||!/^[-._~A-Za-z0-9]{43,128}$/.test(body.code_verifier||'')||createHash('sha256').update(body.code_verifier).digest('base64url')!==code.code_challenge||(body.resource&&body.resource!==issuer+'/mcp')||tokens.size>=256){json(res,400,{error:'invalid_grant'});return true;}
  codes.delete(body.code);const token=id();tokens.set(token,{expires:Date.now()+3600000});json(res,200,{access_token:token,token_type:'Bearer',expires_in:3600,scope:'design:create'});return true;
 }
 json(res,405,{error:'invalid_request'});return true;
 }catch{json(res,400,{error:'invalid_request'});return true;}
 }};
}
