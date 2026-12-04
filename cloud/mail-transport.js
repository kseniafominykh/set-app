'use strict';
const {codeMessage}=require('./mail-templates');
const {normalizeEmail}=require('./email-auth');
function createMailTransport({apiKey,fromEmail,fetchImpl=fetch}){
 if(typeof apiKey!=='string'||!apiKey.trim()||!normalizeEmail(fromEmail))throw new Error('Mail configuration missing');
 return async function({email,code,language,action}){
  if(!normalizeEmail(email))throw new Error('Invalid recipient');
  const template=codeMessage({code,language,action});
  const response=await fetchImpl('https://goapi.unisender.ru/ru/transactional/api/v1/email/send.json',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{'Content-Type':'application/json','Accept':'application/json','X-API-KEY':apiKey},
   body:JSON.stringify({message:{recipients:[{email}],from_email:fromEmail,from_name:'SET',subject:template.subject,body:{html:template.html,plaintext:template.text},track_links:0,track_read:0,global_language:language==='en'?'en':'ru'}})
  });
  if(!response.ok)throw new Error('Mail provider rejected request');
  const result=await response.json();
  if(result.status!=='success'||!result.job_id||Object.keys(result.failed_emails||{}).length)throw new Error('Mail provider rejected message');
 };
}
module.exports={createMailTransport};
