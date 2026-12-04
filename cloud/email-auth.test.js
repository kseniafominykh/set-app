'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeEmail,mac,requestCode,verifyCode}=require('./email-auth');
const secret=Buffer.alloc(32,1);
test('normalizes email and rejects malformed inputs',()=>{
 assert.equal(normalizeEmail('  Person@Example.com '),'person@example.com');
 for(const e of [null,'a','a@b','a\nb@example.com','a@example.com\nother@example.com'])assert.equal(normalizeEmail(e),null);
});
test('code MAC binds email, nonce and code',()=>{
 const x=mac(secret,'a@example.com','nonce','000001');
 assert.equal(x.length,32);
 assert.notDeepEqual(x,mac(secret,'b@example.com','nonce','000001'));
 assert.notDeepEqual(x,mac(secret,'a@example.com','other','000001'));
 assert.notDeepEqual(x,mac(secret,'a@example.com','nonce','000002'));
 assert.throws(()=>mac(Buffer.alloc(1),'a','b','c'));
});
test('request sends only when cooldown allows challenge creation',async()=>{
 let sent=0;
 const send=async m=>{sent++;assert.match(m.code,/^\d{6}$/);assert.equal(m.email,'a@example.com');};
 await requestCode({query:async()=>({rowCount:1})},{email:'a@example.com',secret,send});
 await requestCode({query:async()=>({rowCount:0})},{email:'a@example.com',secret,send});
 assert.equal(sent,1);
});
test('invalid input never connects to database',async()=>{
 assert.equal(await verifyCode(null,{email:'invalid',code:'123456',secret}),null);
 assert.equal(await verifyCode(null,{email:'a@example.com',code:'abcd',secret}),null);
});
