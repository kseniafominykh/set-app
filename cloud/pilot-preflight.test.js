'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {checkConfiguration}=require('./pilot-preflight');
const env={DB_HOST:'db.example.invalid',DB_PORT:'5432',DB_NAME:'set',DB_USER:'set',DB_PASSWORD:'test-db-secret',DB_TLS:'true',SET_ORIGIN:'https://set.example.invalid',SET_AUTH_SECRET:'ab'.repeat(32),SET_PILOT_EMAILS:'test@example.invalid',MAIL_FROM_EMAIL:'sender@example.invalid',MAIL_API_KEY:'test-mail-secret'};
test('valid configuration remains disabled until explicitly enabled',()=>{
 const r=checkConfiguration(env);assert.equal(r.dbConfigured,true);assert.equal(r.pilotConfigured,true);assert.equal(r.mailConfigured,true);assert.equal(r.pilotEnabled,false);
 const output=JSON.stringify(r);
 for(const key of ['DB_PASSWORD','MAIL_API_KEY','SET_AUTH_SECRET','SET_PILOT_EMAILS'])assert.ok(!output.includes(env[key]));
});
test('invalid or missing configuration fails preflight',()=>{
 for(const patch of [{DB_TLS:'True'},{DB_PORT:'0'},{DB_PASSWORD:''}])assert.equal(checkConfiguration({...env,...patch}).dbConfigured,false);
 assert.equal(checkConfiguration({...env,MAIL_API_KEY:''}).mailConfigured,false);
 assert.equal(checkConfiguration({...env,SET_AUTH_SECRET:''}).pilotConfigured,false);
});
