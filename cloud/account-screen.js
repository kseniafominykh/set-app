'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 // This screen is served only by the SET account server; it must not collect
 // credentials from the public, static beta or from an embedded page.
 if(location.protocol!=='https:'||location.pathname!=='/account'||window.top!==window.self||typeof createSetAccountClient!=='function'||typeof createSetAccountFlow!=='function'){
  $('notice').textContent='Экран аккаунта недоступен. Откройте SET.';
  return;
 }
 const copy={
 ru:{tagline:'творите. остальное — на нас',email:'Электронная почта',password:'Пароль',code:'Код из письма',hint:'Минимум 8 символов',forgot:'Забыли пароль?',resend:'Отправить код повторно',name:'Имя',save:'Сохранить',reload:'Загрузить сохранённую версию',logout:'Выйти',busy:'Подключение к SET…',checking:['Проверяем сессию','Проверяем подключение к вашему аккаунту.','Повторить',''],login:['С возвращением','Войдите, чтобы продолжить работу с проектами.','Войти','Создать аккаунт'],register:['Создать аккаунт','Укажите почту для аккаунта SET.','Получить код','Уже есть аккаунт? Войти'],confirm:['Подтвердите почту','Введите код из письма и придумайте пароль.','Создать аккаунт','Вернуться к входу'],reset:['Восстановление пароля','Укажите почту своего аккаунта.','Получить код','Вернуться к входу'],newpass:['Новый пароль','Введите код из письма и новый пароль.','Сохранить пароль','Вернуться к входу'],profile:['Ваш профиль','Личные данные аккаунта SET.','',''],errors:{access_restricted:'Доступ пока только для приглашённых тестировщиков.',unauthorized:'Проверьте почту, пароль или код. Если сессия истекла, войдите снова.',invalid_credentials:'Проверьте почту, пароль или код.',connection_unavailable:'Не удалось подключиться. Проверьте интернет и повторите попытку.',try_later:'Повторите попытку немного позже.',conflict:'Профиль изменён на другом устройстве. Ваш текст оставлен в поле. Перед загрузкой новой версии сохраните его отдельно.',invalid_input:'Проверьте введённые данные.',invalid_response:'Сервер пока недоступен.',request_failed:'Не удалось выполнить действие. Повторите попытку.'}},
 en:{tagline:'create. we’ll handle the rest',email:'Email',password:'Password',code:'Email verification code',hint:'At least 8 characters',forgot:'Forgot password?',resend:'Resend code',name:'Name',save:'Save',reload:'Load saved version',logout:'Sign out',busy:'Connecting to SET…',checking:['Checking your session','Connecting to your account.','Retry',''],login:['Welcome back','Sign in to continue working on your projects.','Sign in','Create account'],register:['Create an account','Enter your email for your SET account.','Get code','Already have an account? Sign in'],confirm:['Confirm your email','Enter the email code and choose a password.','Create account','Back to sign in'],reset:['Reset your password','Enter your account email.','Get code','Back to sign in'],newpass:['New password','Enter the email code and your new password.','Save password','Back to sign in'],profile:['Your profile','Your SET account details.','',''],errors:{access_restricted:'Access is currently limited to invited testers.',unauthorized:'Check your email, password or code. Sign in again if your session expired.',invalid_credentials:'Check your email, password or code.',connection_unavailable:'Check your internet connection and try again.',try_later:'Please try again later.',conflict:'Your profile changed on another device. Your text remains in the field. Copy it before loading the saved version.',invalid_input:'Check the information you entered.',invalid_response:'The server is unavailable.',request_failed:'Something went wrong. Please try again.'}}
 };
 let lang='ru',previousScreen='',previousProfile=null,available=false;
 const client=createSetAccountClient();
 const flow=createSetAccountFlow(client,render);
 function render(s){
  const t=copy[lang],screen=s.screen,a=t[screen],check=screen==='checking',profile=screen==='profile',confirm=['confirm','newpass'].includes(screen),password=screen==='login'||confirm;
  const enabled=available&&!s.busy;
  document.documentElement.lang=lang;
  for(const [id,value] of Object.entries({tagline:t.tagline,title:a[0],description:a[1],primary:a[2],alternate:a[3],'email-text':t.email,'password-text':t.password,'code-text':t.code,hint:t.hint,forgot:t.forgot,resend:t.resend,'name-text':t.name,'save-profile':t.save,'reload-profile':t.reload,logout:t.logout,lang:lang==='ru'?'EN':'RU'}))$(id).textContent=value;
  $('form').hidden=profile;
  $('email-label').hidden=check;
  $('email').disabled=!enabled||check||confirm;
  if(confirm)$('email').value=s.email;
  $('code-label').hidden=!confirm;
  $('code').disabled=!enabled||!confirm;
  $('password-label').hidden=!password;
  $('password').disabled=!enabled||!password;
  $('password').autocomplete=confirm?'new-password':'current-password';
  $('password').minLength=confirm?8:0;
  $('hint').hidden=!confirm;
  $('resend').hidden=!confirm;
  $('resend').disabled=!enabled;
  $('primary').disabled=s.busy||(!available&&!check);
  $('alternate').hidden=profile||check;
  $('alternate').disabled=!enabled;
  $('forgot').hidden=screen!=='login';
  $('forgot').disabled=!enabled;
  $('profile-panel').hidden=!profile;
  $('workspace-link').hidden=!profile;
  $('workspace-link').textContent=lang==='ru'?'Проекты':'Projects';
  $('profile-name').disabled=!enabled;
  $('save-profile').disabled=!enabled||!!s.conflict;
  $('reload-profile').hidden=!s.conflict;
  $('reload-profile').disabled=!enabled;
  $('logout').disabled=!enabled;
  $('notice').textContent=s.busy?t.busy:'';
  $('notice').hidden=!s.busy;
  $('error').hidden=!s.error;
  $('error').textContent=s.error?(t.errors[s.error]||t.errors.request_failed):'';
  // Registration is not made public before legal links and acceptance exist.
  $('legal').hidden=true;
  if(profile&&s.profile!==previousProfile&&s.profile){$('profile-name').value=typeof s.profile.data.name==='string'?s.profile.data.name:'';previousProfile=s.profile;}
  if(screen!==previousScreen){$('password').value='';$('code').value='';if(!profile)previousProfile=null;if(previousScreen)$('title').focus();previousScreen=screen;}
 }
 async function start(){
  // Require an explicit server capability before allowing credentials.
  try{
   const r=await fetch('/api/account-capability',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   const c=await r.json();
   if(!r.ok||c.account!==true||!['isolated-test','closed-pilot'].includes(c.environment))throw Error();
   available=true;await flow.start();
  }catch{available=false;render({...flow.getState(),error:'connection_unavailable'});}
 }
 $('lang').addEventListener('click',()=>{lang=lang==='ru'?'en':'ru';render(flow.getState());});
 $('form').addEventListener('submit',async e=>{
  e.preventDefault();const {screen,busy}=flow.getState();if(busy)return;
  if(screen==='checking'){await start();return;}if(!available)return;
  const email=$('email').value.trim(),code=$('code').value.trim(),password=$('password').value;
  if(screen==='login')await flow.login(email,password);
  else if(screen==='register'||screen==='reset')await flow.requestCode(email,screen,lang);
  else if(screen==='confirm'||screen==='newpass')await flow.confirm(code,password);
  $('password').value='';
 });
 $('alternate').addEventListener('click',()=>flow.navigate(flow.getState().screen==='login'?'register':'login'));
 $('forgot').addEventListener('click',()=>flow.navigate('reset'));
 $('resend').addEventListener('click',()=>{const s=flow.getState();if(available&&['confirm','newpass'].includes(s.screen))flow.requestCode(s.email,s.screen==='confirm'?'register':'reset',lang);});
 $('save-profile').addEventListener('click',()=>{const s=flow.getState();if(s.profile)flow.save({...s.profile.data,name:$('profile-name').value.trim()});});
 $('reload-profile').addEventListener('click',()=>flow.reload());
 $('logout').addEventListener('click',()=>flow.logout());
 render(flow.getState());start();
})();
