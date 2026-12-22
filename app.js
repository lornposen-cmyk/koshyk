/* Кошик: інтерфейс. Довідник цін і parse() — у core.js */
{
const $=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pl=(n,a,b,c)=>{const m=n%10,h=n%100;return m==1&&h!=11?a:m>=2&&m<=4&&(h<10||h>=20)?b:c};
const uid=()=>'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const URG=/^(терміново|негайно|обов['’]?язково|сьогодні|pilne|pilnie)$/i;

/* ---------- збереження ---------- */
const KEY='koshyk.v1';
let items=[];
try{const v=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(v))items=v.filter(x=>x&&typeof x.name=='string'&&x.name.trim())}catch(e){}
items.forEach(x=>{x.id=String(x.id);x.notes=Array.isArray(x.notes)?x.notes:[];x.t=x.t||Date.now()});
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(items))}catch(e){}};
const get=id=>items.find(x=>x.id===id);
let fresh=new Set(),view='list',undoBuf=null;

/* ---------- малювання ---------- */
const CHK='<svg viewBox="0 0 28 28"><circle class="o" cx="14" cy="14" r="12"/><circle class="f" cx="14" cy="14" r="13"/><path class="k" pathLength="1" d="M8.5 14.5l3.8 3.8 7.4-8"/></svg>';
const BAG='<svg viewBox="0 0 100 100"><path d="M22 34h56l-5 52H27z" fill="#ff3d9a"/><path d="M36 38V28a14 14 0 0 1 28 0v10" fill="none" stroke="#ff8cc6" stroke-width="6" stroke-linecap="round"/><circle cx="40" cy="56" r="4" fill="#0b0a0d"/><circle cx="60" cy="56" r="4" fill="#0b0a0d"/><path d="M42 68q8 7 16 0" stroke="#0b0a0d" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';

function row(it){
 const f=find(it.name);
 let pr='';if(f){const m=Math.min(...f.p);pr=`<span class="pr">від <b>${zl(m)}</b> · ${S[f.p.indexOf(m)]}</span>`}
 const tags=it.notes.map(n=>`<span class="tag ${it.u&&URG.test(n)?'u':''}">«${esc(n)}»</span>`).join('');
 return `<li class="${it.done?'done':''} ${fresh.has(it.id)?'new':''}" data-id="${esc(it.id)}"><div class="delbg" aria-hidden="true">Видалити</div>
  <div class="row"><button class="chk" data-a="tog" aria-label="${it.done?'Повернути в список':'Куплено'}">${CHK}</button>
  <button class="body" data-a="edit"><span class="nm">${esc(it.name)}</span>${tags||pr?`<span class="meta">${tags}${pr}</span>`:''}</button></div></li>`;
}
const byT=(a,b)=>b.t-a.t;
function group(cls,title,list,extra=''){
 if(!list.length)return'';
 return `<section class="grp ${cls}"><h2>${cls=='u'?'<span class="dot"></span>':''}${title} <span class="c">${list.length}</span>${extra}</h2><ul>${list.map(row).join('')}</ul></section>`;
}
function renderHead(){
 const todo=items.filter(i=>!i.done),urg=todo.filter(i=>i.u).length,done=items.length-todo.length;
 $('sub').innerHTML=!items.length?'Список поки порожній':todo.length?`<b>${todo.length}</b> ${pl(todo.length,'покупка','покупки','покупок')}${urg?` · <b>${urg}</b> ${pl(urg,'термінова','термінові','термінових')}`:''}`:'Все куплено, ти супер';
 const c=169.6;$('ringFg').style.strokeDashoffset=items.length?c-c*done/items.length:c;
 $('ringT').textContent=items.length?`${done}/${items.length}`:'0';
 const h=new Date().getHours();$('hi').textContent=h<5?'Доброї ночі':h<12?'Доброго ранку':h<18?'Добрий день':'Добрий вечір';
}
function renderList(){
 const todo=items.filter(i=>!i.done);
 const u=todo.filter(i=>i.u).sort(byT),m=todo.filter(i=>!i.u&&i.m).sort(byT),n=todo.filter(i=>!i.u&&!i.m).sort(byT);
 const d=items.filter(i=>i.done).sort((a,b)=>(b.dt||0)-(a.dt||0));
 let h=group('u','Терміново',u)+group('n','Купити',n)+group('m','Можливо',m)+group('d','Куплено',d,'<button class="clr" data-a="clear">Очистити</button>');
 if(!items.length)h=`<div class="empty">${BAG}<b>Що купуємо?</b>Натисни рожевий мікрофон і скажи, наприклад:<br>«купити моркву, можливо, і чай для сну, терміново»</div>`;
 else if(!todo.length)h=`<div class="empty">${BAG}<b>Усе куплено</b>Можна відпочивати.</div>`+h;
 else h+='<p class="swipehint">Торкнись назви, щоб змінити. Свайп вліво — видалити.</p>';
 $('vList').innerHTML=h;fresh.clear();
}
function renderCmp(){
 const todo=items.filter(i=>!i.done);
 const known=todo.map(i=>({i,f:find(i.name)})).filter(x=>x.f),unknown=todo.filter(i=>!find(i.name));
 if(!todo.length){$('vCmp').innerHTML=`<div class="empty">${BAG}<b>Нема що порівнювати</b>Додай продукти в список — і тут буде видно, де їх купити дешевше.</div>`;return}
 let h='';
 if(known.length){
  const tot=S.map((s,k)=>known.reduce((a,x)=>a+x.f.p[k],0));
  const mi=Math.min(...tot),mx=Math.max(...tot),wi=tot.indexOf(mi);
  const mix=known.reduce((a,x)=>a+Math.min(...x.f.p),0);
  h+=`<div class="hero"><small>Найвигідніше все разом</small><div class="big">${S[wi]}</div><p>≈ ${zl(mi)} · ${known.length} ${pl(known.length,'товар','товари','товарів')} · дешевше до ${zl(mx-mi)}</p>${mix<mi-0.3?`<p>По різних магазинах — ≈ ${zl(mix)}</p>`:''}</div>
  <section class="grp"><h2>Увесь список у кожному магазині</h2><div class="bars">${S.map((s,k)=>`<div class="bar ${k==wi?'win':''}"><span>${s}</span><span class="t"><i data-w="${(tot[k]/mx*100).toFixed(1)}"></i></span><span class="v">${zl(tot[k])}</span></div>`).join('')}</div></section>
  <section class="grp"><h2>Кожен продукт</h2><div class="prods">${known.map(({i,f})=>{const m=Math.min(...f.p);
   return `<div class="prod"><h3>${esc(i.name)}</h3><div class="pl">${esc(f.pl)}</div><div class="chips">${S.map((s,k)=>`<span class="chip ${f.p[k]==m?'w':''}">${s} ${zl(f.p[k])}</span>`).join('')}</div>${links(f.pl.replace(/\s[\d×,]+.*$/,''))}</div>`}).join('')}</div></section>`;
 }
 if(unknown.length)h+=`<section class="grp"><h2>Немає в довіднику</h2><div class="prods">${unknown.map(i=>`<div class="prod"><h3>${esc(i.name)}</h3><div class="pl">Перевір ціну в газетках</div><div class="chips"></div>${links(i.name)}</div>`).join('')}</div></section>`;
 h+='<p class="note">Ціни орієнтовні (звичайні ціни без акцій) і можуть відрізнятися залежно від міста та тижня. Актуальні акції — за кнопками нижче кожного продукту.</p>';
 $('vCmp').innerHTML=h;
 requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelectorAll('.bar i').forEach(b=>b.style.width=b.dataset.w+'%')));
}
function links(q){const e=encodeURIComponent(q);return `<div class="links">
 <a href="https://www.google.com/search?q=${e}+cena+gazetka+promocja" target="_blank" rel="noopener">Газетки</a>
 <a href="https://www.lidl.pl/q/search?q=${e}" target="_blank" rel="noopener">Lidl</a>
 <a href="https://www.google.com/search?q=${e}+Biedronka+cena" target="_blank" rel="noopener">Biedronka</a>
 <a href="https://www.google.com/search?q=${e}+Kaufland+cena" target="_blank" rel="noopener">Kaufland</a></div>`}
function render(){renderHead();view=='list'?renderList():renderCmp()}

/* ---------- дії ---------- */
function toast(msg,canUndo){$('tmsg').textContent=msg;$('undo').hidden=!canUndo;const t=$('toast');t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),canUndo?4500:2200)}
function burst(el){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const r=el.getBoundingClientRect();
 for(let k=0;k<10;k++){const s=document.createElement('i');s.className='spark';const a=k/10*6.28,d=28+Math.random()*28;
  s.style.left=r.left+r.width/2-3+'px';s.style.top=r.top+r.height/2-3+'px';s.style.setProperty('--x',Math.cos(a)*d+'px');s.style.setProperty('--y',Math.sin(a)*d+'px');
  if(k%2)s.style.background='#ff8cc6';document.body.appendChild(s);setTimeout(()=>s.remove(),750)}}
function vibe(){try{navigator.vibrate&&navigator.vibrate(12)}catch(e){}}

let lastAdd={t:'',at:0};
function add(text,from){
 text=String(text||'').trim();if(!text)return 0;
 const now=Date.now();if(text==lastAdd.t&&now-lastAdd.at<1500)return 0; // захист від подвійного додавання
 lastAdd={t:text,at:now};
 const list=parse(text);if(!list.length)return 0;
 let n=0;
 list.forEach((x,k)=>{
  const ex=items.find(i=>!i.done&&i.name.toLowerCase()==x.name.toLowerCase());
  if(ex){x.notes.forEach(t=>ex.notes.includes(t)||ex.notes.push(t));ex.u=ex.u||x.u;ex.m=ex.m&&x.m;ex.t=now;fresh.add(ex.id)}
  else{const it={id:uid(),name:x.name,notes:x.notes,u:x.u,m:x.m,done:false,t:now-k};items.push(it);fresh.add(it.id)}
  n++;
 });
 save();if(view!='list')setView('list');else render();
 burst(from||$('mic'));vibe();
 toast(list.length==1?`Додано: ${list[0].name}`:`Додано ${list.length} ${pl(list.length,'продукт','продукти','продуктів')}`);
 return n;
}
function remove(ids,msg){
 const set=new Set(ids);undoBuf=items.filter(i=>set.has(i.id));if(!undoBuf.length)return;
 items=items.filter(i=>!set.has(i.id));save();render();toast(msg,true);
}
$('undo').addEventListener('click',()=>{if(!undoBuf)return;undoBuf.forEach(i=>{if(!get(i.id)){items.push(i);fresh.add(i.id)}});undoBuf=null;save();render();$('toast').classList.remove('show')});

/* введення текстом */
const txt=$('txt');
txt.addEventListener('input',()=>$('field').classList.toggle('has',!!txt.value.trim()));
$('form').addEventListener('submit',e=>{e.preventDefault();const v=txt.value;txt.value='';$('field').classList.remove('has');add(v,document.querySelector('.send'))});

/* список: позначити / редагувати / очистити */
let pending=null;
$('vList').addEventListener('click',e=>{
 if(swipeBlock){e.preventDefault();return}
 const b=e.target.closest('[data-a]');if(!b)return;
 const a=b.dataset.a,li=b.closest('li'),it=li&&get(li.dataset.id);
 if(a=='clear'){remove(items.filter(i=>i.done).map(i=>i.id),'Куплене прибрано');return}
 if(!it)return;
 if(a=='tog'){
  it.done=!it.done;it.dt=Date.now();save();li.classList.toggle('done',it.done);
  if(it.done){burst(b);vibe()}
  renderHead();clearTimeout(pending);pending=setTimeout(render,700); // дати анімації дограти, потім перенести в групу
 }
 if(a=='edit')openSheet(it);
});

/* свайп вліво — видалити */
let sw=null,swipeBlock=false;
$('vList').addEventListener('pointerdown',e=>{
 const r=e.target.closest('.row');if(!r||e.pointerType=='mouse'&&e.button)return;
 sw={r,x:e.clientX,y:e.clientY,dx:0,on:false,id:r.closest('li').dataset.id};
});
addEventListener('pointermove',e=>{
 if(!sw)return;const dx=e.clientX-sw.x,dy=e.clientY-sw.y;
 if(!sw.on){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){sw=null;return}if(Math.abs(dx)>10){sw.on=true;sw.r.classList.remove('snap')}else return}
 sw.dx=Math.min(0,dx);sw.r.style.transform=`translateX(${sw.dx}px)`;
});
function swEnd(){
 if(!sw)return;const s=sw;sw=null;if(!s.on)return;
 swipeBlock=true;setTimeout(()=>swipeBlock=false,60);
 s.r.classList.add('snap');
 if(s.dx<-90){s.r.style.transform='translateX(-110%)';vibe();const it=get(s.id);setTimeout(()=>remove([s.id],`Видалено: ${it?it.name:''}`),220)}
 else s.r.style.transform='';
}
addEventListener('pointerup',swEnd);addEventListener('pointercancel',()=>{if(sw&&sw.on){sw.r.classList.add('snap');sw.r.style.transform=''}sw=null});

/* аркуш редагування */
let editing=null;
function openSheet(it){
 editing=it.id;$('eName').value=it.name;
 $('oU').setAttribute('aria-pressed',!!it.u);$('oM').setAttribute('aria-pressed',!!it.m);
 $('eNote').value=it.notes.filter(n=>n!='терміново'&&n!='можливо').join(', ');
 $('sheet').classList.add('show');
}
const closeSheet=()=>{$('sheet').classList.remove('show');editing=null;document.activeElement&&document.activeElement.blur()};
$('scrim').onclick=closeSheet;
['oU','oM'].forEach(id=>$(id).onclick=()=>{const b=$(id),on=b.getAttribute('aria-pressed')!='true';b.setAttribute('aria-pressed',on);
 if(on)$(id=='oU'?'oM':'oU').setAttribute('aria-pressed',false)});
$('eSave').onclick=()=>{
 const it=get(editing);if(!it){closeSheet();return}
 const name=$('eName').value.trim();if(name)it.name=name.charAt(0).toUpperCase()+name.slice(1);
 it.u=$('oU').getAttribute('aria-pressed')=='true';it.m=$('oM').getAttribute('aria-pressed')=='true';
 const custom=$('eNote').value.split(',').map(s=>s.replace(/[«»"]/g,'').trim()).filter(Boolean);
 it.notes=[...(it.u?['терміново']:[]),...(it.m?['можливо']:[]),...custom.filter(n=>n!='терміново'&&n!='можливо')];
 save();closeSheet();render();
};
$('eDel').onclick=()=>{const it=get(editing);closeSheet();if(it)remove([it.id],`Видалено: ${it.name}`)};
['eName','eNote'].forEach(id=>$(id).addEventListener('keydown',e=>{if(e.key=='Enter'){e.preventDefault();$('eSave').click()}}));

/* вкладки */
function setView(v){view=v;$('seg').classList.toggle('r',v=='cmp');$('tList').setAttribute('aria-selected',v=='list');$('tCmp').setAttribute('aria-selected',v=='cmp');
 $('vList').hidden=v!='list';$('vCmp').hidden=v!='cmp';render();scrollTo({top:0})}
$('tList').onclick=()=>setView('list');$('tCmp').onclick=()=>setView('cmp');

/* панель над клавіатурою iPhone */
const vv=window.visualViewport;
if(vv){const fix=()=>{const off=Math.max(0,innerHeight-vv.height-vv.offsetTop);$('dock').style.transform=off>40?`translateY(${-off}px)`:''};vv.addEventListener('resize',fix);vv.addEventListener('scroll',fix)}

/* ---------- голос ---------- */
const SRC=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,vstate='off',finalT='',interimT='',committed=false,stopT=null;
const V=$('voice');
function vUI(state,title,hint){
 V.classList.toggle('fail',state=='fail');$('vs').textContent=title;$('vh').textContent=hint||'';$('vh').hidden=!hint;
 $('vbListen').hidden=state=='fail';$('vbFail').hidden=state!='fail';
}
function openVoice(){
 finalT='';interimT='';committed=false;$('vt').textContent='';
 V.classList.add('show');
 vUI('listen','Слухаю…','Наприклад: «купити моркву, можливо, і чай для сну, терміново»');
 if(!SRC){fail('nosupport');return}
 try{
  rec=new SRC();rec.lang='uk-UA';rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=1;
  rec.onresult=e=>{let f='',t='';for(let i=0;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)f+=r[0].transcript+' ';else t+=r[0].transcript}
   finalT=f;interimT=t;const all=(f+t).trim();$('vt').textContent=all?'«'+all+'»':'';if(all)$('vh').hidden=true};
  rec.onerror=e=>{if(e.error=='no-speech'||e.error=='aborted')return;fail(e.error)};
  rec.onend=()=>{rec=null;if(vstate=='listen'||vstate=='stopping')commit()};
  vstate='listen';rec.start();vibe();
 }catch(err){fail('start')}
}
function heard(){return (finalT+' '+interimT).trim()}
function commit(){
 if(committed)return;clearTimeout(stopT);
 const t=heard();
 if(!t){ if(vstate=='stopping'){closeVoice();return}
  vstate='off';vUI('fail','Не почула','Спробуй ще раз, говори трохи ближче до телефону.');$('vKbd').textContent='Ще раз';$('vKbd').dataset.m='again';return}
 committed=true;vstate='off';closeVoice();add(t,$('mic'));
}
function fail(err){
 const was=rec;rec=null;vstate='fail';if(was)try{was.abort()}catch(e){}
 const deny=err=='not-allowed';
 vUI('fail',deny?'Немає доступу до мікрофона':'iPhone не дав увімкнути голос',
  deny?'Дозволь мікрофон: Параметри → Конфіденційність → Мікрофон, або Параметри → Safari → Мікрофон → «Дозволити».'
      :'У застосунках з робочого столу iPhone іноді блокує розпізнавання. Можна продиктувати через мікрофон на клавіатурі.');
 $('vKbd').textContent='Через клавіатуру';$('vKbd').dataset.m='kbd';
}
function closeVoice(){V.classList.remove('show');if(rec){const r=rec;rec=null;try{r.abort()}catch(e){}}vstate='off'}
$('mic').addEventListener('click',openVoice);
$('vDone').onclick=()=>{
 if(rec){vstate='stopping';try{rec.stop()}catch(e){}stopT=setTimeout(commit,1500)} // якщо onend не прийде
 else commit();
};
$('vCancel').onclick=()=>{vstate='off';closeVoice()};
$('vClose').onclick=()=>{vstate='off';closeVoice()};
$('vKbd').onclick=()=>{if($('vKbd').dataset.m=='again'){openVoice();return}vstate='off';closeVoice();txt.focus()};

render();
addEventListener('pageshow',render);
if('serviceWorker' in navigator&&location.protocol=='https:'){try{navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}}
}
