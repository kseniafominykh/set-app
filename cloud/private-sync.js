'use strict';
// Internal service only. accountId must come from a verified server session.
// Profile data is private; never return it in shared project responses.
function validateData(data){
 if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('invalid_data');
 const encoded=JSON.stringify(data);
 if(Buffer.byteLength(encoded)>65536)throw new Error('payload_too_large');
 return encoded;
}
function validateRevision(value){
 if(typeof value!=='string'||!/^[1-9][0-9]{0,17}$/.test(value))throw new Error('invalid_revision');
 return value;
}
async function readProfile(db,accountId){
 const r=await db.query('SELECT data,revision::text AS revision FROM set_app.profiles WHERE account_id=$1',[accountId]);
 return r.rows[0]||null;
}
async function writeProfile(db,accountId,expectedRevision,data){
 const revision=validateRevision(expectedRevision),encoded=validateData(data);
 const r=await db.query('UPDATE set_app.profiles SET data=$3::jsonb,revision=revision+1 WHERE account_id=$1 AND revision=$2::bigint RETURNING revision::text AS revision',[accountId,revision,encoded]);
 if(r.rowCount===1)return {ok:true,revision:r.rows[0].revision};
 const current=await readProfile(db,accountId);
 return current?{ok:false,reason:'conflict',current}:{ok:false,reason:'not_found'};
}
module.exports={readProfile,writeProfile,validateRevision,validateData};
