'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readProfile,writeProfile}=require('./private-sync');
test('profile reads are scoped to authenticated account',async()=>{
 const db={query:async(sql,p)=>{assert.match(sql,/WHERE account_id=\$1/);assert.deepEqual(p,['account-a']);return {rows:[{data:{name:'Example'},revision:'1'}]};}};
 assert.equal((await readProfile(db,'account-a')).revision,'1');
});
test('write requires matching revision and account',async()=>{
 const db={query:async(sql,p)=>{assert.match(sql,/WHERE account_id=\$1 AND revision=\$2/);assert.deepEqual(p,['account-a','1','{"name":"Example"}']);return {rowCount:1,rows:[{revision:'2'}]};}};
 assert.deepEqual(await writeProfile(db,'account-a','1',{name:'Example'}),{ok:true,revision:'2'});
});
test('stale revision returns conflict without overwriting newer data',async()=>{
 const db={query:async(sql,p)=>sql.startsWith('UPDATE')?{rowCount:0,rows:[]}:{rows:[{data:{name:'Newer'},revision:'3'}]}};
 assert.deepEqual(await writeProfile(db,'account-a','1',{name:'Old'}),{ok:false,reason:'conflict',current:{data:{name:'Newer'},revision:'3'}});
});
test('invalid input rejected before database access',async()=>{
 await assert.rejects(writeProfile(null,'account-a','0',{}));
 await assert.rejects(writeProfile(null,'account-a','1',[]));
 await assert.rejects(writeProfile(null,'account-a','1',{name:'a'.repeat(65537)}));
});
