'use strict';
(()=>{
const $=id=>document.getElementById(id);
let lang='ru',screen='login';
const copy={
ru:{tagline:'творите. остальное — на нас',email:'Электронная почта',password:'Пароль',code:'Код из письма',hint:'Минимум 8 символов',notice:'Прототип интерфейса. Ввод данных и отправка писем отключены.',legal:'Условия использования и политика конфиденциальности будут доступны перед регистрацией.',forgot:'Забыли пароль?',resend:'Отправить код повторно',login:['С возвращением','Войдите, чтобы продолжить работу с проектами.','Войти','Создать аккаунт'],register:['Создать аккаунт','Укажите почту, чтобы создать аккаунт SET.','Получить код','Уже есть аккаунт? Войти'],confirm:['Подтвердите почту','Введите код из письма и придумайте пароль.','Создать аккаунт','Вернуться к входу'],reset:['Восстановление пароля','Укажите почту своего аккаунта.','Получить код','Вернуться к входу'],newpass:['Новый пароль','Введите код из письма и новый пароль.','Сохранить пароль','Вернуться к входу'],done:['Всё готово','Здесь откроется ваше рабочее пространство SET после успешной авторизации.','Вернуться к входу','Создать аккаунт']},
en:{tagline:'create. we’ll handle the rest',email:'Email',password:'Password',code:'Email verification code',hint:'At least 8 characters',notice:'Interface preview. Data entry and email delivery are disabled.',legal:'Terms of use and privacy policy will be available before registration.',forgot:'Forgot password?',resend:'Resend code',login:['Welcome back','Sign in to continue working on your projects.','Sign in','Create account'],register:['Create an account','Enter your email to create a SET account.','Get code','Already have an account? Sign in'],confirm:['Confirm your email','Enter the email code and choose a password.','Create account','Back to sign in'],reset:['Reset your password','Enter your account email.','Get code','Back to sign in'],newpass:['New password','Enter the email code and your new password.','Save password','Back to sign in'],done:['All set','Your SET workspace will open here after successful authentication.','Back to sign in','Create account']}
};
function render(focus=false){
const t=copy[lang],s=t[screen];document.documentElement.lang=lang;
for(const [id,value] of Object.entries({tagline:t.tagline,title:s[0],description:s[1],primary:s[2],alternate:s[3],'email-text':t.email,'password-text':t.password,'code-text':t.code,hint:t.hint,notice:t.notice,legal:t.legal,forgot:t.forgot,resend:t.resend,lang:lang==='ru'?'EN':'RU'}))$(id).textContent=value;
$('email-label').hidden=screen==='done';
$('password-label').hidden=!['login','confirm','newpass'].includes(screen);
$('code-label').hidden=!['confirm','newpass'].includes(screen);
$('hint').hidden=!['confirm','newpass'].includes(screen);
$('resend').hidden=true;
$('forgot').hidden=screen!=='login';
$('legal').hidden=!['register','confirm'].includes(screen);
if(focus)$('title').focus();
}
function go(s){screen=s;render(true);}
$('lang').addEventListener('click',()=>{lang=lang==='ru'?'en':'ru';render();});
$('primary').addEventListener('click',()=>go(({login:'done',register:'confirm',confirm:'done',reset:'newpass',newpass:'done',done:'login'})[screen]));
$('alternate').addEventListener('click',()=>go(['login','done'].includes(screen)?'register':'login'));
$('forgot').addEventListener('click',()=>go('reset'));
$('form').addEventListener('submit',e=>e.preventDefault());
render();
})();
