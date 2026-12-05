'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validateSection:v}=require('./project-section-validation');
test('valid existing SET project fields are accepted',()=>{
 const fixtures={details:{client:'Studio',date:'2027-02-28',call:'09:00',end:'18:00'},schedule:{timing:[{id:'row1',t:'12:00',w:'Перерыв'}]},team:{team:[{id:'person1',name:'Example',role:'stylist'}]},concept:{mood:[{id:'ref1',kind:'link',url:'https://example.invalid/board'}]},looks:{looks:[{id:'look1',name:'Look 1',done:false,ref:''}]},budget:{lines:[{id:'cost1',qty:'2',rate:'1000.50',q:false}],reserve:'10'},tasks:{checklist:[{id:'task1',text:'Prepare',done:false}]},postproduction:{rights:'Editorial',deliver:'2027-03-01',retouch:'3 photos'},materials:{links:[{id:'material1',url:'https://example.invalid/file'}]}};
 for(const [section,data] of Object.entries(fixtures)){assert.deepEqual(v(section,data),data);assert.deepEqual(v(section,{}),{});}
});
test('private team fields cannot be written into shared team section',()=>{
 for(const key of ['rate','phone','email','note','pid','access_role','permission_preset'])assert.throws(()=>v('team',{team:[{id:'x',[key]:'private'}]}));
});
test('invalid dates, times and duplicate row identifiers are rejected',()=>{
 assert.throws(()=>v('details',{date:'2027-02-29'}));
 assert.throws(()=>v('details',{call:'24:00'}));
 assert.throws(()=>v('schedule',{timing:[{id:'x'},{id:'x'}]}));
});
test('unsupported protocols and embedded URL credentials are rejected',()=>{
 for(const url of ['javascript:alert(1)','data:text/html,test','file:///tmp/test','https://user:pass@example.invalid/'])assert.throws(()=>v('materials',{links:[{id:'x',url}]}));
});
test('invalid money, row types, and unknown fields are rejected',()=>{
 for(const rate of [100,-1,'1e4','-1','1.12345'])assert.throws(()=>v('budget',{lines:[{id:'x',rate}]}));
 assert.throws(()=>v('tasks',{checklist:[{id:'x',text:'Task',done:'yes'}]}));
 assert.throws(()=>v('details',{my:{fee:'100'}}));
 assert.throws(()=>v('unknown',{}));
});
test('prototype keys, unbounded arrays and local media are rejected',()=>{
 assert.throws(()=>v('details',JSON.parse('{"__proto__":{}}')));
 assert.throws(()=>v('looks',{looks:[{id:'x',img:'local-blob'}]}));
 assert.throws(()=>v('schedule',{timing:Array.from({length:251},(_,i)=>({id:String(i)}))}));
});
