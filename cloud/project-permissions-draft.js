'use strict';
// Pure policy draft. Not connected to the existing project read/write services.
const sections=Object.freeze(['details','schedule','team','concept','looks','budget','tasks','postproduction','materials']);
const presets=Object.freeze({
 coorganizer:Object.freeze(Object.fromEntries(sections.map(s=>[s,s==='budget'?'hidden':'edit']))),
 participant:Object.freeze({details:'view',schedule:'view',team:'view',concept:'view',looks:'view',budget:'hidden',tasks:'view',postproduction:'hidden',materials:'hidden'}),
 observer:Object.freeze({details:'view',schedule:'view',team:'hidden',concept:'hidden',looks:'hidden',budget:'hidden',tasks:'hidden',postproduction:'hidden',materials:'hidden'})
});
function permissions(role,overrides={}){
 if(!Object.hasOwn(presets,role)||!overrides||typeof overrides!=='object'||Array.isArray(overrides))throw new Error('invalid_permissions');
 const result={...presets[role]};
 for(const [key,value] of Object.entries(overrides)){
  if(!sections.includes(key)||!['hidden','view','edit'].includes(value))throw new Error('invalid_permission');
  result[key]=value;
 }
 return result;
}
// Membership and owner identity must be determined server-side.
function canAccess({isOwner=false,membership=null,section,action}){
 if(!sections.includes(section)||!['view','edit'].includes(action))return false;
 if(isOwner===true)return true;
 if(!membership)return false;
 const level=permissions(membership.role,membership.overrides)[section];
 return level==='edit'||(level==='view'&&action==='view');
}
function canGovern(isOwner,action){
 return isOwner===true&&['delete_project','transfer_ownership','manage_permissions','remove_member'].includes(action);
}
module.exports={sections,permissions,canAccess,canGovern};
