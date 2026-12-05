'use strict';
(function(root){
 function createAccountClient(fetchImpl=globalThis.fetch){
  async function request(path,method='GET',body){
   let response;
   try{
    response=await fetchImpl(path,{method,credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
   }catch{throw Object.assign(new Error('connection_unavailable'),{code:'connection_unavailable'});}
   let data;
   try{data=await response.json();}catch{throw Object.assign(new Error('invalid_response'),{code:'invalid_response'});}
   if(!response.ok){
    const code=response.status===409?'conflict':response.status===401?'unauthorized':response.status===429?'try_later':data.error||'request_failed';
    throw Object.assign(new Error(code),{code,status:response.status,...(response.status===409?{current:data.current}:{})});
   }
   return data;
  }
  return Object.freeze({
   session:()=>request('/api/auth/me'),
   requestCode:(email,action,language)=>request('/api/auth/code','POST',{email,action,language}),
   register:(email,code,password)=>request('/api/auth/register','POST',{email,code,password}),
   reset:(email,code,password)=>request('/api/auth/reset','POST',{email,code,password}),
   login:(email,password)=>request('/api/auth/login','POST',{email,password}),
   logout:()=>request('/api/auth/logout','POST',{}),
   profile:()=>request('/api/profile'),
   saveProfile:(revision,data)=>request('/api/profile','PUT',{revision,data})
  });
 }
 if(typeof module==='object'&&module.exports)module.exports={createAccountClient};
 else root.createSetAccountClient=createAccountClient;
})(globalThis);
