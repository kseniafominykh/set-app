'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const files=Object.freeze({'/workspace':['workspace.html','text/html; charset=utf-8'],'/workspace.js':['workspace.js','application/javascript'],'/account':['account.html','text/html; charset=utf-8'],'/account-client.js':['account-client.js','application/javascript'],'/account-flow.js':['account-flow.js','application/javascript'],'/account-screen.js':['account-screen.js','application/javascript'],'/project-client.js':['project-client.js','application/javascript'],'/styles.css':['../styles.css','text/css']});
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
async function preparePilotWeb(router,{collaboration=false}={}){
 const assets=new Map();
 for(const [url,[name,type]] of Object.entries(files))assets.set(url,{type,body:await fs.readFile(path.join(__dirname,name))});
 return async(req,res)=>{
 if(req.method==='GET'&&req.url==='/api/account-capability'){
 res.writeHead(200,{...headers,'Content-Type':'application/json'});res.end(JSON.stringify({account:true,environment:'closed-pilot',collaboration:collaboration===true}));return;
 }
 const asset=assets.get(req.url);
 if(asset&&['GET','HEAD'].includes(req.method)){res.writeHead(200,{...headers,'Content-Type':asset.type});res.end(req.method==='HEAD'?undefined:asset.body);return;}
 return router(req,res);
 };
}
module.exports={preparePilotWeb};
