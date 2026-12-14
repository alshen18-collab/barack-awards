/* Общие данные BARAK AWARDS — Supabase. Код и ключ публичные; доступ защищают политики базы. */
(() => {
  const url = 'https://ydwcxzxowcjqfmtrryao.supabase.co';
  const key = 'sb_publishable_T-3eLORmTKBGjrZ5qzZCag_fKXFJmnG';
  let client = null, user = null, admin = false, refreshing = false, refreshAgain = false;
  const authButton = document.createElement('button');
  authButton.className = 'btn btn-ghost';
  authButton.textContent = 'Войти через Google';
  document.querySelector('.header-actions').prepend(authButton);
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
    const option=document.querySelector('#sortSelect option[value="votes"]');
    option.hidden=!(admin && user);
    if (!admin && sortMode === 'votes') {sortMode='name'; document.getElementById('sortSelect').value='name';}
    renderMyChoices();
  }
  renderVisibility();
  // Убираем общий фильтр из раздела голосования, оставляя отдельные номинации.
  const originalRenderChips = renderChips;
  renderChips = function(){
    originalRenderChips();
    document.querySelector('#chips .chip')?.remove();
  };
  renderChips();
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
  // Большие фотографии загружаются отдельно от списка и не перекачиваются каждые 30 секунд.
  const nominationImages = new Map(), candidateImages = new Map();
  const imagePlaceholder = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';
  let imagesReady = false, imagesLoading = false, imagesLoadedAt = 0;
  async function loadImages(){
    if (imagesLoading || (imagesReady && Date.now() - imagesLoadedAt < 300000)) return;
    imagesLoading = true;
    try {
      const [noms, candidates] = await Promise.all([
        client.from('award_nominations').select('id,image_url'),
        client.from('award_candidates').select('id,image_url')
      ]);
      if (noms.error) throw noms.error;
      if (candidates.error) throw candidates.error;
      nominationImages.clear(); candidateImages.clear();
      noms.data.forEach(x => nominationImages.set(x.id, x.image_url || ''));
      candidates.data.forEach(x => candidateImages.set(x.id, x.image_url || ''));
      data.nominations.forEach(n => { n.image = nominationImages.get(n.id) || ''; });
      data.candidates.forEach(c => { c.image = candidateImages.get(c.id) || ''; });
      imagesReady = true; imagesLoadedAt = Date.now();
      renderAll(); renderMyChoices();
    } finally { imagesLoading = false; }
  }
  // Не открываем форму редактирования существующей записи, пока её фото не загружено:
  // иначе пустое поле могло бы случайно перезаписать сохранённую фотографию.
  for (const key of ['editNom', 'editCand']) {
    const original = window[key];
    window[key] = id => {
      if (!imagesReady) { toast('Фотографии ещё загружаются, попробуйте через несколько секунд'); return; }
      original(id);
    };
  }
  document.getElementById('existingCandidate').addEventListener('change', event => {
    if (!imagesReady && event.target.value) {
      event.stopImmediatePropagation(); event.target.value = '';
      toast('Фотографии ещё загружаются, попробуйте через несколько секунд');
    }
  }, true);
  async function refresh(){
    if(!client) return;
    if(refreshing){refreshAgain=true; return;}
    refreshing=true;
    const currentUser=user;
    try {
      const requests = [client.from('award_nominations').select('id,title,icon,description,created_at').order('created_at'), client.from('award_candidates').select('id,nomination_id,name,description,social,created_at').order('created_at')];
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
      data.nominations=results[0].data.map(n=>({id:n.id,title:n.title,icon:n.icon,desc:n.description,image:nominationImages.get(n.id) ?? (imagesReady ? '' : imagePlaceholder)}));
      data.candidates=results[1].data.map(c=>({id:c.id,nominationId:c.nomination_id,name:c.name,desc:c.description,image:candidateImages.get(c.id) ?? (imagesReady ? '' : imagePlaceholder),social:c.social,votes:totals[c.id]||0}));
      const existing = document.getElementById('existingCandidate');
      const selected = existing.value;
      existing.replaceChildren(new Option('Новый кандидат — заполнить вручную', ''));
      data.candidates.forEach(c => existing.add(new Option(`${c.name} — ${nomById(c.nominationId)?.title || 'номинация'}`, c.id)));
      if ([...existing.options].some(o => o.value === selected)) existing.value = selected;
      userVotes=currentUser ? Object.fromEntries(results[2].data.map(v=>[v.nomination_id,v.candidate_id])) : {};
      admin=isCurrentAdmin; isAdmin=admin;
      renderVisibility(); renderAll(); updateAuth();
      loadImages().catch(problem);
    } finally {
      refreshing=false;
      if(refreshAgain){refreshAgain=false; setTimeout(()=>refresh().catch(problem),0);}
    }
  }
  const originalVote=window.onVoteClick;
  window.onVoteClick=(event,id)=>{
    if(!client){ toast('⚠ Не удалось подключить сервис голосования'); return; }
    if(!user){ toast('Войдите через Google, чтобы проголосовать'); return; }
    originalVote(event,id);
  };
  capture(document.getElementById('voteConfirmBtn'),'click',async()=>{
    if(!user || !pendingVote) return;
    const c=candById(pendingVote.candId); if(!c) return;
    const button=document.getElementById('voteConfirmBtn'); button.disabled=true;
    try {
      let result;
      if(pendingVote.action==='revoke') result=await client.from('award_votes').delete().eq('user_id',user.id).eq('nomination_id',c.nominationId);
      else result=await client.from('award_votes').upsert({user_id:user.id,nomination_id:c.nominationId,candidate_id:c.id},{onConflict:'user_id,nomination_id'});
      if(result.error) throw result.error;
      closeModal('voteModal'); pendingVote=null; await refresh(); toast('✓ Голос сохранён');
    } finally { button.disabled=false; }
  });
  async function openCloudAdmin(){
    if(!client) throw new Error('Supabase unavailable');
    if(!user){ toast('Сначала войдите через Google'); return; }
    await refresh();
    if(!admin){ toast('У этого аккаунта пока нет прав администратора'); return; }
    delete document.getElementById('candForm').dataset.targetNomination;
    renderAdmin(); openModal('adminModal');
  }
  ['adminBtn','adminBtn2'].forEach(id=>capture(document.getElementById(id),'click',openCloudAdmin));
  capture(document.getElementById('logoutBtn'),'click',()=>closeModal('adminModal'));
  const requireAdmin=()=>{ if(!admin || !user) throw new Error('Admin access required'); };
  capture(document.getElementById('nomForm'),'submit',async()=>{
    requireAdmin();
    const id=$('#nomId').value;
    const record={title:$('#nomTitle').value.trim(),icon:$('#nomIcon').value.trim()||'🏆',description:$('#nomDesc').value.trim(),image_url:$('#nomImageUrl').value.trim()};
    const result=id ? await client.from('award_nominations').update(record).eq('id',id) : await client.from('award_nominations').insert(record);
    if(result.error) throw result.error;
    imagesLoadedAt=0; resetNomForm(); await refresh(); renderAdmin(); toast('✓ Номинация сохранена');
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
    delete document.getElementById('candForm').dataset.targetNomination;
    imagesLoadedAt=0; resetCandForm(); await refresh(); renderAdmin(); toast('✓ Кандидат сохранён');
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
      user=session?.user||null;
      admin=false; isAdmin=false; userVotes={}; updateAuth(); renderVisibility(); renderAll();
      if (!user) closeModal('adminModal');
      setTimeout(()=>refresh().catch(problem),0);
    });
    setInterval(()=>refresh().catch(problem),30000);
  }
  init().catch(problem);
})();
