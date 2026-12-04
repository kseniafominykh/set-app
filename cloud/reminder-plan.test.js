'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {planReminders}=require('./reminder-plan');
const startsAt='2026-12-12T07:00:00.000Z';
test('plans 24-hour and 2-hour reminders before event',()=>{
 assert.deepEqual(planReminders({startsAt,now:'2026-12-10T07:00:00Z'}),[
 {offsetMinutes:1440,dueAt:'2026-12-11T07:00:00.000Z'},
 {offsetMinutes:120,dueAt:'2026-12-12T05:00:00.000Z'}]);
});
test('does not queue reminders whose deadline passed',()=>{
 assert.deepEqual(planReminders({startsAt,now:'2026-12-12T04:00:00Z'}),[{offsetMinutes:120,dueAt:'2026-12-12T05:00:00.000Z'}]);
 assert.deepEqual(planReminders({startsAt,now:'2026-12-12T05:00:00Z'}),[]);
});
test('respects disabled reminder preferences',()=>{
 assert.deepEqual(planReminders({startsAt,now:'2026-12-10T07:00:00Z',dayBefore:false,twoHoursBefore:false}),[]);
});
test('rejects invalid or ambiguous timestamps',()=>{
 assert.throws(()=>planReminders({startsAt:'2026-12-12T10:00:00',now:'2026-12-10T07:00:00Z'}));
 assert.throws(()=>planReminders({startsAt:'invalidZ',now:'2026-12-10T07:00:00Z'}));
});
