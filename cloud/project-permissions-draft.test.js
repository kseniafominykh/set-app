'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {permissions,canAccess,canGovern}=require('./project-permissions-draft');
test('nonmembers cannot view project sections',()=>assert.equal(canAccess({section:'details',action:'view'}),false));
test('participant can edit looks only with explicit delegation',()=>{
 const membership={role:'participant',overrides:{looks:'edit'}};
 assert.equal(canAccess({membership,section:'looks',action:'edit'}),true);
 assert.equal(canAccess({membership,section:'schedule',action:'edit'}),false);
 assert.equal(canAccess({membership,section:'budget',action:'view'}),false);
});
test('coorganizer budget access requires explicit grant',()=>{
 assert.equal(permissions('coorganizer').budget,'hidden');
 assert.equal(permissions('coorganizer',{budget:'view'}).budget,'view');
});
test('private personal data is not a shared permission even for owner',()=>assert.equal(canAccess({isOwner:true,section:'personal_finances',action:'view'}),false));
test('ownership governance cannot be delegated through section rights',()=>{
 assert.equal(canGovern(false,'delete_project'),false);
 assert.equal(canGovern(true,'delete_project'),true);
 assert.throws(()=>permissions('coorganizer',{delete_project:'edit'}));
});
