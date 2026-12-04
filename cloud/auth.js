'use strict';
const {randomBytes,scrypt,timingSafeEqual,createHash}=require('node:crypto');
const {promisify}=require('node:util');
const derive=promisify(scrypt);
const options={N:32768,r:8,p:3,maxmem:64*1024*1024};
function validPassword(p){return typeof p==='string' && [...p].length>=15 && Buffer.byteLength(p)<=1024;}
async function hashPassword(p){
 if(!validPassword(p))throw new Error('Invalid password length');
 const salt=randomBytes(16);
 const key=await derive(p,salt,32,options);
 return 'scrypt-v1:'+salt.toString('hex')+':'+key.toString('hex');
}
async function verifyPassword(p,encoded){
 if(!validPassword(p)||typeof encoded!=='string')return false;
 const m=/^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(encoded);
 if(!m)return false;
 const key=await derive(p,Buffer.from(m[1],'hex'),32,options);
 return timingSafeEqual(key,Buffer.from(m[2],'hex'));
}
function newToken(){return randomBytes(32).toString('base64url');}
function tokenHash(t){
 if(typeof t!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(t))return null;
 return createHash('sha256').update(t,'ascii').digest();
}
async function issueSession(db,accountId){
 const token=newToken();
 const r=await db.query("INSERT INTO set_app.sessions(token_hash,account_id,expires_at) SELECT $1,id,now()+interval '7 days' FROM set_app.accounts WHERE id=$2 AND email_verified_at IS NOT NULL RETURNING expires_at",[tokenHash(token),accountId]);
 if(!r.rowCount)throw new Error('Verified account required');
 return {token,expiresAt:r.rows[0].expires_at};
}
async function resolveSession(db,token){
 const hash=tokenHash(token);if(!hash)return null;
 const r=await db.query('SELECT a.id,a.language FROM set_app.sessions s JOIN set_app.accounts a ON a.id=s.account_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND a.email_verified_at IS NOT NULL',[hash]);
 return r.rows[0]||null;
}
async function revokeSession(db,token){
 const hash=tokenHash(token);if(hash)await db.query('UPDATE set_app.sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL',[hash]);
}
module.exports={hashPassword,verifyPassword,newToken,tokenHash,issueSession,resolveSession,revokeSession};
