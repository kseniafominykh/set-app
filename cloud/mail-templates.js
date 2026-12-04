'use strict';
function codeMessage({code,language,action}){
 if(typeof code!=='string'||!/^\d{6}$/.test(code)||!['register','reset'].includes(action))throw new Error('Invalid email template input');
 const en=language==='en',reset=action==='reset';
 const subject=en?(reset?'SET — Reset your password':'SET — Confirm your email'):(reset?'SET — Восстановление пароля':'SET — Подтвердите почту');
 const intro=en?(reset?'Use this code to reset your SET password.':'Use this code to confirm your email and create your SET account.'):(reset?'Введите этот код, чтобы восстановить пароль в SET.':'Введите этот код, чтобы подтвердить почту и создать аккаунт SET.');
 const expiry=en?'The code expires in 10 minutes. Do not share it.':'Код действителен 10 минут. Никому его не сообщайте.';
 const ignore=en?'If you did not request this, you can ignore this email.':'Если вы не запрашивали код, просто проигнорируйте это письмо.';
 return {subject,text:['SET',intro,code,expiry,ignore].join('\n\n'),html:'<!doctype html><html lang="'+(en?'en':'ru')+'"><body style="margin:0;background:#f7f6f2;color:#202020;font-family:Arial,sans-serif"><div style="max-width:480px;margin:auto;padding:40px 24px"><p style="font-size:28px;letter-spacing:8px;font-weight:bold">SET</p><p style="font-size:17px;line-height:1.6">'+intro+'</p><p style="font-size:34px;letter-spacing:7px;font-weight:bold">'+code+'</p><p style="line-height:1.6">'+expiry+'</p><p style="font-size:13px;color:#555;line-height:1.6">'+ignore+'</p></div></body></html>'};
}
module.exports={codeMessage};
