'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const https=require('node:https');
const {randomBytes}=require('node:crypto');
const {Pool}=require('pg');
const {chromium}=require('playwright');
const {createRouter}=require('../api-router');
const {createAuthLimiter}=require('../auth-limits');
async function run(){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.SET_CI_DATABASE!=='yes')throw Error('CI only');
 const pool=new Pool({host:'127.0.0.1',port:5432,database:'set_ci',user:'set_ci',password:'set_ci_disposable',connectionTimeoutMillis:5000});
 let browser,server;
 try{
 const identity=await pool.query("SELECT current_database() AS name,to_regnamespace('set_app') IS NULL AS fresh");
 assert.equal(identity.rows[0].name,'set_ci');assert.ok(identity.rows[0].fresh);
 const dir=path.join(__dirname,'..','migrations');
 for(const name of (await fs.readdir(dir)).filter(n=>/^\d{3}_[a-z_]+\.sql$/.test(n)).sort())await pool.query(await fs.readFile(path.join(dir,name),'utf8'));
 const files={'/account':['account.html','text/html'],'/account-client.js':['account-client.js','application/javascript'],'/account-flow.js':['account-flow.js','application/javascript'],'/account-screen.js':['account-screen.js','application/javascript'],'/styles.css':['../styles.css','text/css']};
 const assets={};
 for(const [url,[file,type]] of Object.entries(files))assets[url]={type,body:await fs.readFile(path.join(__dirname,'..',file))};
 let router,code;
 server=https.createServer({key:await fs.readFile('/tmp/set-ci-key.pem'),cert:await fs.readFile('/tmp/set-ci-cert.pem')},async(req,res)=>{
 try{
 if(req.method==='GET'&&assets[req.url]){const a=assets[req.url];res.writeHead(200,{'Content-Type':a.type,'Cache-Control':'no-store'});res.end(a.body);return;}
 if(req.method==='GET'&&req.url==='/api/account-capability'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({account:true,environment:'isolated-test'}));return;}
 await router(req,res);
 }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const origin='https://127.0.0.1:'+server.address().port,secret=randomBytes(32);
 router=createRouter({pool,secret,origin,send:async m=>{code=m.code;},limit:createAuthLimiter(pool,secret)});
 browser=await chromium.launch();
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const page=await context.newPage(),email='browser@example.invalid',password='test-password-123';
 await page.goto(origin+'/account');
 await page.locator('#email:not([disabled])').waitFor();
 await page.locator('#alternate').click();await page.locator('#email').fill(email);await page.locator('#primary').click();
 await page.locator('#code:not([disabled])').waitFor();assert.match(code,/^\d{6}$/);
 await page.locator('#code').fill(code);await page.locator('#password').fill(password);await page.locator('#primary').click();
 await page.locator('#profile-name:not([disabled])').waitFor();
 const cookies=await context.cookies();assert.ok(cookies.some(c=>c.name==='__Host-set_session'&&c.secure&&c.httpOnly&&c.sameSite==='Strict'));
 await page.locator('#profile-name').fill('Browser test');await page.locator('#save-profile').click();
 await page.waitForFunction(()=>!document.querySelector('#save-profile').disabled);
 const stored=await pool.query('SELECT p.data FROM set_app.profiles p JOIN set_app.accounts a ON a.id=p.account_id WHERE a.email=$1',[email]);
 assert.equal(stored.rows[0].data.name,'Browser test');
 await page.locator('#logout').click();await page.locator('#email:not([disabled])').waitFor();
 assert.equal((await context.cookies()).some(c=>c.name==='__Host-set_session'),false);
 await page.locator('#email').fill(email);await page.locator('#password').fill(password);await page.locator('#primary').click();
 await page.locator('#profile-name:not([disabled])').waitFor();assert.equal(await page.locator('#profile-name').inputValue(),'Browser test');
 await context.close();
 console.log('End-to-end account browser, HTTP API and PostgreSQL passed');
 }finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));await pool.end();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
