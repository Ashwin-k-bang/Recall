/* deck page: question list, viewer, tags, timed flashcard practice */
let find='',view=null,filt='',wfilt='';
const plain=h=>new DOMParser().parseFromString(h.replace(/<(br|hr|\/div|\/p)[^>]*>/g,' $&'),'text/html').body.textContent.trim();
async function cardsOf(d){const c=await get('cards',d.id);if(!c)return null;
 const m=new Map(c.cards.map(x=>[x.i,x]));
 for(const r of(await all('recs')).filter(r=>r.k=='e'&&r.base==d.base))r.gone?m.delete(r.card):m.set(r.card,{...m.get(r.card),i:r.card,q:r.q,a:r.a});
 return[...m.values()]}
/* tags: one synced list (order = outermost line first) plus one record per tagged card */
const DEF=[{id:'time',name:'Time Consuming',col:'#F97316'},{id:'doubt',name:'Doubt/CNS',col:'#E5484D'},{id:'important',name:'Important',col:'#F59E0B'},{id:'mastered',name:'Mastered',col:'#16A34A'}];
const tagList=async()=>(await get('recs','tags'))?.list||DEF;
const tagMap=async base=>new Map((await all('recs')).filter(r=>r.k=='g'&&r.base==base).map(r=>[r.card,r.tg]));
const setTags=(base,card,tg)=>change({id:`g:${base}:${card}`,k:'g',base,card,tg});
const lines=(T,tg)=>{const c=T.filter(t=>tg.includes(t.id)).map(t=>t.col);return c.length?` style="border:2px solid ${c[0]};box-shadow:${c.slice(1).map((x,i)=>`inset 0 0 0 ${2*(i+1)}px ${x}`).join(',')||'none'};padding:${10+2*c.length}px"`:''};
const chips=(T,tg)=>`<div class="tags">${T.map(t=>`<button data-tag="${t.id}" aria-pressed="${tg.includes(t.id)}" style="--t:${t.col}">${esc(t.name)}</button>`).join('')}<button data-tags>Edit flags</button></div>`;
async function home(){
 if(view&&view.deck==location.hash.slice(3)&&ED&&ED.c.i==view.card&&$('#edpage'))return; /* never redraw over unsaved typing */
 session=null;const id=location.hash.slice(3),d=id&&await get('recs',id),on=!!d&&!d.del;
 $('#dash').hidden=on;$('#app').hidden=!on;if(!on){view=null;if(location.hash)history.replaceState(null,'',location.pathname);return load()}
 await load();const cards=await cardsOf(d);if(!cards)return $('#app').innerHTML='<p><button data-home>Back</button> Cards are still downloading.</p>';
 if(d.n!=cards.length){await change({...d,n:cards.length});await load()}
 const T_=await tagList(),G=await tagMap(d.base),of=c=>G.get(c.i)||[];
 if(view&&view.deck==id)return editorPage(d,cards);
 view=null;ED=null;
 const W=await wordMap(d.base),every=[...new Set(cards.flatMap(c=>wordsOf(W,c)))].sort();
 if(!every.includes(wfilt))wfilt='';
 const t=T.find(x=>x.id==id),s=scoreOf(t,BK,AT),mine=AT.filter(a=>a.t==id),by={};mine.forEach(a=>(by[a.q]??=[]).push(a.ts));
 const today=mine.filter(a=>daysSince(a.ts)==0).length,st=await schedules(d.base),due=cards.filter(c=>isDue(st,c.i)).length,fresh=cards.filter(c=>!by[c.i]).length;
 if(!T_.some(x=>x.id==filt))filt='';
 $('#app').innerHTML=`<div class="bar"><button data-home>Back</button><span class="sp"></span><input id="find" placeholder="Search cards" value="${esc(find)}"></div>
 <div class="hero${s.S>75?' lite':''}" style="background:${colourOf(s.S)}"><div class="today"><b>${today}</b>reviewed today</div><h2>${esc(d.name)}</h2><button data-ren>Rename</button>
 <p><button data-new="${id}">Learn new (${fresh})</button> <button data-study="${id}">Study due (${due})</button>${paused[id]?` <button data-resume>Resume study (${paused[id].queue.length} left)</button>`:''}</p><div>Last reviewed: ${s.label}</div>
 <small>Score ${s.S}, completion ${s.pct}%, ${s.covered} of ${cards.length} reviewed in 30 days</small></div>
 <section class="box2"><h3>Cards (${cards.length})</h3><div class="tags"><button data-filt="" aria-pressed="${!filt}">All</button>${T_.map(x=>`<button data-filt="${x.id}" aria-pressed="${filt==x.id}" style="--t:${x.col}">${esc(x.name)} ${cards.filter(c=>of(c).includes(x.id)).length}</button>`).join('')}<button data-tags>Edit flags</button></div>
 ${every.length?`<label class="wsel">Tag <select id="wf"><option value="">All tags</option>${every.map(w=>`<option value="${esc(w)}"${w==wfilt?' selected':''}>${esc(w)} (${cards.filter(c=>under(wordsOf(W,c),w)).length})</option>`).join('')}</select></label>`:''}
 ${filt||wfilt?'<button class="wide" data-tagged>Practice these</button>':''}<button class="wide pri" data-edit="">Add a card</button>
 <div id="list">${cards.map((c,i)=>{if(filt&&!of(c).includes(filt)||wfilt&&!under(wordsOf(W,c),wfilt))return'';const h=by[c.i];return`<div class="row2" data-open="${c.i}"${lines(T_,of(c))}><b>${i+1}</b><div>${esc(plain(c.q))||'(image card)'}<br><small>${h?`${h.length} review${h.length>1?'s':''}, ${agoLabel(daysSince(Math.max(...h)))}`:'New'}</small>${wordHtml(wordsOf(W,c))}</div><button data-solve="${c.i}">Practice</button><button data-cdel="${c.i}">×</button></div>`}).join('')}</div></section>
 <p>Section <select data-move="${id}">${secList().map(x=>`<option value="${x.id}"${x.id==t.s?' selected':''}>${esc(x.name)}</option>`).join('')}</select> <button data-del="${id}">Delete deck</button></p>`;
 filter()}
function filter(){const q=find.toLowerCase();document.querySelectorAll('.row2').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q))}
const curDeck=()=>get('recs',location.hash.slice(3));

/* eye button: jump to this card in the list without recording; the session waits to be resumed */
const paused={};
async function peek(){
 const id=location.hash.slice(3);let card;
 if(session?.solve){card=SV.c.i;await savePad();SV=null}
 else{if(!session?.queue.length||session.busy)return;card=session.queue[0].i;Object.assign(session,{flip:false,shown:null});paused[id]=session}
 session=null;view=null;find=filt=wfilt='';await home();
 const row=[...document.querySelectorAll('.row2')].find(x=>x.dataset.open==card);
 if(row){row.classList.add('hit');row.scrollIntoView({block:'center'})}}
async function resume(id){
 const ss=paused[id];if(!ss)return;delete paused[id];
 const m=new Map((await cardsOf(ss.deck)).map(c=>[c.i,c]));
 ss.queue=ss.queue.filter(c=>m.has(c.i)).map(c=>m.get(c.i));ss.shown=null;session=ss;show();scrollTo(0,0)}

/* Anki display order: due learning cards, then random new cards mixed with reviews sorted by due date */
async function study(id,which,only){
 delete paused[id];
 const deck=await get('recs',id),list=await cardsOf(deck);if(!list)return status('Cards are still downloading.');
 const st=await schedules(deck.base);
 const pool=list.filter(c=>only?only.includes(c.i):which?!st.has(c.i):isDue(st,c.i)).map(c=>({c,r:Math.random(),s:st.get(c.i)}));
 /* a step left over from an earlier day is shuffled in, not replayed in the order it was first studied */
 const live=x=>x.s?.step!=null&&day(x.s.due)>=day(Date.now()),stale=pool.filter(x=>x.s?.step!=null&&!live(x)).sort((a,b)=>a.r-b.r);
 const learning=pool.filter(live),fresh=pool.filter(x=>!x.s).sort((a,b)=>a.r-b.r);
 const reviews=pool.filter(x=>x.s&&x.s.step==null).sort((a,b)=>day(a.s.due)-day(b.s.due)||a.r-b.r);
 const mixed=[fresh,reviews,stale].flatMap(l=>l.map((x,i)=>({c:x.c,at:(i+1)/(l.length+1)}))).sort((a,b)=>a.at-b.at);
 session={deck,queue:[...learning,...mixed].map(x=>x.c),due:new Map(learning.map(x=>[x.c.i,x.s.due])),done:0,flip:false,past:[],start:0,ms:0};
 arrange(session);show()}
/* leeches are only tagged */
async function leech(base,c,was,now){
 if(!(now.lapses>(was?.lapses||0)&&now.lapses>=LEECH&&(now.lapses-LEECH)%(LEECH/2)==0))return;
 const w=wordsOf(await wordMap(base),c);if(!w.includes('leech'))await setWords(base,c.i,[...w,'leech'])}
const fmt=ms=>{const s=Math.floor(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
setInterval(()=>{const e=$('#clock');if(e&&session&&!session.solve)e.textContent=fmt(Date.now()-session.start)},500);
async function show(){
 const ss=session,c=ss.queue[0],T_=await tagList(),tg=c?(await tagMap(ss.deck.base)).get(c.i)||[]:[],ww=c?wordsOf(await wordMap(ss.deck.base),c):[],st=await schedules(ss.deck.base);if(session!==ss)return;
 if(c&&!ss.flip&&ss.shown!==c){ss.shown=c;ss.start=Date.now();ss.ms=0}
 $('#app').innerHTML=`<div class="bar"><button data-home>Back</button><button data-undo${ss.flip||ss.past.length?'':' disabled'}>Undo</button><span class="sp"></span>${c?`<button data-eye aria-label="Show in question list" title="Show in question list">👁</button><b id="clock">${fmt(Date.now()-ss.start)}</b>`:''}</div><p>${esc(ss.deck.name)}: ${ss.queue.length} left, ${ss.done} done</p>`+(c?
 `<div class="card"${lines(T_,tg)}>${ss.flip?c.a:c.q}</div>${ss.flip?`<div class="rate">${BTNS.map(i=>`<button data-g="${i}" style="background:${HUE[i]}">${rateText(st.get(c.i),i)}</button>`).join('')}</div><p><button class="wide" data-cns>CNS: could not solve</button></p>`:'<button class="wide" data-flip>Show answer</button>'}${chips(T_,tg)}${wordHtml(ww)}`
 :'<div class="card"><h2>Session complete</h2>No cards left in this session.</div>')}
/* auto tags: CNS adds Doubt; over 35 s adds Time Consuming; Easy under 20 s adds Mastered and clears Time Consuming */
async function rate(g,cns){
 const ss=session;if(!ss?.flip||ss.busy)return;ss.busy=true;
 ss.ms=Date.now()-ss.start;
 const c=ss.queue[0],base=ss.deck.base,old=(await tagMap(base)).get(c.i)||[],have=(await tagList()).map(t=>t.id);
 const add=cns?'doubt':ss.ms>35000?'time':(!g&&ss.ms<20000)?'mastered':'';
 let tg=old;if(add&&have.includes(add)&&!old.includes(add))tg=[...old,add];if(add=='mastered')tg=tg.filter(t=>t!='time');
 const rec={id:'a:'+RV.uid(),k:'a',base,card:c.i,g,ms:Math.min(ss.ms,60000),ts:Date.now()};
 const was=(await schedules(base)).get(c.i),now=step(was,g,rec.ts);
 ss.past.push({due:new Map(ss.due),queue:[...ss.queue],done:ss.done,rec,old,card:c.i});
 /* cards still on a learning step stay in the session */
 ss.queue.shift();ss.due.delete(c.i);if(now.step!=null){ss.due.set(c.i,now.due);ss.queue.push(c)}else ss.done++;
 arrange(ss);await leech(base,c,was,now);
 Object.assign(ss,{flip:false,shown:null});if(tg!==old)await setTags(base,c.i,tg);await change(rec);ss.busy=false;show()}
/* like Anki: first take back the answer on screen, then earlier ratings */
async function undo(){
 const ss=session;if(!ss||ss.busy)return;
 if(ss.solve)return undoAttempt();
 if(ss.flip){ss.flip=false;return show()}
 const p=ss.past.pop();if(!p)return;ss.busy=true;const base=ss.deck.base;
 Object.assign(ss,{queue:p.queue,due:p.due,done:p.done,shown:null});await setTags(base,p.card,p.old);await change({...p.rec,del:true});ss.busy=false;show()}
/* single-card practice: erase the attempt just recorded, keeping flags you set by hand */
async function undoAttempt(){
 const sv=SV;if(!sv?.rec||sv.busy||!$('#sb')?.disabled)return;sv.busy=true;
 const base=sv.deck.base,card=sv.c.i,now=(await tagMap(base)).get(card)||[];
 const tg=[...now.filter(t=>!sv.tg.includes(t)||sv.old.includes(t)),...sv.old.filter(t=>!sv.tg.includes(t)&&!now.includes(t))];
 if(tg.join()!=now.join())await setTags(base,card,tg);
 await change({...sv.rec,del:true});await savePad();
 if(SV===sv)solve(sv.id,card)}

const dlg=html=>{const g=$('#edlg');g.innerHTML=html;if(!g.open)g.showModal();return g};
async function editTags(){
 let list=(await tagList()).map(t=>({...t}));
 const read=()=>$('#edlg').querySelectorAll('.tr').forEach((r,i)=>{list[i].name=r.children[0].value.trim()||list[i].name;list[i].col=r.children[1].value});
 const draw=()=>{const g=dlg(`<h3>Flags</h3>${list.map((t,i)=>`<div class="tr"><input value="${esc(t.name)}" maxlength="30" aria-label="Flag name"><input type="color" value="${t.col}" aria-label="Flag colour"><button data-x="${i}" aria-label="Delete flag">×</button></div>`).join('')}<p><button id="tadd">New flag</button></p><button id="ex">Cancel</button> <button id="eok">Save flags</button>`);
  g.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{read();list.splice(+b.dataset.x,1);draw()});
  $('#tadd').onclick=()=>{read();list.push({id:RV.uid(),name:'New flag',col:'#8B5CF6'});draw()};
  $('#ex').onclick=()=>g.close();
  $('#eok').onclick=async()=>{read();await change({id:'tags',k:'tags',list});g.close();session?show():home()}};
 draw()}
async function renameDeck(){
 const d=await curDeck(),g=dlg(`<h3>Rename topic</h3><input id="rn" maxlength="120" value="${esc(d.name)}" aria-label="Topic name"> <p><button id="ex">Cancel</button> <button id="eok">Save name</button></p>`);
 $('#ex').onclick=()=>g.close();
 $('#eok').onclick=async()=>{const name=$('#rn').value.trim();if(!name)return;await change({...d,name,orig:d.orig||d.name});g.close();home()}}

/* Anki-style tags: free words, nested with ::. A record overrides the tags that came with the import */
const tagWords=s=>[...new Map(String(s).split(/[\s,]+/).map(t=>t.replace(/^(::)+|(::)+$/g,'')).filter(Boolean).map(t=>[t.toLowerCase(),t])).values()];
const wordMap=async base=>new Map((await all('recs')).filter(r=>r.k=='n'&&r.base==base).map(r=>[r.card,r.w]));
const wordsOf=(W,c)=>W.get(c.i)||c.t||[];
const under=(list,t)=>{const x=t.toLowerCase();return list.some(w=>w.toLowerCase()==x||w.toLowerCase().startsWith(x+'::'))};
const setWords=(base,card,w)=>change({id:`n:${base}:${card}`,k:'n',base,card,w});
const wordHtml=w=>w.length?`<span class="ws">${w.map(t=>`<i>${esc(t)}</i>`).join('')}</span>`:'';

/* text colour and highlight, applied to the selected text */
const swatch=(cmd,v,name,css,label)=>`<button type="button" data-cmd="${cmd}" data-v="${v}" aria-label="${name}" title="${name}" style="${css}">${label}</button>`;
const TOOLS=`<div class="fmt" role="toolbar" aria-label="Text formatting">${swatch('bold','','Bold','font-weight:800','B')}${swatch('italic','','Italic','font-style:italic','I')}${swatch('underline','','Underline','text-decoration:underline','U')}
<span>Text</span>${[['#E5484D','Red'],['#2563EB','Blue'],['#16803C','Green'],['#C2610C','Orange'],['#8B5CF6','Purple']].map(([c,n])=>swatch('foreColor',c,n+' text',`color:${c};font-weight:800`,'A')).join('')}
<span>Highlight</span>${[['#FFF3A3','Yellow'],['#B9F6CA','Green'],['#BBDEFB','Blue'],['#F8BBD0','Pink']].map(([c,n])=>swatch('hiliteColor',c,n+' highlight',`background:${c}`,'')).join('')}
${swatch('clear','','Clear formatting','','Clear')}</div>`;
function format(cmd,v){
 const s=getSelection(),n=s.rangeCount?s.getRangeAt(0).commonAncestorContainer:null;
 if(!(n?.nodeType==1?n:n?.parentElement)?.closest('.rich'))return $('#ederr').textContent='Select some text in Front or Back first.';
 $('#ederr').textContent='';
 document.execCommand('styleWithCSS',false,cmd=='foreColor'||cmd=='hiliteColor'||cmd=='clear');
 if(cmd=='clear'){document.execCommand('removeFormat');document.execCommand('hiliteColor',false,'transparent')}
 else document.execCommand(cmd,false,v)}

/* the same colour and highlight choices float beside any selected text while editing */
document.body.insertAdjacentHTML('beforeend',TOOLS.replace('class="fmt"','class="fmt" id="float" hidden'));
function placeFloat(){
 const f=$('#float'),s=getSelection(),el=x=>x&&(x.nodeType==1?x:x.parentElement)?.closest('.rich');
 if(!s.rangeCount||s.isCollapsed||!el(s.anchorNode)||el(s.anchorNode)!=el(s.focusNode))return f.hidden=true;
 const r=s.getRangeAt(0).getBoundingClientRect();f.hidden=false;
 const w=f.offsetWidth,h=f.offsetHeight;let y=r.bottom+10;if(y+h>innerHeight)y=Math.max(8,r.top-h-10);
 f.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,document.documentElement.clientWidth-w-8))+'px';f.style.top=y+'px'}
document.addEventListener('selectionchange',placeFloat);addEventListener('scroll',placeFloat,true);addEventListener('resize',placeFloat);
addEventListener('hashchange',()=>$('#float').hidden=true);
for(const v of['pointerdown','mousedown'])$('#float').addEventListener(v,e=>e.preventDefault());
$('#float').addEventListener('click',e=>{const b=e.target.closest('[data-cmd]');if(b)format(b.dataset.cmd,b.dataset.v)});

/* full-page card editor */
let ED=null,listY=0;
async function editorPage(d,cards){
 const i=cards.findIndex(c=>c.i==view.card),c=cards[i]||{q:'',a:'',i:''},F=await tagList(),W=await wordMap(d.base);
 const flags=c.i?(await tagMap(d.base)).get(c.i)||[]:[],words=c.i?wordsOf(W,c):[],every=[...new Set(cards.flatMap(x=>wordsOf(W,x)))].sort();
 $('#app').innerHTML=`<div id="edpage"><div class="bar"><button data-ed="back">Back</button><span class="sp"></span>${c.i?'<button data-ed="solve">Practice</button>':''}<button class="pri" data-ed="save">Save</button></div>
 <p>${c.i?`Question ${i+1} of ${cards.length}`:'New card'}</p>
 <div class="lr"><b>Front</b><label class="pick">Add picture<input type="file" accept="image/*" data-pic="eq" hidden></label></div>${TOOLS}<div class="rich" id="eq" contenteditable="true" aria-label="Front"></div>
 <div class="lr"><b>Back</b><label class="pick">Add picture<input type="file" accept="image/*" data-pic="ea" hidden></label></div>${TOOLS}<div class="rich" id="ea" contenteditable="true" aria-label="Back"></div>
 <p id="ederr" role="alert"></p>
 <b>Tags</b><div id="wchips" class="tags"></div>
 <input id="winp" list="wall" placeholder="Type a tag, then press space or Enter" autocapitalize="off" autocomplete="off" aria-label="New tag"><datalist id="wall">${every.map(t=>`<option value="${esc(t)}">`).join('')}</datalist>
 <p class="hint">Use :: for sub-tags, for example history::plans</p>
 <b>Flags</b><div class="tags" id="eflags">${F.map(t=>`<button data-fl="${t.id}" aria-pressed="${flags.includes(t.id)}" style="--t:${t.col}">${esc(t.name)}</button>`).join('')}</div>
 ${c.i?`<div class="bar"><button data-go="${cards[i-1]?.i||''}" data-ed="step"${i?'':' disabled'}>Previous</button><span class="sp"></span><button data-go="${cards[i+1]?.i||''}" data-ed="step"${i<cards.length-1?'':' disabled'}>Next</button></div><button data-ed="del">Delete card</button>`:''}</div>`;
 $('#eq').innerHTML=c.q;$('#ea').innerHTML=c.a;
 ED={d,c,words:[...words],flags:[...flags],q0:$('#eq').innerHTML,a0:$('#ea').innerHTML,w0:words.join(' '),f0:flags.join()};
 drawWords()}
const drawWords=()=>$('#wchips').innerHTML=ED.words.map((t,i)=>`<button data-wx="${i}" aria-label="Remove tag ${esc(t)}">${esc(t)} ×</button>`).join('');
function takeWords(){const e=$('#winp');if(!e.value.trim())return;ED.words=tagWords([...ED.words,e.value].join(' '));e.value='';drawWords()}
const hasBody=el=>!!(el.textContent.trim()||el.querySelector('img'));
const dirty=()=>$('#eq').innerHTML!=ED.q0||$('#ea').innerHTML!=ED.a0||ED.words.join(' ')!=ED.w0||ED.flags.join()!=ED.f0;
async function saveCard(){
 takeWords();const{d,c}=ED;
 if(c.i&&!dirty())return c.i;
 if(!hasBody($('#eq'))||!hasBody($('#ea'))){$('#ederr').textContent='Fill in both Front and Back.';return null}
 const i=c.i||RV.uid(),val=(el,was,init)=>$(el).innerHTML==init?was:clean($(el).innerHTML,async()=>'');
 if(!c.i||$('#eq').innerHTML!=ED.q0||$('#ea').innerHTML!=ED.a0)await change({id:`e:${d.base}:${i}`,k:'e',base:d.base,card:i,q:await val('#eq',c.q,ED.q0),a:await val('#ea',c.a,ED.a0)});
 if(ED.words.join(' ')!=ED.w0)await setWords(d.base,i,ED.words);
 if(ED.flags.join()!=ED.f0)await setTags(d.base,i,ED.flags);
 Object.assign(ED,{c:{...c,i},q0:$('#eq').innerHTML,a0:$('#ea').innerHTML,w0:ED.words.join(' '),f0:ED.flags.join()});
 return i}
function openCard(card){listY=scrollY;view={deck:location.hash.slice(3),card};home().then(()=>scrollTo(0,0))}
const backToList=async()=>{view=null;ED=null;await home();scrollTo(0,listY)};
async function edAction(b){
 const a=b.dataset.ed,id=location.hash.slice(3);
 if(a=='del'){if(b.textContent!='Confirm delete'){b.textContent='Confirm delete';return}const{d,c}=ED;await change({id:`e:${d.base}:${c.i}`,k:'e',base:d.base,card:c.i,gone:true});return backToList()}
 const i=await saveCard();
 if(!i){if(a=='back'&&(!dirty()||confirm('Discard this unfinished card?')))backToList();return}
 if(a=='solve')solve(id,i);else if(a=='step'){view={deck:id,card:b.dataset.go};ED=null;await home();scrollTo(0,0)}else backToList()}
function addPic(file,box){
 const r=new FileReader();r.onload=async()=>{const src=await shrink(new Uint8Array(r.result),'x.'+(file.type.split('/')[1]||'png').replace('+xml',''));if(!src)return;const im=new Image();im.src=src;box.appendChild(im)};r.readAsArrayBuffer(file)}

/* handwriting is kept on this device only, so it never bloats the synced file */
let inkDb;
const ink=(mode,f)=>(inkDb??=new Promise((ok,no)=>{const r=indexedDB.open('recall-ink',1);r.onupgradeneeded=()=>r.result.createObjectStore('ink');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))
 .then(h=>new Promise((ok,no)=>{const t=h.transaction('ink',mode),q=f(t.objectStore('ink'));t.oncomplete=()=>ok(q.result);t.onerror=()=>no(t.error)}));

/* Revise-style practice of one card: stopwatch, writing pad, Record / CNS / Discard */
let SV=null,padOn=false;
const elapsed=()=>SV.acc+(SV.t0?Date.now()-SV.t0:0);
async function solve(id,card){
 const deck=await get('recs',id),list=await cardsOf(deck),i=list.findIndex(c=>c.i==card);if(i<0)return backToList();
 if(!session)listY=view?listY:scrollY;
 view=null;ED=null;session={queue:[],past:[],solve:true};
 SV={id,deck,list,i,c:list[i],acc:0,t0:0,rec:null,prev:(await schedules(deck.base)).get(card)};
 $('#app').innerHTML=`<div class="bar"><button data-s="back">Back</button><button data-undo disabled>Undo</button><span class="sp"></span><span>Question ${i+1} of ${list.length}</span></div>
 <div class="sw"><b id="sw">0:00</b><button data-eye aria-label="Show in question list" title="Show in question list">👁</button><button id="sb" class="pri" data-s="toggle">Show answer</button></div>
 <div class="card">${SV.c.q}</div><button data-s="pad">Writing pad</button>
 <div id="padbox" hidden><div class="bar"><button data-s="pen" aria-pressed="true">Pen</button><button data-s="era" aria-pressed="false">Eraser</button><button data-s="clr">Clear</button></div><canvas id="cv"></canvas></div>
 <div id="after"></div>
 <div class="bar"><button data-s="prev"${i?'':' disabled'}>Previous</button><span class="sp"></span><button data-s="next"${i<list.length-1?'':' disabled'}>Next</button></div>`;
 initPad();if(padOn)showPad();scrollTo(0,0);SV.t0=Date.now()}
const tick=()=>{const e=$('#sw');if(e&&SV)e.textContent=fmt(elapsed())};
setInterval(tick,250);
/* show the answer; the stopwatch keeps running until a rating is pressed */
function toggle(){
 if(SV.rec||SV.shown)return;SV.shown=true;$('#sb').hidden=true;
 $('#after').innerHTML=`<div class="card">${SV.c.a}</div><p>How was it?</p><div class="rate">${BTNS.map(i=>`<button data-s="rate" data-v="${i}" style="background:${HUE[i]}">${rateText(SV.prev,i)}</button>`).join('')}</div><p><button class="wide" data-s="cns">CNS: could not solve</button></p>`}
async function record(g,cns){
 const sv=SV,base=sv.deck.base,card=sv.c.i;if(sv.rec)return;
 sv.acc=elapsed();sv.t0=0;tick();
 sv.rec={id:'a:'+RV.uid(),k:'a',base,card,g,ms:Math.min(sv.acc,60000),ts:Date.now()};
 await leech(base,sv.c,sv.prev,step(sv.prev,g,sv.rec.ts));
 const old=(await tagMap(base)).get(card)||[],have=(await tagList()).map(t=>t.id);
 const add=cns?'doubt':sv.acc>35000?'time':!g&&sv.acc<20000?'mastered':'';
 let tg=add&&have.includes(add)&&!old.includes(add)?[...old,add]:old;if(add=='mastered')tg=tg.filter(t=>t!='time');
 if(tg.join()!=old.join())await setTags(base,card,tg);
 sv.old=old;sv.tg=tg;await change(sv.rec);if(sv!==SV)return;$('#sb').disabled=true;$('#sb').hidden=true;$('#app [data-undo]').disabled=false;after()}
async function after(){
 const sv=SV,base=sv.deck.base,F=await tagList(),tg=(await tagMap(base)).get(sv.c.i)||[],w=wordsOf(await wordMap(base),sv.c);
 const log=(await all('recs')).filter(r=>!r.del&&(r.k=='a'||r.k=='r')&&r.base==base&&r.card==sv.c.i).sort((a,b)=>b.ts-a.ts);
 if(sv!==SV)return;
 $('#after').innerHTML=`<div class="card">${sv.c.a}</div><p>How was it?</p><div class="rate">${BTNS.map(i=>`<button data-s="rate" data-v="${i}" aria-pressed="${sv.rec.g==i}" style="background:${HUE[i]}">${rateText(sv.prev,i)}</button>`).join('')}</div>
 <p><b>Flags</b></p><div class="tags">${F.map(t=>`<button data-s="flag" data-v="${t.id}" aria-pressed="${tg.includes(t.id)}" style="--t:${t.col}">${esc(t.name)}</button>`).join('')}</div>${wordHtml(w)}
 <section class="box2"><b>Attempt records (${log.length})</b>${log.map(r=>`<div class="pl"><span>${new Date(r.ts).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}, ${LABEL[r.g]}</span><b>${r.ms?fmt(r.ms):'-'}</b></div>`).join('')}</section>`}
async function svAction(b){
 const a=b.dataset.s,v=b.dataset.v;
 if(a=='toggle')return toggle();
 if(a=='pad'){padOn=!padOn;return showPad()}
 if(a=='pen'||a=='era'){erase=a=='era';document.querySelector('[data-s=pen]').setAttribute('aria-pressed',!erase);document.querySelector('[data-s=era]').setAttribute('aria-pressed',erase);return}
 if(a=='clr'){if(confirm('Clear the whole pad?')){const c=$('#cv');c.getContext('2d').clearRect(0,0,c.width,c.height);savePad()}return}
 if(a=='cns')return record(3,true);
 if(a=='rate'){if(!SV.rec)return record(+v);SV.rec={...SV.rec,g:+v};await change(SV.rec);return after()}
 if(a=='flag'){const base=SV.deck.base,card=SV.c.i,tg=(await tagMap(base)).get(card)||[];await setTags(base,card,tg.includes(v)?tg.filter(x=>x!=v):[...tg,v]);return after()}
 await savePad();
 if(a=='back'){SV=null;return backToList()}
 solve(SV.id,SV.list[SV.i+(a=='next'?1:-1)].i)}
let erase=false,padDirty=false;
function showPad(){$('#padbox').hidden=!padOn;const c=$('#cv');if(!padOn||c.dataset.ready)return;c.dataset.ready=1;
 c.width=c.clientWidth*1.5;c.height=c.clientHeight*1.5;const key=SV.deck.base+':'+SV.c.i;c.dataset.key=key;
 ink('readonly',s=>s.get(key)).then(u=>{if(!u)return;const im=new Image();im.onload=()=>c.getContext('2d').drawImage(im,0,0,c.width,c.width*im.height/im.width);im.src=u}).catch(()=>{})}
async function savePad(){const c=$('#cv');if(!c?.dataset.ready)return;await ink('readwrite',s=>s.put(c.toDataURL('image/png'),c.dataset.key)).catch(()=>status('Could not save handwriting.'))}
/* the Pencil or mouse writes; fingers scroll the page */
function initPad(){
 const c=$('#cv'),x=c.getContext('2d');let on=null,lx,ly,t;erase=false;
 const pt=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
 const line=(a,b,p,q,e)=>{x.lineCap='round';x.globalCompositeOperation=erase?'destination-out':'source-over';x.strokeStyle='#17302D';x.lineWidth=(erase?26:e.pointerType=='pen'&&e.pressure?1+e.pressure*4:2.4)*1.5;x.beginPath();x.moveTo(a,b);x.lineTo(p,q);x.stroke()};
 ['touchstart','touchmove'].forEach(v=>c.addEventListener(v,e=>{if(e.cancelable&&(on!==null||[...e.changedTouches].some(z=>z.touchType=='stylus')))e.preventDefault()},{passive:false}));
 c.onpointerdown=e=>{if(e.pointerType=='touch'||on!==null)return;e.preventDefault();clearTimeout(t);on=e.pointerId;try{c.setPointerCapture(on)}catch(_){}[lx,ly]=pt(e);line(lx,ly,lx+.1,ly,e)};
 c.onpointermove=e=>{if(e.pointerId!==on)return;const[p,q]=pt(e);line(lx,ly,p,q,e);lx=p;ly=q};
 c.onpointerup=c.onpointercancel=e=>{if(e.pointerId!==on)return;on=null;t=setTimeout(()=>{if(c.isConnected)savePad()},600)}}
addEventListener('keydown',e=>{if(e.code=='Space'&&!e.repeat&&session?.solve&&$('#sb')&&!$('#sb').disabled&&!document.querySelector('dialog[open]')&&e.target.tagName!='BUTTON'){e.preventDefault();toggle()}});

document.body.insertAdjacentHTML('beforeend','<dialog id="edlg"></dialog>');
document.head.insertAdjacentHTML('beforeend',`<style>.tags{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
#app .tags button,#edlg .tags button{font:inherit;cursor:pointer;background:var(--card);border-radius:10px;padding:8px 12px;border:2px solid var(--t,var(--line));color:var(--t,var(--ink))}
#app .tags button[aria-pressed=true],#edlg .tags button[aria-pressed=true]{background:var(--t,var(--acc));color:#fff}
#edlg button{font:inherit;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 14px}
#edlg{width:min(94vw,520px)}.tr{display:flex;gap:8px;margin:8px 0}#edlg .tr input[type=color]{width:52px;padding:2px;flex:none}.row2{cursor:pointer}#clock{font-variant-numeric:tabular-nums;font-size:20px}
.lr{display:flex;justify-content:space-between;align-items:center;margin:14px 0 6px}.pick{cursor:pointer;border:1px solid var(--line);background:var(--card);border-radius:10px;padding:6px 12px}
.rich{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;min-height:130px;overflow-wrap:anywhere}.rich:focus{outline:2px solid var(--acc)}.rich img{max-width:100%}
.fmt{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-bottom:6px}.fmt span{font-size:12px;color:var(--mute);margin-left:8px}
#app .fmt button{min-width:34px;height:34px;padding:0 8px;border-radius:8px}.rich span[style*="background-color"]{color:#111}
#float{position:fixed;z-index:30;margin:0;max-width:min(94vw,360px);padding:8px;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.3)}
#float button{font:inherit;cursor:pointer;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;min-width:34px;height:34px;padding:0 8px}
#winp{width:100%}.hint{font-size:13px;color:var(--mute);margin:6px 0 16px}#ederr{color:var(--rec)}
.ws{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.ws i{font-style:normal;font-size:12px;border:1px solid var(--line);border-radius:999px;padding:1px 9px;color:var(--mute)}
.wsel{display:block;margin:0 0 10px}#app .wsel select{max-width:100%}
.sw{display:flex;gap:12px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 14px}#sw{flex:1;font-size:34px;font-variant-numeric:tabular-nums}#app #sb{min-width:120px}
#cv{display:block;width:100%;height:340px;background:#fff;border:1px dashed var(--line);border-radius:10px;touch-action:pan-y;-webkit-user-select:none;user-select:none}
#app .bar button[aria-pressed=true]{background:var(--acc);color:var(--bg)}#app .rate button[aria-pressed=true]{box-shadow:inset 0 0 0 3px var(--ink)}
.pl{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--line);margin-top:6px}</style>`);
$('#app').addEventListener('input',e=>{if(e.target.id=='find'){find=e.target.value;filter()}else if(e.target.id=='winp'&&/[\s,]$/.test(e.target.value))takeWords()});
$('#app').addEventListener('keydown',e=>{if(e.target.id=='winp'&&e.key=='Enter'){e.preventDefault();takeWords()}});
$('#app').addEventListener('change',e=>{if(e.target.id=='wf'){wfilt=e.target.value;home()}else if(e.target.dataset.pic){const f=e.target.files[0];if(f)addPic(f,$('#'+e.target.dataset.pic));e.target.value=''}});
/* keep the text selected while a formatting button is pressed */
$('#app').addEventListener('mousedown',e=>{if(e.target.closest('[data-cmd]'))e.preventDefault()});
/* pasting: pictures are shrunk, everything else goes in as plain text */
$('#app').addEventListener('paste',e=>{const box=e.target.closest?.('.rich');if(!box)return;e.preventDefault();
 const f=[...e.clipboardData.items].find(i=>i.kind=='file'&&i.type.startsWith('image/'))?.getAsFile();
 if(f)addPic(f,box);else document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))});
$('#app').addEventListener('click',async e=>{
 const b=e.target.closest('button'),id=location.hash.slice(3);
 if(!b){const r=e.target.closest('[data-open]');if(r)openCard(r.dataset.open);return}
 const k=b.dataset;
 if('s'in k)svAction(b);else if('ed'in k)edAction(b);else if('solve'in k){listY=scrollY;solve(id,k.solve)}
 else if('eye'in k)peek();else if('resume'in k)resume(id);
 else if('cmd'in k)format(k.cmd,k.v);
 else if('wx'in k){ED.words.splice(+k.wx,1);drawWords()}
 else if('fl'in k){ED.flags=ED.flags.includes(k.fl)?ED.flags.filter(x=>x!=k.fl):[...ED.flags,k.fl];b.setAttribute('aria-pressed',ED.flags.includes(k.fl))}
 else if('new'in k)study(id,'new');else if('edit'in k)openCard(k.edit);else if('ren'in k)renameDeck();else if('tags'in k)editTags();
 else if('cns'in k)rate(3,true);
 else if('filt'in k){filt=k.filt;home()}
 else if('tagged'in k){const d=await curDeck(),G=await tagMap(d.base),W=await wordMap(d.base);study(id,'',(await cardsOf(d)).filter(c=>(!filt||(G.get(c.i)||[]).includes(filt))&&(!wfilt||under(wordsOf(W,c),wfilt))).map(c=>c.i))}
 else if('tag'in k){const d=await curDeck(),card=session?session.queue[0].i:view.card,tg=(await tagMap(d.base)).get(card)||[];
  await setTags(d.base,card,tg.includes(k.tag)?tg.filter(x=>x!=k.tag):[...tg,k.tag]);session?show():home()}
 else if('cdel'in k){if(b.textContent=='×'){b.textContent='Delete?';return}const d=await curDeck();await change({id:`e:${d.base}:${k.cdel}`,k:'e',base:d.base,card:k.cdel,gone:true});home()}});
/* dark mode: follows the device until you tap the button */
const theme=t=>{document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t};
let saved;try{saved=localStorage.getItem('ak-theme')}catch(e){}
theme(saved||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));
$('#themeb').onclick=()=>{const t=document.documentElement.dataset.theme=='dark'?'light':'dark';theme(t);try{localStorage.setItem('ak-theme',t)}catch(e){}};
