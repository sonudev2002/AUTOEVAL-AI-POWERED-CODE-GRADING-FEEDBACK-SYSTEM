'use strict';
const $=s=>document.querySelector(s), D=JSON.parse($('#initial').textContent), U=D.user, Q=D.problems, S=D.history;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cache={get(k,f=''){try{return JSON.parse(localStorage.getItem('ae.'+U.id+'.'+k)??'null')??f}catch{return f}},set(k,v){try{localStorage.setItem('ae.'+U.id+'.'+k,JSON.stringify(v));return true}catch{return false}}};
const paths={home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',problems:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',topics:'M2 6h8l2 2h10v12H2z',assignments:'M5 3h14v18H5zM8 9h8m-8 4h8m-8 4h5',history:'M3 12a9 9 0 1 0 3-7L3 8M3 3v5h5m4 0v5l4 2',analytics:'M4 20V10m8 10V4m8 16v-7',ranking:'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3q0 7 4 7m10-7h4q0 7-4 7m-5 3v6m-5 0h10',saved:'M6 3h12v18l-6-4-6 4z',notifications:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0',settings:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4'};
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+(paths[k]||paths.home)+'"/></svg>'}
const menu={home:'Dashboard',problems:'Problems',topics:'Repositories',assignments:'Assignments',history:'Submissions',analytics:'Analytics',ranking:'Leaderboard',saved:'Bookmarks',notifications:'Notifications',settings:'Settings'};
const body=document.body, main=$('#content'),views={}, pageId=()=>location.hash.slice(1).split('/')[0]||'home';
let cleanup=()=>{},timer;
function toast(msg){const t=$('#toast');t.hidden=false;t.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,3600)}
function theme(mode){cache.set('theme',mode);document.documentElement.dataset.theme=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode;$('#mode').title='Theme: '+mode}
theme(cache.get('theme','system'));
$('#mode').onclick=()=>theme(({system:'dark',dark:'light',light:'system'})[cache.get('theme','system')]);
$('#avatar').textContent=U.name.slice(0,1).toUpperCase();$('#avatar').href='/profile/'+U.id;
$('#classic').href='/'+U.role+'_dashboard?classic=1';
$('#bell').innerHTML=icon('notifications')+(D.messages.some(m=>m.status==='unread')?'<i></i>':'');
body.classList.toggle('compact',cache.get('compact',false));
$('#collapse').onclick=()=>{if(innerWidth<=800)body.classList.toggle('drawer');else cache.set('compact',body.classList.toggle('compact'))};
function search(){
 const term=$('#lookup').value.toLowerCase();
 const items=Object.entries(menu).concat(Q.map(q=>['solve/'+q.id,q.id+' · '+q.title]));
 $('#matches').innerHTML=items.filter(([,s])=>s.toLowerCase().includes(term)).slice(0,12).map(([k,s])=>'<a href="#'+k+'">'+esc(s)+'</a>').join('')||'No matches';
}
$('#find').onclick=()=>{$('#lookup').value='';search();$('#palette').showModal();$('#lookup').focus()};
$('#matches').onclick=()=>$('#palette').close();$('#lookup').oninput=search;
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#find').click()}if(e.key==='Escape'){body.classList.remove('drawer');$('#palette').close()}});
views.settings=()=>{main.innerHTML='<section class="card stack"><h1>Settings</h1><p>Appearance</p><div class="row">'+['system','light','dark'].map(t=>'<button data-mode="'+t+'">'+t+'</button>').join('')+'</div><a href="/profile/'+U.id+'">Edit profile</a><a href="/logout">Sign out</a></section>';main.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>theme(b.dataset.mode))};
views.notifications=()=>{main.innerHTML='<h1>Notifications</h1>'+D.messages.map(m=>'<article class="card"><small>'+esc(m.created_at)+'</small><p>'+esc(m.message)+'</p></article>').join('')||'';if(!D.messages.length)main.insertAdjacentHTML('beforeend','<p>No messages yet.</p>')};
function draw(){cleanup();cleanup=()=>{};const k=pageId();body.classList.remove('drawer','focus');$('#nav').innerHTML=Object.entries(menu).map(([id,v])=>'<a title="'+v+'" href="#'+id+'" '+(id===k?'class="active" aria-current="page"':'')+'>'+icon(id)+'<span>'+v+'</span></a>').join('');
 $('#crumb').textContent=menu[k]||'Code editor';main.innerHTML='';(views[k]||views.home||views.settings)(decodeURIComponent(location.hash.split('/')[1]||''));window.scrollTo(0,0)}
addEventListener('hashchange',draw);addEventListener('DOMContentLoaded',draw);
const passed=s=>s.total>0&&s.passed===s.total, solved=new Set(S.filter(passed).map(s=>s.id)), attempted=new Set(S.map(s=>s.id)), topics=[...new Set(Q.map(q=>q.topic))];
const pct=(x,y)=>y?Math.round(x*100/y)+'%':'—', day=d=>d.toISOString().slice(0,10), daysAgo=i=>day(new Date(Date.now()-86400000*i)), counts={};
S.forEach(s=>{const date=s.stamp.slice(0,10);counts[date]=(counts[date]||0)+1});
function streak(){let n=0,start=counts[daysAgo(0)]?0:1;while(counts[daysAgo(start+n)])n++;return n}
const title=q=>esc(q.title.replace(/^AYB100-\d+ \| /,'')),topic=t=>esc(t.replace(/^AYB100 - \d+ - /,'')),getQ=id=>Q.find(q=>q.id==id), link=q=>'<a href="#solve/'+q.id+'">'+title(q)+'</a>';
const activity=()=>'<div class="heat" aria-label="Last 105 days">'+Array.from({length:105},(_,i)=>{let d=daysAgo(104-i),n=counts[d]||0;return '<i title="'+d+' · '+n+' submissions" data-count="'+Math.min(n,3)+'"></i>'}).join('')+'</div>';
function stats(){return '<div class="stats">'+[['Problems solved',solved.size+' / '+Q.length,'problems'],['Acceptance',pct(S.filter(passed).length,S.length),'analytics'],['Day streak',streak(),'ranking'],['Submissions',S.length,'history']].map(([l,n,k])=>'<section class="card"><div class="spread"><small>'+l+'</small>'+icon(k)+'</div><h1>'+n+'</h1></section>').join('')+'</div>'}
function progress(t){let list=Q.filter(q=>q.topic===t),n=list.filter(q=>solved.has(q.id)).length;return '<a class="spread" href="#problems/'+encodeURIComponent(t)+'"><b>'+topic(t)+'</b><small>'+n+' / '+list.length+'</small></a><progress value="'+n+'" max="'+list.length+'"></progress>'}
function recent(){return S.slice(0,5).map(s=>'<div class="spread">'+(getQ(s.id)?link(getQ(s.id)):'Archived')+'<small>'+esc(s.lang)+' · '+(passed(s)?'Accepted':'Attempted')+'</small></div>').join('')||'<p class="sub">Your first submission will appear here.</p>'}
views.home=()=>{
 let q=getQ(cache.get('last'))||Q.find(q=>!solved.has(q.id))||Q[0],goal=cache.get('goal',3);
 main.innerHTML='<div class="spread"><h1>Welcome, '+esc(U.name.split(' ')[0])+'</h1><a href="#settings" class="tag">Daily goal · '+(counts[daysAgo(0)]||0)+' / '+goal+'</a></div>'+stats()+
 '<section class="hero stack"><small>'+(cache.get('last')?'CONTINUE LEARNING':'START PRACTICING')+'</small>'+(q?'<h1>'+title(q)+'</h1><div>'+topic(q.topic)+' &nbsp; / &nbsp; '+esc(q.level)+'</div><div><a class="btn" href="#solve/'+q.id+'">Open problem →</a></div>':'<h2>No published problems yet</h2>')+'</section>'+
 '<div class="split"><section class="card stack"><div class="spread"><h2>Topic progress</h2><a href="#topics">All topics →</a></div>'+topics.slice(0,4).map(t=>'<div>'+progress(t)+'</div>').join('')+'</section><div class="stack"><section class="card stack"><h2>Activity <small>Last 15 weeks</small></h2>'+activity()+'</section><section class="card stack"><div class="spread"><h2>Recent submissions</h2><a href="#history">View all</a></div>'+recent()+'</section></div></div>'
};
const baseSettings=views.settings;views.settings=()=>{baseSettings();main.insertAdjacentHTML('beforeend','<label>Daily submission goal <input id="goal" type="number" min="1" max="100" value="'+Number(cache.get('goal',3))+'"></label>');$('#goal').onchange=e=>{if(e.target.checkValidity()&&e.target.value)cache.set('goal',+e.target.value)}};
views.ranking=()=>main.innerHTML='<h1>Leaderboard</h1><section class="card stack">'+(D.ranking.map((r,i)=>'<div class="spread"><b>'+(i+1)+' · '+esc(r.name)+'</b>'+r.solved+' solved</div>').join('')||'No accepted submissions yet.')+'</section>';
let saved=new Set(cache.get('saved',[]));
function badge(q){return '<span class="tag" data-level="'+esc(q.level)+'">'+esc(q.level)+'</span>'}
function options(list){return list.map(v=>'<option>'+esc(v)+'</option>').join('')}
function bank(t){
 main.innerHTML='<div class="spread"><h1>'+menu[pageId()]+'</h1><button id="random" class="primary">Shuffle a problem ↗</button></div>'+
 '<section class="card stack"><div class="row"><input type="search" id="query" aria-label="Search problems" placeholder="Search title or ID"><select id="topic" aria-label="Topic"><option value="">All topics</option>'+options(topics)+'</select><select id="level" aria-label="Difficulty"><option value="">Difficulty</option>'+options([...new Set(Q.map(q=>q.level))])+'</select><select id="status" aria-label="Status"><option value="">Status</option>'+options(['Solved','Attempted','Unsolved','Bookmarked'])+'</select><select id="marks" aria-label="Marks"><option value="">Marks</option>'+options([...new Set(Q.map(q=>q.marks))])+'</select><button id="clear" class="quiet">Reset</button></div><small id="count"></small><div class="table"><table><thead><tr><th>Status</th><th>ID</th><th>Problem</th><th>Topic</th><th>Difficulty</th><th>Marks</th><th>Due</th><th>Save</th></tr></thead><tbody></tbody></table></div></section>';
 $('#topic').value=t||'';
 let list=[];
 function refresh(){
  const term=$('#query').value.trim().toLowerCase(),s=$('#status').value;
  list=Q.filter(q=>(pageId()!=='saved'||saved.has(q.id))&&(!s||(s==='Solved'?solved.has(q.id):s==='Attempted'?attempted.has(q.id)&&!solved.has(q.id):s==='Unsolved'?!solved.has(q.id):saved.has(q.id)))&&[q.title,q.id].join(' ').toLowerCase().includes(term)&&['topic','level','marks'].every(k=>!$('#'+k).value||$('#'+k).value==q[k]));
  $('#random').disabled=!list.length;$('#count').textContent=list.length?list.length+' of '+Q.length+' problems':'No matching problems. Try different filters or bookmark a problem.';
  $('tbody').innerHTML=list.map(q=>'<tr><td>'+(solved.has(q.id)?'<b class="ok">Solved</b>':attempted.has(q.id)?'Attempted':'Open')+'</td><td>'+q.id+'</td><td>'+link(q)+'</td><td>'+topic(q.topic)+'</td><td>'+badge(q)+'</td><td>'+q.marks+'</td><td>'+esc(q.due.slice(0,10))+'</td><td><button class="quiet" data-save="'+q.id+'" aria-label="Bookmark '+title(q)+'" aria-pressed="'+saved.has(q.id)+'">'+(saved.has(q.id)?'★':'☆')+'</button></td></tr>').join('')
 }
 $('tbody').onclick=e=>{let id=+e.target.dataset.save;if(id){if(saved.has(id))saved.delete(id);else saved.add(id);if(!cache.set('saved',[...saved]))toast('Bookmarks unavailable in this browser');refresh()}};
 main.querySelectorAll('input,select').forEach(x=>x.oninput=refresh);
 $('#random').onclick=()=>location.hash='solve/'+list[Math.floor(Math.random()*list.length)].id;
 $('#clear').onclick=()=>bank('');refresh()
}
views.problems=views.saved=views.assignments=bank;
views.topics=()=>{
 main.innerHTML='<h1>Repositories</h1><div class="grid">'+topics.map(t=>{
 const list=Q.filter(q=>q.topic===t),next=list.find(q=>!solved.has(q.id))||list[0];
 return '<section class="card stack"><div class="row">'+icon('topics')+'<small>'+list.length+' problems</small></div><div>'+progress(t)+'</div><div class="row">'+[...new Set(list.map(q=>q.level))].map(l=>badge({level:l})).join('')+'</div><a class="btn" href="#solve/'+next.id+'">Continue →</a></section>'
 }).join('')+'</div>'+(topics.length?'':'<p>No repositories with published problems yet.</p>')
};
function samples(q){return q.examples.map((x,i)=>'<section><h3>Example '+(i+1)+'</h3><small>Input</small><pre>'+esc(x.i)+'</pre><small>Output</small><pre>'+esc(x.o)+'</pre><p>'+esc(x.note)+'</p></section>').join('')||'No public examples.'}
function describe(q){
 const text=esc(q.description).replace(/\b(Input|Output|Constraints):/gi,'<h3>$1</h3>');
 const panels={'Description':'<div class="prose">'+text+'</div>'+samples(q),'Examples':samples(q),'Hints':'<details><summary>Reveal hint</summary><p>'+esc(q.hint||'No hint published.')+'</p></details>',
 'Submissions':S.filter(s=>s.id===q.id).map(s=>'<a href="/code_submission_report?submission_id='+s.sid+'">'+esc(s.stamp)+' · '+esc(s.lang)+'</a>').join('')||'No attempts yet.',
 'Editorial':solved.has(q.id)?esc(S.find(s=>s.id===q.id&&passed(s)).feedback||'No editorial published.'):'Unlock a review by passing all tests.'};
 $('#reading').innerHTML='<div class="row">'+badge(q)+'<small>'+topic(q.topic)+' · '+q.marks+' marks</small></div><h2>'+title(q)+'</h2><small>Due '+esc(q.due)+'</small><div id="tabs" class="row">'+Object.keys(panels).map(k=>'<button class="quiet">'+k+'</button>').join('')+'</div><div id="detail" class="stack"></div><a href="/code_editor/'+q.id+'?classic=1">Open classic editor ↗</a>';
 $('#tabs').onclick=e=>{if(e.target.tagName==='BUTTON'){for(const x of $('#tabs').children)x.classList.toggle('active',x===e.target);$('#detail').innerHTML=panels[e.target.textContent]}};
 $('#tabs button').click()
}
function editor(q){}
views.solve=id=>{
 const q=getQ(id),i=Q.indexOf(q);if(!q){main.textContent='Problem unavailable.';return}
 cache.set('last',q.id);
 main.innerHTML='<div class="spread"><a href="#problems">← All problems</a><div class="row">'+(i?'<a href="#solve/'+Q[i-1].id+'">← Previous</a>':'')+(i<Q.length-1?'<a href="#solve/'+Q[i+1].id+'">Next →</a>':'')+'</div></div><div id="studio"><article class="card stack" id="reading"></article><div id="divider" role="separator" tabindex="0" aria-label="Resize panels"></div><section id="coding" class="card stack"></section></div>';
 describe(q);editor(q)
};
