'use strict';
// Internal only. Actor must come from verified server session.
// Roles here are professional labels, not access privileges.
async function listTeam(db,actor,project){
 const r=await db.query("SELECT m.account_id,m.crew_role,m.access_role FROM set_app.members m JOIN set_app.projects p ON p.id=m.project_id WHERE p.id=$1 AND p.owner_id=$2 ORDER BY m.account_id LIMIT 500",[project,actor]);
 return r.rows;
}
async function setCrewRole(db,actor,project,member,role){
 if(typeof role!=='string'||role.trim().length<1||role.length>100)throw new Error('invalid_role');
 const r=await db.query("UPDATE set_app.members m SET crew_role=$4 FROM set_app.projects p WHERE p.id=$1 AND p.owner_id=$2 AND m.project_id=p.id AND m.account_id=$3 RETURNING m.account_id,m.crew_role",[project,actor,member,role.trim()]);
 return r.rows[0]||null;
}
// Match the project-first lock order used by section writes and invite acceptance.
async function removeMember(pool,actor,project,member){
 if(actor===member)return false;
 const db=await pool.connect();
 try{
 await db.query('BEGIN');
 const p=await db.query('SELECT id FROM set_app.projects WHERE id=$1 AND owner_id=$2 FOR UPDATE',[project,actor]);
 if(!p.rowCount){await db.query('COMMIT');return false;}
 const m=await db.query('DELETE FROM set_app.members WHERE project_id=$1 AND account_id=$2 RETURNING account_id',[project,member]);
 if(!m.rowCount){await db.query('COMMIT');return false;}
 await db.query("UPDATE set_app.invitations i SET revoked_at=now() FROM set_app.accounts a WHERE a.id=$2 AND i.project_id=$1 AND i.intended_email=a.email AND i.accepted_at IS NULL AND i.revoked_at IS NULL",[project,member]);
 await db.query('COMMIT');return true;
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
module.exports={listTeam,setCrewRole,removeMember};
