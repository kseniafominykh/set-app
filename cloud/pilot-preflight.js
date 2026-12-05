'use strict';
const {readPilotConfig}=require('./pilot-config');
const {normalizeEmail}=require('./email-auth');
function checkConfiguration(env){
 const missing=['DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD'].filter(k=>!env[k]);
 const port=Number(env.DB_PORT);
 const dbReady=missing.length===0&&Number.isInteger(port)&&port>0&&port<=65535&&env.DB_TLS==='true';
 let pilotReady=false;
 try{pilotReady=Boolean(readPilotConfig({...env,SET_PILOT:'yes'}));}catch{}
 const mailConfigured=typeof env.MAIL_API_KEY==='string'&&Boolean(env.MAIL_API_KEY.trim())&&Boolean(normalizeEmail(env.MAIL_FROM_EMAIL));
 return {dbConfigured:dbReady,missingDatabaseKeys:missing,verifiedTlsRequired:env.DB_TLS==='true',pilotConfigured:pilotReady,mailConfigured,pilotEnabled:env.SET_PILOT==='yes',collaborationEnabled:env.SET_PILOT_COLLABORATION==='yes'};
}
async function main(){
 const status=checkConfiguration(process.env);
 console.log(JSON.stringify(status,null,2));
 if(!status.dbConfigured||!status.pilotConfigured||!status.mailConfigured)process.exitCode=1;
}
if(require.main===module)main().catch(()=>{console.error('Preflight failed');process.exitCode=1;});
module.exports={checkConfiguration};
