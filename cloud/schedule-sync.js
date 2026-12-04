'use strict';
const {validateRevision,validateData}=require('./private-sync');
function date(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw new Error('invalid_date');return v;
}
function instant(v){
 if(v==null)return null;
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(v)||!Number.isFinite(Date.parse(v)))throw new Error('invalid_time');
 const normalized=new Date(v).toISOString();
 if(normalized.slice(0,19)!==v.slice(0,19))throw new Error('invalid_time');
 return normalized;
}
function fields(v){
 if(!v||!['casting','fitting','event','task'].includes(v.kind)||typeof v.title!=='string'||!v.title.trim()||v.title.length>300||typeof v.timezone!=='string'||v.timezone.length>100)throw new Error('invalid_schedule');
 const day=date(v.date),start=instant(v.start),end=instant(v.end);
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:v.timezone,year:'numeric',month:'2-digit',day:'2-digit'});
 if(start){const parts=Object.fromEntries(fmt.formatToParts(new Date(start)).map(p=>[p.type,p.value]));if(parts.year+'-'+parts.month+'-'+parts.day!==day)throw new Error('date_mismatch');}
 if(end&&(!start||Date.parse(end)<Date.parse(start)))throw new Error('invalid_interval');
 return [v.kind,v.title.trim(),day,start,end,v.timezone,validateData(v.data??{})];
}
const cols='id,kind,title,local_date,starts_at,ends_at,timezone,data,revision::text AS revision,deleted_at';
async function listSchedule(db,actor,from,to){
 date(from);date(to);if(from>to)throw new Error('invalid_range');
 const r=await db.query('SELECT '+cols+' FROM set_app.personal_schedule WHERE account_id=$1 AND local_date BETWEEN $2 AND $3 ORDER BY local_date,id LIMIT 1001',[actor,from,to]);
 return {items:r.rows.slice(0,1000),truncated:r.rows.length>1000};
}
async function writeSchedule(db,actor,id,revision,v){
 const f=fields(v);
 if(revision!=='0')validateRevision(revision);
 const r=revision==='0'
 ?await db.query('INSERT INTO set_app.personal_schedule(account_id,id,kind,title,local_date,starts_at,ends_at,timezone,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) ON CONFLICT(account_id,id) DO NOTHING RETURNING '+cols,[actor,id,...f])
 :await db.query('UPDATE set_app.personal_schedule SET kind=$4,title=$5,local_date=$6,starts_at=$7,ends_at=$8,timezone=$9,data=$10::jsonb,revision=revision+1 WHERE account_id=$1 AND id=$2 AND revision=$3::bigint AND deleted_at IS NULL RETURNING '+cols,[actor,id,revision,...f]);
 return r.rows[0]||null;
}
async function deleteSchedule(db,actor,id,revision){
 validateRevision(revision);
 const r=await db.query('UPDATE set_app.personal_schedule SET data=\'{}\'::jsonb,deleted_at=now(),revision=revision+1 WHERE account_id=$1 AND id=$2 AND revision=$3::bigint AND deleted_at IS NULL RETURNING id,revision::text AS revision,deleted_at',[actor,id,revision]);
 return r.rows[0]||null;
}
// Internal service only. Actor must originate from a verified server session.
// Date-range reads are not a complete incremental synchronization feed.
module.exports={fields,listSchedule,writeSchedule,deleteSchedule};
