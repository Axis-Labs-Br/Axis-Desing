import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAxisMcpHttp} from './mcpHttp.mjs';
test('OAuth discovery registration consent PKCE and single-use code',async()=>{
 const hosts=[];const secret='private-test-secret-'.repeat(3),issuer='https://axis.example',server=createAxisMcpHttp({token:secret,publicUrl:issuer,allowedHosts:hosts});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 hosts.push(new URL(base).host);
 const request=(path,options={})=>fetch(base+path,{...options,headers:{...options.headers},redirect:'manual'});
 const post=(path,data)=>request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 try{
  assert.equal((await(await request('/.well-known/oauth-authorization-server')).json()).code_challenge_methods_supported[0],'S256');
  const client=await(await post('/register',{redirect_uris:['https://claude.ai/api/mcp/auth_callback']})).json();assert(client.client_id);
  const verifier='a'.repeat(64),challenge=createHash('sha256').update(verifier).digest('base64url');
  const authorize=await request('/authorize?'+new URLSearchParams({client_id:client.client_id,redirect_uri:client.redirect_uris[0],response_type:'code',code_challenge_method:'S256',code_challenge:challenge,state:'state',resource:issuer+'/mcp'}));
  const html=await authorize.text(),id=html.match(/name="request" value="([^"]+)"/)[1];
  assert.equal((await post('/approve',{request:id,secret:'bad'})).status,403);
  const consent=await post('/approve',{request:id,secret});assert.equal(consent.status,302);const callback=new URL(consent.headers.get('location'));assert.equal(callback.searchParams.get('state'),'state');
  const data={grant_type:'authorization_code',code:callback.searchParams.get('code'),client_id:client.client_id,redirect_uri:client.redirect_uris[0],code_verifier:verifier,resource:issuer+'/mcp'};
  assert.equal((await post('/token',{...data,code_verifier:'b'.repeat(64)})).status,400);
  const preflight=await request('/mcp',{method:'OPTIONS',headers:{Origin:issuer}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),issuer);
  const tokens=await(await post('/token',data)).json();assert(tokens.access_token);assert.equal((await post('/token',data)).status,400);
  assert.equal((await request('/mcp',{headers:{Origin:issuer,Authorization:`Bearer ${tokens.access_token}`}})).status,405);
 }finally{await new Promise(r=>server.close(r));}
});
