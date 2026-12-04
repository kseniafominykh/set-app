'use strict';
const {resolveSession}=require('./auth');
const {readProfile,writeProfile,validateRevision,validateData}=require('./private-sync');
function reply(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
function createProfileHandler({pool,origin}){
 if(!pool||typeof origin!=='string'||!origin.startsWith('https://')||new URL(origin).origin!==origin)throw new Error('invalid_configuration');
 return async(req,res)=>{
 if(req.url!=='/api/profile')return false;
 try{
 if(!['GET','PUT'].includes(req.method)){reply(res,405,{error:'method_not_allowed'});return true;}
 if(req.method==='PUT'&&req.headers.origin!==origin){reply(res,403,{error:'forbidden'});return true;}
 const token=/(?:^|;\s*)__Host-set_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie||'')?.[1]||'';
 const actor=await resolveSession(pool,token);
 if(!actor){reply(res,401,{error:'unauthorized'});return true;}
 if(req.method==='GET'){const profile=await readProfile(pool,actor.id);reply(res,profile?200:404,profile||{error:'not_found'});return true;}
 let input;
 try{
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new Error();
 let length=0;const chunks=[];for await(const chunk of req){length+=chunk.length;if(length>70000)throw new Error();chunks.push(chunk);}
 input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 validateRevision(input.revision);validateData(input.data);
 }catch{if(!res.destroyed)reply(res,400,{error:'invalid_input'});return true;}
 const result=await writeProfile(pool,actor.id,input.revision,input.data);
 reply(res,result.ok?200:result.reason==='conflict'?409:404,result);return true;
 }catch{if(!res.headersSent&&!res.destroyed)reply(res,503,{error:'try_later'});return true;}
 };
}
module.exports={createProfileHandler};
