/* deck page */
let find='';
const plain=h=>new DOMParser().parseFromString(h.replace(/<(br|hr|\/div|\/p)[^>]*>/g,' $&'),'text/html').body.textContent.trim();
/* imported cards plus your edits, additions and deletions (kept as small synced records) */
async function cardsOf(d){const c=await get('cards',d.id);if(!c)return null;
 const m=new Map(c.cards.map(x=>[x.i,x]));
 for(const r of(await all('recs')).filter(r=>r.k=='e'&&r.base==d.base))r.gone?m.delete(r.card):m.set(r.card,{...m.get(r.card),i:r.card,q:r.q,a:r.a});
 return[...m.values()]}
async function home(){
 session=null;const id=location.hash.slice(3),d=id&&await get('recs',id),on=!!d&&!d.del;
 $('#dash').hidden=on;$('#app').hidden=!on;if(!on){if(location.hash)history.replaceState(null,'',location.pathname);return load()}
 await load();const cards=await cardsOf(d);if(!cards)return $('#app').innerHTML='<p><button data-home>← Back</button> Cards are still downloading.</p>';
 if(d.n!=cards.length){await change({...d,n:cards.length});await load()}
 const t=T.find(x=>x.id==id),s=scoreOf(t,BK,AT),mine=AT.filter(a=>a.t==id),by={};mine.forEach(a=>(by[a.q]??=[]).push(a.ts));
 const today=mine.filter(a=>daysSince(a.ts)==0).length,fresh=cards.filter(c=>!by[c.i]).length,last=mine.length?Math.max(...mine.map(a=>a.ts)):0;
 $('#app').innerHTML=`<div class="bar"><button data-home>← Back</button><span class="sp"></span><input id="find" placeholder="Search cards" value="${esc(find)}"></div>
 <div class="hero${s.S>75?' lite':''}" style="background:${colourOf(s.S)}"><div class="today"><b>${today}</b>reviewed today</div><h2>${esc(d.name)}</h2>
 <p><button data-new="${id}">Learn new (${fresh})</button> <button data-study="${id}">Study</button></p><div>Last reviewed: ${s.label}${last?` (${new Date(last).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})})`:''}</div>
 <small>Score ${s.S} · Recency ${Math.round(s.R)} · Completion ${s.pct}% · ${s.covered} of ${cards.length} reviewed in 30 days</small></div>
 <section class="box2"><h3>Cards · ${cards.length}</h3><button class="wide pri" data-edit="">+ Add a card</button>
 <div id="list">${cards.map((c,i)=>{const h=by[c.i];return`<div class="row2"><b>${i+1}</b><div>${esc(plain(c.q))||'(image card)'}<br><small>${h?`${h.length} review${h.length>1?'s':''} · ${agoLabel(daysSince(Math.max(...h)))}`:'New'}</small></div><button data-edit="${c.i}">Edit</button><button data-cdel="${c.i}">×</button></div>`}).join('')}</div></section>
 <p>Section <select data-move="${id}">${secList().map(x=>`<option value="${x.id}"${x.id==t.s?' selected':''}>${esc(x.name)}</option>`).join('')}</select> <button data-del="${id}">Delete deck</button></p>`;
 filter()}
function filter(){const q=find.toLowerCase();document.querySelectorAll('.row2').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q))}
const curDeck=()=>get('recs',location.hash.slice(3));
async function editCard(card){
 const d=await curDeck(),c=(await cardsOf(d)).find(x=>x.i==card)||{q:'',a:''},g=$('#edlg');
 g.innerHTML=`<h3>${card?'Edit':'Add'} card</h3><textarea id="eq" rows="4" placeholder="Front">${esc(c.q)}</textarea><textarea id="ea" rows="4" placeholder="Back">${esc(c.a)}</textarea><button id="ex">Cancel</button> <button id="eok">Save</button>`;
 g.showModal();$('#ex').onclick=()=>g.close();
 $('#eok').onclick=async()=>{const q=$('#eq').value.trim(),a=$('#ea').value.trim();if(!q||!a)return;const i=card||RV.uid();
  await change({id:`e:${d.base}:${i}`,k:'e',base:d.base,card:i,q:await clean(q,async()=>''),a:await clean(a,async()=>'')});g.close();home()}}
document.body.insertAdjacentHTML('beforeend','<dialog id="edlg"></dialog>');
$('#app').addEventListener('input',e=>{if(e.target.id=='find'){find=e.target.value;filter()}});
$('#app').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset,id=location.hash.slice(3);
 if('new'in k)study(id,'new');else if('edit'in k)editCard(k.edit);
 else if('cdel'in k){if(b.textContent=='×'){b.textContent='Delete?';return}const d=await curDeck();await change({id:`e:${d.base}:${k.cdel}`,k:'e',base:d.base,card:k.cdel,gone:true});home()}});
/* dark mode: follows the device until you tap the button */
const theme=t=>{document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t};
let saved;try{saved=localStorage.getItem('ak-theme')}catch(e){}
theme(saved||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));
$('#themeb').onclick=()=>{const t=document.documentElement.dataset.theme=='dark'?'light':'dark';theme(t);try{localStorage.setItem('ak-theme',t)}catch(e){}};
