import { renderQR } from './qr.js';
import { firebaseConfig } from './firebase-config.js';
const app=document.querySelector('#app'),modeLabel=document.querySelector('#mode-label');
const params=new URLSearchParams(location.search), mode=params.get('mode')||'host', id=params.get('id');
const colors=['#245bd6','#0d987d','#d89a25','#a66ac7','#db6a68','#468ac2','#64748b','#956b4f'];
const demo=!firebaseConfig.apiKey||!firebaseConfig.databaseURL;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='ballotlive-v1-';
let uid,api,meta,ballots={},ownVote=null,chosen='',connected=true,submitting=false;
const url=(view,election)=>{const u=new URL(location.href);u.search='';u.hash='';if(view!=='host'||election)u.searchParams.set('mode',view);if(election)u.searchParams.set('id',election);return u.href};
const localGet=k=>{try{return JSON.parse(localStorage.getItem(key+k)||'null')}catch{return null}};
const localSet=(k,v)=>localStorage.setItem(key+k,JSON.stringify(v));
const random=()=>crypto.randomUUID().replaceAll('-','');
const notice=()=>demo?'<div class="notice"><strong>Local demo:</strong> votes sync only between tabs on this browser. Configure Firebase before sharing with students.</div>':'';
function fail(message){app.innerHTML='<section class="panel loading"><h2>Unable to continue</h2><p style="margin:12px 0">'+esc(message)+'</p><a class="button secondary" href="./">Return to host panel</a></section>'}
function getOptionCount(form){return form.querySelectorAll('.option-row').length}
function setup(){
  app.innerHTML=notice()+document.querySelector('#setup').innerHTML;
  const form=document.querySelector('#create'), list=document.querySelector('#options'),add=document.querySelector('#add');
  function refresh(){const rows=[...list.children];rows.forEach((row,i)=>{row.querySelector('input').placeholder='Option '+(i+1);row.querySelector('input').setAttribute('aria-label','Option '+(i+1));row.querySelector('button').disabled=rows.length<=2});add.disabled=rows.length>=8}
  function append(){if(getOptionCount(form)>=8)return;const row=document.createElement('div');row.className='option-row';row.innerHTML='<input required maxlength="80"><button class="secondary remove" type="button" aria-label="Remove option">×</button>';row.querySelector('button').onclick=()=>{row.remove();refresh()};list.append(row);refresh()}
  append();append();add.onclick=()=>{append();list.lastElementChild.querySelector('input').focus()};
  const last=localGet('last-election');
  if(last){const resume=document.createElement('a');resume.className='button secondary full';resume.href=url('host',last);resume.textContent='Resume last election';form.append(resume)}
  form.onsubmit=async e=>{e.preventDefault();const title=form.querySelector('#title').value.trim(),options=[...list.querySelectorAll('input')].map(x=>x.value.trim()),error=form.querySelector('#form-error'),btn=form.querySelector('[type=submit]');error.textContent='';
    if(!title||options.some(x=>!x)||new Set(options.map(s=>s.toLowerCase())).size!==options.length){error.textContent='Enter a title and distinct, non-empty options.';return}
    btn.disabled=true;btn.textContent='Creating…';
    try{const eid=random(),opts=Object.fromEntries(options.map((s,i)=>['c'+i,s]));await api.create(eid,{title,options:opts,owner:uid,open:true,show:form.querySelector('#show').checked});localSet('last-election',eid);location.href=url('host',eid)}catch(e){error.textContent='Could not create election. Check the connection and database rules.';btn.disabled=false;btn.textContent='Start election →'}
  }
}
const status=()=>!connected?'<span class="pill closed">Disconnected</span>':meta.open?'<span class="pill live">● Voting open</span>':'<span class="pill closed">Voting closed</span>';
function syncStatus(){document.querySelectorAll('[data-status]').forEach(x=>x.innerHTML=status())}
function dashboard(){
  if(!meta)return;
  if(meta.owner!==uid){fail('Open the host or presentation screen in the browser that created this election.');return}
  const present=mode==='present';app.classList.toggle('presentation',present);
  app.innerHTML=notice()+'<div class="topline"><span class="eyebrow" style="margin:0">'+(present?'PRESENTATION':'HOST PANEL')+'</span><div data-status>'+status()+'</div></div><section class="dashboard"><div class="panel result-panel"><h1>'+esc(meta.title)+'</h1><div id="result-area"></div></div><aside class="panel share"><h2>Scan to vote</h2><div id="qr" class="qr"></div><p>Open your phone camera to join.</p><div class="url" id="vote-url"></div><div class="link-row"><button class="secondary" id="copy">Copy link</button><a class="button secondary" href="'+esc(url('vote',id))+'" target="_blank" rel="noopener">Open ballot</a></div></aside></section><div class="toolbar" id="toolbar"></div><p class="message" role="alert" id="host-error"></p>';
  const voteURL=url('vote',id);document.querySelector('#vote-url').textContent=voteURL;
  const qr=document.querySelector('#qr');try{renderQR(qr,voteURL)}catch{qr.textContent='Use the voting link below.'}
  document.querySelector('#copy').onclick=async e=>{try{await navigator.clipboard.writeText(voteURL);e.target.textContent='Copied';setTimeout(()=>e.target.textContent='Copy link',1500)}catch{document.querySelector('#host-error').textContent='Copy the voting link shown above.'}};
  updateDashboard();
}
function updateDashboard(){
  const area=document.querySelector('#result-area'),toolbar=document.querySelector('#toolbar');if(!area||!meta)return;
  const counts=Object.fromEntries(Object.keys(meta.options).map(x=>[x,0]));for(const v of Object.values(ballots||{}))if(Object.hasOwn(counts,v))counts[v]++;
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  const show=meta.show;
  if(!show){area.innerHTML='<div class="hidden-results"><h2>Results hidden</h2><p>Votes are being collected.</p><p class="total"><strong>'+total+'</strong> '+(total===1?'vote':'votes')+' received</p></div>'}
  else{
    if(!area.querySelector('.results-head'))area.innerHTML='<div class="results-head"><p class="total"><strong id="total">0</strong> votes received</p><span class="subtle">Vote share</span></div><div id="bars">'+Object.entries(meta.options).map(([k,name],i)=>'<div class="bar-item"><div class="bar-label"><span>'+esc(name)+'</span><span id="label-'+k+'">0 · 0%</span></div><div class="track"><div id="bar-'+k+'" class="fill" style="--bar:'+colors[i]+';width:0%"></div></div></div>').join('')+'</div>';
    document.querySelector('#total').textContent=total;
    for(const [k,n] of Object.entries(counts)){const p=total?n/total*100:0;document.querySelector('#label-'+k).textContent=n+' · '+(Math.round(p*10)/10)+'%';document.querySelector('#bar-'+k).style.width=p+'%'}
  }
  syncStatus();
  if(mode==='present'){toolbar.innerHTML='<a class="button secondary" href="'+esc(url('host',id))+'">Host panel</a><button class="secondary" id="fs">Full screen</button>';document.querySelector('#fs').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})};return}
  toolbar.innerHTML='<a class="button primary" href="'+esc(url('present',id))+'" target="_blank" rel="noopener">Open presentation ↗</a><button class="secondary" id="visibility">'+(meta.show?'Hide results':'Show results')+'</button><button class="danger" id="toggle">'+(meta.open?'Close voting':'Reopen voting')+'</button><a class="button secondary" href="./">New election</a>';
  document.querySelector('#visibility').onclick=()=>change({show:!meta.show});
  document.querySelector('#toggle').onclick=()=>{if(meta.open&&!confirm('Close voting? Students will no longer be able to submit votes.'))return;change({open:!meta.open})};
}
async function change(values){try{await api.update(id,values)}catch{document.querySelector('#host-error').textContent='Could not update election. Check the connection.'}}
function voter(){
  if(!meta)return;const already=ownVote!==null||localGet('voted-'+id);
  if(already){app.innerHTML=notice()+'<section class="panel ballot done"><div class="done-icon">✓</div><h1>Vote already recorded.</h1><p>Thank you. You can only vote once in this election from this browser.</p><p style="margin-top:16px;font-weight:700">'+esc(meta.title)+'</p></section>';return}
  if(!meta.open){app.innerHTML=notice()+'<section class="panel ballot done"><h1>Voting is closed.</h1><p>'+esc(meta.title)+'</p></section>';return}
  app.innerHTML=notice()+'<form class="panel ballot" id="vote-form"><div class="topline"><span class="eyebrow" style="margin:0">YOUR BALLOT</span><div data-status>'+status()+'</div></div><h1>'+esc(meta.title)+'</h1><p>Select one option. You cannot change your vote after submitting.</p><div class="ballot-options">'+Object.entries(meta.options).map(([k,v])=>'<label class="choice"><input type="radio" name="choice" value="'+k+'" '+(chosen===k?'checked':'')+' required><span>'+esc(v)+'</span></label>').join('')+'</div><button class="primary full" type="submit" '+(!chosen||!connected?'disabled':'')+'>Submit vote</button><p class="message" role="alert" id="vote-error"></p><p class="subtle" style="margin-top:14px;text-align:center">No name or student ID is collected.</p></form>';
  const form=document.querySelector('#vote-form'),btn=form.querySelector('button');
  form.onchange=e=>{chosen=e.target.value;btn.disabled=!connected};
  form.onsubmit=async e=>{e.preventDefault();if(!chosen||!connected||btn.disabled)return;btn.disabled=true;btn.textContent='Submitting…';submitting=true;try{await api.vote(id,chosen);localSet('voted-'+id,true);ownVote=chosen;submitting=false;voter()}catch{submitting=false;const current=document.querySelector('#vote-error');if(current){current.textContent='Vote not confirmed. Check your connection or reload to see whether it was recorded.';btn.disabled=false;btn.textContent='Submit vote'}}};
}
async function start(){
  if(demo){
    uid=localGet('uid');if(!uid){uid=random();localSet('uid',uid)}modeLabel.textContent='Local demo';
    api={create:async(i,m)=>localSet('meta-'+i,m),update:async(i,v)=>localSet('meta-'+i,{...localGet('meta-'+i),...v}),vote:async(i,c)=>{const m=localGet('meta-'+i),b=localGet('ballots-'+i)||{};if(!m?.open||!Object.hasOwn(m.options,c)||Object.hasOwn(b,uid))throw Error('invalid');b[uid]=c;localSet('ballots-'+i,b)}};
    if(!id){setup();return}
    function read(){const newMeta=localGet('meta-'+id);if(!newMeta){fail('Election not found in this browser.');return}const first=!meta;meta=newMeta;ballots=localGet('ballots-'+id)||{};ownVote=ballots[uid]??null;if(mode==='vote')voter();else if(first)dashboard();else updateDashboard()}
    read();window.addEventListener('storage',e=>{if(e.key?.includes(id))read()});const update=api.update;api.update=async(...a)=>{await update(...a);read()};return
  }
  try{
    const [{initializeApp},{getAuth,signInAnonymously,browserLocalPersistence,setPersistence},{getDatabase,ref,set,update,onValue}]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js')]);
    const firebase=initializeApp(firebaseConfig),auth=getAuth(firebase);await setPersistence(auth,browserLocalPersistence);await auth.authStateReady();if(!auth.currentUser)await signInAnonymously(auth);uid=auth.currentUser.uid;
    const db=getDatabase(firebase),r=p=>ref(db,p),base=i=>'elections/'+i;
    api={create:(i,m)=>set(r(base(i)+'/meta'),m),update:(i,v)=>update(r(base(i)+'/meta'),v),vote:(i,c)=>set(r(base(i)+'/ballots/'+uid),c)};
    modeLabel.textContent='Firebase';modeLabel.classList.add('live');
    onValue(r('.info/connected'),s=>{connected=s.val()===true;modeLabel.textContent=connected?'Connected':'Connecting…';modeLabel.classList.toggle('live',connected);syncStatus();if(mode==='vote'&&meta){const btn=document.querySelector('#vote-form button');if(btn)btn.disabled=submitting||!connected||!chosen}});
    if(!id){setup();return}if(!/^[a-f0-9]{32}$/.test(id)){fail('Invalid election link.');return}
    let listening=false, ballotReady=false;
    onValue(r(base(id)+'/meta'),s=>{if(!s.exists()){fail('Election not found. Check the link.');return}const first=!meta;meta=s.val();
      if(mode==='vote'){
        if(!listening){listening=true;onValue(r(base(id)+'/ballots/'+uid),v=>{ownVote=v.val();ballotReady=true;if(!submitting)voter()},()=>fail('Cannot verify prior vote.'))}
        if(ballotReady&&!submitting)voter();
      }else{
        if(meta.owner!==uid){fail('Only the election host can display results.');return}
        if(first)dashboard();else updateDashboard();
        if(!listening){listening=true;onValue(r(base(id)+'/ballots'),v=>{ballots=v.val()||{};updateDashboard()},()=>fail('Cannot load live results. Check database rules.'))}
      }
    },()=>fail('Cannot open election. Check Firebase configuration and rules.'));
  }catch(e){console.error(e);fail('Firebase connection failed. Check the configuration, anonymous sign-in and database setup.')}
}
start().catch(e=>{console.error(e);fail('Could not start the voting website.')});
