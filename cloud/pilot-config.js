'use strict';
const {normalizeEmail}=require('./email-auth');
const {createMailTransport}=require('./mail-transport');
const {createAuthLimiter}=require('./auth-limits');
const {createRouter}=require('./api-router');
const {inspectSchema}=require('./schema-status');
function readPilotConfig(env){
 if(env.SET_PILOT!=='yes')return null;
 if(env.DB_TLS!=='true')throw Error('Verified TLS required');
 const origin=env.SET_ORIGIN;
 if(!origin||!origin.startsWith('https://')||new URL(origin).origin!==origin)throw Error('Invalid pilot origin');
 if(typeof env.SET_AUTH_SECRET!=='string'||!/^[a-f0-9]{64}$/i.test(env.SET_AUTH_SECRET))throw Error('Invalid auth secret');
 const emails=(env.SET_PILOT_EMAILS||'').split(',').map(normalizeEmail);
 if(!emails.length||emails.length>20||emails.some(e=>!e))throw Error('Invalid pilot allowlist');
 const allow=new Set(emails);
 return {origin,secret:Buffer.from(env.SET_AUTH_SECRET,'hex'),allowEmail:e=>allow.has(e)};
}
async function preparePilot(pool,env,inspect=inspectSchema){
 const config=readPilotConfig(env);
 if(!config)return null;
 if(!pool)throw Error('Database unavailable');
 const db=await pool.connect();
 try{const status=await inspect(db);if(!status.ready||!status.tls)throw Error('Database not ready');}finally{db.release();}
 return createRouter({...config,pool,enableProjects:true,enableCollaboration:env.SET_PILOT_COLLABORATION==='yes',send:createMailTransport({apiKey:env.MAIL_API_KEY,fromEmail:env.MAIL_FROM_EMAIL}),limit:createAuthLimiter(pool,config.secret)});
}
module.exports={readPilotConfig,preparePilot};
