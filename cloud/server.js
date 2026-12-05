'use strict';
const http = require('node:http');
const {Pool} = require('pg');
const port = Number(process.env.PORT || 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const keys = ['DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD'];
const pool = keys.every(k=>process.env[k]) ? new Pool({
  host:process.env.DB_HOST, port:Number(process.env.DB_PORT), database:process.env.DB_NAME,
  user:process.env.DB_USER,password:process.env.DB_PASSWORD,
  max:2,connectionTimeoutMillis:4000,query_timeout:4000,statement_timeout:4000,
  ssl:process.env.DB_TLS === 'true' ? require('./ca').sslOptions() : false
}) : null;
if(pool) pool.on('error',()=>console.error('Database pool connection error'));
let checking = null, pilot = null;
async function checkDatabase(){
  if(!pool) return false;
  try { await pool.query('SELECT 1'); console.info('Database connectivity check passed'); return true; }
  catch(e){ console.error('Database connectivity check failed:', /^[A-Z0-9_]{1,32}$/.test(e.code||'') ? e.code : 'UNKNOWN'); return false; }
}
const server=http.createServer(async(req,res)=>{
  if(pilot && req.url!=='/health'){
    try{await pilot(req,res);}catch{if(!res.headersSent)res.writeHead(503,{'Cache-Control':'no-store'});res.end();}return;
  }
  const ok=(req.method==='GET'||req.method==='HEAD')&&req.url==='/health';
  const body=JSON.stringify(ok?{status:'ok',service:'set-cloud'}:{error:'not_found'});
  res.writeHead(ok?200:404,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(req.method==='HEAD'?undefined:body);
});
server.requestTimeout=20000;
server.headersTimeout=10000;
server.listen(port,'0.0.0.0',()=>{
 checking=(async()=>{
 const connected=await checkDatabase();
 if(process.env.SET_PILOT!=='yes')return;
 if(!connected){console.error('Closed pilot unavailable: database connection');return;}
 try{
 const router=await require('./pilot-config').preparePilot(pool,process.env);
 pilot=await require('./pilot-web').preparePilotWeb(router,{collaboration:process.env.SET_PILOT_COLLABORATION==='yes'});
 console.info('Closed pilot ready');
 }catch{console.error('Closed pilot unavailable: configuration or schema');}
 })();
});
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(async()=>{if(checking) await checking;if(pool) await pool.end();process.exit(0);}));
