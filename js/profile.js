/* =========================================================
   BOMB — profile.js
   ملفي الشخصي، الملفات العامة، رفع الصور، تعديل البيانات
   ========================================================= */

function syncAvatarDisplays() {
  const url = (state.profile && state.profile.avatar_url) || defaultAvatarDataUri();
  ['nav-avatar-img', 'bottom-nav-avatar-img', 'composer-trigger-avatar'].forEach((id) => {
    const el = $('#' + id);
    if (el) el.src = url;
  });
}

function renderMyProfileHeader() {
  if (!state.profile) return;
  $('#my-avatar').src = state.profile.avatar_url || defaultAvatarDataUri();
  $('#my-displayname').textContent = state.profile.display_name;
  $('#my-username').textContent = '@' + state.profile.username;
  $('#my-bio').textContent = state.profile.bio || '';
  $('#my-bio').classList.toggle('hidden', !state.profile.bio);
  syncAvatarDisplays();
  loadProfileStats(state.user.id, 'my');
}

async function loadMyPosts() {
  renderSkeletons($('#my-posts-list'), 3);
  $('#my-posts-empty').classList.add('hidden');
  const { data, error } = await sb.from('posts')
    .select('*, profiles(username,display_name,avatar_url)')
    .eq('author_id', state.user.id)
    .order('created_at', { ascending: false });
  if (error) { showToast(error.message, 'error'); $('#my-posts-list').innerHTML = ''; return; }
  await attachEngagement(data);
  renderPostList(data, $('#my-posts-list'));
  $('#my-posts-empty').classList.toggle('hidden', data.length > 0);
}

async function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  showToast('جاري رفع الصورة…', 'info');
  const url = await uploadImage(file, 'avatars');
  if (!url) return;
  const { error } = await sb.from('profiles').update({ avatar_url: url }).eq('id', state.user.id);
  if (error) return showToast(error.message, 'error');
  state.profile.avatar_url = url;
  $('#my-avatar').src = url;
  syncAvatarDisplays();
  showToast('تم تحديث صورتك', 'success');
}

function openEditProfileModal() {
  if (!state.profile) return;
  $('#edit-displayname').value = state.profile.display_name;
  $('#edit-bio').value = state.profile.bio || '';
  openModal('modal-edit-profile');
}

async function handleEditProfile(e) {
  e.preventDefault();
  const displayName = $('#edit-displayname').value.trim();
  const bio = $('#edit-bio').value.trim();
  if (!displayName) return;
  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  const { error } = await sb.from('profiles').update({ display_name: displayName, bio }).eq('id', state.user.id);
  btn.disabled = false;
  if (error) return showToast(error.message, 'error');
  state.profile.display_name = displayName;
  state.profile.bio = bio;
  $('#my-displayname').textContent = displayName;
  $('#my-bio').textContent = bio;
  $('#my-bio').classList.toggle('hidden', !bio);
  closeModal('modal-edit-profile');
  showToast('تم حفظ التعديلات', 'success');
}

/* ---------------------------- الملف الشخصي العام ---------------------------- */

async function openPublicProfile(profile) {
  if (profile.id === state.user.id) { switchView('profile'); return; }
  state.viewingProfile = profile;
  showSection('public-profile');

  $('#public-avatar').src = profile.avatar_url || defaultAvatarDataUri();
  $('#public-displayname').textContent = profile.display_name;
  $('#public-username').textContent = '@' + profile.username;
  $('#public-bio').textContent = profile.bio || '';
  $('#public-bio').classList.toggle('hidden', !profile.bio);

  loadProfileStats(profile.id, 'public');

  renderSkeletons($('#public-posts-list'), 3);
  $('#public-posts-empty').classList.add('hidden');
  const { data: posts, error } = await sb.from('posts')
    .select('*, profiles(username,display_name,avatar_url)')
    .eq('author_id', profile.id)
    .order('created_at', { ascending: false });
  if (error) { showToast(error.message, 'error'); $('#public-posts-list').innerHTML = ''; return; }
  await attachEngagement(posts);
  renderPostList(posts, $('#public-posts-list'));
  $('#public-posts-empty').classList.toggle('hidden', posts.length > 0);
}

async function openPublicProfileByUsername(username) {
  const clean = (username || '').trim().toLowerCase().replace(/^@/, '');
  if (!clean) return;
  const { data, error } = await sb.from('profiles').select('*').eq('username', clean).maybeSingle();
  if (error || !data) { showToast('المستخدم غير موجود.', 'error'); return; }
  openPublicProfile(data);
}

async function goToConversationWith(profile) {
  showSection('messages');
  setActiveNav('messages');
  await loadConversations();
  openConversation(profile.id, profile.username, profile.display_name, profile.avatar_url);
}
