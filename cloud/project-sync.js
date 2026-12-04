'use strict';
const {validateRevision,validateData}=require('./private-sync');
// Internal service only. Actor ID must be derived from an authenticated session.
// Shared fields are deliberately narrow; nested team, timing, media and notes
// need dedicated schemas before they can be exposed to project members.
const kinds=new Set(['brand','personal','creative','custom']);
function uuid(id){if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new Error('invalid_project_id');return id;}
function payload(input){
 if(!input||!kinds.has(input.kind)||typeof input.currency!=='string'||!/^[A-Z]{3}$/.test(input.currency))throw new Error('invalid_project');
 const shared=input.shared;
 if(!shared||typeof shared!=='object'||Array.isArray(shared))throw new Error('invalid_shared_data');
 const allowed=new Set(['client','what','date','call','end','place','address','calendarType','calendarStatus']);
 for(const [k,v] of Object.entries(shared)){
  if(!allowed.has(k)||typeof v!=='string'||v.length>1000)throw new Error('invalid_shared_field');
 }
 return [input.kind,input.currency,validateData(shared),validateData(input.organizer)];
}
const ownerProjection='id,kind,currency,shared_data,organizer_data,revision::text AS revision,updated_at';
async function createProject(db,actor,id,input){
 uuid(id);
 const r=await db.query('INSERT INTO set_app.projects(id,owner_id,kind,currency,shared_data,organizer_data) VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb) ON CONFLICT(id) DO NOTHING RETURNING '+ownerProjection,[id,actor,...payload(input)]);
 return r.rows[0]||null;
}
async function readProject(db,actor,id){
 const r=await db.query(`SELECT p.id,p.kind,p.currency,p.shared_data,
 CASE WHEN p.owner_id=$1 THEN p.organizer_data ELSE NULL END AS organizer_data,
 p.revision::text AS revision,p.updated_at,
 CASE WHEN p.owner_id=$1 THEN 'owner' ELSE 'participant' END AS access
 FROM set_app.projects p WHERE p.id=$2 AND (p.owner_id=$1 OR EXISTS(SELECT 1 FROM set_app.members m WHERE m.project_id=p.id AND m.account_id=$1))`,[actor,uuid(id)]);
 return r.rows[0]||null;
}
async function writeProject(db,actor,id,revision,input){
 uuid(id);validateRevision(revision);
 const r=await db.query('UPDATE set_app.projects SET kind=$4,currency=$5,shared_data=$6::jsonb,organizer_data=$7::jsonb,revision=revision+1,updated_at=now() WHERE id=$1 AND owner_id=$2 AND revision=$3::bigint RETURNING '+ownerProjection,[id,actor,revision,...payload(input)]);
 return r.rows[0]||null;
}
module.exports={createProject,readProject,writeProject,payload};
