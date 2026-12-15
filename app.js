/* BARAK AWARDS 2026 — Voting App */
const LS_DATA = 'barack2026_data_v1';
const LS_VOTES = 'barack2026_userVotes_v1';
const ADMIN_CODE = '2026';

const U = (id) => `https://images.unsplash.com/${id}?q=80&w=900&auto=format&fit=crop`;

const DEFAULT_DATA = {
  event: {
    title: 'BARAK AWARDS',
    year: '2026',
    sub: 'Локальная церемония награждения BARAK AWARDS. Номинации и кандидаты скоро появятся — следите за обновлениями!',
    date: '2026-12-31T12:00'
  },
  nominations: [],
  candidates: []
};

/* ---------- STATE ---------- */
function loadData(){
  try{
    const raw = localStorage.getItem(LS_DATA);
    if(raw) return JSON.parse(raw);
  }catch(e){}
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}
let data = loadData();
// Обновляем прежнюю стандартную дату, сохраняя номинации и остальные данные.
if (data.event && ['2026-12-31T20:00:00', '2026-12-31T20:00', '2026-12-30T21:00', '2026-12-30T21:00:00', '2027-01-02T17:00', '2027-01-02T17:00:00'].includes(data.event.date)) {
  data.event.date = DEFAULT_DATA.event.date;
  localStorage.setItem(LS_DATA, JSON.stringify(data));
}
let userVotes = {};
try{ userVotes = JSON.parse(localStorage.getItem(LS_VOTES) || '{}'); }catch(e){ userVotes = {}; }
let activeNom = null;
let searchQ = '';
let sortMode = 'votes';
let isAdmin = false;
let pendingVote = null; // {candId, nomId}

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const uid = () => 'id_' + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nomById = (id) => data.nominations.find(n => n.id === id);
const candById = (id) => data.candidates.find(c => c.id === id);

function saveData(){ localStorage.setItem(LS_DATA, JSON.stringify(data)); }
function saveVotes(){ localStorage.setItem(LS_VOTES, JSON.stringify(userVotes)); }
function totalVotes(){ return data.candidates.reduce((s,c)=>s+(+c.votes||0),0); }
function nomTotal(nomId){ return data.candidates.filter(c=>c.nominationId===nomId).reduce((s,c)=>s+(+c.votes||0),0); }
function pct(c){ const t = nomTotal(c.nominationId); return t ? Math.round((c.votes/t)*100) : 0; }

/* ---------- TOAST ---------- */
function toast(msg){
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  $('#toastWrap').appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transition='.4s'; setTimeout(()=>el.remove(),400); }, 3200);
}

/* ---------- CONFETTI ---------- */
const cvs = $('#confettiCanvas'), ctx = cvs.getContext('2d');
let parts = [], confettiRunning = false;
function resizeCvs(){ cvs.width = innerWidth; cvs.height = innerHeight; }
addEventListener('resize', resizeCvs); resizeCvs();
function burst(x, y){
  const colors = ['#ff2e9a','#f5c542','#8b5cf6','#fff','#ff6ec7'];
  for(let i=0;i<90;i++){
    parts.push({ x, y, vx:(Math.random()-.5)*14, vy:-Math.random()*12-4, g:.32, s:Math.random()*7+3, c:colors[i%colors.length], r:Math.random()*Math.PI, vr:(Math.random()-.5)*.3, life:1 });
  }
  if(!confettiRunning){ confettiRunning = true; requestAnimationFrame(confettiLoop); }
}
function confettiLoop(){
  ctx.clearRect(0,0,cvs.width,cvs.height);
  parts = parts.filter(p=>p.life>0 && p.y < cvs.height+30);
  for(const p of parts){
    p.x+=p.vx; p.y+=p.vy; p.vy+=p.g; p.r+=p.vr; p.life-=.008;
    ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.r); ctx.globalAlpha=Math.max(p.life,0);
    ctx.fillStyle=p.c; ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*.6); ctx.restore();
  }
  if(parts.length){ requestAnimationFrame(confettiLoop); } else { confettiRunning=false; ctx.clearRect(0,0,cvs.width,cvs.height); }
}

/* ---------- STARS ---------- */
(function stars(){
  const wrap = $('#stars');
  for(let i=0;i<70;i++){
    const s = document.createElement('div');
    s.className='star';
    const sz = Math.random()*2.4+1;
    s.style.cssText = `left:${Math.random()*100}%;top:${Math.random()*100}%;width:${sz}px;height:${sz}px;animation-delay:${Math.random()*3}s`;
    wrap.appendChild(s);
  }
})();

/* ---------- MARQUEE ---------- */
(function marquee(){
  const words = ['BARAK ✦','AWARDS ✦','2026 ✦','LOCAL ✦','ICONIC ✦'];
  const html = words.concat(words).map(w=>`<span>${w}</span>`).join('');
  $('#marqueeTrack').innerHTML = html + html;
})();

/* ---------- RENDER: NOMINATIONS ---------- */
function renderNominations(){
  const grid = $('#nomsGrid');
  if(!data.nominations.length){
    grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><div class="empty-icon">🏆</div><h3>Номинации скоро появятся</h3><p>Администратор скоро добавит номинации и кандидатов.</p></div>';
    return;
  }
  grid.innerHTML = data.nominations.map(n=>{
    const cands = data.candidates.filter(c=>c.nominationId===n.id);
    const leader = [...cands].sort((a,b)=>b.votes-a.votes)[0];
    return `<article class="nom-card" onclick="filterNom('${n.id}');document.getElementById('voting').scrollIntoView({behavior:'smooth'})">
      <div class="nom-cover">
        <img src="${esc(n.image||'')}" alt="${esc(n.title)}" loading="lazy" onerror="this.style.display='none'">
        <div class="nom-icon">${esc(n.icon||'🏆')}</div>
      </div>
      <div class="nom-body">
        <h3>${esc(n.title)}</h3>
        <p>${esc(n.desc||'')}</p>
        ${leader?`<div class="nom-leader">👑 Лидирует: <img src="${esc(leader.image||'')}" onerror="this.style.display='none'"><b>${esc(leader.name)}</b> · ${leader.votes.toLocaleString('ru-RU')} гол.</div>`:''}
        <div class="nom-meta"><span>👥 Кандидатов: <b>${cands.length}</b></span><span>🗳 Голосов: <b>${nomTotal(n.id).toLocaleString('ru-RU')}</b></span><span>Голосовать →</span></div>
      </div>
    </article>`;
  }).join('');
}

/* ---------- RENDER: CHIPS ---------- */
function renderChips(){
  const chips = [{id:'all',title:'Все номинации'}, ...data.nominations];
  $('#chips').innerHTML = chips.map(n=>
    `<button class="chip ${activeNom===n.id?'active':''}" onclick="filterNom('${n.id}')">${esc(n.icon?n.icon+' ':'')}${esc(n.title)}</button>`
  ).join('');
}
window.filterNom = (id)=>{ activeNom = id; renderChips(); renderCandidates(); };

/* ---------- RENDER: CANDIDATES ---------- */
function renderCandidates(){
  const empty = $('#emptyState');
  if (activeNom === null) {
    $('#candsGrid').innerHTML = '';
    empty.hidden = false;
    empty.querySelector('h3').textContent = 'Выбери номинацию';
    empty.querySelector('p').textContent = 'Нажми на номинацию выше, чтобы увидеть её кандидатов.';
    return;
  }
  empty.querySelector('h3').textContent = 'Никого не нашлось';
  empty.querySelector('p').textContent = 'Попробуй другой запрос или выбери другую номинацию.';
  let list = [...data.candidates];
  if(activeNom!=='all') list = list.filter(c=>c.nominationId===activeNom);
  if(searchQ) list = list.filter(c=> (c.name+' '+(c.desc||'')+' '+(c.social||'')).toLowerCase().includes(searchQ.toLowerCase()));
  if(sortMode==='votes') list.sort((a,b)=>b.votes-a.votes);
  if(sortMode==='name') list.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  if(sortMode==='new') list.sort((a,b)=>String(b.id).localeCompare(String(a.id)));

  const grid = $('#candsGrid');
  $('#emptyState').hidden = list.length>0;
  grid.innerHTML = list.map(c=>{
    const nom = nomById(c.nominationId);
    const mine = userVotes[c.nominationId]===c.id;
    const rankInNom = [...data.candidates.filter(x=>x.nominationId===c.nominationId)].sort((a,b)=>b.votes-a.votes).findIndex(x=>x.id===c.id)+1;
    return `<article class="cand-card ${mine?'mine':''}" id="card-${c.id}">
      <div class="cand-photo">
        <img src="${esc(c.image||'')}" alt="${esc(c.name)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=900&auto=format&fit=crop'">
        ${rankInNom===1?'<div class="rank-badge">👑 #1</div>':`<div class="rank-badge" style="background:rgba(0,0,0,.55);color:#fff;border:1px solid var(--line)">#${rankInNom}</div>`}
        ${mine?'<div class="mine-badge">✓ Ваш голос</div>':''}
        <div class="cand-nom">${esc(nom?nom.title:'')}</div>
      </div>
      <div class="cand-body">
        <h3>${esc(c.name)}</h3>
        ${c.social?`<div class="cand-social">${esc(c.social)}</div>`:''}
        <p class="cand-desc">${esc(c.desc||'')}</p>
        <div class="progress-wrap">
          <div class="progress-head"><span>🗳 <b>${(+c.votes).toLocaleString('ru-RU')}</b> голосов</span><span><b>${pct(c)}%</b></span></div>
          <div class="progress"><div class="progress-fill" style="width:${pct(c)}%"></div></div>
        </div>
        <button class="btn ${mine?'vote-btn voted':'btn-primary vote-btn'}" onclick="onVoteClick(event,'${c.id}')">${mine?'✓ Ваш голос — отменить?':'Голосовать ✦'}</button>
      </div>
    </article>`;
  }).join('');
  renderStats();
}

/* ---------- RENDER: RESULTS ---------- */
function renderResults(){
  const grid = $('#resultsGrid');
  if(!data.nominations.length){ grid.innerHTML=''; return; }
  grid.innerHTML = data.nominations.map(n=>{
    const cands = [...data.candidates.filter(c=>c.nominationId===n.id)].sort((a,b)=>b.votes-a.votes);
    const rows = cands.slice(0,3).map((c,i)=>`
      <div class="result-row">
        <span class="crown">${i===0?'👑':i===1?'🥈':'🥉'}</span>
        <img src="${esc(c.image||'')}" onerror="this.style.display='none'">
        <div class="r-info"><div class="r-name">${esc(c.name)}</div><div class="r-votes">${(+c.votes).toLocaleString('ru-RU')} голосов</div></div>
        <div class="r-pct">${pct(c)}%</div>
      </div>`).join('') || '<p class="muted">Кандидатов пока нет</p>';
    return `<div class="result-card"><h3>${esc(n.icon||'🏆')} ${esc(n.title)}</h3>${rows}</div>`;
  }).join('');
}

/* ---------- RENDER: STATS ---------- */
function renderStats(){
  $('#statVotes').textContent = totalVotes().toLocaleString('ru-RU');
  $('#statNoms').textContent = data.nominations.length;
  $('#statCands').textContent = data.candidates.length;
  $('#statMyVotes').textContent = Object.keys(userVotes).length;
  $('#heroSub').textContent = data.event.sub;
  document.title = `${data.event.title} ${data.event.year} — Голосование`;
}

/* ---------- VOTING ---------- */
window.onVoteClick = (e, candId)=>{
  const c = candById(candId); if(!c) return;
  const nom = nomById(c.nominationId);
  const mine = userVotes[c.nominationId]===candId;
  if(mine){
    pendingVote = { action:'revoke', candId };
    $('#voteModalTitle').textContent = 'Отменить голос?';
    $('#voteModalText').textContent = `Вы отзовёте голос за ${c.name} в номинации «${nom?nom.title:''}».`;
    $('#voteConfirmBtn').textContent = 'Да, отменить';
  } else if(userVotes[c.nominationId]){
    const old = candById(userVotes[c.nominationId]);
    pendingVote = { action:'change', candId };
    $('#voteModalTitle').textContent = 'Изменить голос?';
    $('#voteModalText').textContent = `Ваш голос в номинации «${nom?nom.title:''}» перейдёт от ${old?old.name:''} к ${c.name}.`;
    $('#voteConfirmBtn').textContent = 'Да, изменить голос';
  } else {
    pendingVote = { action:'vote', candId };
    $('#voteModalTitle').textContent = 'Подтвердить голос?';
    $('#voteModalText').textContent = `Вы голосуете за ${c.name} в номинации «${nom?nom.title:''}».`;
    $('#voteConfirmBtn').textContent = 'Да, голосую! ✦';
  }
  openModal('voteModal');
  if(e){ const r = e.currentTarget.getBoundingClientRect(); pendingVote.x = r.left + r.width/2; pendingVote.y = r.top; }
};

$('#voteConfirmBtn').addEventListener('click', ()=>{
  if(!pendingVote) return;
  const c = candById(pendingVote.candId); if(!c){ closeModal('voteModal'); return; }
  const nomId = c.nominationId;
  if(pendingVote.action==='revoke'){
    c.votes = Math.max(0, (+c.votes||0)-1);
    delete userVotes[nomId];
    toast(`Голос за ${c.name} отменён`);
  } else if(pendingVote.action==='change'){
    const old = candById(userVotes[nomId]);
    if(old) old.votes = Math.max(0,(+old.votes||0)-1);
    c.votes = (+c.votes||0)+1;
    userVotes[nomId] = c.id;
    toast(`✦ Голос изменён: теперь за ${c.name}!`);
    burst(pendingVote.x||innerWidth/2, pendingVote.y||200);
  } else {
    c.votes = (+c.votes||0)+1;
    userVotes[nomId] = c.id;
    toast(`✦ Ваш голос за ${c.name} учтён!`);
    burst(pendingVote.x||innerWidth/2, pendingVote.y||200);
  }
  saveData(); saveVotes();
  closeModal('voteModal');
  renderCandidates(); renderResults(); renderNominations();
  pendingVote = null;
});

/* ---------- SEARCH / SORT ---------- */
$('#searchInput').addEventListener('input', e=>{ searchQ = e.target.value; renderCandidates(); });
$('#sortSelect').addEventListener('change', e=>{ sortMode = e.target.value; renderCandidates(); });

/* ---------- COUNTDOWN ---------- */
function tick(){
  const eventDate = data.event.date;
  // Время в настройках вводится по Тюмени (UTC+5), независимо от часового пояса посетителя.
  const target = new Date(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(eventDate) ? eventDate : eventDate + '+05:00').getTime();
  let diff = Math.max(0, target - Date.now());
  const d = Math.floor(diff/86400000); diff%=86400000;
  const h = Math.floor(diff/3600000); diff%=3600000;
  const m = Math.floor(diff/60000); const s = Math.floor((diff%60000)/1000);
  $('#cdD').textContent = String(d).padStart(3,'0');
  $('#cdH').textContent = String(h).padStart(2,'0');
  $('#cdM').textContent = String(m).padStart(2,'0');
  $('#cdS').textContent = String(s).padStart(2,'0');
}
setInterval(tick,1000); tick();

/* ---------- MODALS ---------- */
function openModal(id){ $('#'+id).hidden = false; document.body.style.overflow='hidden'; }
function closeModal(id){ $('#'+id).hidden = true; document.body.style.overflow=''; }
$$('[data-close]').forEach(b=> b.addEventListener('click', ()=> closeModal(b.dataset.close)));
$$('.modal').forEach(m=> m.addEventListener('click', e=>{ if(e.target===m) closeModal(m.id); }));
addEventListener('keydown', e=>{ if(e.key==='Escape'){ $$('.modal').forEach(m=>m.hidden=true); document.body.style.overflow=''; }});

/* ---------- ADMIN AUTH ---------- */
function openAdmin(){
  if(isAdmin){ openModal('adminModal'); renderAdmin(); }
  else { openModal('loginModal'); setTimeout(()=>$('#adminCode').focus(),100); }
}
$('#adminBtn').addEventListener('click', openAdmin);
$('#adminBtn2').addEventListener('click', openAdmin);
$('#loginBtn').addEventListener('click', tryLogin);
$('#adminCode').addEventListener('keydown', e=>{ if(e.key==='Enter') tryLogin(); });
function tryLogin(){
  if($('#adminCode').value.trim()===ADMIN_CODE){
    isAdmin = true; $('#loginError').hidden = true; $('#adminCode').value='';
    closeModal('loginModal'); openModal('adminModal'); renderAdmin();
    toast('👑 Добро пожаловать в админ-панель!');
  } else { $('#loginError').hidden = false; }
}
$('#logoutBtn').addEventListener('click', ()=>{ isAdmin=false; closeModal('adminModal'); toast('Вы вышли из админ-панели'); });

/* ---------- ADMIN TABS ---------- */
$$('.tab').forEach(t=> t.addEventListener('click', ()=>{
  $$('.tab').forEach(x=>x.classList.remove('active')); t.classList.add('active');
  $$('.tab-pane').forEach(p=>p.classList.remove('active'));
  $('#'+t.dataset.tab).classList.add('active');
}));

/* ---------- IMAGE UPLOAD HELPERS ---------- */
function bindUpload(fileInputId, urlInputId, previewId){
  const fileEl = $('#'+fileInputId), urlEl = $('#'+urlInputId), prev = $('#'+previewId);
  urlEl.addEventListener('input', ()=>{ prev.src = urlEl.value; prev.hidden = !urlEl.value; });
  fileEl.addEventListener('change', ()=>{
    const f = fileEl.files[0]; if(!f) return;
    if(f.size > 2.5*1024*1024){ toast('⚠ Фото больше 2.5 МБ — выбери поменьше'); return; }
    const r = new FileReader();
    r.onload = ()=>{ urlEl.value = r.result; prev.src = r.result; prev.hidden = false; };
    r.readAsDataURL(f);
  });
}
bindUpload('nomImageFile','nomImageUrl','nomPreview');
bindUpload('candImageFile','candImageUrl','candPreview');

/* ---------- ADMIN: NOMINATIONS CRUD ---------- */
function renderAdmin(){
  // selects
  $('#candNom').innerHTML = data.nominations.map(n=>`<option value="${n.id}">${esc(n.title)}</option>`).join('');
  // event form
  $('#evTitle').value = data.event.title; $('#evYear').value = data.event.year;
  $('#evSub').value = data.event.sub; $('#evDate').value = data.event.date;
  // noms list
  $('#adminNomsList').innerHTML = data.nominations.map(n=>`
    <div class="admin-item">
      <img src="${esc(n.image||'')}" onerror="this.style.display='none'">
      <div class="ai-info"><div class="ai-name">${esc(n.icon||'')} ${esc(n.title)}</div><div class="ai-sub">${esc(n.desc||'')} · кандидатов: ${data.candidates.filter(c=>c.nominationId===n.id).length}</div></div>
      <div class="ai-actions">
        <button class="icon-btn" onclick="editNom('${n.id}')">✏️</button>
        <button class="icon-btn danger" onclick="delNom('${n.id}')">🗑</button>
      </div>
    </div>`).join('') || '<p class="muted">Номинаций нет</p>';
  // cands list
  $('#adminCandsList').innerHTML = [...data.candidates].sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(c=>{
    const nom = nomById(c.nominationId);
    return `<div class="admin-item">
      <img src="${esc(c.image||'')}" onerror="this.style.display='none'">
      <div class="ai-info"><div class="ai-name">${esc(c.name)}</div><div class="ai-sub">${esc(nom?nom.title:'')} · 🗳 ${(+c.votes).toLocaleString('ru-RU')} · ${pct(c)}%</div></div>
      <div class="ai-actions">
        <button class="icon-btn" onclick="editCand('${c.id}')">✏️</button>
        <button class="icon-btn danger" onclick="delCand('${c.id}')">🗑</button>
      </div>
    </div>`;
  }).join('') || '<p class="muted">Кандидатов нет</p>';
}

$('#nomForm').addEventListener('submit', e=>{
  e.preventDefault();
  const id = $('#nomId').value;
  const payload = { title:$('#nomTitle').value.trim(), icon:$('#nomIcon').value.trim()||'🏆', desc:$('#nomDesc').value.trim(), image:$('#nomImageUrl').value.trim() };
  if(!payload.title) return;
  if(id){ Object.assign(nomById(id), payload); toast('Номинация обновлена'); }
  else { data.nominations.push({ id:uid(), ...payload }); toast('🏆 Номинация добавлена!'); }
  saveData(); resetNomForm(); renderAll(); renderAdmin();
});
function resetNomForm(){ $('#nomForm').reset(); $('#nomId').value=''; $('#nomPreview').hidden=true; $('#nomFormTitle').textContent='➕ Добавить номинацию'; $('#nomSubmit').textContent='Добавить номинацию'; $('#nomCancel').hidden=true; }
$('#nomCancel').addEventListener('click', resetNomForm);
window.editNom = (id)=>{
  const n = nomById(id); if(!n) return;
  $('#nomId').value=n.id; $('#nomTitle').value=n.title; $('#nomIcon').value=n.icon||''; $('#nomDesc').value=n.desc||''; $('#nomImageUrl').value=n.image||'';
  const p=$('#nomPreview'); p.src=n.image||''; p.hidden=!n.image;
  $('#nomFormTitle').textContent='✏️ Редактировать номинацию'; $('#nomSubmit').textContent='Сохранить'; $('#nomCancel').hidden=false;
  $('#nomForm').scrollIntoView({behavior:'smooth'});
};
window.delNom = (id)=>{
  const n = nomById(id);
  if(!confirm(`Удалить номинацию «${n?n.title:''}» и всех её кандидатов?`)) return;
  data.nominations = data.nominations.filter(x=>x.id!==id);
  data.candidates = data.candidates.filter(x=>x.nominationId!==id);
  delete userVotes[id];
  saveData(); saveVotes(); resetNomForm(); renderAll(); renderAdmin(); toast('Номинация удалена');
};

/* ---------- ADMIN: CANDIDATES CRUD ---------- */
$('#candForm').addEventListener('submit', e=>{
  e.preventDefault();
  const id = $('#candId').value;
  const payload = { name:$('#candName').value.trim(), nominationId:$('#candNom').value, desc:$('#candDesc').value.trim(), image:$('#candImageUrl').value.trim(), social:$('#candSocial').value.trim(), votes:Math.max(0, parseInt($('#candVotes').value)||0) };
  if(!payload.name || !payload.nominationId){ toast('Заполни имя и номинацию'); return; }
  if(id){ Object.assign(candById(id), payload); toast('Кандидат обновлён'); }
  else { data.candidates.push({ id:uid(), ...payload }); toast('✨ Кандидат добавлен!'); }
  saveData(); resetCandForm(); renderAll(); renderAdmin();
});
function resetCandForm(){ $('#candForm').reset(); $('#candId').value=''; $('#candVotes').value=0; $('#candPreview').hidden=true; $('#candFormTitle').textContent='➕ Добавить кандидата'; $('#candSubmit').textContent='Добавить кандидата'; $('#candCancel').hidden=true; }
$('#candCancel').addEventListener('click', resetCandForm);
window.editCand = (id)=>{
  const c = candById(id); if(!c) return;
  $('#candId').value=c.id; $('#candName').value=c.name; $('#candNom').value=c.nominationId; $('#candDesc').value=c.desc||'';
  $('#candImageUrl').value=c.image||''; $('#candSocial').value=c.social||''; $('#candVotes').value=c.votes||0;
  const p=$('#candPreview'); p.src=c.image||''; p.hidden=!c.image;
  $('#candFormTitle').textContent='✏️ Редактировать кандидата'; $('#candSubmit').textContent='Сохранить'; $('#candCancel').hidden=false;
  $('#candForm').scrollIntoView({behavior:'smooth'});
};
window.delCand = (id)=>{
  const c = candById(id);
  if(!confirm(`Удалить кандидата «${c?c.name:''}»?`)) return;
  data.candidates = data.candidates.filter(x=>x.id!==id);
  if(userVotes[c.nominationId]===id) delete userVotes[c.nominationId];
  saveData(); saveVotes(); resetCandForm(); renderAll(); renderAdmin(); toast('Кандидат удалён');
};

/* ---------- ADMIN: EVENT / DATA ---------- */
$('#eventForm').addEventListener('submit', e=>{
  e.preventDefault();
  data.event = { title:$('#evTitle').value.trim()||'BARAK AWARDS', year:$('#evYear').value.trim()||'2026', sub:$('#evSub').value.trim(), date:$('#evDate').value||data.event.date };
  saveData(); renderAll(); toast('🎬 Настройки события сохранены');
});
$('#resetVotesBtn').addEventListener('click', ()=>{
  if(!confirm('Сбросить ВСЕ голоса (включая стартовые)? Действие нельзя отменить.')) return;
  data.candidates.forEach(c=>c.votes=0);
  userVotes = {}; saveData(); saveVotes(); renderAll(); renderAdmin(); toast('Все голоса сброшены');
});
$('#exportBtn').addEventListener('click', ()=>{
  const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'barak-awards-2026.json'; a.click();
  toast('⬇ Файл с данными скачан');
});
$('#importFile').addEventListener('change', e=>{
  const f = e.target.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = ()=>{
    try{
      const parsed = JSON.parse(r.result);
      if(!parsed.nominations || !parsed.candidates) throw new Error('bad');
      data = parsed; saveData(); renderAll(); renderAdmin(); toast('⬆ Данные импортированы!');
    }catch(err){ toast('⚠ Неверный файл JSON'); }
  };
  r.readAsText(f); e.target.value='';
});

/* ---------- SHARE ---------- */
$('#shareBtn').addEventListener('click', async ()=>{
  const text = `👑 BARAK AWARDS 2026 — текущие лидеры:\n` + data.nominations.map(n=>{
    const l = [...data.candidates.filter(c=>c.nominationId===n.id)].sort((a,b)=>b.votes-a.votes)[0];
    return l ? `• ${n.title}: ${l.name} (${pct(l)}%)` : `• ${n.title}: —`;
  }).join('\n');
  try{ await navigator.clipboard.writeText(text); toast('📋 Результаты скопированы!'); }
  catch(e){ toast('Не удалось скопировать'); }
});

/* ---------- MOBILE NAV ---------- */
$('#burger').addEventListener('click', ()=> $('#mobileNav').classList.toggle('open'));
$$('#mobileNav a').forEach(a=> a.addEventListener('click', ()=> $('#mobileNav').classList.remove('open')));

/* ---------- INIT ---------- */
function renderAll(){ renderNominations(); renderChips(); renderCandidates(); renderResults(); renderStats(); }
renderAll();
