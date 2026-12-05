'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {Pool}=require('pg');
const {sections}=require('../project-permissions-draft');
const {readSections,writeSection,setPermissions}=require('../project-section-service-draft');
async function run(){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.SET_CI_DATABASE!=='yes')throw Error('CI only');
 const pool=new Pool({host:'127.0.0.1',port:5432,database:'set_ci',user:'set_ci',password:'set_ci_disposable',connectionTimeoutMillis:5000});
 try{
 const identity=await pool.query("SELECT current_database() AS name,to_regnamespace('set_app') IS NOT NULL AS ready");
 assert.equal(identity.rows[0].name,'set_ci');assert.ok(identity.rows[0].ready);
 const raw=await fs.readFile(path.join(__dirname,'..','project-sections-schema-draft.sql'),'utf8');
 await pool.query(raw);
 const ids=[];
 for(const role of ['owner','stylist','producer','observer','outsider']){
 const r=await pool.query("INSERT INTO set_app.accounts(email,language,email_verified_at) VALUES($1,'ru',now()) RETURNING id",[role+'@sections.example.invalid']);ids.push(r.rows[0].id);
 }
 const [owner,stylist,producer,observer,outsider]=ids;
 const p=await pool.query("INSERT INTO set_app.projects(owner_id,kind,currency) VALUES($1,'creative','RUB') RETURNING id",[owner]);
 const project=p.rows[0].id;
 for(const member of [stylist,producer,observer])await pool.query("INSERT INTO set_app.members(project_id,account_id,access_role) VALUES($1,$2,'participant')",[project,member]);
 for(const section of sections)await pool.query("INSERT INTO set_app.project_sections(project_id,section,data) VALUES($1,$2,$3)",[project,section,JSON.stringify({label:section})]);
 const validator=(section,data)=>{assert.ok(sections.includes(section));assert.deepEqual(Object.keys(data),['label']);assert.equal(typeof data.label,'string');return data;};
 const write=(actor,section,revision,label)=>writeSection(pool,actor,project,section,revision,{label},validator);
 assert.equal(await readSections(pool,outsider,project),null);
 assert.equal((await readSections(pool,owner,project)).length,9);
 assert.equal(await setPermissions(pool,stylist,project,stylist,'coorganizer',{}),false);
 assert.equal(await setPermissions(pool,owner,project,stylist,'participant',{looks:'edit'}),true);
 assert.equal(await setPermissions(pool,owner,project,producer,'coorganizer',{}),true);
 assert.equal(await setPermissions(pool,owner,project,observer,'observer',{}),true);
 assert.deepEqual((await readSections(pool,observer,project)).map(x=>x.section),['details','schedule']);
 assert.ok(!(await readSections(pool,stylist,project)).some(x=>x.section==='budget'));
 assert.ok(!(await readSections(pool,producer,project)).some(x=>x.section==='budget'));
 assert.equal((await write(stylist,'budget','1','Forbidden')).reason,'not_found');
 assert.equal((await write(observer,'schedule','1','Forbidden')).reason,'not_found');
 assert.equal((await write(outsider,'looks','1','Forbidden')).reason,'not_found');
 const independent=await Promise.all([write(stylist,'looks','1','New looks'),write(producer,'schedule','1','New schedule')]);
 assert.ok(independent.every(x=>x.ok&&x.revision==='2'));
 const race=await Promise.all([write(stylist,'looks','2','Edit A'),write(owner,'looks','2','Edit B')]);
 assert.equal(race.filter(x=>x.ok).length,1);assert.equal(race.filter(x=>x.reason==='conflict').length,1);
 assert.equal(await setPermissions(pool,owner,project,stylist,'participant',{looks:'view'}),true);
 assert.equal((await write(stylist,'looks','3','Revoked')).reason,'not_found');
 await pool.query("INSERT INTO set_app.personal_projects(account_id,project_id,data) VALUES($1,$2,$3)",[stylist,project,JSON.stringify({note:'Private'})]);
 await pool.query("DELETE FROM set_app.members WHERE account_id=$1 AND project_id=$2",[stylist,project]);
 assert.equal(await readSections(pool,stylist,project),null);
 const personal=await pool.query("SELECT data FROM set_app.personal_projects WHERE account_id=$1 AND project_id=$2",[stylist,project]);
 assert.equal(personal.rows[0].data.note,'Private');
 console.log('Project section access, independent edits, stale revision, revocation and private record retention passed');
 }finally{await pool.end();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
