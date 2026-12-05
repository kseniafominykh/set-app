'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const {createRouter}=require('./api-router');
const {hashPassword}=require('./auth');
const origin='https://set.example';
async function fixture(){
 const password='test-password-123',hash=await hashPassword(password);
 let session=null,profile={name:'Example'},revision='1';
 const client={release(){},async query(sql,p=[]){
 if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
 if(sql.startsWith('SELECT id,password_hash'))return {rows:[{id:'actor',password_hash:hash}]};
 if(sql.startsWith('INSERT INTO set_app.sessions')){session=p[0];return {rowCount:1,rows:[{expires_at:new Date()}]};}
 if(sql.includes('JOIN set_app.accounts'))return {rows:session&&session.equals(p[0])?[{id:'actor',language:'ru'}]:[]};
 if(sql.startsWith('UPDATE set_app.sessions')){session=null;return {rowCount:1,rows:[]};}
 if(sql.startsWith('SELECT data,revision'))return {rows:[{data:profile,revision}]};
 if(sql.startsWith('UPDATE set_app.profiles')){
 if(p[1]!==revision)return {rowCount:0,rows:[]};
 profile=JSON.parse(p[2]);revision=String(Number(revision)+1);
 return {rowCount:1,rows:[{revision}]};
 }
 throw new Error('Unexpected SQL: '+sql);
 }};
 const router=createRouter({pool:{query:client.query,connect:async()=>client},secret:Buffer.alloc(32,7),origin,send:async()=>{throw new Error('Unexpected mail');},limit:async()=>true});
 async function request(url,method='GET',data,cookie){
 const req=Readable.from(data===undefined?[]:[Buffer.from(JSON.stringify(data))]);
 Object.assign(req,{url,method,headers:{origin,'content-type':'application/json',...(cookie?{cookie}:{})}});
 const res={headersSent:false,writeHead(status,headers){this.status=status;this.headers=headers;this.headersSent=true;},end(body){this.body=body===undefined?undefined:JSON.parse(body);}};
 await router(req,res);return res;
 }
 return {request,password};
}
test('composed router supports login, profile save, logout and restored profile',async()=>{
 const {request,password}=await fixture();
 assert.equal((await request('/api/profile')).status,401);
 const login=await request('/api/auth/login','POST',{email:'test@example.com',password});
 assert.equal(login.status,200);
 let cookie=login.headers['Set-Cookie'].split(';')[0];
 assert.match(login.headers['Set-Cookie'],/Secure; HttpOnly; SameSite=Strict/);
 assert.equal((await request('/api/profile','GET',undefined,cookie)).body.revision,'1');
 assert.equal((await request('/api/profile','PUT',{revision:'1',data:{name:'Updated'}},cookie)).status,200);
 assert.equal((await request('/api/profile','PUT',{revision:'1',data:{name:'Stale'}},cookie)).status,409);
 assert.equal((await request('/api/auth/logout','POST',{},cookie)).status,200);
 assert.equal((await request('/api/profile','GET',undefined,cookie)).status,401);
 const again=await request('/api/auth/login','POST',{email:'test@example.com',password});
 assert.equal(again.status,200);
 cookie=again.headers['Set-Cookie'].split(';')[0];
 assert.equal((await request('/api/profile','GET',undefined,cookie)).body.data.name,'Updated');
});
test('unknown route is not exposed and health is available',async()=>{
 const {request}=await fixture();
 assert.equal((await request('/health')).status,200);
 assert.equal((await request('/api/admin')).status,404);
});
