'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const tables=['accounts','profiles','sessions','projects','members','invitations','personal_projects','contacts','email_challenges','auth_limits','financial_entries','personal_schedule','reminder_preferences','reminders','member_section_permissions','project_sections'];
async function inspectSchema(db){
 const dir=path.join(__dirname,'migrations');
 const names=(await fs.readdir(dir)).filter(n=>/^\d{3}_[a-z_]+\.sql$/.test(n)).sort();
 const exists=await db.query("SELECT to_regclass('public.set_schema_migrations') IS NOT NULL AS present");
 const applied=exists.rows[0].present?(await db.query('SELECT name,checksum FROM public.set_schema_migrations ORDER BY name')).rows:[];
 const known=new Map(applied.map(r=>[r.name,r.checksum]));
 const missing=[],changed=[];
 for(const name of names){
 const checksum=createHash('sha256').update(await fs.readFile(path.join(dir,name))).digest('hex');
 if(!known.has(name))missing.push(name);
 else if(known.get(name)!==checksum)changed.push(name);
 }
 const unexpected=applied.filter(r=>!names.includes(r.name)).map(r=>r.name);
 const result=await db.query("SELECT name,to_regclass('set_app.'||name) IS NOT NULL AS present FROM unnest($1::text[]) AS t(name)",[tables]);
 const missingTables=result.rows.filter(r=>!r.present).map(r=>r.name);
 const transport=await db.query('SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()');
 return {ready:!missing.length&&!changed.length&&!unexpected.length&&!missingTables.length,applied:applied.length,expected:names.length,missing,changed,unexpected,missingTables,tls:transport.rows[0]?.ssl===true};
}
async function main(){
 if(process.env.DB_TLS!=='true')throw Error('Verified database TLS required');
 const {Client}=require('pg');
 const db=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD,ssl:require('./ca').sslOptions(),connectionTimeoutMillis:5000,statement_timeout:5000});
 await db.connect();
 try{const status=await inspectSchema(db);console.log(JSON.stringify(status,null,2));if(!status.ready||!status.tls)process.exitCode=1;}finally{await db.end();}
}
if(require.main===module)main().catch(e=>{console.error('Schema check failed:',e.code||'CONFIG_OR_CONNECTION_ERROR');process.exitCode=1;});
module.exports={inspectSchema};
