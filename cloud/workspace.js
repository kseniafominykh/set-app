'use strict';
(()=>{
 const $=id=>document.getElementById(id),fields=['client','what','date','call','end','place','address'];
 if(location.protocol!=='https:'||location.pathname!=='/workspace'||window.top!==window.self)return;
 const api=createSetProjectClient(),account=createSetAccountClient();
 let projects=[],selected=null,details=null,busy=false,dirty=false,conflict=false,uncertainCreate=false;
 const msg=v=>{$('message').textContent=v;};
 const names={owner:'Организатор',coorganizer:'Соорганизатор',participant:'Участник',observer:'Наблюдатель'};
 const sectionNames={details:'Детали',schedule:'Расписание',team:'Команда',concept:'Концепция',looks:'Образы',budget:'Смета',tasks:'Задачи',postproduction:'Постпродакшн',materials:'Материалы'};
 function show(id){for(const x of ['index','create','editor'])$(x).hidden=x!==id;}
 function lock(v){busy=v;for(const e of document.querySelectorAll('button,input,select,textarea'))e.disabled=v;if(!v)applyRights();}
 function applyRights(){const edit=selected?.role==='owner'&&!conflict;for(const field of fields)$(field).disabled=!edit;$('save').disabled=!edit;$('reload').hidden=!conflict;}
 function clear(){selected=null;details=null;dirty=false;conflict=false;for(const field of fields)$(field).value='';$('list').replaceChildren();$('sections').textContent='';}
 function error(e){if(e.code==='unauthorized'){clear();show('none');msg('Сессия завершилась. Войдите снова через Аккаунт.');}else if(e.code==='not_found'){clear();show('none');msg('Проект недоступен. Обновите страницу.');}else msg('Не удалось выполнить действие. Проверьте подключение и повторите попытку.');}
 async function run(fn){if(busy)return;lock(true);try{await fn();}catch(e){error(e);}finally{lock(false);}}
 function renderList(){const list=$('list');list.replaceChildren();for(const p of [...projects].sort((a,b)=>(a.details?.date||'9999').localeCompare(b.details?.date||'9999'))){const button=document.createElement('button');button.type='button';button.className='project-row';button.textContent=p.details?.client||p.details?.what||'Проект';const sub=document.createElement('span');sub.textContent=[p.details?.date,names[p.role]||'Участник',p.details?.status==='done'?'Завершён':''].filter(Boolean).join(' · ');button.append(sub);button.addEventListener('click',()=>run(()=>open(p)));list.append(button);}if(!projects.length)list.textContent='Пока нет проектов.';}
 async function load(){const next=await api.listAll();clear();projects=next;uncertainCreate=false;renderList();show('index');$('heading').textContent='Проекты';msg('');}
 async function open(p){const result=await api.open(p.id);selected=p;details=result.sections.find(s=>s.section==='details')||null;dirty=false;conflict=false;for(const field of fields)$(field).value=details?.data?.[field]||'';$('details').hidden=!details;$('role').textContent=names[p.role]||'Участник';$('sections').textContent='Доступные разделы: '+result.sections.map(s=>sectionNames[s.section]||s.section).join(', ');$('heading').textContent='Проект';show('editor');msg('');}
 $('new').addEventListener('click',()=>{if(!busy&&!uncertainCreate){show('create');msg('');}});
 $('cancel').addEventListener('click',()=>{show('index');msg('');});
 $('refresh').addEventListener('click',()=>run(load));
 $('create').addEventListener('submit',e=>{e.preventDefault();run(async()=>{if(uncertainCreate)return;try{await api.create($('kind').value,$('currency').value.trim().toUpperCase());}catch(err){if(err.code==='connection_unavailable'||err.code==='invalid_response'){uncertainCreate=true;show('index');msg('Неизвестно, создан ли проект. Обновите список перед повторной попыткой.');return;}throw err;}await load();});});
 $('back').addEventListener('click',()=>{if(!dirty||window.confirm('Выйти без сохранения изменений?'))run(load);});
 for(const field of fields)$(field).addEventListener('input',()=>{dirty=true;});
 $('details').addEventListener('submit',e=>{e.preventDefault();run(async()=>{if(!details||selected?.role!=='owner'||conflict)return;const data={...details.data};for(const field of fields)data[field]=$(field).value;try{const r=await api.save(selected.id,'details',details.revision,data);details={data,revision:r.revision};dirty=false;msg('Сохранено');}catch(err){if(err.code==='conflict'){conflict=true;msg('Проект изменён на другом устройстве. Ваш текст сохранён в полях. Скопируйте его перед загрузкой новой версии.');}else throw err;}});});
 $('reload').addEventListener('click',()=>{if(window.confirm('Заменить черновик сохранённой версией?'))run(()=>open(selected));});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
 run(async()=>{await account.session();await load();});
})();
