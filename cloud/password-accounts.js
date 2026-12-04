'use strict';
const {timingSafeEqual}=require('node:crypto');
const {normalizeEmail,mac,requestCode}=require('./email-auth');
const {hashPassword,verifyPassword,issueSession}=require('./auth');
const dummy='scrypt-v1:'+'0'.repeat(32)+':'+'0'.repeat(64);
// Only expose after shared rate limits, email transport and TLS are configured.
// Do not expose email-auth.verifyCode: it implements the superseded passwordless flow.
async function completePasswordAction(pool,{email,code,password,secret,action}){
 email=normalizeEmail(email);
 if(!email||typeof code!=='string'||!/^\d{6}$/.test(code)||!['register','reset'].includes(action))return null;
 if(typeof password!=='string'||[...password].length<8||Buffer.byteLength(password)>1024)return null;
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const r=await db.query('SELECT nonce,code_mac,language FROM set_app.email_challenges WHERE email=$1 AND consumed_at IS NULL AND expires_at>now() AND attempts<5 FOR UPDATE',[email]);
  if(!r.rowCount){await db.query('COMMIT');return null;}
  const c=r.rows[0];
  if(!timingSafeEqual(mac(secret,email,c.nonce,code),c.code_mac)){
   await db.query('UPDATE set_app.email_challenges SET attempts=attempts+1 WHERE email=$1',[email]);
   await db.query('COMMIT');return null;
  }
  const hash=await hashPassword(password);
  const a=action==='register'
   ? await db.query('INSERT INTO set_app.accounts(email,password_hash,language,email_verified_at) VALUES($1,$2,$3,now()) ON CONFLICT(email) DO NOTHING RETURNING id',[email,hash,c.language])
   : await db.query('UPDATE set_app.accounts SET password_hash=$2 WHERE email=$1 AND email_verified_at IS NOT NULL RETURNING id',[email,hash]);
  await db.query('UPDATE set_app.email_challenges SET consumed_at=now() WHERE email=$1',[email]);
  if(!a.rowCount){await db.query('COMMIT');return null;}
  const id=a.rows[0].id;
  await db.query('INSERT INTO set_app.profiles(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
  if(action==='reset')await db.query('UPDATE set_app.sessions SET revoked_at=now() WHERE account_id=$1 AND revoked_at IS NULL',[id]);
  const session=await issueSession(db,id);
  await db.query('COMMIT');return {accountId:id,...session};
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function login(pool,{email,password}){
 email=normalizeEmail(email);
 if(!email||typeof password!=='string'||Buffer.byteLength(password)>1024)return null;
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const r=await db.query('SELECT id,password_hash FROM set_app.accounts WHERE email=$1 AND email_verified_at IS NOT NULL FOR SHARE',[email]);
  const a=r.rows[0];
  const ok=await verifyPassword(password,a?.password_hash||dummy);
  if(!a?.password_hash||!ok){await db.query('COMMIT');return null;}
  const session=await issueSession(db,a.id);
  await db.query('COMMIT');return {accountId:a.id,...session};
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
// Separate HMAC domains prevent using a registration code to reset an existing password.
function purposeSecret(secret,action){
 if(!Buffer.isBuffer(secret)||secret.length<32||!['register','reset'].includes(action))throw new Error('Invalid challenge configuration');
 return require('node:crypto').createHmac('sha256',secret).update('set-password:'+action).digest();
}
async function requestPasswordCode(db,args){return requestCode(db,{...args,secret:purposeSecret(args.secret,args.action),send:message=>args.send({...message,action:args.action})});}
async function confirmPassword(pool,args){return completePasswordAction(pool,{...args,secret:purposeSecret(args.secret,args.action)});}
module.exports={requestPasswordCode,confirmPassword,login};
