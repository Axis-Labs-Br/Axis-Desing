import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {createAxisMcpHttp} from './mcpHttp.mjs';
test('HTTP MCP authenticates, lists tools and creates an editable downloadable project',async()=>{
 const token='test-token-only-'.repeat(3),server=createAxisMcpHttp({token,allowedHosts:['127.0.0.1']});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;
 // Bind the exact ephemeral host used by this test.
 await new Promise(resolve=>server.close(resolve));
 const service=createAxisMcpHttp({token,allowedHosts:[`127.0.0.1:${port}`],publicUrl:`http://127.0.0.1:${port}`});await new Promise(resolve=>service.listen(port,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${port}`,client=new Client({name:'axis-test',version:'1'});
 try{
  assert.equal((await fetch(url+'/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,401);
  assert.equal((await fetch(url+'/mcp',{method:'POST',headers:{Authorization:`Bearer ${token}`,Origin:'https://evil.invalid','Content-Type':'application/json'},body:'{}'})).status,403);
  await client.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp'),{requestInit:{headers:{Authorization:`Bearer ${token}`}}}));
  assert((await client.listTools()).tools.some(t=>t.name==='axis_create_editable_design'));
  const result=await client.callTool({name:'axis_create_editable_design',arguments:{title:'HTTP Design',width:1080,height:1080,pages:[{background:'#ffffff',layers:[{kind:'rect',name:'Bloco',x:100,y:100,width:200,height:200,fill:'#1556f5'}]}]}});
  assert(!result.isError,JSON.stringify(result));const payload=JSON.parse(result.content[0].text);assert.equal(payload.files[0].document.pages[0].elements[0].kind,'rect');
  const download=payload.files[0].downloadUrl;assert.match(await(await fetch(download)).text(),/Baixar projeto Axis/);assert.equal((await fetch(download,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({key:'bad'})})).status,403);assert.equal((await fetch(download,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({key:token})})).status,200);assert.equal((await fetch(download,{headers:{Authorization:`Bearer ${token}`}})).status,200);
 }finally{await client.close();await new Promise(resolve=>service.close(resolve));}
});
