/* =========================================================
   BOMB — auth.js
   تسجيل الدخول، إنشاء الحساب، الجلسة
   ========================================================= */

function showAuth() {
  $('#view-auth').classList.remove('hidden');
  $('#view-app').classList.add('hidden');
  unlockBodyScroll();
}

async function showApp() {
  $('#view-auth').classList.add('hidden');
  $('#view-app').classList.remove('hidden');
  lockBodyScroll();
  await loadFollowingIds();
  setupRealtimeMessages();
  switchView('feed');
}

function setAuthTab(tab) {
  $all('.auth-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#form-login').classList.toggle('active', tab === 'login');
  $('#form-signup').classList.toggle('active', tab === 'signup');
  $('#auth-message').classList.add('hidden');
}

async function loadMyProfile() {
  const { data, error } = await sb.from('profiles').select('*').eq('id', state.user.id).single();
  if (error) { console.error(error); return; }
  state.profile = data;
}

async function loadFollowingIds() {
  const { data, error } = await sb.from('follows').select('following_id').eq('follower_id', state.user.id);
  if (error) { console.error(error); state.followingIds = new Set(); return; }
  state.followingIds = new Set((data || []).map((f) => f.following_id));
}

async function handleLogin(e) {
  e.preventDefault();
  const email = $('#login-email').value.trim();
  const password = $('#login-password').value;
  const btn = $('#btn-login-submit');
  btn.disabled = true;
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  btn.disabled = false;
  if (error) { showAuthMessage(translateAuthError(error.message), 'error'); return; }
  state.user = data.user;
  await loadMyProfile();
  if (!state.profile) {
    showAuthMessage('تم تسجيل الدخول لكن لا يوجد ملف شخصي مرتبط بهذا الحساب.', 'error');
    return;
  }
  showApp();
}

async function handleSignup(e) {
  e.preventDefault();
  const username = $('#signup-username').value.trim().toLowerCase();
  const displayName = $('#signup-displayname').value.trim();
  const email = $('#signup-email').value.trim();
  const password = $('#signup-password').value;
  const btn = $('#btn-signup-submit');
  btn.disabled = true;

  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) {
    btn.disabled = false;
    showAuthMessage(translateAuthError(error.message), 'error');
    return;
  }

  if (!data.session) {
    btn.disabled = false;
    showAuthMessage('تم إنشاء الحساب! تحقق من بريدك الإلكتروني لتأكيده ثم سجّل الدخول، أو عطّل "Confirm email" من إعدادات Supabase للتجربة الفورية.', 'info');
    $('#login-email').value = email;
    setAuthTab('login');
    return;
  }

  state.user = data.user;
  const { error: profileError } = await sb.from('profiles').insert({
    id: data.user.id, username, display_name: displayName, bio: '',
  });
  btn.disabled = false;
  if (profileError) {
    showAuthMessage('تم إنشاء حساب الدخول، لكن فشل إنشاء الملف الشخصي: ' + profileError.message + ' (قد يكون اسم المستخدم مستخدمًا من قبل).', 'error');
    return;
  }
  await loadMyProfile();
  showApp();
  showToast('أهلًا بك في BOMB 💥', 'success');
}

async function handleLogout() {
  await sb.auth.signOut();
  if (state.realtimeChannel) { sb.removeChannel(state.realtimeChannel); state.realtimeChannel = null; }
  state.user = null;
  state.profile = null;
  state.followingIds = new Set();
  closeModal('modal-account-menu');
  showAuth();
}

async function initAuth() {
  if (!SUPABASE_URL || SUPABASE_URL.indexOf('ضع_') === 0 || !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.indexOf('ضع_') === 0) {
    showAuthMessage('لم يتم ضبط الاتصال بالسيرفر بعد. افتح ملف js/config.js وضع رابط ومفتاح مشروعك في Supabase.', 'error');
  }
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    state.user = session.user;
    await loadMyProfile();
    if (state.profile) { await showApp(); return; }
  }
  showAuth();

  sb.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') {
      state.user = null; state.profile = null;
      showAuth();
    }
  });
}
