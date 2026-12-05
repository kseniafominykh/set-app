'use strict';
const {createAuthHandler}=require('./auth-http');
const {createProfileHandler}=require('./profile-http');
const {createProjectHandler}=require('./project-http-draft');
function createRouter(config){
 const auth=createAuthHandler(config), profile=createProfileHandler(config);
 const projects=config.enableProjects===true?createProjectHandler(config):null;
 return async(req,res)=>{
  if(await auth(req,res))return;
  if(await profile(req,res))return;
  if(projects&&await projects(req,res))return;
  const healthy=['GET','HEAD'].includes(req.method)&&req.url==='/health';
  res.writeHead(healthy?200:404,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(req.method==='HEAD'?undefined:JSON.stringify(healthy?{status:'ok',service:'set-cloud'}:{error:'not_found'}));
 };
}
module.exports={createRouter};
