const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const status=m=>{$('#status').textContent=m;$('#syncb').className=m=='Synced'?'ok':''};
let pendSecFor=()=>typeof pendSec=='string'?pendSec:'';
let db,session=null;

/* storage */
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('recall',1);r.onupgradeneeded=()=>{r.result.createObjectStore('recs',{keyPath:'id'});r.result.createObjectStore('cards',{keyPath:'id'})};r.onsuccess=()=>{db=r.result;ok()};r.onerror=()=>no(r.error)});
const op=(s,mode,f)=>new Promise((ok,no)=>{const t=db.transaction(s,mode),q=f(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)});
const all=s=>op(s,'readonly',o=>o.getAll()),get=(s,k)=>op(s,'readonly',o=>o.get(k));
const put=(s,v)=>op(s,'readwrite',o=>o.put(v)),rm=(s,k)=>op(s,'readwrite',o=>o.delete(k));
const change=async r=>{await put('recs',{...r,u:Date.now()});kick()};

/* Anki import */
const zstd=u=>u[0]==0x28&&u[1]==0xb5&&u[2]==0x2f&&u[3]==0xfd?fzstd.decompress(u):u;
function proto(u){let i=0;const out=[];const num=()=>{let n=0,m=1,b;do{b=u[i++];n+=(b&127)*m;m*=128}while(b&128);return n};
 while(i<u.length){const k=num(),w=k&7;if(w==2){const l=num();out.push([k>>>3,u.subarray(i,i+l)]);i+=l}else if(w==0)num();else i+=w==5?4:8}return out}
const text=u=>new TextDecoder().decode(u),pf=(u,n)=>{const x=proto(u).find(f=>f[0]==n);return x?text(x[1]):''};
function fill(tpl,f,ord,back,front=''){
 let h=tpl,p;do{p=h;h=h.replace(/\{\{([#^])([^}]+)\}\}([\s\S]*?)\{\{\/\2\}\}/g,(_,t,n,body)=>!!(f[n.trim()]||'').trim()==(t=='#')?body:'')}while(h!=p);
 return h.replace(/\{\{([^}]+)\}\}/g,(_,x)=>{const parts=x.trim().split(':'),name=parts.pop();if(name=='FrontSide')return front;if(parts.includes('type'))return'';
  let v=f[name]||'';if(parts.includes('cloze'))v=v.replace(/\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g,(_,n,a,hint)=>n-1!=ord?a:`<span class="cloze">${back?a:'['+(hint||'...')+']'}</span>`);return v})}
async function shrink(bytes,name){
 const ext=name.split('.').pop().toLowerCase(),type={jpg:'jpeg',jpeg:'jpeg',png:'png',gif:'gif',webp:'webp',svg:'svg+xml'}[ext];if(!type)return'';
 let blob=new Blob([bytes],{type:'image/'+type});
 if(bytes.length>150000&&!/gif|svg/.test(type))try{const im=await createImageBitmap(blob),k=Math.min(1,1000/im.width),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.82))}catch(e){}
 return new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(blob)})}
/* colours and highlights: Anki stores them as inline styles, <font color> or note type CSS */
const KEEP=['color','background-color','font-weight','font-style','text-decoration-line'];
const cx=document.createElement('canvas').getContext('2d');
const rgb=c=>{if(!c)return null;cx.fillStyle='#010203';cx.fillStyle=c;const v=cx.fillStyle;if(v=='#010203')return null;
 return v[0]=='#'?[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)).concat(1):v.startsWith('rgb')?v.match(/[\d.]+/g).map(Number):null};
function paint(d,css){
 const own=new Map([...d.body.querySelectorAll('[style]')].map(e=>[e,new Set(KEEP.filter(p=>e.style.getPropertyValue(p)))]));
 if(css)try{const sheet=new CSSStyleSheet();sheet.replaceSync(css);d.body.className='card';
  for(const r of sheet.cssRules){if(!r.selectorText||/night_?mode/i.test(r.selectorText))continue;
   try{for(const e of d.body.querySelectorAll(r.selectorText))for(const p of KEEP){const v=r.style.getPropertyValue(p);if(v&&!own.get(e)?.has(p))e.style.setProperty(p,v)}}catch(x){}}}catch(x){}
 const fg=e=>e.style.color||(e.tagName=='FONT'&&e.getAttribute('color'))||'',bg=e=>{const c=rgb(e.style.backgroundColor);return c&&c[3]?c:null};
 const up=(e,f)=>{for(;e&&e!=d.body;e=e.parentElement)if(f(e))return true;return false};
 for(const e of d.body.querySelectorAll('[style],font[color]')){
  const keep=KEEP.map(p=>[p,e.style.getPropertyValue(p)]).filter(x=>x[1]);
  e.removeAttribute('style');for(const[p,v]of keep)e.style.setProperty(p,v);
  if(e.style.backgroundColor&&!bg(e))e.style.removeProperty('background-color');
  /* plain black text is just the default, and would vanish in dark mode */
  const c=rgb(fg(e));if(c&&Math.max(c[0],c[1],c[2])<50&&!up(e,bg)){e.style.removeProperty('color');e.removeAttribute('color')}
  /* a highlight without its own text colour needs a readable one in both themes */
  const b=bg(e);if(b&&!up(e,fg))e.style.color=(b[0]*299+b[1]*587+b[2]*114)/1000>140?'#111':'#fff';
  if(!e.getAttribute('style'))e.removeAttribute('style')}}
async function clean(html,img,css){
 const d=new DOMParser().parseFromString(html.replace(/\[sound:[^\]]*\]/g,''),'text/html');
 d.querySelectorAll('script,style,iframe,object,embed,link,meta,form,base,svg,math').forEach(e=>e.remove());
 for(const e of d.body.querySelectorAll('*'))for(const a of[...e.attributes])if(/^on|^id$/i.test(a.name)||/^\s*javascript:/i.test(a.value))e.removeAttribute(a.name);
 paint(d,css);
 for(const e of d.querySelectorAll('img')){const s=e.getAttribute('src')||'';if(!/^(data|https):/.test(s))e.setAttribute('src',await img(s))}
 return d.body.innerHTML}
async function importFile(file){
 status('Reading deck...');
 const zip=await JSZip.loadAsync(file),entry=['collection.anki21b','collection.anki21','collection.anki2'].map(n=>zip.file(n)).find(Boolean);
 if(!entry)throw Error('This is not an Anki deck file.');
 const SQL=await initSqlJs({locateFile:f=>'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/'+f});
 const sql=new SQL.Database(zstd(await entry.async('uint8array'))),q=s=>sql.exec(s)[0]?.values||[];
 const models={},names={};
 if(q("select name from sqlite_master where name='notetypes'").length){
  for(const[id,n]of q('select id,name from decks not indexed'))names[id]=n.replace(/\x1f/g,'::');
  for(const[m,o,n]of q('select ntid,ord,name from fields order by ntid,ord'))(models[m]??={f:[],t:[]}).f[o]=n;
  for(const[m,o,c]of q('select ntid,ord,config from templates order by ntid,ord'))(models[m]??={f:[],t:[]}).t[o]=[pf(c,1),pf(c,2)];
  for(const[m,c]of q('select id,config from notetypes'))if(models[m])models[m].css=pf(c,3);
 }else{
  const[[m,d]]=q('select models,decks from col');
  for(const x of Object.values(JSON.parse(d)))names[x.id]=x.name;
  for(const x of Object.values(JSON.parse(m)))models[x.id]={f:x.flds.map(f=>f.name),t:x.tmpls.map(t=>[t.qfmt,t.afmt]),css:x.css,cloze:x.type==1};
 }
 const media={},mf=zip.file('media');
 if(mf){const u=await mf.async('uint8array');
  if(zip.file('collection.anki21b'))proto(zstd(u)).forEach((e,i)=>media[pf(e[1],1)]=i);
  else for(const[k,v]of Object.entries(JSON.parse(text(u))))media[v]=k}
 const seen={},img=async src=>{let n=src;try{n=decodeURIComponent(src)}catch(e){}
  if(!(n in seen)){const z=n in media&&zip.file(String(media[n]));seen[n]=z?await shrink(zstd(await z.async('uint8array')),n):''}return seen[n]};
 const decks={};
 for(const[id,did,odid,ord,mid,flds,tags]of q('select c.id,c.did,c.odid,c.ord,n.mid,n.flds,n.tags from cards c join notes n on n.id=c.nid order by n.id,c.ord')){
  const m=models[mid];if(!m)continue;
  const vals=flds.split('\x1f'),f=Object.fromEntries(m.f.map((n,i)=>[n,vals[i]||''])),t=m.t[ord]||m.t[0];
  const front=fill(t[0],f,ord,false),back=fill(t[1],f,ord,true,front);
  const d=names[odid||did]||file.name.replace(/\.\w+$/,'');
  (decks[d]??=[]).push({i:String(id),q:await clean(front,img,m.css),a:await clean(back,img,m.css),...(tags?.trim()?{t:tags.trim().split(/\s+/)}:{})});
 }
 sql.close();
 for(const[name,cards]of Object.entries(decks)){
  /* the same deck name keeps its id, so re-importing keeps progress */
  const old=(await all('recs')).find(r=>r.k=='d'&&!r.del&&(r.orig||r.name)==name),id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  let parts=0,size=0;for(const c of cards){const l=JSON.stringify(c).length;if(!parts||size+l>4e6){parts++;size=0}c.p=parts-1;size+=l}
  await put('cards',{id,cards});await change({id,k:'d',name:old?.name||name,orig:name,n:cards.length,parts,base:old?.base||id,s:old?old.s:pendSecFor(),c:old?.c||Date.now()});
  if(old)await change({id:old.id,k:'d',del:true});
 }
 status('Imported '+Object.keys(decks).length+' deck(s).');home()}

/* screens: Revise-style dashboard, plus a page per deck */
async function load(){const recs=(await all('recs')).filter(r=>!r.del),of=k=>recs.filter(r=>r.k==k).sort((a,b)=>(a.c||0)-(b.c||0));
 const decks=of('d'),ids=new Map(decks.map(d=>[d.base,d.id]));
 S=of('s');T=decks.map(d=>({...d,s:S.some(x=>x.id==d.s)?d.s:''}));
 AT=recs.filter(r=>(r.k=='a'||r.k=='r')&&ids.has(r.base)).map(r=>({t:ids.get(r.base),q:r.card,ts:r.ts}));
 BK=[...new Map(AT.map(a=>[a.t+' '+a.q,{id:a.q,t:a.t}])).values()];
 if(!session&&!location.hash)render()}
const RV={uid:()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),put:change,
 del:async ids=>{for(const id of[].concat(ids)){const r=await get('recs',id);if(r){await change({...r,del:true});await rm('cards',id)}}}};
addEventListener('hashchange',()=>{find='';wfilt='';home()});
/* ratings, stored as: 3 Again, 2 Hard, 1 Good, 0 Easy (older Hardest/Medium records map to Again/Good) */
const LABEL=['Easy','Good','Hard','Again'],HUE=['#2563eb','#16803c','#c2610c','#c81e1e'],BTNS=[3,2,1,0];
/* Anki SM-2 (FSRS off) with the Default deck options. Minutes for steps, days for intervals */
const MIN=6e4,STEPS=[2,5,8],RESTEPS=[5,8,30],GRAD=15,EASY=10,EASE=2.5,BONUS=4,HARDX=1.3,MODX=1,NEWX=0,MININT=1,MAXINT=36500,LEECH=8,AHEAD=20*MIN;
/* a study day starts at 4 am, as in Anki */
const day=t=>{const d=new Date(t-4*36e5);return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5};
const dayTime=n=>{const d=new Date(n*864e5);return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),4).getTime()};
/* s: undefined = new card, s.step set = (re)learning, otherwise review */
function step(s,g,ts){
 const today=day(ts),c={ease:EASE,ivl:0,lapses:0,...s};
 const review=n=>{const ivl=Math.min(MAXINT,n);return{...c,step:undefined,re:false,ivl,due:dayTime(today+ivl)}};
 const learn=(i,m,re=c.re)=>({...c,re,step:i,due:ts+m*MIN});
 if(s&&s.step==null){
  const late=today-day(s.due);
  if(late<0&&g!=3)return s; /* practising early does not push the card further away */
  if(g==3){c.lapses++;c.ease=Math.max(1.3,c.ease-.2);c.ivl=Math.max(MININT,Math.round(c.ivl*NEWX));return learn(0,RESTEPS[0],true)}
  const hard=Math.max(c.ivl+1,Math.round(c.ivl*HARDX*MODX)),good=Math.max(hard+1,Math.round((c.ivl+late/2)*c.ease*MODX)),easy=Math.max(good+1,Math.round((c.ivl+late)*c.ease*BONUS*MODX));
  c.ease=Math.max(1.3,c.ease+(g==2?-.15:g==0?.15:0));
  return review([easy,good,hard][g])}
 const steps=c.re?RESTEPS:STEPS,i=c.step||0;
 if(g==3)return learn(0,steps[0]);
 if(g==2)return learn(i,i?steps[i]:(steps[0]+steps[1])/2);
 if(g==1)return i+1<steps.length?learn(i+1,steps[i+1]):review(c.re?c.ivl:GRAD);
 return review(c.re?c.ivl+1:Math.max(EASY,GRAD+1))}
/* card id -> schedule, rebuilt from the synced review log, so undo and sync just work */
const schedules=async base=>{const m=new Map();
 for(const r of(await all('recs')).filter(r=>!r.del&&(r.k=='a'||r.k=='r')&&r.base==base).sort((a,b)=>a.ts-b.ts))m.set(r.card,step(m.get(r.card),r.g,r.ts));
 return m};
const isDue=(m,id)=>{const s=m.get(id);return!s||s.due<=Date.now()+(s.step!=null?AHEAD:0)};
/* due learning cards first, then the main queue, then learning cards up to 20 minutes early */
function arrange(ss){const limit=Date.now()+AHEAD,at=c=>ss.due.get(c.i),L=ss.queue.filter(c=>ss.due.has(c.i)).sort((a,b)=>at(a)-at(b));
 ss.queue=[...L.filter(c=>at(c)<=Date.now()),...ss.queue.filter(c=>!ss.due.has(c.i)),...L.filter(c=>at(c)>Date.now()&&at(c)<=limit)]}
const wait=(s,g)=>{const now=Date.now(),n=step(s,g,now);return n===s?'no change':n.step!=null?Math.round((n.due-now)/MIN)+'m':n.ivl+'d'};
const rateText=(s,g)=>`${LABEL[g]}<br><small>${wait(s,g)}</small>`;
$('#app').onchange=async e=>{const id=e.target.dataset.move;if(id)await change({...await get('recs',id),s:e.target.value})};
$('#app').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.study)study(d.study);else if('home'in d){if(session){home()}else location.hash=''}else if('undo'in d)undo();else if('flip'in d){session.flip=true;show()}else if(d.g)rate(+d.g);
 else if(d.del){if(b.textContent!='Confirm delete'){b.textContent='Confirm delete';return}await change({id:d.del,k:'d',del:true});await rm('cards',d.del);location.hash=''}};
addEventListener('keydown',e=>{if(e.key.toLowerCase()=='z'&&session&&!document.querySelector('dialog[open]')){e.preventDefault();return undo()}
 if(!session?.queue.length||document.querySelector('dialog[open]'))return;
 if(!session.flip&&(e.key==' '||e.key=='Enter')){e.preventDefault();session.flip=true;show()}else if(['1','2','3','4'].includes(e.key))rate(4-e.key)});
$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)try{await importFile(f)}catch(x){status('Import failed: '+x.message)}};

/* GitHub sync: ETag poll every 2.5 s, push 350 ms after a change, newest record wins */
const read=()=>{try{return JSON.parse(localStorage.getItem('ak-sync')||'{}')}catch(e){return{}}};
const cfg=()=>{const s=read(),m=location.hostname.match(/^([^.]+)\.github\.io$/);return{owner:s.owner||m?.[1]||'',repo:s.repo||(m?location.pathname.split('/')[1]:''),branch:s.branch||'',token:s.token||''}};
const hash=location.hash.match(/^#token=([^&]+)/);
if(hash){localStorage.setItem('ak-sync',JSON.stringify({...read(),token:decodeURIComponent(hash[1])}));history.replaceState(null,'',location.pathname)}
let etag=null,pend=true,busy=false,timer,rsha,rtext='',pause=0,last=0;
const kick=()=>{pend=true;clearTimeout(timer);timer=setTimeout(sync,350)};
async function gh(c,path,opt={},accept='application/vnd.github+json'){
 const u=`https://api.github.com/repos/${c.owner}/${c.repo}/contents/${path}`+(c.branch&&!opt.method?'?ref='+encodeURIComponent(c.branch):'');
 const r=await fetch(u,{...opt,cache:'no-store',headers:{Accept:accept,...(c.token?{Authorization:'Bearer '+c.token}:{}),...opt.headers}});
 if(!r.ok&&r.status!=304&&!(r.status==404&&!opt.method)){const e=Error({401:'GitHub rejected the token.',403:'Token lacks permission, or rate limit reached.',404:'Repo not found, or token cannot write to it.'}[r.status]||'GitHub error '+r.status);e.conflict=r.status==409||r.status==422;if(r.status==403||r.status==429)pause=Date.now()+6e4;throw e}
 return r}
const b64=s=>new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.readAsDataURL(new Blob([s]))});
const write=async(c,method,name,body)=>(await gh(c,'data/'+name,{method,body:JSON.stringify({message:'Recall sync '+name,...(c.branch?{branch:c.branch}:{}),...body})})).json();
async function cycle(c){
 const r=await gh(c,'data',etag&&!pend?{headers:{'If-None-Match':etag}}:{});
 if(r.status==304)return false;
 const list=r.status==404?[]:await r.json(),sha=new Map(list.map(x=>[x.name,x.sha]));
 const raw=async n=>(await gh(c,'data/'+n,{},'application/vnd.github.raw+json')).text();
 pend=false;let changed=false;
 if(sha.get('anki.json')!==rsha){rtext=sha.has('anki.json')?await raw('anki.json'):'';rsha=sha.get('anki.json')}
 const remote=new Map((rtext?JSON.parse(rtext).items:[]).map(x=>[x.id,x]));
 for(const x of remote.values()){const l=await get('recs',x.id);if(!l||x.u>l.u){await put('recs',x);changed=true}}
 const merged=await all('recs'),have=new Set(await op('cards','readonly',o=>o.getAllKeys()));
 for(const d of merged.filter(x=>x.k=='d')){
  const names=Array.from({length:d.parts||0},(_,i)=>`deck-${d.id}-${i}.json`);
  if(d.del){if(have.has(d.id)){await rm('cards',d.id);changed=true}
   if(c.token)for(const x of list.filter(x=>x.name.startsWith(`deck-${d.id}-`)))await write(c,'DELETE',x.name,{sha:x.sha});continue}
  if(!have.has(d.id)){if(names.every(n=>sha.has(n))){const cards=[];for(const n of names)cards.push(...JSON.parse(await raw(n)));await put('cards',{id:d.id,cards});changed=true}}
  else if(c.token){const{cards}=await get('cards',d.id);for(const[i,n]of names.entries())if(!sha.has(n)){status(`Uploading ${d.name} (${i+1}/${names.length})...`);await write(c,'PUT',n,{content:await b64(JSON.stringify(cards.filter(x=>x.p==i)))})}}
 }
 const out=JSON.stringify({v:1,items:merged.sort((a,b)=>a.id<b.id?-1:1)},null,1);
 if(c.token&&merged.length&&out!==rtext){const j=await write(c,'PUT','anki.json',{content:await b64(out),...(rsha?{sha:rsha}:{})});rtext=out;rsha=j.content.sha}
 etag=pend?null:r.headers.get('ETag');return changed}
async function sync(){
 const c=cfg();if(!db||busy||Date.now()<pause)return;
 if(!c.owner||!c.repo)return status('Sync is not set up.');
 if(!navigator.onLine)return status('Offline. Changes sync later.');
 if(!c.token&&Date.now()-last<60000&&!pend)return;
 busy=true;last=Date.now();let changed=false;
 try{changed=await cycle(c);status(c.token?'Synced':'Read-only. Add a token to save from this device.')}
 catch(e){etag=null;rsha=undefined;pend=true;status(e.message);pause=Math.max(pause,Date.now()+(e.conflict?500:8000))}
 finally{busy=false;if(changed&&!session)location.hash?home():load();if(pend)setTimeout(sync,Math.max(400,pause-Date.now()))}}
$('#syncb').onclick=()=>{const c=cfg();$('#o').value=c.owner;$('#r').value=c.repo;$('#br').value=c.branch;$('#tk').value=c.token;$('#sdlg').showModal()};
$('#mktk').onclick=()=>{const q=new URLSearchParams({name:'Recall sync',description:'Lets Recall save decks and progress',contents:'write',expires_in:'366'}),o=$('#o').value.trim();if(o)q.set('target_name',o);
 window.open('https://github.com/settings/personal-access-tokens/new?'+q,'_blank','noopener')};
$('#close').onclick=()=>$('#sdlg').close();
$('#save').onclick=()=>{localStorage.setItem('ak-sync',JSON.stringify({owner:$('#o').value.trim(),repo:$('#r').value.trim(),branch:$('#br').value.trim(),token:$('#tk').value.trim()}));etag=null;rsha=undefined;rtext='';pause=0;$('#sdlg').close();kick()};

addEventListener('DOMContentLoaded',()=>open().then(()=>{home();setInterval(()=>{if(!session&&!location.hash&&document.activeElement.tagName!='INPUT')load()},60000);sync();setInterval(()=>{if(document.visibilityState=='visible')sync()},2500);
 addEventListener('online',kick);document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible')sync()})}));
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
