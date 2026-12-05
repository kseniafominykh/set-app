'use strict';
const {resolveSession}=require('./auth');
const {normalizeEmail}=require('./email-auth');
const {createInvite,acceptInvite,revokeInvite}=require('./project-invites');
const {removeMember,setCrewRole}=require('./team-members');
const {setPermissions}=require('./project-section-service-draft');
const {permissions}=require('./project-permissions-draft');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function reply(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw Error('invalid_input');
 let n=0;const chunks=[];for await(const c of req){n+=c.length;if(n>8192)throw Error('invalid_input');chunks.push(c);}
 const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!v||typeof v!=='object'||Array.isArray(v))throw Error('invalid_input');return v;
}
const keys=(input,allowed)=>Object.keys(input).every(k=>allowed.includes(k));
async function readTeam(pool,actor,project){
 const db=await pool.connect();
 try{
 await db.query('BEGIN');
 const p=await db.query('SELECT id FROM set_app.projects WHERE id=$1 AND owner_id=$2 FOR UPDATE',[project,actor]);
 if(!p.rowCount){await db.query('COMMIT');return null;}
 const m=await db.query("SELECT m.account_id AS id,a.email,m.crew_role,m.permission_preset AS role,m.response,COALESCE((SELECT jsonb_object_agg(o.section,o.access_level) FROM set_app.member_section_permissions o WHERE o.project_id=m.project_id AND o.account_id=m.account_id),'{}'::jsonb) AS overrides FROM set_app.members m JOIN set_app.accounts a ON a.id=m.account_id WHERE m.project_id=$1 ORDER BY m.account_id LIMIT 500",[project]);
 const i=await db.query("SELECT id,intended_email AS email,expires_at FROM set_app.invitations WHERE project_id=$1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now() ORDER BY expires_at LIMIT 500",[project]);
 await db.query('COMMIT');return {members:m.rows,invites:i.rows};
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
function createCollaborationHandler({pool,origin,allowEmail=()=>false}){
 if(!pool||!origin?.startsWith('https://')||new URL(origin).origin!==origin||typeof allowEmail!=='function')throw Error('invalid_configuration');
 let active=0;
 return async(req,res)=>{
 const parts=req.url.split('/');
 const accept=req.url==='/api/invitations/accept';
 const project=parts[3],action=parts[4];
 const target=!accept&&parts[1]==='api'&&parts[2]==='projects'&&uuid.test(project||'')&&['collaboration','invite','permissions','remove-member','crew-role','revoke-invite'].includes(action)&&parts.length===5;
 if(!accept&&!target)return false;
 const read=action==='collaboration';
 if(req.method!==(read?'GET':'POST')){reply(res,405,{error:'method_not_allowed'});return true;}
 if(!read&&req.headers.origin!==origin){reply(res,403,{error:'forbidden'});return true;}
 if(active>=4){reply(res,503,{error:'try_later'});return true;}
 active++;
 try{
 const token=/(?:^|;\s*)__Host-set_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie||'')?.[1]||'';
 const actor=await resolveSession(pool,token);
 if(!actor){reply(res,401,{error:'unauthorized'});return true;}
 if(read){const team=await readTeam(pool,actor.id,project);reply(res,team?200:404,team||{error:'not_found'});return true;}
 let input;
 try{
 input=await body(req);
 if(accept){if(!keys(input,['token'])||typeof input.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.token))throw Error();}
 else if(action==='invite'){if(!keys(input,['email'])||!normalizeEmail(input.email)||!allowEmail(normalizeEmail(input.email)))throw Error();}
 else if(action==='revoke-invite'){if(!keys(input,['id'])||!uuid.test(input.id||''))throw Error();}
 else{
 if(!uuid.test(input.member||''))throw Error();
 if(action==='permissions'){if(!keys(input,['member','role','overrides'])||!input.overrides)throw Error();permissions(input.role,input.overrides);}
 if(action==='remove-member'&&!keys(input,['member']))throw Error();
 if(action==='crew-role'&&(!keys(input,['member','role'])||typeof input.role!=='string'||!input.role.trim()||input.role.length>100))throw Error();
 }
 }catch{reply(res,400,{error:'invalid_input'});return true;}
 let result;
 if(accept)result=await acceptInvite(pool,actor.id,input.token);
 else if(action==='invite')result=await createInvite(pool,actor.id,project,input.email);
 else if(action==='permissions')result=await setPermissions(pool,actor.id,project,input.member,input.role,input.overrides);
 else if(action==='remove-member')result=await removeMember(pool,actor.id,project,input.member);
 else if(action==='crew-role')result=await setCrewRole(pool,actor.id,project,input.member,input.role);
 else if(action==='revoke-invite'){
 const r=await pool.query("SELECT i.id FROM set_app.invitations i JOIN set_app.projects p ON p.id=i.project_id WHERE i.id=$1 AND p.id=$2 AND p.owner_id=$3",[input.id,project,actor.id]);
 result=r.rowCount===1&&await revokeInvite(pool,actor.id,input.id);
 }
 reply(res,result?200:404,result?(typeof result==='object'?result:{ok:true}):{error:'not_found'});return true;
 }catch{if(!res.headersSent&&!res.destroyed)reply(res,503,{error:'try_later'});return true;}finally{active--;}
 };
}
module.exports={createCollaborationHandler,readTeam};
