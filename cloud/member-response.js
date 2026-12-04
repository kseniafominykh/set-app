'use strict';
// actor must be derived from a verified server session.
// A response confirms participation only, not a particular date revision.
async function respond(db,actor,project,response){
 if(!['pending','confirmed','declined'].includes(response))throw new Error('invalid_response');
 const r=await db.query("UPDATE set_app.members SET response=$3,response_at=now() WHERE project_id=$1 AND account_id=$2 RETURNING project_id,response,response_at",[project,actor,response]);
 return r.rows[0]||null;
}
async function listResponses(db,actor,project){
 const r=await db.query("SELECT m.account_id,m.crew_role,m.response,m.response_at FROM set_app.members m JOIN set_app.projects p ON p.id=m.project_id WHERE p.id=$1 AND p.owner_id=$2 ORDER BY m.account_id LIMIT 500",[project,actor]);
 return r.rows;
}
module.exports={respond,listResponses};
