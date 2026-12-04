'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const a=require('./auth');
test('password hashing uses random salts and verifies correct password only',async()=>{
 const p='a sufficiently long password';
 const x=await a.hashPassword(p),y=await a.hashPassword(p);
 assert.notEqual(x,y);
 assert.equal(await a.verifyPassword(p,x),true);
 assert.equal(await a.verifyPassword('another long password',x),false);
 assert.equal(await a.verifyPassword(p,'invalid'),false);
 await assert.rejects(a.hashPassword('short'));
});
test('session tokens are random and stored as 32-byte digests',()=>{
 const x=a.newToken(),y=a.newToken();
 assert.notEqual(x,y);
 assert.equal(a.tokenHash(x).length,32);
 assert.deepEqual(a.tokenHash(x),a.tokenHash(x));
 assert.equal(a.tokenHash('invalid'),null);
});
test('invalid session does not query database',async()=>{
 assert.equal(await a.resolveSession(null,'bad'),null);
 await a.revokeSession(null,'bad');
});

test('eight characters accepted, seven rejected',async()=>{const h=await a.hashPassword('abcdefgh');assert.equal(await a.verifyPassword('abcdefgh',h),true);await assert.rejects(a.hashPassword('abcdefg'));});
