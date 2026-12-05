'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createAccountClient}=require('./account-client');
const response=(status,data)=>({status,ok:status>=200&&status<300,json:async()=>data});
test('account client sends login to same-origin API with no persistent token',async()=>{
 const client=createAccountClient(async(path,options)=>{
 assert.equal(path,'/api/auth/login');assert.equal(options.method,'POST');
 assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');
 assert.deepEqual(JSON.parse(options.body),{email:'test@example.invalid',password:'test-password'});
 return response(200,{accountId:'test'});
 });
 assert.deepEqual(await client.login('test@example.invalid','test-password'),{accountId:'test'});
});
test('account client preserves conflict data for explicit reconciliation',async()=>{
 const current={data:{name:'Newer'},revision:'2'};
 const client=createAccountClient(async(path,options)=>{
 assert.equal(path,'/api/profile');assert.equal(options.method,'PUT');
 return response(409,{reason:'conflict',current});
 });
 await assert.rejects(client.saveProfile('1',{name:'Old'}),e=>e.code==='conflict'&&e.current.revision==='2');
});
test('account client distinguishes expired session from connection failure',async()=>{
 const expired=createAccountClient(async()=>response(401,{error:'unauthorized'}));
 await assert.rejects(expired.session(),e=>e.code==='unauthorized'&&e.status===401);
 const offline=createAccountClient(async()=>{throw Error('offline');});
 await assert.rejects(offline.session(),e=>e.code==='connection_unavailable');
});
test('account client does not retry mutating requests automatically',async()=>{
 let calls=0;
 const client=createAccountClient(async()=>{calls++;throw Error('offline');});
 await assert.rejects(client.register('test@example.invalid','123456','test-password'));
 assert.equal(calls,1);
});
test('account client reports rate limits and invalid responses',async()=>{
 await assert.rejects(createAccountClient(async()=>response(429,{})).requestCode('test@example.invalid','register','ru'),e=>e.code==='try_later');
 await assert.rejects(createAccountClient(async()=>({ok:true,json:async()=>{throw Error();}})).session(),e=>e.code==='invalid_response');
});
