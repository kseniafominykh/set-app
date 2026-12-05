'use strict';
(function(root){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const sections=['details','schedule','team','concept','looks','budget','tasks','postproduction','materials'];
 const invalid=()=>Object.assign(Error('invalid_input'),{code:'invalid_input'});
 function projectPath(id){if(typeof id!=='string'||!uuid.test(id))throw invalid();return '/api/projects/'+id;}
 function createProjectClient(fetchImpl=globalThis.fetch){
 async function request(path,method='GET',body){
 let r;
 try{r=await fetchImpl(path,{method,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});}
 catch{throw Object.assign(Error('connection_unavailable'),{code:'connection_unavailable'});}
 let data;try{data=await r.json();}catch{throw Object.assign(Error('invalid_response'),{code:'invalid_response'});}
 if(!r.ok){const code=r.status===409?'conflict':r.status===401?'unauthorized':r.status===404?'not_found':r.status===429||r.status===503?'try_later':data?.error||'request_failed';throw Object.assign(Error(code),{code,status:r.status,...(r.status===409?{current:data?.current}:{})});}
 return data;
 }
 async function listPage(after=null,limit=50){
 if(after!==null&&(typeof after!=='string'||!uuid.test(after)))throw invalid();
 if(!Number.isInteger(limit)||limit<1||limit>100)throw invalid();
 const data=await request('/api/projects?limit='+limit+(after?'&after='+after:''));
 if(!Array.isArray(data?.projects)||data.projects.length>limit||!(data.nextCursor===null||(typeof data.nextCursor==='string'&&uuid.test(data.nextCursor))))throw Object.assign(Error('invalid_response'),{code:'invalid_response'});
 return data;
 }
 async function listAll(){
 const projects=[],seen=new Set();let cursor=null;
 for(let page=0;page<200;page++){
 const result=await listPage(cursor,100);
 for(const p of result.projects){
 if(!p||typeof p.id!=='string'||!uuid.test(p.id)||seen.has(p.id.toLowerCase()))throw Object.assign(Error('invalid_response'),{code:'invalid_response'});
 seen.add(p.id.toLowerCase());projects.push(p);
 }
 if(result.nextCursor===null)return projects;
 if(!result.projects.length||result.nextCursor.toLowerCase()!==result.projects.at(-1).id.toLowerCase()||(cursor!==null&&result.nextCursor.toLowerCase()<=cursor.toLowerCase()))throw Object.assign(Error('invalid_response'),{code:'invalid_response'});
 cursor=result.nextCursor;
 }
 throw Object.assign(Error('workspace_limit'),{code:'workspace_limit'});
 }
 return Object.freeze({listPage,listAll,team:id=>request(projectPath(id)+'/collaboration'),invite:(id,email)=>request(projectPath(id)+'/invite','POST',{email}),acceptInvite:token=>request('/api/invitations/accept','POST',{token}),permissions:(id,member,role,overrides)=>request(projectPath(id)+'/permissions','POST',{member,role,overrides}),crewRole:(id,member,role)=>request(projectPath(id)+'/crew-role','POST',{member,role}),removeMember:(id,member)=>request(projectPath(id)+'/remove-member','POST',{member}),revokeInvite:(id,inviteId)=>request(projectPath(id)+'/revoke-invite','POST',{id:inviteId}),create:(kind,currency)=>request('/api/projects','POST',{kind,currency}),open:id=>request(projectPath(id)),save:(id,section,revision,data)=>{
 if(!sections.includes(section))throw invalid();
 return request(projectPath(id)+'/sections/'+section,'PUT',{revision,data});
 }});
 }
 if(typeof module==='object'&&module.exports)module.exports={createProjectClient};else root.createSetProjectClient=createProjectClient;
})(globalThis);
