'use strict';
const {validateData,validateRevision}=require('./private-sync');
// Internal service only. Actor comes from a verified server session.
// Existing personal records remain private and readable after membership ends.
// Creating a record requires current project access.
async function readPersonalProject(db,actor,project){
 const r=await db.query('SELECT project_id,data,revision::text AS revision FROM set_app.personal_projects WHERE account_id=$1 AND project_id=$2',[actor,project]);
 return r.rows[0]||null;
}
async function writePersonalProject(db,actor,project,revision,data){
 const encoded=validateData(data);
 if(revision!=='0')validateRevision(revision);
 const r=revision==='0'
 ? await db.query("INSERT INTO set_app.personal_projects(account_id,project_id,data) SELECT $1,p.id,$3::jsonb FROM set_app.projects p WHERE p.id=$2 AND (p.owner_id=$1 OR EXISTS(SELECT 1 FROM set_app.members m WHERE m.project_id=p.id AND m.account_id=$1)) ON CONFLICT(account_id,project_id) DO NOTHING RETURNING project_id,data,revision::text AS revision",[actor,project,encoded])
 : await db.query("UPDATE set_app.personal_projects SET data=$3::jsonb,revision=revision+1 WHERE account_id=$1 AND project_id=$2 AND revision=$4::bigint RETURNING project_id,data,revision::text AS revision",[actor,project,encoded,revision]);
 if(r.rowCount===1)return {ok:true,record:r.rows[0]};
 const current=await readPersonalProject(db,actor,project);
 return current?{ok:false,reason:'conflict',current}:{ok:false,reason:'not_found'};
}
module.exports={readPersonalProject,writePersonalProject};
// Project deletion currently cascades to these records. Durable financial
// history needs a separate account-owned ledger before project deletion ships.
