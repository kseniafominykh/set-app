'use strict';
const {createHmac}=require('node:crypto');
const policies={
 '/api/auth/code':{global:60,email:5},
 '/api/auth/login':{global:120,email:10},
 '/api/auth/register':{global:60,email:10},
 '/api/auth/reset':{global:60,email:10},
 '/api/auth/logout':{global:120,email:0}
};
function createAuthLimiter(pool,secret){
 if(!pool||!Buffer.isBuffer(secret)||secret.length<32)throw new Error('Invalid rate limit configuration');
 return async function({scope,route,email}){
  if(!Object.hasOwn(policies,route)||!['global','email'].includes(scope))return false;
  const cap=policies[route][scope];
  if(!cap||(scope==='email'&&(typeof email!=='string'||email.length>254)))return false;
  const bucket=createHmac('sha256',secret).update(JSON.stringify(['set-auth-limit-v1',scope,route,scope==='email'?email:''])).digest();
  const r=await pool.query(`INSERT INTO set_app.auth_limits(bucket,window_start,hits)
  VALUES($1,to_timestamp(floor(extract(epoch from now())/900)*900),1)
  ON CONFLICT(bucket,window_start) DO UPDATE SET hits=set_app.auth_limits.hits+1
  WHERE set_app.auth_limits.hits<$2 RETURNING hits`,[bucket,cap]);
  return r.rowCount===1;
 };
}
async function pruneAuthLimits(pool){
 await pool.query("DELETE FROM set_app.auth_limits WHERE window_start < now()-interval '24 hours'");
}
module.exports={createAuthLimiter,pruneAuthLimits};
