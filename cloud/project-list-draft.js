'use strict';
const {canAccess}=require('./project-permissions-draft');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Index is derived from current membership, not cached client grants.
// UUID cursor provides stable traversal; client can sort visible details by date.
async function listProjects(pool,actor,{after=null,limit=50}={}){
 if(after!==null&&(typeof after!=='string'||!uuid.test(after)))throw Error('invalid_cursor');
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('invalid_limit');
 const result=await pool.query(`
 SELECT p.id,p.kind,p.currency,p.owner_id=$1 AS is_owner,
 m.permission_preset,
 COALESCE(o.overrides,'{}'::jsonb) AS overrides,
 s.data AS details
 FROM set_app.projects p
 LEFT JOIN set_app.members m ON m.project_id=p.id AND m.account_id=$1
 LEFT JOIN LATERAL (
 SELECT jsonb_object_agg(section,access_level) AS overrides
 FROM set_app.member_section_permissions
 WHERE project_id=p.id AND account_id=$1
 ) o ON true
 LEFT JOIN set_app.project_sections s ON s.project_id=p.id AND s.section='details'
 WHERE (p.owner_id=$1 OR m.account_id IS NOT NULL)
 AND ($2::uuid IS NULL OR p.id>$2::uuid)
 ORDER BY p.id LIMIT $3
 `,[actor,after,limit+1]);
 const rows=result.rows.slice(0,limit);
 const projects=rows.map(r=>{
 const membership=r.is_owner?null:{role:r.permission_preset,overrides:r.overrides};
 const visible=canAccess({isOwner:r.is_owner,membership,section:'details',action:'view'});
 const details=visible?r.details||{}:null;
 return {id:r.id,role:r.is_owner?'owner':r.permission_preset,
 ...(visible?{kind:r.kind,currency:r.currency,details}:{} )};
 });
 return {projects,nextCursor:result.rows.length>limit?rows.at(-1).id:null};
}
module.exports={listProjects};
