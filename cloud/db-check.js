'use strict';
const net = require('node:net');
const {Client} = require('pg');
async function probe(host,port){
 return new Promise((resolve,reject)=>{
  const s=net.createConnection({host,port});
  s.setTimeout(5000);
  s.once('connect',()=>{const b=Buffer.alloc(8);b.writeInt32BE(8,0);b.writeInt32BE(80877103,4);s.write(b);});
  s.once('data',b=>{s.destroy();resolve(b[0]===83?'supported':b[0]===78?'not supported':'unexpected response');});
  s.once('timeout',()=>{s.destroy();reject(new Error('timeout'));});
  s.once('error',reject);
  s.once('close',()=>reject(new Error('connection closed')));
 });
}
async function main(){
 const host=process.env.DB_HOST,port=Number(process.env.DB_PORT);
 if(!host||!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid configuration');
 const support=await probe(host,port);
 console.log('PostgreSQL TLS:',support);
 if(support!=='supported')return;
 const db=new Client({host,port,database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD,ssl:{rejectUnauthorized:true,...(process.env.DB_CA?{ca:process.env.DB_CA}:{})},connectionTimeoutMillis:5000,statement_timeout:5000});
 try{
  await db.connect();
  const r=await db.query('SELECT ssl, version FROM pg_stat_ssl WHERE pid=pg_backend_pid()');
  console.log('Verified TLS:',r.rows[0]?.ssl===true?'yes':'no');
 }catch(e){console.log('Verified TLS connection failed:',/^[A-Z0-9_]{1,64}$/.test(e.code||'')?e.code:'CHECK_CERTIFICATE_OR_SERVER');}
 finally{await db.end();}
}
main().catch(()=>{console.error('Database diagnostic failed');process.exitCode=1;});
