'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readPilotConfig,preparePilot}=require('./pilot-config');
const env={SET_PILOT:'yes',DB_TLS:'true',SET_ORIGIN:'https://set.example',SET_AUTH_SECRET:'ab'.repeat(32),SET_PILOT_EMAILS:'First@example.invalid,second@example.invalid'};
test('pilot remains disabled by default',async()=>{
 assert.equal(readPilotConfig({}),null);
 assert.equal(await preparePilot(null,{}),null);
});
test('pilot rejects incomplete or unsafe settings',()=>{
 for(const patch of [{DB_TLS:'false'},{SET_ORIGIN:'http://set.example'},{SET_ORIGIN:'https://set.example/path'},{SET_AUTH_SECRET:'short'},{SET_PILOT_EMAILS:''},{SET_PILOT_EMAILS:'bad'}])assert.throws(()=>readPilotConfig({...env,...patch}));
});
test('pilot restricts registration and login to configured normalized addresses',()=>{
 const config=readPilotConfig(env);
 assert.equal(config.allowEmail('first@example.invalid'),true);
 assert.equal(config.allowEmail('other@example.invalid'),false);
});
test('pilot refuses incomplete schema or missing database TLS and releases connection',async()=>{
 for(const status of [{ready:false,tls:true},{ready:true,tls:false}]){
 let released=false;
 const pool={connect:async()=>({release(){released=true;}})};
 await assert.rejects(preparePilot(pool,env,async()=>status),/Database not ready/);
 assert.equal(released,true);
 }
});
