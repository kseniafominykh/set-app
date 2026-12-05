'use strict';
const {sections,permissions,canAccess}=require('./project-permissions-draft');
const {validateRevision,validateData}=require('./private-sync');
// Internal draft. Requires section schema and common project lock protocol.
// Never accept actor identity from a request body. Not mounted on HTTP.
async function transaction(pool,fn){
 const db=await pool.connect();
 try{await db.query('BEGIN');const result=await fn(db);await db.query('COMMIT');return result;}
 catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function access(db,actor,project){
 const p=await db.query('SELECT owner_id FROM set_app.projects WHERE id=$1 FOR UPDATE',[project]);
 if(!p.rowCount)return null;
 if(p.rows[0].owner_id===actor)return {isOwner:true};
 const m=await db.query('SELECT permission_preset FROM set_app.members WHERE project_id=$1 AND account_id=$2 FOR UPDATE',[project,actor]);
 if(!m.rowCount)return null;
 const o=await db.query('SELECT section,access_level FROM set_app.member_section_permissions WHERE project_id=$1 AND account_id=$2',[project,actor]);
 return {isOwner:false,membership:{role:m.rows[0].permission_preset,overrides:Object.fromEntries(o.rows.map(r=>[r.section,r.access_level]))}};
}
async function readSections(pool,actor,project){
 return transaction(pool,async db=>{
 const a=await access(db,actor,project);if(!a)return null;
 const allowed=sections.filter(section=>canAccess({...a,section,action:'view'}));
 const r=await db.query('SELECT section,data,revision::text AS revision FROM set_app.project_sections WHERE project_id=$1 AND section=ANY($2::text[]) ORDER BY section',[project,allowed]);
 return r.rows.map(row=>({...row,editable:canAccess({...a,section:row.section,action:'edit'})}));
 });
}
async function writeSection(pool,actor,project,section,revision,data,validateSection){
 if(!sections.includes(section)||typeof validateSection!=='function')throw Error('invalid_section');
 validateRevision(revision);
 // A dedicated field-level validator is mandatory; generic JSON is insufficient.
 const encoded=validateData(validateSection(section,data));
 return transaction(pool,async db=>{
 const a=await access(db,actor,project);
 if(!a||!canAccess({...a,section,action:'edit'}))return {ok:false,reason:'not_found'};
 const r=await db.query('UPDATE set_app.project_sections SET data=$4::jsonb,revision=revision+1,updated_at=now() WHERE project_id=$1 AND section=$2 AND revision=$3::bigint RETURNING revision::text AS revision',[project,section,revision,encoded]);
 if(r.rowCount)return {ok:true,revision:r.rows[0].revision};
 const current=await db.query('SELECT data,revision::text AS revision FROM set_app.project_sections WHERE project_id=$1 AND section=$2',[project,section]);
 return current.rowCount?{ok:false,reason:'conflict',current:current.rows[0]}:{ok:false,reason:'not_found'};
 });
}
async function setPermissions(pool,actor,project,member,role,overrides){
 permissions(role,overrides);
 return transaction(pool,async db=>{
 const a=await access(db,actor,project);
 if(!a?.isOwner||actor===member)return false;
 const r=await db.query('UPDATE set_app.members SET permission_preset=$3 WHERE project_id=$1 AND account_id=$2',[project,member,role]);
 if(!r.rowCount)return false;
 await db.query('DELETE FROM set_app.member_section_permissions WHERE project_id=$1 AND account_id=$2',[project,member]);
 for(const [section,level] of Object.entries(overrides||{}))await db.query('INSERT INTO set_app.member_section_permissions(project_id,account_id,section,access_level) VALUES($1,$2,$3,$4)',[project,member,section,level]);
 return true;
 });
}
module.exports={readSections,writeSection,setPermissions};
