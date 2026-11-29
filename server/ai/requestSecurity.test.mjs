import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedMutation } from '../requestSecurity.mjs';
const request = (headers={},method='POST')=>({method,headers:{host:'localhost:5173',...headers}});
test('mutations reject cross-site, opaque and malformed origins before authentication',()=>{
 for (const origin of ['https://attacker.test','null','garbage','https://localhost:5173.attacker.test'])assert.equal(isAllowedMutation(request({origin})),false);
 assert.equal(isAllowedMutation(request({'sec-fetch-site':'cross-site'})),false);
 assert.equal(isAllowedMutation(request({origin:'http://localhost:5173','sec-fetch-site':'same-site'})),true);
 assert.equal(isAllowedMutation(request()),true);
 assert.equal(isAllowedMutation(request({origin:'https://attacker.test'},'GET')),true);
});
