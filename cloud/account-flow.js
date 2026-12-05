'use strict';
(function(root){
function createAccountFlow(client,onChange=()=>{}){
 let state={screen:'checking',busy:false,error:null,email:'',profile:null,conflict:null};
 function change(p){state={...state,...p};onChange({...state});}
 async function run(fn){
  if(state.busy)return false;
  change({busy:true,error:null});
  try{await fn();return true;}catch(e){change({error:e.code||'request_failed',...(e.code==='conflict'?{conflict:e.current}:{}),...(e.status===401&&state.screen==='profile'?{screen:'login',profile:null,conflict:null}:{})});return false;}finally{change({busy:false});}
 }
 async function load(){const p=await client.profile();change({screen:'profile',profile:p,conflict:null});}
 return {
  getState:()=>({...state}),
  start:()=>run(async()=>{try{await client.session();await load();}catch(e){if(e.status===401)change({screen:'login',profile:null});else throw e;}}),
  navigate:screen=>{if(!state.busy&&['login','register','reset'].includes(screen)&&['login','register','reset','confirm','newpass'].includes(state.screen))change({screen,error:null});},
  login:(email,password)=>run(async()=>{await client.login(email,password);await load();}),
  requestCode:(email,action,language)=>run(async()=>{if(!['register','reset'].includes(action))throw Error('invalid_action');await client.requestCode(email,action,language);change({email,screen:action==='register'?'confirm':'newpass'});}),
  confirm:(code,password)=>run(async()=>{if(state.screen==='confirm')await client.register(state.email,code,password);else if(state.screen==='newpass')await client.reset(state.email,code,password);else throw Error('invalid_state');await load();}),
  save:data=>run(async()=>{if(state.screen!=='profile'||!state.profile||state.conflict)throw Error('invalid_state');const result=await client.saveProfile(state.profile.revision,data);change({profile:{data,revision:result.revision},conflict:null});}),
  reload:()=>run(load),
  logout:()=>run(async()=>{await client.logout();change({screen:'login',email:'',profile:null,conflict:null});})
 };
}
if(typeof module==='object'&&module.exports)module.exports={createAccountFlow};else root.createSetAccountFlow=createAccountFlow;
})(globalThis);
