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
