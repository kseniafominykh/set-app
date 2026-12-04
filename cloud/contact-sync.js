'use strict';
const {validateRevision,validateData}=require('./private-sync');
// Internal service: accountId must originate from a verified session.
function validId(id){if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(id))throw new Error('invalid_contact_id');return id;}
const projection='legacy_id AS id,data,revision::text AS revision,deleted_at';
async function readContact(db,accountId,id){
 const r=await db.query('SELECT '+projection+' FROM set_app.contacts WHERE account_id=$1 AND legacy_id=$2',[accountId,validId(id)]);
 return r.rows[0]||null;
}
async function listContacts(db,accountId,after=''){
 if(after!=='')validId(after);
 const r=await db.query('SELECT '+projection+' FROM set_app.contacts WHERE account_id=$1 AND legacy_id>$2 ORDER BY legacy_id LIMIT 101',[accountId,after]);
 const items=r.rows.slice(0,100);
 return {items,next:r.rows.length>100?items.at(-1).id:null};
}
async function writeContact(db,accountId,id,expectedRevision,data){
 validId(id);
 const encoded=validateData(data);
 if(expectedRevision!=='0')validateRevision(expectedRevision);
 const r=expectedRevision==='0'
 ? await db.query('INSERT INTO set_app.contacts(account_id,legacy_id,data) VALUES($1,$2,$3::jsonb) ON CONFLICT(account_id,legacy_id) DO NOTHING RETURNING '+projection,[accountId,id,encoded])
 : await db.query('UPDATE set_app.contacts SET data=$3::jsonb,revision=revision+1,updated_at=now() WHERE account_id=$1 AND legacy_id=$2 AND revision=$4::bigint AND deleted_at IS NULL RETURNING '+projection,[accountId,id,encoded,expectedRevision]);
 if(r.rowCount===1)return {ok:true,contact:r.rows[0]};
 return {ok:false,reason:'conflict',current:await readContact(db,accountId,id)};
}
async function deleteContact(db,accountId,id,expectedRevision){
 validId(id);validateRevision(expectedRevision);
 const r=await db.query("UPDATE set_app.contacts SET data='{}'::jsonb,deleted_at=now(),updated_at=now(),revision=revision+1 WHERE account_id=$1 AND legacy_id=$2 AND revision=$3::bigint AND deleted_at IS NULL RETURNING "+projection,[accountId,id,expectedRevision]);
 if(r.rowCount===1)return {ok:true,contact:r.rows[0]};
 return {ok:false,reason:'conflict',current:await readContact(db,accountId,id)};
}
module.exports={readContact,listContacts,writeContact,deleteContact};
