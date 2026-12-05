'use strict';
const {resolveSession}=require('./auth');
const {listProjects}=require('./project-list-draft');
const {createSectionProject}=require('./project-create-draft');
const {readSections,writeSection}=require('./project-section-service-draft');
const {validateSection}=require('./project-section-validation');
const {validateRevision,validateData}=require('./private-sync');
const {sections}=require('./project-permissions-draft');
function reply(res,status,data){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 res.end(JSON.stringify(data));
}
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw Error('invalid_input');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>70000)throw Error('invalid_input');chunks.push(chunk);}
 const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid_input');
 return data;
}
function createProjectHandler({pool,origin}){
 if(!pool||typeof origin!=='string'||!origin.startsWith('https://')||new URL(origin).origin!==origin)throw Error('invalid_configuration');
 let active=0;
 return async(req,res)=>{
 const root=req.url==='/api/projects'||req.url.startsWith('/api/projects?');
 const match=/^\/api\/projects\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/sections\/([a-z]+))?$/i.exec(req.url);
 if(!root&&!match)return false;
 const method=req.method;
 if(!(root?['POST','GET'].includes(method):match[2]?method==='PUT':method==='GET')){reply(res,405,{error:'method_not_allowed'});return true;}
 if(method!=='GET'&&req.headers.origin!==origin){reply(res,403,{error:'forbidden'});return true;}
 if(active>=8){reply(res,503,{error:'try_later'});return true;}
 active++;
 try{
 const token=/(?:^|;\s*)__Host-set_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie||'')?.[1]||'';
 const actor=await resolveSession(pool,token);
 if(!actor){reply(res,401,{error:'unauthorized'});return true;}
 if(method==='GET'&&root){
 let options;
 try{
 const params=new URL(req.url,origin).searchParams;
 if([...params.keys()].some(k=>!['after','limit'].includes(k))||params.getAll('after').length>1||params.getAll('limit').length>1)throw Error();
 const after=params.get('after'),raw=params.get('limit');
 if(after!==null&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(after))throw Error();
 if(raw!==null&&!/^(?:[1-9][0-9]?|100)$/.test(raw))throw Error();
 options={after,limit:raw===null?50:Number(raw)};
 }catch{reply(res,400,{error:'invalid_input'});return true;}
 reply(res,200,await listProjects(pool,actor.id,options));return true;
 }
 if(method==='GET'){
 const result=await readSections(pool,actor.id,match[1]);
 reply(res,result?200:404,result?{sections:result}:{error:'not_found'});return true;
 }
 let input;
 try{
 input=await body(req);
 if(root){
 if(Object.keys(input).some(k=>!['kind','currency'].includes(k))||!['brand','personal','creative','custom'].includes(input.kind)||typeof input.currency!=='string'||!/^[A-Z]{3}$/.test(input.currency))throw Error();
 }else{
 if(!sections.includes(match[2])||Object.keys(input).some(k=>!['revision','data'].includes(k)))throw Error();
 validateRevision(input.revision);validateData(validateSection(match[2],input.data));
 }
 }catch{if(!res.destroyed)reply(res,400,{error:'invalid_input'});return true;}
 if(root){reply(res,201,await createSectionProject(pool,actor.id,input));return true;}
 const result=await writeSection(pool,actor.id,match[1],match[2],input.revision,input.data,validateSection);
 reply(res,result.ok?200:result.reason==='conflict'?409:404,result);return true;
 }catch{if(!res.headersSent&&!res.destroyed)reply(res,503,{error:'try_later'});return true;}
 finally{active--;}
 };
}
module.exports={createProjectHandler};
