(function(){
 const box=document.getElementById('work-status'),toggle=document.getElementById('work-status-toggle'),body=document.getElementById('work-status-body');
 const streams=document.getElementById('work-streams');
 const stage=document.getElementById('work-stage'),name=document.getElementById('work-package'),description=document.getElementById('work-detail'),steps=document.getElementById('work-steps'),last=document.getElementById('work-last'),next=document.getElementById('work-next'),run=document.getElementById('work-run'),time=document.getElementById('work-time'),network=document.getElementById('work-network');
 const stages={queued:'Ожидает начала',research:'Архивные источники',modeling:'Моделирование',verification:'Сверка и проверка',publishing:'Публикация',published:'Пакет опубликован',blocked:'Нужны данные',paused:'Этап завершён'};
 const order=['research','modeling','verification','publishing'],labels=['Источники','Модель','Проверка','Релиз'];
 let state=null, loading=false, open=!matchMedia('(max-width: 700px)').matches;
 const setOpen=v=>{open=v;body.hidden=!v;toggle.setAttribute('aria-expanded',String(v));box.classList.toggle('collapsed',!v);document.getElementById('work-chevron').textContent=v?'−':'+';};
 toggle.onclick=()=>setOpen(!open);setOpen(open);
 const fmt=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 function draw(s){
  const phase=stages[s.stage]?s.stage:'queued',i=order.indexOf(phase);
  stage.textContent=stages[phase]; box.dataset.stage=phase;
  name.textContent=s.package||'Реконструкция города';description.textContent=s.detail||'';
  steps.replaceChildren();
  for(let j=0;j<order.length;j++){const li=document.createElement('li');const span=document.createElement('span');span.className='stage-mark';span.textContent=(phase==='published'||i>j)?'✓':String(j+1);const label=document.createElement('span');label.textContent=labels[j];li.append(span,label);if(phase==='published'||i>j)li.className='done';else if(i===j){li.className='current';li.setAttribute('aria-current','step')}steps.append(li)}
  if(streams){
   streams.replaceChildren();
   for(const st of Array.isArray(s.streams)?s.streams.slice(0,6):[]){
    if(!st||!st.label||!stages[st.stage])continue;
    const li=document.createElement('li'),title=document.createElement('strong'),detail=document.createElement('span'),at=document.createElement('small');
    li.dataset.stage=st.stage;title.textContent=st.label+' · '+stages[st.stage];detail.textContent=st.detail||'';
    const d=new Date(st.updatedAt);at.textContent=Number.isNaN(d.getTime())?'':'Снимок '+fmt.format(d)+' МСК';
    li.append(title,detail,at);streams.append(li);
   }streams.hidden=!streams.children.length;
  }
  last.textContent=s.lastRelease||'—';next.textContent=s.nextPackage||'—';
  run.textContent=s.nextRun?'Следующий цикл: '+s.nextRun:'';
  const dt=new Date(s.updatedAt);time.textContent=Number.isNaN(dt.getTime())?'Время не указано':'Обновлено '+fmt.format(dt)+' МСК';
 }
 async function refresh(){
  if(loading)return;loading=true;
  try{
   const res=await fetch('./work-status.json?t='+Date.now(),{cache:'no-store',headers:{Accept:'application/json'}});
   if(!res.ok)throw Error('status '+res.status);
   const data=await res.json();
   if(!data||typeof data.package!=='string'||!stages[data.stage]||typeof data.updatedAt!=='string')throw Error('invalid');
   state=data;draw(data);network.textContent='Снимок стадии · проверяется автоматически';
  }catch(e){
   network.textContent=state?'Не удалось получить свежий снимок':'Индикатор временно недоступен';
  }finally{loading=false}
 }
 document.getElementById('work-refresh').onclick=refresh;refresh();setInterval(refresh,45000);
})();
