'use strict';
const {createAuthHandler}=require('./auth-http');
const {createProfileHandler}=require('./profile-http');
function createRouter(config){
 const auth=createAuthHandler(config), profile=createProfileHandler(config);
 return async(req,res)=>{
  if(await auth(req,res))return;
  if(await profile(req,res))return;
  const healthy=['GET','HEAD'].includes(req.method)&&req.url==='/health';
  res.writeHead(healthy?200:404,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(req.method==='HEAD'?undefined:JSON.stringify(healthy?{status:'ok',service:'set-cloud'}:{error:'not_found'}));
 };
}
module.exports={createRouter};
