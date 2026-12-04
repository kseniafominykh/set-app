'use strict';
const {validateRevision}=require('./private-sync');
// Internal service. Actor is derived exclusively from an authenticated session.
// Amounts are decimal strings, never floating point numbers.
function amount(v){
 if(typeof v!=='string'||!/^(0|[1-9][0-9]{0,13})(\.[0-9]{1,4})?$/.test(v))throw new Error('invalid_amount');
 return v;
}
function units(v){const [a,b='']=v.split('.');return BigInt(a)*10000n+BigInt(b.padEnd(4,'0'));}
function fields(v){
 if(!v||typeof v.label!=='string'||!v.label.trim()||v.label.length>300||!['income','expense'].includes(v.kind)||typeof v.currency!=='string'||!/^[A-Z]{3}$/.test(v.currency)||typeof v.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.date))throw new Error('invalid_entry');
 const total=amount(v.amount),settled=amount(v.settled);
 if(units(settled)>units(total))throw new Error('invalid_settlement');
 return [v.label.trim(),v.date,v.kind,total,v.currency,settled];
}
const cols='id,project_id,label,entry_date,kind,amount::text,currency,settled::text,revision::text,deleted_at';
async function createEntry(db,actor,id,project,v){
 const r=await db.query('INSERT INTO set_app.financial_entries(account_id,id,project_id,label,entry_date,kind,amount,currency,settled) SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9 WHERE $3::uuid IS NULL OR EXISTS(SELECT 1 FROM set_app.projects p WHERE p.id=$3 AND (p.owner_id=$1 OR EXISTS(SELECT 1 FROM set_app.members m WHERE m.project_id=p.id AND m.account_id=$1))) ON CONFLICT(account_id,id) DO NOTHING RETURNING '+cols,[actor,id,project??null,...fields(v)]);
 return r.rows[0]||null;
}
async function updateEntry(db,actor,id,revision,v){
 validateRevision(revision);
 const r=await db.query('UPDATE set_app.financial_entries SET label=$4,entry_date=$5,kind=$6,amount=$7,currency=$8,settled=$9,revision=revision+1 WHERE account_id=$1 AND id=$2 AND revision=$3::bigint AND deleted_at IS NULL RETURNING '+cols,[actor,id,revision,...fields(v)]);
 return r.rows[0]||null;
}
async function deleteEntry(db,actor,id,revision){
 validateRevision(revision);
 const r=await db.query('UPDATE set_app.financial_entries SET deleted_at=now(),revision=revision+1 WHERE account_id=$1 AND id=$2 AND revision=$3::bigint AND deleted_at IS NULL RETURNING id,revision::text,deleted_at',[actor,id,revision]);
 return r.rows[0]||null;
}
async function totals(db,actor,from,to){
 const r=await db.query("SELECT currency,kind,sum(amount)::text AS total,sum(settled)::text AS settled FROM set_app.financial_entries WHERE account_id=$1 AND deleted_at IS NULL AND entry_date BETWEEN $2 AND $3 GROUP BY currency,kind ORDER BY currency,kind",[actor,from,to]);
 return r.rows;
}
module.exports={createEntry,updateEntry,deleteEntry,totals,fields};
