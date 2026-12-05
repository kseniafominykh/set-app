'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {Pool}=require('pg');
const {applyMigrations}=require('../migrate');
const {inspectSchema}=require('../schema-status');
const {requestPasswordCode,confirmPassword,login}=require('../password-accounts');
const {resolveSession,revokeSession}=require('../auth');
const {readProfile,writeProfile}=require('../private-sync');
async function run(){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.SET_CI_DATABASE!=='yes')throw Error('CI only');
 // Intentionally fixed local disposable database. Never consume production DB variables.
 const pool=new Pool({host:'127.0.0.1',port:5432,database:'set_ci',user:'set_ci',password:'set_ci_disposable',connectionTimeoutMillis:5000});
 try{
 const identity=await pool.query("SELECT current_database() AS name,inet_server_addr()::text AS address,to_regnamespace('set_app') IS NULL AS fresh");
 assert.equal(identity.rows[0].name,'set_ci');assert.ok(identity.rows[0].fresh);
 const dir=path.join(__dirname,'..','migrations');
 const names=(await fs.readdir(dir)).filter(n=>/^\d{3}_[a-z_]+\.sql$/.test(n)).sort();
 const client=await pool.connect();
 try{
  const empty=await inspectSchema(client);
  assert.equal(empty.ready,false);assert.equal(empty.applied,0);assert.equal(empty.missing.length,names.length);
  await applyMigrations(client);
  const ready=await inspectSchema(client);
  assert.equal(ready.ready,true);assert.equal(ready.applied,names.length);assert.equal(ready.tls,false);
  await client.query('BEGIN');
  try{
   await client.query("UPDATE public.set_schema_migrations SET checksum='test-mismatch' WHERE name=$1",[names[0]]);
   const mismatch=await inspectSchema(client);assert.equal(mismatch.ready,false);assert.deepEqual(mismatch.changed,[names[0]]);
  }finally{await client.query('ROLLBACK');}
  const before=await client.query('SELECT name,checksum,applied_at FROM public.set_schema_migrations ORDER BY name');
  assert.deepEqual(before.rows.map(x=>x.name),names);
  await applyMigrations(client);
  const after=await client.query('SELECT name,checksum,applied_at FROM public.set_schema_migrations ORDER BY name');
  assert.deepEqual(after.rows,before.rows);
  assert.equal((await client.query("SELECT pg_try_advisory_lock(73645101) AS locked")).rows[0].locked,true);
  await client.query('SELECT pg_advisory_unlock(73645101)');
  console.log('Production migration engine and repeat execution passed');
 }finally{client.release();}
 const email='account@example.invalid',secret=Buffer.alloc(32,9),password='test-password-123';
 let code;const send=async m=>{code=m.code;};
 await requestPasswordCode(pool,{email,language:'ru',action:'register',secret,send});
 const account=await confirmPassword(pool,{email,code,password,secret,action:'register'});
 assert.ok(account);assert.equal((await resolveSession(pool,account.token)).id,account.accountId);
 assert.equal(await confirmPassword(pool,{email,code,password,secret,action:'register'}),null);
 assert.equal((await readProfile(pool,account.accountId)).revision,'1');
 assert.equal((await writeProfile(pool,account.accountId,'1',{name:'Test'})).ok,true);
 assert.equal((await writeProfile(pool,account.accountId,'1',{name:'Stale'})).reason,'conflict');
 await revokeSession(pool,account.token);
 assert.equal(await resolveSession(pool,account.token),null);
 const again=await login(pool,{email,password});
 assert.equal((await readProfile(pool,again.accountId)).data.name,'Test');
 await pool.query("UPDATE set_app.email_challenges SET issued_at=now()-interval '61 seconds' WHERE email=$1",[email]);
 await requestPasswordCode(pool,{email,language:'ru',action:'reset',secret,send});
 const reset=await confirmPassword(pool,{email,code,password:'new-password-123',secret,action:'reset'});
 assert.ok(reset);assert.equal(await resolveSession(pool,again.token),null);
 assert.equal(await login(pool,{email,password}),null);
 assert.ok(await login(pool,{email,password:'new-password-123'}));
 console.log('PostgreSQL account lifecycle passed');
 }finally{await pool.end();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
