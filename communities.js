/* =========================================================
   BOMB — communities.js
   إنشاء المجتمعات، الانضمام، والنشر داخلها
   ========================================================= */

function communityCardSkeleton() {
  return `<div class="community-card"><div class="skeleton sk-line" style="width:60%;height:16px;margin-bottom:8px;"></div><div class="skeleton sk-line" style="width:90%;"></div><div class="skeleton sk-line" style="width:40%;margin-top:10px;"></div></div>`;
}

async function loadCommunities() {
  $('#communities-list').innerHTML = Array(4).fill(communityCardSkeleton()).join('');
  $('#communities-empty').classList.add('hidden');

  const { data: communities, error } = await sb.from('communities').select('*').order('created_at', { ascending: false });
  if (error) { showToast('فشل تحميل المجتمعات: ' + error.message, 'error'); $('#communities-list').innerHTML = ''; return; }

  const { data: myMemberships } = await sb.from('community_members').select('community_id').eq('user_id', state.user.id);
  const myIds = new Set((myMemberships || []).map((m) => m.community_id));

  const { data: allMembers } = await sb.from('community_members').select('community_id');
  const counts = {};
  (allMembers || []).forEach((m) => { counts[m.community_id] = (counts[m.community_id] || 0) + 1; });

  $('#communities-list').innerHTML = communities.map((c) => `
    <div class="community-card">
      <h4>${escapeHtml(c.name)}</h4>
      <p class="muted">${escapeHtml(c.description || '')}</p>
      <div class="community-card-footer">
        <span class="member-count">${counts[c.id] || 0} عضو</span>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn btn-outline btn-sm" data-action="open-community" data-community-id="${c.id}">عرض</button>
          ${myIds.has(c.id)
            ? `<button type="button" class="btn btn-secondary btn-sm" data-action="leave-community" data-community-id="${c.id}">عضو</button>`
            : `<button type="button" class="btn btn-primary btn-sm" data-action="join-community" data-community-id="${c.id}">انضمام</button>`}
        </div>
      </div>
    </div>`).join('');
  $('#communities-empty').classList.toggle('hidden', communities.length > 0);
}

async function handleCreateCommunitySubmit(e) {
  e.preventDefault();
  const name = $('#community-name').value.trim();
  const description = $('#community-description').value.trim();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  const { data, error } = await sb.from('communities').insert({ name, description, creator_id: state.user.id }).select().single();
  btn.disabled = false;
  if (error) {
    if (/duplicate key|unique/i.test(error.message)) showToast('يوجد مجتمع بهذا الاسم بالفعل، اختر اسمًا آخر.', 'error');
    else showToast('فشل إنشاء المجتمع: ' + error.message, 'error');
    return;
  }
  await sb.from('community_members').insert({ community_id: data.id, user_id: state.user.id, role: 'admin' });
  closeModal('modal-create-community');
  e.target.reset();
  showToast('تم إنشاء المجتمع 🎉', 'success');
  loadCommunities();
}

async function handleJoinCommunity(btn) {
  const id = btn.dataset.communityId;
  const { error } = await sb.from('community_members').insert({ community_id: id, user_id: state.user.id });
  if (error) return showToast('فشل الانضمام: ' + error.message, 'error');
  showToast('انضممت إلى المجتمع', 'success');
  loadCommunities();
  if (state.currentCommunity === id) openCommunity(id);
}

async function handleLeaveCommunity(btn) {
  const id = btn.dataset.communityId;
  const { error } = await sb.from('community_members').delete().eq('community_id', id).eq('user_id', state.user.id);
  if (error) return showToast('فشل: ' + error.message, 'error');
  showToast('غادرت المجتمع', 'info');
  loadCommunities();
  if (state.currentCommunity === id) openCommunity(id);
}

async function openCommunity(id) {
  state.currentCommunity = id;
  showSection('community-detail');
  $('#community-header').innerHTML = `<div style="padding:18px;width:100%;"><div class="skeleton sk-line" style="width:40%;height:18px;margin-bottom:10px;"></div><div class="skeleton sk-line" style="width:70%;"></div></div>`;
  $('#community-posts-list').innerHTML = '';
  renderSkeletons($('#community-posts-list'), 2);

  const { data: community, error } = await sb.from('communities').select('*').eq('id', id).single();
  if (error) { showToast(error.message, 'error'); return; }
  const { data: membership } = await sb.from('community_members').select('id').eq('community_id', id).eq('user_id', state.user.id).maybeSingle();
  const { count } = await sb.from('community_members').select('id', { count: 'exact', head: true }).eq('community_id', id);

  $('#community-header').innerHTML = `
    <div class="community-icon-badge">${icon('users', 'icon-lg')}</div>
    <div style="flex:1;min-width:160px;">
      <h2>${escapeHtml(community.name)}</h2>
      <p class="muted">${escapeHtml(community.description || '')}</p>
      <p class="member-count" style="margin-top:6px;">${count || 0} عضو</p>
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap;">
      ${membership ? `<button type="button" class="btn btn-primary btn-sm" data-action="open-composer-community" data-community-id="${id}" data-community-name="${escapeHtml(community.name)}">${icon('plus', 'icon-sm')} منشور جديد</button>` : ''}
      ${membership
        ? `<button type="button" class="btn btn-secondary btn-sm" data-action="leave-community" data-community-id="${id}">مغادرة</button>`
        : `<button type="button" class="btn btn-primary btn-sm" data-action="join-community" data-community-id="${id}">انضمام للمجتمع</button>`}
    </div>
  `;
  loadCommunityPosts(id);
}

async function loadCommunityPosts(id) {
  renderSkeletons($('#community-posts-list'), 2);
  $('#community-posts-empty').classList.add('hidden');
  const { data, error } = await sb.from('posts')
    .select('*, profiles(username,display_name,avatar_url)')
    .eq('community_id', id)
    .order('created_at', { ascending: false });
  if (error) { showToast(error.message, 'error'); $('#community-posts-list').innerHTML = ''; return; }
  await attachEngagement(data);
  renderPostList(data, $('#community-posts-list'));
  $('#community-posts-empty').classList.toggle('hidden', data.length > 0);
}
