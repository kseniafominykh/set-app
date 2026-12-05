'use strict';
(()=>{
 const $=id=>document.getElementById(id),fields=['client','what','date','call','end','place','address'];
 if(location.protocol!=='https:'||location.pathname!=='/workspace'||window.top!==window.self)return;
 const api=createSetProjectClient(),account=createSetAccountClient();
 let projects=[],selected=null,details=null,busy=false,dirty=false,conflict=false,uncertainCreate=false;
 let collaboration=false;
 const rowDrafts=new Map();
 const hasDraft=()=>dirty||[...rowDrafts.values()].some(x=>x.dirty);
 const msg=v=>{$('message').textContent=v;};
 const names={owner:'Организатор',coorganizer:'Соорганизатор',participant:'Участник',observer:'Наблюдатель'};
 const sectionNames={details:'Детали',schedule:'Расписание',team:'Команда',concept:'Концепция',looks:'Образы',budget:'Смета',tasks:'Задачи',postproduction:'Постпродакшн',materials:'Материалы'};
 function show(id){for(const x of ['index','create','editor'])$(x).hidden=x!==id;}
 function lock(v){busy=v;for(const e of document.querySelectorAll('button,input,select,textarea'))e.disabled=v;if(!v)applyRights();}
 function applyRights(){$('new').disabled=uncertainCreate;const edit=details?.editable===true&&!conflict;for(const field of fields)$(field).disabled=!edit;$('save').disabled=!edit;$('reload').hidden=!conflict;for(const e of $('section-editors').querySelectorAll('input,button')){const d=rowDrafts.get(e.dataset.section);e.disabled=!d?.editable||d.conflict;}}
 function clear(){$('collaboration-panel').hidden=true;$('member-list').replaceChildren();$('invite-token').value='';$('invite-result').hidden=true;$('invite-email').value='';$('invite-code').value='';rowDrafts.clear();$('section-editors').replaceChildren();selected=null;details=null;dirty=false;conflict=false;for(const field of fields)$(field).value='';$('list').replaceChildren();$('sections').textContent='';}
 function error(e){if(e.code==='unauthorized'){clear();show('none');msg('Сессия завершилась. Войдите снова через Аккаунт.');}else if(e.code==='not_found'){clear();show('none');msg('Проект недоступен. Обновите страницу.');}else if(e.code==='invalid_input'||e.code==='invalid_section_data')msg('Проверьте заполнение полей, формат чисел и ссылок.');else msg('Не удалось выполнить действие. Проверьте подключение и повторите попытку.');}
 async function run(fn){if(busy)return;lock(true);try{await fn();}catch(e){error(e);}finally{lock(false);}}
 function renderRows(sections){
 const host=$('section-editors');host.replaceChildren();rowDrafts.clear();
 for(const s of sections){
 const configs={schedule:{key:'timing',title:'Тайминг',fields:[['t','Начало','time'],['t2','Конец','time'],['w','Действие','text'],['who','Ответственный','text'],['det','Детали','text']]},tasks:{key:'checklist',title:'Чек-лист',fields:[['text','Задача','text'],['done','Готово','checkbox']]},team:{key:'team',title:'Команда',fields:[['name','Имя','text'],['role','Роль','text'],['call','Время вызова','time'],['status','Статус','text']]},concept:{key:'mood',title:'Мудборд',defaults:{kind:'link'},fields:[['url','Ссылка на референс','url']]},looks:{key:'looks',title:'Образы',fields:[['name','Название','text'],['model','Модель','text'],['clothes','Одежда','text'],['makeup','Макияж','text'],['hair','Волосы','text'],['mua','Визажист','text'],['ref','Ссылка на референс','url'],['done','Готово','checkbox']]},budget:{key:'lines',title:'Смета',fields:[['sec','Категория','text'],['label','Статья расходов','text'],['desc','Описание','text'],['qty','Количество','decimal'],['unit','Единица','text'],['rate','Ставка','decimal'],['pay','Статус оплаты','text']]},materials:{key:'links',title:'Материалы',fields:[['label','Название материала','text'],['url','Ссылка на материал','url']]},postproduction:{title:'Постпродакшн',fields:[['rights','Права использования','text'],['deliver','Сдача материалов','text'],['retouch','Ретушь','text']]}};
 const cfg=configs[s.section];if(!cfg)continue;
 const d={...s,rows:structuredClone(cfg.key?(s.data[cfg.key]||[]):[s.data]),dirty:false,conflict:false};rowDrafts.set(s.section,d);
 const box=document.createElement('section');box.className='stack';const title=document.createElement('h2');title.textContent=cfg.title+(s.editable?'':' · Только просмотр');box.append(title);
 const list=document.createElement('div');list.className='stack';box.append(list);
 function control(tag,type,label){const e=document.createElement(tag);e.type=type;e.dataset.section=s.section;e.setAttribute('aria-label',label);return e;}
 function button(label,fn){const e=control('button','button',label);e.className='btn ghost';e.textContent=label;e.addEventListener('click',fn);return e;}
 function draw(){
 list.replaceChildren();
 for(const row of d.rows){
 const card=document.createElement('div');card.className='stack';
 for(const [key,label,type] of cfg.fields){const wrap=document.createElement('label');wrap.textContent=label;const inp=control('input',type==='decimal'?'text':type,label);if(type==='decimal'){inp.inputMode='decimal';inp.maxLength=17;}inp.className='inp';if(type==='checkbox')inp.checked=row[key]===true;else inp.value=row[key]||'';inp.addEventListener('input',()=>{row[key]=type==='checkbox'?inp.checked:inp.value;d.dirty=true;});wrap.append(inp);card.append(wrap);}
 if(d.editable&&cfg.key)card.append(button('Удалить строку',()=>{if(busy||d.conflict)return;d.rows=d.rows.filter(x=>x!==row);d.dirty=true;draw();applyRights();}));
 list.append(card);
 }
 }
 draw();
 if(s.editable){
 if(cfg.key)box.append(button('Добавить · '+cfg.title,()=>{if(busy||d.conflict||d.rows.length>=250)return;const row={id:crypto.randomUUID(),...cfg.defaults};for(const [key,,type] of cfg.fields)row[key]=type==='checkbox'?false:'';d.rows.push(row);d.dirty=true;draw();applyRights();}));
 box.append(button('Сохранить · '+cfg.title,()=>run(async()=>{if(!d.dirty||d.conflict)return;try{const data=cfg.key?{...d.data,[cfg.key]:d.rows}:d.rows[0];const r=await api.save(selected.id,s.section,d.revision,data);d.revision=r.revision;d.data=structuredClone(data);d.dirty=false;msg('Сохранено: '+cfg.title);}catch(e){if(e.code==='conflict'){d.conflict=true;msg('Раздел изменён на другом устройстве. Черновик оставлен на экране. Вернитесь к проектам после сохранения текста отдельно.');}else throw e;}})));
 }
 host.append(box);
 }
 }
 async function refreshTeam(){
 const host=$('member-list');host.replaceChildren();
 const team=await api.team(selected.id);
 function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
 function button(label,fn){const e=el('button',label);e.type='button';e.className='btn ghost';e.addEventListener('click',()=>run(fn));return e;}
 function select(label,options,value){const l=el('label',label),s=el('select');s.className='inp';for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o);}s.value=value;l.append(s);return [l,s];}
 for(const m of team.members){
 const card=el('section');card.className='stack';card.append(el('strong',m.email));
 const [roleLabel,role]=select('Тип доступа',[['participant','Участник'],['coorganizer','Соорганизатор'],['observer','Наблюдатель']],m.role);card.append(roleLabel);
 const crewLabel=el('label','Профессиональная роль'),crew=el('input');crew.className='inp';crew.maxLength=100;crew.value=m.crew_role||'';crewLabel.append(crew);card.append(crewLabel);
 card.append(button('Сохранить профессию',async()=>{await api.crewRole(selected.id,m.id,crew.value.trim());await refreshTeam();msg('Роль сохранена');}));
 const grants={};
 for(const [key,label] of Object.entries(sectionNames)){const [l,v]=select(label,[['','По умолчанию'],['hidden','Скрыто'],['view','Просмотр'],['edit','Редактирование']],m.overrides?.[key]||'');grants[key]=v;card.append(l);}
 card.append(button('Сохранить доступ',async()=>{await api.permissions(selected.id,m.id,role.value,Object.fromEntries(Object.entries(grants).filter(([,v])=>v.value).map(([k,v])=>[k,v.value])));await refreshTeam();msg('Доступ обновлён');}));
 card.append(button('Исключить участника',async()=>{if(!window.confirm('Закрыть доступ участника к проекту?'))return;await api.removeMember(selected.id,m.id);await refreshTeam();msg('Доступ закрыт');}));host.append(card);
 }
 for(const i of team.invites){const card=el('section');card.className='stack';card.append(el('p','Ожидает принятия: '+i.email));card.append(button('Отозвать приглашение',async()=>{await api.revokeInvite(selected.id,i.id);$('invite-token').value='';$('invite-result').hidden=true;await refreshTeam();msg('Приглашение отозвано');}));host.append(card);}
 }
 $('invite-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const r=await api.invite(selected.id,$('invite-email').value.trim());$('invite-token').value=r.token;$('invite-result').hidden=false;$('invite-email').value='';await refreshTeam();msg('Приглашение создано. Передайте код лично. Письмо не отправлено.');});});
 $('accept-invite').addEventListener('submit',e=>{e.preventDefault();run(async()=>{try{await api.acceptInvite($('invite-code').value.trim());}catch(e){if(e.code==='not_found'){msg('Приглашение недействительно, уже использовано, отозвано или предназначено другой почте.');return;}throw e;}$('invite-code').value='';await load();msg('Приглашение принято');});});
 function renderList(){const list=$('list');list.replaceChildren();for(const p of [...projects].sort((a,b)=>(a.details?.date||'9999').localeCompare(b.details?.date||'9999'))){const button=document.createElement('button');button.type='button';button.className='project-row';button.textContent=p.details?.client||p.details?.what||'Проект';const sub=document.createElement('span');sub.textContent=[p.details?.date,names[p.role]||'Участник',p.details?.status==='done'?'Завершён':''].filter(Boolean).join(' · ');button.append(sub);button.addEventListener('click',()=>run(()=>open(p)));list.append(button);}if(!projects.length)list.textContent='Пока нет проектов.';}
 async function load(){const next=await api.listAll();clear();projects=next;uncertainCreate=false;renderList();show('index');$('accept-invite').hidden=!collaboration;$('heading').textContent='Проекты';msg('');}
 async function open(p){const result=await api.open(p.id);selected=p;details=result.sections.find(s=>s.section==='details')||null;renderRows(result.sections);dirty=false;conflict=false;for(const field of fields)$(field).value=details?.data?.[field]||'';$('details').hidden=!details;$('role').textContent=names[p.role]||'Участник';$('sections').textContent='Доступные разделы: '+result.sections.map(s=>sectionNames[s.section]||s.section).join(', ');$('heading').textContent='Проект';show('editor');msg('');$('collaboration-panel').hidden=!(collaboration&&p.role==='owner');if(!$('collaboration-panel').hidden)await refreshTeam();}
 $('new').addEventListener('click',()=>{if(!busy&&!uncertainCreate){show('create');msg('');}});
 $('cancel').addEventListener('click',()=>{show('index');msg('');});
 $('refresh').addEventListener('click',()=>run(load));
 $('create').addEventListener('submit',e=>{e.preventDefault();run(async()=>{if(uncertainCreate)return;try{await api.create($('kind').value,$('currency').value.trim().toUpperCase());}catch(err){if(err.code==='connection_unavailable'||err.code==='invalid_response'){uncertainCreate=true;show('index');msg('Неизвестно, создан ли проект. Обновите список перед повторной попыткой.');return;}throw err;}await load();});});
 $('back').addEventListener('click',()=>{if(!hasDraft()||window.confirm('Выйти без сохранения изменений?'))run(load);});
 for(const field of fields)$(field).addEventListener('input',()=>{dirty=true;});
 $('details').addEventListener('submit',e=>{e.preventDefault();run(async()=>{if(!details||details.editable!==true||conflict)return;const data={...details.data};for(const field of fields)data[field]=$(field).value;try{const r=await api.save(selected.id,'details',details.revision,data);details={...details,data,revision:r.revision};dirty=false;msg('Сохранено');}catch(err){if(err.code==='conflict'){conflict=true;msg('Проект изменён на другом устройстве. Ваш текст сохранён в полях. Скопируйте его перед загрузкой новой версии.');}else throw err;}});});
 $('reload').addEventListener('click',()=>{if(window.confirm('Заменить все несохранённые изменения сохранённой версией?'))run(()=>open(selected));});
 window.addEventListener('beforeunload',e=>{if(hasDraft()){e.preventDefault();e.returnValue='';}});
 run(async()=>{await account.session();const r=await fetch('/api/account-capability',{cache:'no-store',credentials:'same-origin'});if(r.ok){const c=await r.json();collaboration=c.collaboration===true;}await load();});
})();
