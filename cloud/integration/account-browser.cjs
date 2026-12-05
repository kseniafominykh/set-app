'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
async function run(){
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const failures=[];
 page.on('pageerror',e=>failures.push(e.message));
 let signedIn=false,profile={data:{name:'Example'},revision:'1'},conflict=false;
 const files={'/account':'account.html','/account-client.js':'account-client.js','/account-flow.js':'account-flow.js','/account-screen.js':'account-screen.js','/styles.css':'../styles.css'};
 await page.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url());
 if(u.origin!=='https://set.example')return route.abort();
 if(files[u.pathname]){
 const body=await fs.readFile(path.join(__dirname,'..',files[u.pathname]),'utf8');
 return route.fulfill({status:200,contentType:u.pathname==='/account'?'text/html':u.pathname.endsWith('.css')?'text/css':'application/javascript',body});
 }
 let status=200,data={};
 const body=req.postDataJSON()||{};
 switch(u.pathname){
 case '/api/account-capability':data={account:true,environment:'isolated-test'};break;
 case '/api/auth/me':if(!signedIn){status=401;data={error:'unauthorized'};}break;
 case '/api/auth/code':status=202;data={ok:true};break;
 case '/api/auth/register':if(body.code!=='123456'){status=401;data={error:'invalid_credentials'};}else signedIn=true;break;
 case '/api/auth/login':signedIn=true;break;
 case '/api/auth/logout':signedIn=false;break;
 case '/api/profile':
 if(!signedIn){status=401;data={error:'unauthorized'};break;}
 if(req.method()==='PUT'){
 if(conflict){status=409;data={reason:'conflict',current:profile};break;}
 profile={data:body.data,revision:String(Number(profile.revision)+1)};data={ok:true,revision:profile.revision};
 }else data=profile;
 break;
 default:status=404;data={error:'not_found'};
 }
 return route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('https://set.example/account');
 await page.locator('#email:not([disabled])').waitFor();
 assert.equal(await page.locator('#password').getAttribute('autocomplete'),'current-password');
 await page.locator('#alternate').click();
 await page.locator('#email').fill('test@example.invalid');
 await page.locator('#primary').click();
 await page.locator('#code:not([disabled])').waitFor();
 assert.equal(await page.locator('#password').getAttribute('autocomplete'),'new-password');
 assert.equal(await page.locator('#code').getAttribute('autocomplete'),'one-time-code');
 await page.locator('#code').fill('000000');await page.locator('#password').fill('example-password');
 await page.locator('#primary').click();
 await page.locator('#error:visible').waitFor();
 assert.equal(await page.locator('#code').isVisible(),true);
 await page.locator('#code').fill('123456');await page.locator('#password').fill('example-password');
 await page.locator('#primary').click();
 await page.locator('#profile-name:not([disabled])').waitFor();
 await page.locator('#profile-name').fill('Updated');
 await page.locator('#save-profile').click();
 await page.waitForFunction(()=>document.querySelector('#save-profile').disabled===false);
 assert.equal(profile.data.name,'Updated');
 conflict=true;await page.locator('#profile-name').fill('My draft');
 await page.locator('#save-profile').click();await page.locator('#reload-profile:visible').waitFor();
 assert.equal(await page.locator('#profile-name').inputValue(),'My draft');
 await page.locator('#reload-profile').click();
 await page.locator('#logout:not([disabled])').waitFor();
 await page.locator('#logout').click();
 await page.locator('#email:not([disabled])').waitFor();
 assert.equal(await page.locator('#profile-panel').isVisible(),false);
 assert.deepEqual(failures,[]);
 console.log('Chromium account screen acceptance checks passed');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
