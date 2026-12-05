'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createAccountFlow}=require('./account-flow');
const profile={data:{name:'Example'},revision:'1'};
const unauthorized=()=>Object.assign(Error('unauthorized'),{status:401,code:'unauthorized'});
test('startup checks session and opens existing profile',async()=>{
 const flow=createAccountFlow({session:async()=>({}),profile:async()=>profile});
 await flow.start();assert.equal(flow.getState().screen,'profile');
 assert.deepEqual(flow.getState().profile,profile);
});
test('registration moves through email confirmation',async()=>{
 const flow=createAccountFlow({session:async()=>{throw unauthorized();},requestCode:async(e,a,l)=>assert.deepEqual([e,a,l],['test@example.invalid','register','ru']),register:async(e,c,p)=>assert.deepEqual([e,c,p],['test@example.invalid','123456','password123']),profile:async()=>profile});
 await flow.start();flow.navigate('register');
 await flow.requestCode('test@example.invalid','register','ru');
 assert.equal(flow.getState().screen,'confirm');
 await flow.confirm('123456','password123');assert.equal(flow.getState().screen,'profile');
});
test('offline startup is not treated as logout',async()=>{
 const flow=createAccountFlow({session:async()=>{throw Object.assign(Error(),{code:'connection_unavailable'});}});
 assert.equal(await flow.start(),false);
 assert.equal(flow.getState().screen,'checking');
 assert.equal(flow.getState().error,'connection_unavailable');
});
test('duplicate submissions are blocked',async()=>{
 let resolve;const flow=createAccountFlow({session:()=>new Promise(r=>resolve=r),profile:async()=>profile});
 const pending=flow.start();assert.equal(await flow.start(),false);
 resolve({});await pending;assert.equal(flow.getState().busy,false);
});
test('conflicting profile edits are never automatically overwritten',async()=>{
 let writes=0;const current={data:{name:'Other'},revision:'2'};
 const flow=createAccountFlow({session:async()=>({}),profile:async()=>profile,saveProfile:async()=>{writes++;throw Object.assign(Error(),{code:'conflict',current});}});
 await flow.start();await flow.save({name:'Mine'});
 assert.deepEqual(flow.getState().conflict,current);
 await flow.save({name:'Mine'});assert.equal(writes,1);
});
test('logout clears account profile only after server confirms',async()=>{
 const flow=createAccountFlow({session:async()=>({}),profile:async()=>profile,logout:async()=>{}});
 await flow.start();await flow.logout();
 assert.equal(flow.getState().screen,'login');assert.equal(flow.getState().profile,null);
});
