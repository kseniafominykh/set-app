'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const {createProfileHandler}=require('./profile-http');
const origin='https://set.example';
const cookie='__Host-set_session='+ 'a'.repeat(43);
async function request({method='GET',url='/api/profile',headers={},body='',query}={}){
 const req=Readable.from(body?[Buffer.from(body)]:[]);
 Object.assign(req,{method,url,headers});
 const res={headersSent:false,writeHead(status,headers){this.status=status;this.headers=headers;this.headersSent=true;},end(body){this.body=JSON.parse(body);}};
 const handler=createProfileHandler({origin,pool:{query:query||(()=>{throw Error('unexpected database query');})}});
 const handled=await handler(req,res);
 return {...res,handled};
}
test('profile requires a valid session',async()=>{
 const r=await request();
 assert.equal(r.status,401);
});
test('profile write rejects foreign origin before database access',async()=>{
 const r=await request({method:'PUT',headers:{origin:'https://other.example',cookie}});
 assert.equal(r.status,403);
});
test('profile read uses session identity rather than client identity',async()=>{
 const r=await request({headers:{cookie},query:async(sql,p)=>{
 if(sql.includes('set_app.sessions'))return {rows:[{id:'actor'}]};
 assert.match(sql,/WHERE account_id=\$1/);
 assert.deepEqual(p,['actor']);
 return {rows:[{data:{name:'Example'},revision:'2'}]};
 }});
 assert.equal(r.status,200);
 assert.equal(r.body.revision,'2');
 assert.equal(r.headers['Cache-Control'],'no-store');
});
test('profile write returns conflict for stale revision',async()=>{
 const r=await request({method:'PUT',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({revision:'1',data:{name:'Old'}}),query:async(sql,p)=>{
 if(sql.includes('set_app.sessions'))return {rows:[{id:'actor'}]};
 assert.equal(p[0],'actor');
 if(sql.startsWith('UPDATE'))return {rowCount:0,rows:[]};
 return {rows:[{data:{name:'New'},revision:'2'}]};
 }});
 assert.equal(r.status,409);
 assert.equal(r.body.current.revision,'2');
});
test('profile write rejects malformed input',async()=>{
 const r=await request({method:'PUT',headers:{origin,cookie,'content-type':'application/json'},body:'{"revision":"0","data":{}}',query:async(sql)=>{
 assert.match(sql,/set_app.sessions/);
 return {rows:[{id:'actor'}]};
 }});
 assert.equal(r.status,400);
});
