'use strict';
const {sections}=require('./project-permissions-draft');
const {randomUUID}=require('node:crypto');
async function createSectionProject(pool,actor,{kind,currency}){
 if(!['brand','personal','creative','custom'].includes(kind)||typeof currency!=='string'||!/^[A-Z]{3}$/.test(currency))throw Error('invalid_project');
 const db=await pool.connect();
 try{
 await db.query('BEGIN');
 const id=randomUUID();
 const r=await db.query('INSERT INTO set_app.projects(id,owner_id,kind,currency) VALUES($1,$2,$3,$4) RETURNING id,kind,currency,created_at',[id,actor,kind,currency]);
 await db.query('INSERT INTO set_app.project_sections(project_id,section) SELECT $1,unnest($2::text[])',[id,sections]);
 await db.query('COMMIT');
 return r.rows[0];
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
module.exports={createSectionProject};
