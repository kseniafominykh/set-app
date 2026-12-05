'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createProjectClient}=require('./project-client');
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
const response=(status,data)=>({status,ok:status>=200&&status<300,json:async()=>data});
test('loads all pages including completed and invited projects',async()=>{
 const paths=[];
 const client=createProjectClient(async(path,opts)=>{
 paths.push(path);assert.equal(opts.credentials,'same-origin');assert.equal(opts.cache,'no-store');
 return response(200,paths.length===1?{projects:[{id:a,role:'owner',details:{status:'done'}}],nextCursor:a}:{projects:[{id:b,role:'participant'}],nextCursor:null});
 });
 const rows=await client.listAll();assert.equal(rows.length,2);assert.equal(rows[0].details.status,'done');assert.equal(paths[1],'/api/projects?limit=100&after='+a);
});
test('rejects repeated cursor and duplicated records',async()=>{
 const client=createProjectClient(async()=>response(200,{projects:[{id:a}],nextCursor:a}));
 await assert.rejects(client.listAll(),e=>e.code==='invalid_response');
});
test('failed later page does not return incomplete workspace',async()=>{
 let calls=0;
 const client=createProjectClient(async()=>{if(++calls===1)return response(200,{projects:[{id:a}],nextCursor:a});throw Error('offline');});
 await assert.rejects(client.listAll(),e=>e.code==='connection_unavailable');
});
test('saving project section preserves conflict data',async()=>{
 const current={revision:'2',data:{client:'Current'}};
 const client=createProjectClient(async(path,opts)=>{
 assert.equal(path,'/api/projects/'+a+'/sections/details');assert.equal(opts.method,'PUT');assert.deepEqual(JSON.parse(opts.body),{revision:'1',data:{client:'Mine'}});
 return response(409,{reason:'conflict',current});
 });
 await assert.rejects(client.save(a,'details','1',{client:'Mine'}),e=>e.code==='conflict'&&e.current.revision==='2');
});
test('unsafe project paths and unsupported sections never reach network',()=>{
 const client=createProjectClient(()=>{throw Error('unexpected network');});
 assert.throws(()=>client.open('../auth/me'),e=>e.code==='invalid_input');
 assert.throws(()=>client.save(a,'private','1',{}),e=>e.code==='invalid_input');
});
test('creation is not automatically repeated after connection failure',async()=>{
 let calls=0;const client=createProjectClient(async()=>{calls++;throw Error('offline');});
 await assert.rejects(client.create('creative','RUB'),e=>e.code==='connection_unavailable');assert.equal(calls,1);
});
test('revoked project access and expired account session are distinct',async()=>{
 await assert.rejects(createProjectClient(async()=>response(404,{})).open(a),e=>e.code==='not_found');
 await assert.rejects(createProjectClient(async()=>response(401,{})).open(a),e=>e.code==='unauthorized');
});
