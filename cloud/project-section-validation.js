'use strict';
// Deliberately excludes personal terms, contact details, local media and access grants.
// Empty sections are valid; unsupported fields are rejected, never silently dropped.
const fail=()=>{throw Error('invalid_section_data');};
const str=(v,max=4000)=>typeof v==='string'&&v.length<=max;
const bool=v=>typeof v==='boolean';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const time=v=>v===''||(typeof v==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v));
const date=v=>{
 if(v==='')return true;
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v;
};
const url=v=>{if(!str(v,2048))return false;try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}};
const optionalUrl=v=>v===''||url(v);
const short=v=>str(v,250);
const decimal=v=>typeof v==='string'&&/^(?:|\d{1,12}(?:\.\d{1,4})?)$/.test(v);
function object(data,rules,required=[]){
 if(!data||typeof data!=='object'||Array.isArray(data)||![Object.prototype,null].includes(Object.getPrototypeOf(data)))fail();
 for(const k of required)if(!Object.hasOwn(data,k))fail();
 for(const [k,v] of Object.entries(data))if(!Object.hasOwn(rules,k)||!rules[k](v))fail();
 return true;
}
function rows(rules,required=['id']){
 return a=>{
 if(!Array.isArray(a)||a.length>250)return false;
 const seen=new Set();
 for(const row of a){object(row,rules,required);if(row.id!==undefined){if(seen.has(row.id))return false;seen.add(row.id);}}
 return true;
 };
}
const schemas={
 details:{client:short,what:str,date,call:time,end:time,place:short,address:str,calendarType:short,calendarStatus:short,status:short},
 schedule:{timing:rows({id,t:time,t2:time,w:str,who:short,det:str})},
 team:{team:rows({id,name:short,role:short,call:time,status:short})},
 concept:{mood:rows({id,kind:v=>v==='link',url},['id','kind','url'])},
 looks:{looks:rows({id,name:short,model:short,clothes:str,makeup:str,hair:str,mua:short,ref:optionalUrl,done:bool})},
 budget:{lines:rows({id,sec:short,label:short,desc:str,qty:decimal,unit:short,rate:decimal,pay:short,barter:decimal,q:bool,mid:v=>v===''||id(v),manual:bool}),note:str,reserve:decimal,v2:bool},
 tasks:{checklist:rows({id,text:str,done:bool},['id','text','done'])},
 postproduction:{rights:str,deliver:str,retouch:str},
 materials:{links:rows({id,label:short,url},['id','url'])}
};
function validateSection(section,data){
 if(!Object.hasOwn(schemas,section))fail();
 object(data,schemas[section]);return data;
}
module.exports={validateSection};
