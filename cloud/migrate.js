'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const {Client} = require('pg');
// Shared migration engine; production connection policy stays in migrate().
async function applyMigrations(db){
 await db.query("SET lock_timeout = '5s'");
 await db.query("SET statement_timeout = '30s'");
 try{
    await db.query('SELECT pg_advisory_lock(73645101)');
    await db.query('CREATE TABLE IF NOT EXISTS public.set_schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    await db.query('REVOKE ALL ON public.set_schema_migrations FROM PUBLIC');
    const dir=path.join(__dirname,'migrations');
    for(const name of (await fs.readdir(dir)).filter(n=>/^\d{3}_[a-z_]+\.sql$/.test(n)).sort()){
      const raw=await fs.readFile(path.join(dir,name),'utf8');
      const checksum=crypto.createHash('sha256').update(raw).digest('hex');
      const existing=await db.query('SELECT checksum FROM public.set_schema_migrations WHERE name=$1',[name]);
      if(existing.rowCount){if(existing.rows[0].checksum!==checksum)throw new Error('Migration checksum mismatch');continue;}
      if(!/^BEGIN;[\s\S]*COMMIT;\s*$/.test(raw))throw new Error('Expected transactional migration');
      await db.query('BEGIN');
      try{
        await db.query(raw.replace(/^BEGIN;/,'').replace(/COMMIT;\s*$/,''));
        await db.query('INSERT INTO public.set_schema_migrations(name,checksum) VALUES($1,$2)',[name,checksum]);
        await db.query('COMMIT');
        console.log('Applied migration:',name);
      }catch(e){await db.query('ROLLBACK');throw e;}
    }

 }finally{await db.query('SELECT pg_advisory_unlock(73645101)');}
}
async function migrate(){
  if(process.env.SET_ALLOW_MIGRATIONS !== 'yes') throw new Error('Explicit migration authorization required');
  if(process.env.DB_TLS !== 'true') throw new Error('Verified database TLS required');
  for(const k of ['DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD']) if(!process.env[k]) throw new Error('Missing database configuration');
  const db=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD,ssl:require('./ca').sslOptions(),connectionTimeoutMillis:5000,statement_timeout:30000});
  await db.connect();
  try{
    await applyMigrations(db);
  }finally{await db.end();}
}
if(require.main===module)migrate().catch(e=>{console.error('Migration failed:',e.code||'CONFIG_OR_MIGRATION_ERROR');process.exitCode=1;});
module.exports={migrate,applyMigrations};
