'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {requestPasswordCode,confirmPassword,login}=require('./password-accounts');
const {hashPassword}=require('./auth');
const secret=Buffer.alloc(32,7),email='test@example.com',password='example-password';
async function fixture(action){
 let challenge,message;
 await requestPasswordCode({query:async(sql,p)=>{challenge={nonce:p[1],code_mac:p[2],language:p[3]};return {rowCount:1};}},{email,action,secret,send:async m=>{message=m;}});
 const calls=[];
 const db={release(){calls.push('release');},async query(sql,p){calls.push(sql);
 if(sql.startsWith('SELECT nonce'))return {rowCount:1,rows:[challenge]};
 if(sql.includes('RETURNING id'))return {rowCount:1,rows:[{id:'account-1'}]};
 if(sql.includes('RETURNING expires_at'))return {rowCount:1,rows:[{expires_at:new Date()}]};
 return {rowCount:1,rows:[]};}};
 return {pool:{connect:async()=>db},calls,message};
}
test('registration creates account and commits a session after code verification',async()=>{
 const f=await fixture('register');
 const result=await confirmPassword(f.pool,{email,code:f.message.code,password,secret,action:'register'});
 assert.equal(result.accountId,'account-1');
 assert.match(result.token,/^[A-Za-z0-9_-]{43}$/);
 assert.ok(f.calls.some(s=>s.startsWith('INSERT INTO set_app.accounts')));
 assert.ok(f.calls.includes('COMMIT'));
 assert.equal(f.calls.at(-1),'release');
});
test('registration code cannot reset password',async()=>{
 const f=await fixture('register');
 assert.equal(await confirmPassword(f.pool,{email,code:f.message.code,password,secret,action:'reset'}),null);
 assert.ok(f.calls.some(s=>s.includes('attempts=attempts+1')));
 assert.ok(!f.calls.some(s=>s.includes('SET password_hash')));
});
test('password reset revokes previous sessions before issuing new session',async()=>{
 const f=await fixture('reset');
 const result=await confirmPassword(f.pool,{email,code:f.message.code,password,secret,action:'reset'});
 assert.equal(result.accountId,'account-1');
 assert.ok(f.calls.findIndex(s=>s.includes('SET revoked_at'))<f.calls.findIndex(s=>s.startsWith('INSERT INTO set_app.sessions')));
 assert.ok(f.calls.some(s=>s.includes('SET revoked_at')));
});
test('login rejects wrong password without issuing session',async()=>{
 const hash=await hashPassword(password);
 let issued=false;
 const pool={connect:async()=>({release(){},async query(s){if(s.startsWith('SELECT id'))return {rows:[{id:'account-1',password_hash:hash}]};if(s.startsWith('INSERT INTO set_app.sessions'))issued=true;return {rows:[]};}})};
 assert.equal(await login(pool,{email,password:'wrong-password'}),null);
 assert.equal(issued,false);
});
