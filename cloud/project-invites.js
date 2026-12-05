'use strict';
const {randomBytes,createHash}=require('node:crypto');
const {normalizeEmail}=require('./email-auth');
const digest=token=>createHash('sha256').update(token).digest();
// Internal service only: actor comes from a verified server session.
// Rate limiting, HTTP routing and delivery are separate prerequisites.
async function createInvite(pool,actor,project,email){
 email=normalizeEmail(email);
 if(!email)throw new Error('invalid_email');
 const token=randomBytes(32).toString('base64url');
 const db=await pool.connect();
 try{
 await db.query('BEGIN');
 await db.query('SELECT id FROM set_app.projects WHERE id=$1 AND owner_id=$2 FOR UPDATE',[project,actor]);
 const r=await db.query("INSERT INTO set_app.invitations(project_id,token_hash,intended_email,expires_at) SELECT id,$3,$4,now()+interval '7 days' FROM set_app.projects WHERE id=$1 AND owner_id=$2 RETURNING id,expires_at",[project,actor,digest(token),email]);
 await db.query('COMMIT');
 return r.rowCount===1?{...r.rows[0],token}:null;
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function acceptInvite(pool,actor,token){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const candidate=await db.query('SELECT project_id FROM set_app.invitations WHERE token_hash=$1',[digest(token)]);
  if(!candidate.rowCount){await db.query('COMMIT');return null;}
  await db.query('SELECT id FROM set_app.projects WHERE id=$1 FOR UPDATE',[candidate.rows[0].project_id]);
  const r=await db.query("SELECT i.id,i.project_id FROM set_app.invitations i JOIN set_app.accounts a ON a.id=$1 AND a.email=i.intended_email AND a.email_verified_at IS NOT NULL WHERE i.token_hash=$2 AND i.revoked_at IS NULL AND i.accepted_at IS NULL AND i.expires_at>now() FOR UPDATE OF i",[actor,digest(token)]);
  if(!r.rowCount){await db.query('COMMIT');return null;}
  const invite=r.rows[0];
  await db.query("INSERT INTO set_app.members(project_id,account_id,access_role) VALUES($1,$2,'participant') ON CONFLICT(project_id,account_id) DO NOTHING",[invite.project_id,actor]);
  await db.query('UPDATE set_app.invitations SET accepted_at=now() WHERE id=$1',[invite.id]);
  await db.query('COMMIT');
  return {projectId:invite.project_id};
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function revokeInvite(db,actor,id){
 const r=await db.query('UPDATE set_app.invitations i SET revoked_at=now() FROM set_app.projects p WHERE i.id=$1 AND p.id=i.project_id AND p.owner_id=$2 AND i.accepted_at IS NULL AND i.revoked_at IS NULL',[id,actor]);
 return r.rowCount===1;
}
module.exports={createInvite,acceptInvite,revokeInvite};
