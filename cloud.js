/* Общие данные BARAK AWARDS — Supabase. Код и ключ публичные; доступ защищают политики базы. */
(() => {
  const url = 'https://ydwcxzxowcjqfmtrryao.supabase.co';
  const key = 'sb_publishable_T-3eLORmTKBGjrZ5qzZCag_fKXFJmnG';
  let client = null, user = null, admin = false, refreshing = false, refreshAgain = false;
  const authButton = document.createElement('button');
  authButton.className = 'btn btn-ghost';
  authButton.textContent = 'Войти через Google';
  document.querySelector('.header-actions').prepend(authButton);
  // На телефонах основной вход скрыт в шапке, поэтому дублируем его в меню.
  const mobileMenu = document.getElementById('mobileNav');
  const mobileAuth = document.createElement('button');
  mobileAuth.type='button'; mobileAuth.className='mobile-menu-action';
  mobileAuth.textContent='Войти через Google';
  mobileAuth.addEventListener('click',()=>{mobileMenu.classList.remove('open'); authButton.click();});
  const mobileAdmin = document.createElement('button');
  mobileAdmin.type='button'; mobileAdmin.className='mobile-menu-action';
  mobileAdmin.textContent='⚙ Админ-панель'; mobileAdmin.hidden=true;
  mobileAdmin.addEventListener('click',()=>{mobileMenu.classList.remove('open'); document.getElementById('adminBtn').click();});
  mobileMenu.append(mobileAuth,mobileAdmin);

  // Отключаем функции старого локального режима, которые ещё не перенесены в облако.
  ['exportBtn','resetVotesBtn'].forEach(id => document.getElementById(id).hidden = true);
  document.querySelector('label[for="importFile"]').hidden = true;
  document.querySelector('[data-tab="eventTab"]').hidden = true;
  document.getElementById('candVotes').closest('label').hidden = true;
  document.querySelectorAll('.upload-hint').forEach(el => el.textContent = 'JPG или PNG, до 2,5 МБ; фото сохраняется в базе');
  data = JSON.parse(JSON.stringify(DEFAULT_DATA));
  userVotes = {};
  renderAll();
  function problem(err) {
    console.error('Supabase:', err);
    toast('⚠ Ошибка подключения или доступа. Проверьте настройки и попробуйте ещё раз.');
  }
  const capture = (el, type, handler) => el.addEventListener(type, e => {
    e.preventDefault(); e.stopImmediatePropagation();
    Promise.resolve(handler(e)).catch(problem);
  }, true);
  async function signIn(){
    if (!client) throw new Error('Supabase library unavailable');
    const {error} = await client.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + location.pathname}});
    if (error) throw error;
  }
  capture(authButton,'click',async()=>{
    if(user){
      if(!confirm('Выйти из аккаунта Google на этом сайте?')) return;
      const {error} = await client.auth.signOut(); if(error) throw error;
      user=null; admin=false; isAdmin=false; userVotes={}; closeModal('adminModal'); updateAuth(); renderVisibility(); renderAll(); await refresh();
    } else await signIn();
  });
  function updateAuth(){
    authButton.textContent = user ? 'Выйти из аккаунта' : 'Войти через Google';
    mobileAuth.textContent = authButton.textContent;
    mobileAdmin.hidden = !(user && admin);
    ['adminBtn','adminBtn2'].forEach(id => document.getElementById(id).hidden = !(user && admin));
  }
  // Личный выбор виден только владельцу сессии; общие итоги — администраторам.
  const mySection = document.createElement('section');
  mySection.className = 'section my-choices-section';
  mySection.id = 'myChoices';
  mySection.innerHTML = '<div class="container"><div class="section-head"><div><div class="eyebrow">ТВОЙ ВЫБОР</div><h2>Ваши <span class="grad">голоса</span></h2><p>Здесь виден только твой выбор. Общие результаты скрыты от посетителей.</p></div></div><div class="my-choices-grid"></div><p class="my-choices-empty muted"></p></div>';
  document.getElementById('results').before(mySection);
  function renderMyChoices(){
    const grid = mySection.querySelector('.my-choices-grid');
    const empty = mySection.querySelector('.my-choices-empty');
    grid.replaceChildren();
    if (!user) { empty.textContent = 'Войди через Google, чтобы увидеть свои голоса.'; return; }
    const chosen = data.nominations.map(n => ({nom:n,candidate:candById(userVotes[n.id])})).filter(x => x.candidate);
    empty.textContent = chosen.length ? '' : 'Ты ещё не проголосовал ни в одной номинации.';
    chosen.forEach(({nom,candidate}) => {
      const card = document.createElement('article'); card.className = 'my-choice';
      const image = document.createElement('img'); image.className='my-choice-photo'; image.alt='';
      if (candidate.image) image.src=candidate.image;
      image.onerror=()=>{image.hidden=true};
      if (!candidate.image) image.hidden=true;
      const category=document.createElement('div'); category.className='my-choice-category'; category.textContent=nom.title;
      const name=document.createElement('h3'); name.textContent=candidate.name;
      const hint=document.createElement('span'); hint.className='my-choice-hint'; hint.textContent='✓ Ваш голос';
      card.append(image,category,name,hint); grid.append(card);
    });
  }
  function renderVisibility(){
    document.body.classList.toggle('show-admin-results', !!(admin && user));
    document.getElementById('statVotes').parentElement.hidden=!(admin && user);
    document.getElementById('uniqueVotersCard').hidden=!(admin && user);
    if (!admin || !user) document.getElementById('uniqueVotersCount').textContent='—';
    const option=document.querySelector('#sortSelect option[value="votes"]');
    option.hidden=!(admin && user);
    if (!admin && sortMode === 'votes') {sortMode='name'; document.getElementById('sortSelect').value='name';}
    renderMyChoices();
  }
  renderVisibility();
  // Администратор может перейти к добавлению прямо из карточки номинации.
  const renderNominationCards = renderNominations;
  renderNominations = function(){
    renderNominationCards();
    if (!admin || !user) return;
    document.querySelectorAll('#nomsGrid .nom-card').forEach((card, index) => {
      const nomination = data.nominations[index];
      if (!nomination) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-outline btn-sm';
      button.textContent = '＋ Добавить кандидата';
      button.style.margin = '0 20px 20px';
      button.addEventListener('click', async event => {
        event.stopPropagation();
        try {
          await openCloudAdmin();
          if (!admin || !user) return;
          resetCandForm();
          document.querySelector('[data-tab="candTab"]').click();
          document.getElementById('candForm').dataset.targetNomination = nomination.id;
          document.getElementById('candNom').value = nomination.id;
          document.getElementById('candForm').scrollIntoView({behavior:'smooth', block:'start'});
        } catch (err) { problem(err); }
      });
      card.appendChild(button);
    });
  };
  // Изображения читаем по одному и только когда карточка приближается к экрану.
  const blankPhoto = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';
  const photoCache = new Map(), photoPending = new Map(), photoVersions = new Map();
  const photoQueue = []; let photoActive = 0;
  function photoKey(kind,id){ return kind + ':' + id; }
  function applyPhotoToData(kind,id,value){
    const row = (kind === 'nominations' ? data.nominations : data.candidates).find(x => x.id === id);
    if (row) row.image = value;
  }
  function nextPhoto(){
    while(photoActive < 2 && photoQueue.length){
      const task=photoQueue.shift(); photoActive++;
      (async()=>{
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),20000);
        try {
          const result=await client.from('award_'+task.kind).select('image_url').eq('id',task.id).maybeSingle().abortSignal(controller.signal);
          if(result.error) throw result.error;
          if(!result.data) throw new Error('Запись не найдена');
          const value = result.data.image_url || '';
          if ((photoVersions.get(task.key)||0) === task.version) {
            photoCache.set(task.key,value); applyPhotoToData(task.kind,task.id,value);
            task.resolve(value);
          } else task.resolve(photoCache.get(task.key) || '');
        } finally {clearTimeout(timer);}
      })().catch(task.reject).finally(()=>{photoActive--; photoPending.delete(task.key); nextPhoto();});
    }
  }
  function getPhoto(kind,id){
    const key=photoKey(kind,id);
    if(photoCache.has(key)) return Promise.resolve(photoCache.get(key));
    if(photoPending.has(key)) return photoPending.get(key);
    const promise = new Promise((resolve,reject)=>{
      photoQueue.push({kind,id,key,version:photoVersions.get(key)||0,resolve,reject});
    });
    photoPending.set(key,promise); nextPhoto(); return promise;
  }
  function updatePhotoCache(kind,id,value){
    if(!id) return;
    const key=photoKey(kind,id);
    photoVersions.set(key,(photoVersions.get(key)||0)+1);
    photoCache.set(key,value || ''); applyPhotoToData(kind,id,value || '');
  }
  const photoObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting) return;
      const img=entry.target;
      photoObserver.unobserve(img);
      getPhoto(img.dataset.photoKind,img.dataset.photoId).then(value=>{
        if(img.isConnected && img.dataset.photoId) img.src=value || blankPhoto;
      }).catch(err=>{
        console.error('Ошибка загрузки фото:',err);
        const attempts=Number(img.dataset.photoAttempts||0)+1; img.dataset.photoAttempts=String(attempts);
        if(attempts<2 && img.isConnected) setTimeout(()=>{if(img.isConnected)photoObserver.observe(img);},15000);
      });
    });
  },{rootMargin:'250px'}) : null;
  function bindPhoto(img,kind,id){
    if(!img || !id) return;
    img.dataset.photoKind=kind; img.dataset.photoId=id;
    const key=photoKey(kind,id);
    if(photoCache.has(key)) {img.src=photoCache.get(key)||blankPhoto; return;}
    img.src=blankPhoto;
    if(photoObserver) photoObserver.observe(img);
    else getPhoto(kind,id).then(value=>{if(img.isConnected)img.src=value||blankPhoto;}).catch(console.error);
  }
  const renderNominationsWithAdmin = renderNominations;
  renderNominations = function(){
    renderNominationsWithAdmin();
    document.querySelectorAll('#nomsGrid .nom-card').forEach((card,index)=>{
      const row=data.nominations[index]; if(row) bindPhoto(card.querySelector('.nom-cover img'),'nominations',row.id);
    });
  };
  function drawFeatured(){
    for (const [position,sectionId] of [['top','featuredTop'],['bottom','featuredBottom']]) {
      const section=document.getElementById(sectionId), slot=section.querySelector('.featured-slot');
      const nominations=data.nominations.filter(n=>n.featuredPosition===position);
      slot.replaceChildren(); section.hidden=nominations.length===0;
      for (const nomination of nominations) {
        const card=document.createElement('button'); card.type='button'; card.className='featured-card';
        const image=document.createElement('img'); image.alt=''; image.loading='lazy';
        const info=document.createElement('div'); info.className='featured-info';
        const title=document.createElement('h2'); title.textContent=(nomination.icon ? nomination.icon+' ' : '')+nomination.title;
        const description=document.createElement('p'); description.textContent=nomination.desc || '';
        const link=document.createElement('span'); link.className='featured-link'; link.textContent='Перейти к кандидатам →';
        info.append(title,description,link); card.append(image,info); slot.append(card);
        card.addEventListener('click',()=>{filterNom(nomination.id);document.getElementById('voting').scrollIntoView({behavior:'smooth'});});
        bindPhoto(image,'nominations',nomination.id);
      }
    }
  }
  const renderNominationCardsWithPhotos = renderNominations;
  renderNominations = function(){
    renderNominationCardsWithPhotos();
    document.querySelectorAll('#nomsGrid .nom-card').forEach((card,index)=>{
      if(data.nominations[index]?.featuredPosition) card.remove();
    });
    const grid=document.getElementById('nomsGrid');
    if(data.nominations.length && !grid.querySelector('.nom-card'))
      grid.innerHTML='<div class="empty" style="grid-column:1/-1"><p>Других номинаций пока нет.</p></div>';
    drawFeatured();
  };
  const votingDeadline=Date.parse('2026-12-31T07:00:00Z');
  const votingClosed=()=>Date.now()>=votingDeadline;
  function updateDeadlineUI(){
    const closed=votingClosed();
    document.querySelector('#voting .eyebrow').textContent=closed?'02 — Голосование завершено':'02 — Голосование открыто';
    document.querySelector('#voting .section-head p').textContent=closed?'Голосование завершилось 31 декабря в 12:00 по Тюмени.':'Один голос на номинацию. Изменить или отменить его можно до 31 декабря, 12:00 по Тюмени.';
    document.querySelectorAll('#candsGrid .vote-btn').forEach(button=>{
      button.disabled=closed;
      if(closed) button.textContent='Голосование завершено';
    });
  }
  let wasClosed=votingClosed();
  setInterval(()=>{const closed=votingClosed();if(closed!==wasClosed){wasClosed=closed;renderCandidates();}},15000);
  const renderCandidateCards = renderCandidates;
  renderCandidates = function(){
    renderCandidateCards();
    document.querySelectorAll('#candsGrid .cand-card').forEach(card=>{
      const id=card.id.startsWith('card-') ? card.id.slice(5) : '';
      bindPhoto(card.querySelector('.cand-photo img'),'candidates',id);
    });
    updateDeadlineUI();
  };
  const renderResultsWithPhotos = renderResults;
  renderResults = function(){
    renderResultsWithPhotos();
    if(!admin) return;
    document.querySelectorAll('#resultsGrid .result-card').forEach((card,index)=>{
      const n=data.nominations[index]; if(!n)return;
      const rows=[...data.candidates.filter(c=>c.nominationId===n.id)].sort((a,b)=>b.votes-a.votes).slice(0,3);
      card.querySelectorAll('.result-row img').forEach((img,i)=>{if(rows[i])bindPhoto(img,'candidates',rows[i].id);});
    });
  };
  const renderMyChoicesWithPhotos = renderMyChoices;
  renderMyChoices = function(){
    renderMyChoicesWithPhotos();
    const chosen=data.nominations.map(n=>candById(userVotes[n.id])).filter(Boolean);
    mySection.querySelectorAll('.my-choice').forEach((card,i)=>{if(chosen[i])bindPhoto(card.querySelector('img'),'candidates',chosen[i].id);});
  };
  // Перед редактированием и копированием загружаем исходное фото, чтобы не стереть его.
  for(const [handler,kind] of [['editNom','nominations'],['editCand','candidates']]){
    const original=window[handler];
    window[handler]=async id=>{
      try {await getPhoto(kind,id); if(user && admin) original(id);}
      catch(err){console.error(err);toast('Не удалось загрузить фото. Повторите попытку.');}
    };
  }
  const editNomWithPhoto=window.editNom;
  window.editNom=async id=>{
    await editNomWithPhoto(id);
    if(document.getElementById('nomId').value===id)
      document.getElementById('nomFeature').value=nomById(id)?.featuredPosition||'';
  };
  document.getElementById('existingCandidate').addEventListener('change',event=>{
    const select=event.currentTarget, id=select.value;
    if(!id || photoCache.has(photoKey('candidates',id))) return;
    event.stopImmediatePropagation();
    getPhoto('candidates',id).then(()=>{
      if(select.value===id) select.dispatchEvent(new Event('change',{bubbles:true}));
    }).catch(err=>{console.error(err);if(select.value===id)select.value='';toast('Не удалось загрузить фото кандидата');});
  },true);
  async function refresh(){
    if(!client) return;
    if(refreshing){refreshAgain=true; return;}
    refreshing=true;
    const currentUser=user;
    try {
      const requests = [client.from('award_nominations').select('id,title,icon,description,featured_position,created_at,sort_order').order('sort_order').order('created_at').order('id'), client.from('award_candidates').select('id,nomination_id,name,description,social,created_at').order('created_at')];
      if(currentUser) requests.push(client.from('award_votes').select('nomination_id,candidate_id'), client.from('award_admins').select('user_id').eq('user_id',currentUser.id).maybeSingle());
      const results=await Promise.all(requests);
      for(const result of results) if(result.error) throw result.error;
      if ((user?.id || null) !== (currentUser?.id || null)) {refreshAgain=true; return;}
      const isCurrentAdmin=!!(currentUser && results[3].data);
      let totals={};
      if(isCurrentAdmin){
        const result=await client.rpc('award_vote_totals');
        if(result.error) throw result.error;
        if (user?.id !== currentUser.id) {refreshAgain=true; return;}
        totals=Object.fromEntries(result.data.map(x=>[x.candidate_id,Number(x.votes)]));
      }
      data.nominations=results[0].data.map(n=>({id:n.id,title:n.title,icon:n.icon,desc:n.description,featuredPosition:n.featured_position,image:photoCache.get(photoKey('nominations',n.id)) ?? blankPhoto}));
      data.candidates=results[1].data.map(c=>({id:c.id,nominationId:c.nomination_id,name:c.name,desc:c.description,image:photoCache.get(photoKey('candidates',c.id)) ?? blankPhoto,social:c.social,votes:totals[c.id]||0}));
      const existing = document.getElementById('existingCandidate');
      const selected = existing.value;
      existing.replaceChildren(new Option('Новый кандидат — заполнить вручную', ''));
      data.candidates.forEach(c => existing.add(new Option(`${c.name} — ${nomById(c.nominationId)?.title || 'номинация'}`, c.id)));
      if ([...existing.options].some(o => o.value === selected)) existing.value = selected;
      userVotes=currentUser ? Object.fromEntries(results[2].data.map(v=>[v.nomination_id,v.candidate_id])) : {};
      admin=isCurrentAdmin; isAdmin=admin;
      renderVisibility(); renderAll(); updateAuth();
      if(admin && user) void refreshUniqueVoters();
    } finally {
      refreshing=false;
      if(refreshAgain){refreshAgain=false; setTimeout(()=>refresh().catch(problem),0);}
    }
  }
  // После голосования обновляем только небольшие данные голосов, без повторной загрузки фотографий.
  // Только агрегированное число; Supabase отдельно проверяет права администратора.
  let voterCountRequest=0;
  async function refreshUniqueVoters(){
    const currentUser=user, request=++voterCountRequest;
    if (!currentUser || !admin) return;
    const count=document.getElementById('uniqueVotersCount');
    try {
      const result=await client.rpc('award_unique_voter_count');
      if(result.error) throw result.error;
      if(request===voterCountRequest && user?.id===currentUser.id && admin)
        count.textContent=Number(result.data).toLocaleString('ru-RU');
    } catch(error){
      console.error('Не удалось получить число проголосовавших:',error);
      if(request===voterCountRequest && user?.id===currentUser.id && admin) count.textContent='—';
    }
  }
  async function refreshVotes(){
    const currentUser = user;
    if (!currentUser) return;
    const requests = [client.from('award_votes').select('nomination_id,candidate_id')];
    if (admin) requests.push(client.rpc('award_vote_totals'));
    const results = await Promise.all(requests);
    for (const result of results) if (result.error) throw result.error;
    if (user?.id !== currentUser.id) return;
    userVotes = Object.fromEntries(results[0].data.map(v => [v.nomination_id, v.candidate_id]));
    if (admin) {
      const totals = Object.fromEntries(results[1].data.map(x => [x.candidate_id, Number(x.votes)]));
      data.candidates.forEach(c => { c.votes = totals[c.id] || 0; });
    }
    renderVisibility(); renderAll();
    if(admin && user) void refreshUniqueVoters();
  }
  const resultsEyebrow = document.querySelector('#results .eyebrow');
  if (resultsEyebrow) resultsEyebrow.textContent = '03 — Результаты для администраторов';
  const resultsText = document.querySelector('#results .section-head p');
  if (resultsText) resultsText.textContent = 'Обновляются после твоего голосования или обновления страницы.';
  const originalVote=window.onVoteClick;
  window.onVoteClick=(event,id)=>{
    if(votingClosed()){toast('Голосование завершено');updateDeadlineUI();return;}
    if(!client){ toast('⚠ Не удалось подключить сервис голосования'); return; }
    if(!user){ toast('Войдите через Google, чтобы проголосовать'); return; }
    originalVote(event,id);
  };
  capture(document.getElementById('voteConfirmBtn'),'click',async()=>{
    if(!user || !pendingVote) return;
    if(votingClosed()){closeModal('voteModal');pendingVote=null;toast('Голосование завершено');updateDeadlineUI();return;}
    const c=candById(pendingVote.candId); if(!c) return;
    const button=document.getElementById('voteConfirmBtn'); button.disabled=true;
    try {
      let result;
      if(pendingVote.action==='revoke') result=await client.from('award_votes').delete().eq('user_id',user.id).eq('nomination_id',c.nominationId);
      else result=await client.from('award_votes').upsert({user_id:user.id,nomination_id:c.nominationId,candidate_id:c.id},{onConflict:'user_id,nomination_id'});
      if(result.error && result.error.message?.includes('Голосование завершено')) {
        closeModal('voteModal'); pendingVote=null; toast('Голосование завершено'); updateDeadlineUI(); return;
      }
      if(result.error) throw result.error;
      closeModal('voteModal'); pendingVote=null; toast('✓ Голос сохранён');
      try { await refreshVotes(); } catch(err) { console.error(err); toast('Голос сохранён, но данные не обновились. Обновите страницу.'); }
    } finally { button.disabled=false; }
  });
  async function openCloudAdmin(){
    if(!client) throw new Error('Supabase unavailable');
    if(!user){ toast('Сначала войдите через Google'); return; }
    if(!admin){ toast('У этого аккаунта пока нет прав администратора'); return; }
    delete document.getElementById('candForm').dataset.targetNomination;
    renderAdmin(); openModal('adminModal');
  }
  ['adminBtn','adminBtn2'].forEach(id=>capture(document.getElementById(id),'click',openCloudAdmin));
  capture(document.getElementById('logoutBtn'),'click',()=>closeModal('adminModal'));
  const requireAdmin=()=>{ if(!admin || !user) throw new Error('Admin access required'); };
  // Управление общим порядком номинаций. Каждое изменение проверяется в базе.
  const renderAdminOriginal = renderAdmin;
  let movingNomination = false;
  renderAdmin = function(){
    renderAdminOriginal();
    const items = document.querySelectorAll('#adminNomsList .admin-item');
    items.forEach((item,index)=>{
      const nomination=data.nominations[index], actions=item.querySelector('.ai-actions');
      if(!nomination || !actions) return;
      const group=document.createElement('div'); group.className='nom-order-actions';
      for(const [direction,symbol,label] of [['up','↑','Переместить выше'],['down','↓','Переместить ниже']]){
        const button=document.createElement('button');
        button.type='button'; button.className='icon-btn nom-order-btn'; button.textContent=symbol;
        button.title=label; button.setAttribute('aria-label',label+': '+nomination.title);
        button.disabled=movingNomination || (direction==='up' ? index===0 : index===data.nominations.length-1);
        button.addEventListener('click',async()=>{
          if(movingNomination || !admin || !user)return;
          movingNomination=true;
          document.querySelectorAll('.nom-order-btn').forEach(b=>b.disabled=true);
          try {
            const result=await client.rpc('award_move_nomination',{p_id:nomination.id,p_direction:direction});
            if(result.error)throw result.error;
            if(!result.data)toast('Номинация уже находится у края списка');
            await refresh();
          } catch(error){problem(error);}
          finally {movingNomination=false;renderAdmin();}
        });
        group.appendChild(button);
      }
      actions.prepend(group);
    });
  };

  capture(document.getElementById('nomForm'),'submit',async()=>{
    requireAdmin();
    const id=$('#nomId').value;
    const record={title:$('#nomTitle').value.trim(),icon:$('#nomIcon').value.trim()||'🏆',description:$('#nomDesc').value.trim(),image_url:$('#nomImageUrl').value.trim(),featured_position:$('#nomFeature').value || null};
    const result=id ? await client.from('award_nominations').update(record).eq('id',id) : await client.from('award_nominations').insert(record);
    if(result.error?.message?.includes('top_feature_limit')) {toast('Сверху можно разместить только две номинации');return;}
    if(result.error?.code==='23505') {toast('Нижний титул уже назначен другой номинации');return;}
    if(result.error) throw result.error;
    updatePhotoCache('nominations',id,record.image_url);
    resetNomForm(); await refresh(); renderAdmin(); toast('✓ Номинация сохранена');
  });
  document.getElementById('existingCandidate').addEventListener('change', event => {
    const c = candById(event.target.value);
    if (!c) return;
    $('#candId').value = '';
    $('#candName').value = c.name;
    $('#candDesc').value = c.desc || '';
    $('#candImageUrl').value = c.image || '';
    $('#candSocial').value = c.social || '';
    $('#candPreview').src = c.image || '';
    $('#candPreview').hidden = !c.image;
    const target = document.getElementById('candForm').dataset.targetNomination;
    $('#candNom').value = target && target !== c.nominationId ? target : '';
    $('#candFormTitle').textContent = '➕ Добавить в другую номинацию';
    $('#candSubmit').textContent = 'Добавить кандидата';
    $('#candCancel').hidden = false;
  });
  capture(document.getElementById('candForm'),'submit',async()=>{
    requireAdmin();
    const id=$('#candId').value;
    const record={name:$('#candName').value.trim(),nomination_id:$('#candNom').value,description:$('#candDesc').value.trim(),image_url:$('#candImageUrl').value.trim(),social:$('#candSocial').value.trim()};
    if(!record.nomination_id) {toast('Выберите номинацию');return;}
    const source = candById($('#existingCandidate').value);
    if (!id && source && source.nominationId === record.nomination_id) {
      toast('Выберите другую номинацию — в этой кандидат уже есть'); return;
    }
    // Не позволяем переносить кандидата с уже поданными голосами между номинациями.
    const result=id ? await client.from('award_candidates').update(record).eq('id',id) : await client.from('award_candidates').insert(record);
    if(result.error) throw result.error;
    updatePhotoCache('candidates',id,record.image_url);
    delete document.getElementById('candForm').dataset.targetNomination;
    resetCandForm(); await refresh(); renderAdmin(); toast('✓ Кандидат сохранён');
  });
  window.delNom=async id=>{
    try {requireAdmin(); const n=nomById(id); if(!confirm(`Удалить номинацию «${n?.title||''}», её кандидатов и голоса?`))return;
      const r=await client.from('award_nominations').delete().eq('id',id); if(r.error)throw r.error; await refresh(); renderAdmin(); toast('Номинация удалена');
    }catch(e){problem(e);}
  };
  window.delCand=async id=>{
    try {requireAdmin(); const c=candById(id); if(!confirm(`Удалить кандидата «${c?.name||''}» и его голоса?`))return;
      const r=await client.from('award_candidates').delete().eq('id',id); if(r.error)throw r.error; await refresh(); renderAdmin(); toast('Кандидат удалён');
    }catch(e){problem(e);}
  };
  async function init(){
    if(!window.supabase){toast('⚠ Не загрузилась библиотека Supabase — проверьте интернет'); return;}
    client=window.supabase.createClient(url,key);
    const {data:sessionData,error}=await client.auth.getSession(); if(error)throw error;
    user=sessionData.session?.user||null;
    await refresh();
    client.auth.onAuthStateChange((_event,session)=>{
      const nextUser=session?.user||null;
      if ((user?.id || null) === (nextUser?.id || null)) { user=nextUser; return; }
      user=nextUser;
      admin=false; isAdmin=false; userVotes={};
      data.candidates.forEach(c => { c.votes = 0; });
      updateAuth(); renderVisibility(); renderAll();
      if (!user) closeModal('adminModal');
      setTimeout(()=>refresh().catch(problem),0);
    });
    // Большие изображения не перезапрашиваются каждые 30 секунд.
  }
  init().catch(problem);
})();
