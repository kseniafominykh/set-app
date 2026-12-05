'use strict';
const fs=require('node:fs');
const path=require('node:path');
const https=require('node:https');
const {X509Certificate}=require('node:crypto');
const file=path.join(__dirname,'timeweb-ca.crt');
function sslOptions(){
 const ca=process.env.DB_CA||fs.readFileSync(file,'utf8');
 return {rejectUnauthorized:true,ca};
}
async function install(){
 const pem=await new Promise((resolve,reject)=>{
 const req=https.get('https://st.timeweb.com/cloud-static/ca.crt',{timeout:15000,rejectUnauthorized:true},res=>{
 if(res.statusCode!==200){res.resume();reject(Error('CA download HTTP '+res.statusCode));return;}
 const chunks=[];let size=0;
 res.on('data',chunk=>{size+=chunk.length;if(size>262144)req.destroy(Error('CA file too large'));else chunks.push(chunk);});
 res.on('error',reject);res.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));
 });
 req.on('timeout',()=>req.destroy(Error('CA download timed out')));req.on('error',reject);
 });
 const certs=pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g);
 if(!certs?.length||pem.replace(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g,'').trim())throw Error('Invalid CA PEM');
 for(const block of certs){const cert=new X509Certificate(block);if(!cert.ca||Date.parse(cert.validFrom)>Date.now()||Date.parse(cert.validTo)<=Date.now())throw Error('Invalid or expired CA');}
 fs.writeFileSync(file+'.tmp',certs.join('\n')+'\n',{mode:0o600});fs.renameSync(file+'.tmp',file);
 console.log('Timeweb database CA installed');
}
if(require.main===module)install().catch(e=>{console.error('CA installation failed: '+e.message);process.exitCode=1;});
module.exports={sslOptions};
