/* =========================================================
   BOMB — follow.js
   نظام المتابعة، الاقتراحات، قوائم المتابعين/المتابَعين
   ========================================================= */

function followButtonHtml(userId, extraClass) {
  if (userId === state.user.id) return '';
  const isFollowing = state.followingIds.has(userId);
  return `<button type="button" class="btn-follow btn-sm ${isFollowing ? 'following' : ''} ${extraClass || ''}" data-action="toggle-follow" data-follow-user-id="${userId}">${isFollowing ? 'إلغاء المتابعة' : 'متابعة'}</button>`;
}

function syncFollowButtons(userId, isFollowing) {
  document.querySelectorAll(`[data-follow-user-id="${userId}"]`).forEach((btn) => {
    btn.classList.toggle('following', isFollowing);
    btn.textContent = isFollowing ? 'إلغاء المتابعة' : 'متابعة';
  });
  if (state.viewingProfile && state.viewingProfile.id === userId) {
    const el = $('#public-followers-count');
    if (el) el.textContent = Math.max(0, parseInt(el.textContent || '0', 10) + (isFollowing ? 1 : -1));
  }
}

async function followUser(userId) {
  const { error } = await sb.from('follows').insert({ follower_id: state.user.id, following_id: userId });
  if (error) { showToast('فشل المتابعة: ' + error.message, 'error'); return false; }
  state.followingIds.add(userId);
  syncFollowButtons(userId, true);
  return true;
}

async function unfollowUser(userId) {
  const { error } = await sb.from('follows').delete().eq('follower_id', state.user.id).eq('following_id', userId);
  if (error) { showToast('فشل: ' + error.message, 'error'); return false; }
  state.followingIds.delete(userId);
  syncFollowButtons(userId, false);
  return true;
}

async function handleFollowButtonClick(btn) {
  const userId = btn.dataset.followUserId;
  if (!userId || userId === state.user.id) return;
  btn.disabled = true;
  if (btn.classList.contains('following')) await unfollowUser(userId);
  else await followUser(userId);
  btn.disabled = false;
}

/* ---------------------------- الاقتراحات ---------------------------- */

function suggestionCardHtml(p) {
  return `<div class="suggestion-card">
    <img class="avatar avatar-md pressable" src="${escapeHtml(p.avatar_url || defaultAvatarDataUri())}" alt="" data-action="open-profile" data-username="${escapeHtml(p.username)}">
    <div class="display-name">${escapeHtml(p.display_name)}</div>
    <div class="username">@${escapeHtml(p.username)}</div>
    ${followButtonHtml(p.id, 'btn-block')}
  </div>`;
}

function sidebarSuggestionRowHtml(p) {
  return `<div class="suggestion-row">
    <img class="avatar avatar-sm pressable" src="${escapeHtml(p.avatar_url || defaultAvatarDataUri())}" alt="" data-action="open-profile" data-username="${escapeHtml(p.username)}">
    <div class="info">
      <div class="display-name">${escapeHtml(p.display_name)}</div>
      <div class="username">@${escapeHtml(p.username)}</div>
    </div>
    ${followButtonHtml(p.id)}
  </div>`;
}

function renderSidebarMiniProfile() {
  const el = $('#sidebar-mini-profile');
  if (!el || !state.profile) return;
  el.innerHTML = `
    <img class="avatar avatar-md" src="${escapeHtml(state.profile.avatar_url || defaultAvatarDataUri())}" alt="">
    <div class="info">
      <div class="display-name">${escapeHtml(state.profile.display_name)}</div>
      <div class="username">@${escapeHtml(state.profile.username)}</div>
    </div>`;
}

async function loadSuggestions() {
  const { data, error } = await sb.from('profiles').select('*').neq('id', state.user.id).order('created_at', { ascending: false }).limit(30);
  if (error) return;
  const suggestions = data.filter((p) => !state.followingIds.has(p.id)).slice(0, 8);

  const row = $('#suggestions-row');
  if (!suggestions.length) {
    row.classList.add('hidden');
  } else {
    row.classList.remove('hidden');
    $('#suggestions-track').innerHTML = suggestions.map(suggestionCardHtml).join('');
  }

  const sidebarList = $('#sidebar-suggestions-list');
  if (sidebarList) {
    const sidebarOnes = suggestions.slice(0, 5);
    sidebarList.innerHTML = sidebarOnes.length
      ? sidebarOnes.map(sidebarSuggestionRowHtml).join('')
      : '<p class="muted" style="font-size:.82rem">لا توجد اقتراحات جديدة الآن.</p>';
  }
  renderSidebarMiniProfile();
}

/* ---------------------------- إحصائيات الملف الشخصي ---------------------------- */

async function getFollowerCount(userId) {
  const { count } = await sb.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', userId);
  return count || 0;
}
async function getFollowingCount(userId) {
  const { count } = await sb.from('follows').select('id', { count: 'exact', head: true }).eq('follower_id', userId);
  return count || 0;
}
async function getPostCount(userId) {
  const { count } = await sb.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', userId);
  return count || 0;
}

async function loadProfileStats(userId, prefix) {
  const [followers, following, posts] = await Promise.all([
    getFollowerCount(userId), getFollowingCount(userId), getPostCount(userId),
  ]);
  $(`#${prefix}-posts-count`).textContent = posts;
  $(`#${prefix}-followers-count`).textContent = followers;
  $(`#${prefix}-following-count`).textContent = following;
}

/* ---------------------------- قائمة المتابعين / المتابَعين ---------------------------- */

async function openFollowListModal(userId, type) {
  $('#follow-list-title').textContent = type === 'followers' ? 'المتابعون' : 'يتابع';
  $('#follow-list-body').innerHTML = `<div style="text-align:center;padding:36px;"><span class="spinner"></span></div>`;
  openModal('modal-follow-list');

  let data, error;
  if (type === 'followers') {
    ({ data, error } = await sb.from('follows')
      .select('follower:profiles!follower_id(id,username,display_name,avatar_url)')
      .eq('following_id', userId));
  } else {
    ({ data, error } = await sb.from('follows')
      .select('following:profiles!following_id(id,username,display_name,avatar_url)')
      .eq('follower_id', userId));
  }
  if (error) { $('#follow-list-body').innerHTML = `<p class="muted" style="padding:20px;">${escapeHtml(error.message)}</p>`; return; }

  const profiles = (data || []).map((row) => (type === 'followers' ? row.follower : row.following)).filter(Boolean);
  if (!profiles.length) {
    $('#follow-list-body').innerHTML = `<p class="muted" style="padding:36px;text-align:center;">لا يوجد أحد هنا بعد.</p>`;
    return;
  }
  $('#follow-list-body').innerHTML = `<ul class="follow-list">${profiles.map((p) => `
    <li class="follow-list-item">
      <img class="avatar avatar-sm pressable" src="${escapeHtml(p.avatar_url || defaultAvatarDataUri())}" alt="" data-action="open-profile-modal" data-username="${escapeHtml(p.username)}">
      <div class="info" data-action="open-profile-modal" data-username="${escapeHtml(p.username)}">
        <div class="display-name">${escapeHtml(p.display_name)}</div>
        <div class="username">@${escapeHtml(p.username)}</div>
      </div>
      ${followButtonHtml(p.id)}
    </li>`).join('')}</ul>`;
}
