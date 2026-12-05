'use strict';
const {requestPasswordCode,confirmPassword,login}=require('./password-accounts');
const {normalizeEmail}=require('./email-auth');
const {resolveSession,revokeSession}=require('./auth');
function reply(res,status,data,headers={}){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});
 res.end(JSON.stringify(data));
}
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new Error('invalid_body');
 let n=0;const chunks=[];
 for await(const c of req){n+=c.length;if(n>8192)throw new Error('invalid_body');chunks.push(c);}
 const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('invalid_body');return v;
}
function token(req){return /(?:^|;\s*)__Host-set_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie||'')?.[1]||'';}
function cookie(value,age){return '__Host-set_session='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;}
function createAuthHandler({pool,secret,origin,send,limit,allowEmail=()=>true}){
 if(!pool||!Buffer.isBuffer(secret)||secret.length<32||typeof send!=='function'||typeof limit!=='function'||typeof allowEmail!=='function'||!origin||new URL(origin).origin!==origin||!origin.startsWith('https://'))throw new Error('Incomplete auth configuration');
 let active=0;
 return async function(req,res){
  const route=req.url;
  if(!['/api/auth/code','/api/auth/register','/api/auth/reset','/api/auth/login','/api/auth/logout','/api/auth/me'].includes(route))return false;
  if(active>=4){reply(res,503,{error:'try_later'});return true;}
  active++;
  try{
   if(route==='/api/auth/me'&&req.method==='GET'){
    const a=await resolveSession(pool,token(req));reply(res,a?200:401,a?{account:a}:{error:'unauthorized'});return true;
   }
   if(req.method!=='POST'||req.headers.origin!==origin){reply(res,403,{error:'forbidden'});return true;}
   if(!await limit({scope:'global',route})){reply(res,429,{error:'try_later'});return true;}
   if(route==='/api/auth/logout'){
    await revokeSession(pool,token(req));reply(res,200,{ok:true},{'Set-Cookie':cookie('',0)});return true;
   }
   let data;try{data=await body(req);}catch{if(!res.destroyed)reply(res,400,{error:'invalid_body'});return true;}
   const email=normalizeEmail(data.email);
   if(!email){reply(res,400,{error:'invalid_input'});return true;}
   if(!allowEmail(email)){reply(res,403,{error:'access_restricted'});return true;}
   if(!await limit({scope:'email',route,email})){reply(res,429,{error:'try_later'});return true;}
   if(route==='/api/auth/code'){
    if(!['register','reset'].includes(data.action)){reply(res,400,{error:'invalid_input'});return true;}
    await requestPasswordCode(pool,{email,language:data.language,action:data.action,secret,send});
    reply(res,202,{ok:true});return true;
   }
   const session=route==='/api/auth/login'?await login(pool,{email,password:data.password}):await confirmPassword(pool,{email,code:data.code,password:data.password,action:route.endsWith('/reset')?'reset':'register',secret});
   if(!session){reply(res,401,{error:'invalid_credentials'});return true;}
   reply(res,200,{accountId:session.accountId},{'Set-Cookie':cookie(session.token,604800)});return true;
  }catch{if(!res.headersSent&&!res.destroyed)reply(res,503,{error:'try_later'});return true;}
  finally{active--;}
 };
}
module.exports={createAuthHandler};
