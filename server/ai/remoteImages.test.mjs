import {test} from 'node:test';import assert from 'node:assert/strict';
import {isPublicImageAddress,downloadDesignImage,resolveDesignImages} from './remoteImages.mjs';
test('rejects local/reserved IPs, credentials, insecure URLs and private DNS',async()=>{
 for(const ip of ['127.0.0.1','10.0.0.1','169.254.169.254','172.16.0.1','192.168.0.1','100.64.0.1','0.0.0.0','224.0.0.1','::1','::ffff:127.0.0.1'])assert.equal(isPublicImageAddress(ip),false);
 assert.equal(isPublicImageAddress('1.1.1.1'),true);
 for(const url of ['http://example.com/a.png','https://u:p@example.com/a.png','https://example.com:8080/a.png','https://127.0.0.1/a.png'])await assert.rejects(downloadDesignImage(url));
 await assert.rejects(downloadDesignImage('https://example.com/a.png',{resolve:async()=>['127.0.0.1']}));
 await assert.rejects(downloadDesignImage('https://example.com/a.png',{resolve:async()=>['1.1.1.1','10.0.0.1']}));
});
test('image source is exclusive and existing compositions stay untouched',async()=>{
 await assert.rejects(resolveDesignImages({pages:[{layers:[{kind:'image',url:'https://example.com/a.png',assetId:'photo'}]}]}));
 const input={pages:[{layers:[{kind:'rect',fill:'#fff'}]}]};assert.deepEqual(await resolveDesignImages(input),input);
});
