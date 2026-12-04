'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {payload,readProject}=require('./project-sync');
const {writeContact,deleteContact}=require('./contact-sync');
const {fields:money,totals}=require('./financial-ledger');
const {fields:schedule}=require('./schedule-sync');
const {readPersonalProject}=require('./personal-project-sync');
const id='11111111-1111-4111-8111-111111111111';
test('project rejects unapproved shared fields',()=>{
 assert.throws(()=>payload({kind:'brand',currency:'RUB',shared:{fee:'1000'},organizer:{}}));
});
test('project read query scopes access and masks organizer data',async()=>{
 const db={query:async(sql,params)=>{assert.match(sql,/CASE WHEN p.owner_id=\$1 THEN p.organizer_data ELSE NULL/);assert.match(sql,/m.account_id=\$1/);assert.deepEqual(params,['actor',id]);return {rows:[]};}};
 assert.equal(await readProject(db,'actor',id),null);
});
test('contact stale write reports conflict',async()=>{
 const current={id:'contact',revision:'2',data:{name:'New'}};
 const db={query:async(sql,p)=>{assert.equal(p[0],'actor');return sql.startsWith('UPDATE')?{rowCount:0,rows:[]}:{rows:[current]};}};
 assert.deepEqual(await writeContact(db,'actor','contact','1',{name:'Old'}),{ok:false,reason:'conflict',current});
});
test('contact deletion is account and revision scoped',async()=>{
 const db={query:async(sql,p)=>{assert.match(sql,/account_id=\$1 AND legacy_id=\$2 AND revision=\$3/);assert.deepEqual(p,['actor','contact','2']);return {rowCount:1,rows:[{revision:'3'}]};}};
 assert.equal((await deleteContact(db,'actor','contact','2')).ok,true);
});
test('financial entries reject overpayment and non-string amounts',()=>{
 const v={label:'Fee',date:'2026-12-12',kind:'income',currency:'RUB',amount:'100.50',settled:'100.51'};
 assert.throws(()=>money(v));assert.throws(()=>money({...v,amount:100,settled:'0'}));
 assert.equal(money({...v,settled:'100.50'})[3],'100.50');
});
test('financial totals group by currency and belong to actor',async()=>{
 const db={query:async(sql,p)=>{assert.match(sql,/GROUP BY currency,kind/);assert.match(sql,/account_id=\$1/);assert.equal(p[0],'actor');return {rows:[]};}};
 assert.deepEqual(await totals(db,'actor','2026-12-01','2026-12-31'),[]);
});
test('schedule validates local dates across timezones',()=>{
 const v={kind:'casting',title:'Casting',date:'2026-12-12',start:'2026-12-11T22:00:00Z',timezone:'Europe/Moscow'};
 assert.equal(schedule(v)[2],'2026-12-12');
 assert.throws(()=>schedule({...v,date:'2026-12-11'}));
 assert.throws(()=>schedule({...v,date:'2026-02-30'}));
});
test('personal project query scopes records to owner account',async()=>{
 const db={query:async(sql,p)=>{assert.match(sql,/account_id=\$1 AND project_id=\$2/);assert.deepEqual(p,['actor',id]);return {rows:[]};}};
 assert.equal(await readPersonalProject(db,'actor',id),null);
});
