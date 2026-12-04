'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {metrics}=require('./analytics-metrics-draft');
test('rejects invalid cutoff dates before database access',async()=>{
 for(const value of ['2026-02-30','2026-12-01T00:00:00Z',null]) await assert.rejects(metrics(null,value),/invalid_date/);
});
test('returns aggregate counts and leaves billing unavailable',async()=>{
 const counts={registrations_30d:'12',wau:'8',projects_30d:'15',eligible_d7:'6',returned_d7:'3',eligible_activation:'7',activated:'5'};
 const db={query:async(sql,params)=>{
 assert.deepEqual(params,['2026-12-05']);
 assert.match(sql,/count\(DISTINCT account_id\)/);
 assert.match(sql,/a.day=c.day\+7/);
 assert.match(sql,/AT TIME ZONE 'UTC'/);
 return {rows:[counts]};
 }};
 assert.deepEqual(await metrics(db,'2026-12-05'),{asOf:'2026-12-05',timezone:'UTC',...counts,billing:null});
});
