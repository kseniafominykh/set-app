'use strict';
const {randomInt,randomUUID,createHmac,timingSafeEqual}=require('node:crypto');
const {issueSession}=require('./auth');
function normalizeEmail(value){
 if(typeof value!=='string')return null;
 const e=value.trim().toLowerCase();
 return e.length<=254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(e) && e.split('@')[0].length<=64 ? e:null;
}
function mac(secret,email,nonce,code){
 if(!Buffer.isBuffer(secret)||secret.length<32)throw new Error('Email code secret missing');
 return createHmac('sha256',secret).update(JSON.stringify([email,nonce,code])).digest();
}
async function requestCode(db,{email,language,secret,send}){
 email=normalizeEmail(email);
 if(!email)return false;
 if(typeof send!=='function')throw new Error('Mail transport required');
 const nonce=randomUUID(),code=String(randomInt(1000000)).padStart(6,'0');
 const r=await db.query(`INSERT INTO set_app.email_challenges(email,nonce,code_mac,language,expires_at)
 VALUES($1,$2,$3,$4,now()+interval '10 minutes')
 ON CONFLICT(email) DO UPDATE SET nonce=excluded.nonce,code_mac=excluded.code_mac,language=excluded.language,issued_at=now(),expires_at=excluded.expires_at,attempts=0,consumed_at=NULL
 WHERE set_app.email_challenges.issued_at <= now()-interval '60 seconds'
 RETURNING nonce`,[email,nonce,mac(secret,email,nonce,code),language==='en'?'en':'ru']);
 if(r.rowCount)await send({email,code,language:language==='en'?'en':'ru'});
 return true;
}
async function verifyCode(pool,{email,code,secret}){
 email=normalizeEmail(email);
 if(!email||typeof code!=='string'||!/^\d{6}$/.test(code))return null;
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const r=await db.query('SELECT nonce,code_mac,language FROM set_app.email_challenges WHERE email=$1 AND consumed_at IS NULL AND expires_at>now() AND attempts<5 FOR UPDATE',[email]);
  if(!r.rowCount){await db.query('COMMIT');return null;}
  const c=r.rows[0];
  const ok=timingSafeEqual(mac(secret,email,c.nonce,code),c.code_mac);
  if(!ok){
   await db.query('UPDATE set_app.email_challenges SET attempts=attempts+1 WHERE email=$1',[email]);
   await db.query('COMMIT');return null;
  }
  await db.query('UPDATE set_app.email_challenges SET consumed_at=now() WHERE email=$1',[email]);
  const a=await db.query(`INSERT INTO set_app.accounts(email,language,email_verified_at) VALUES($1,$2,now())
   ON CONFLICT(email) DO UPDATE SET email_verified_at=COALESCE(set_app.accounts.email_verified_at,now()) RETURNING id`,[email,c.language]);
  const id=a.rows[0].id;
  await db.query('INSERT INTO set_app.profiles(account_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
  const session=await issueSession(db,id);
  await db.query('COMMIT');
  return {accountId:id,...session};
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
module.exports={normalizeEmail,mac,requestCode,verifyCode};
