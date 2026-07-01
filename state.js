/* =========================================================
   BOMB — state.js
   الحالة العامة، عميل Supabase، والأدوات المشتركة بين كل الملفات
   ========================================================= */

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const state = {
  user: null,
  profile: null,
  followingIds: new Set(),
  currentCommunity: null,
  currentChatUser: null,
  conversationsCache: [],
  viewingProfile: null,
  realtimeChannel: null,
  composerTarget: null,
  mobileChatOpen: false,
  // Voice recording
  mediaRecorder: null,
  voiceChunks: [],
  voiceTimerInterval: null,
  voiceSeconds: 0,
  isRecording: false,
};

/* ---------------------------- اختصارات DOM ---------------------------- */

function $(sel) { return document.querySelector(sel); }
function $all(sel) { return document.querySelectorAll(sel); }

/* ---------------------------- أمان النصوص ---------------------------- */

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
  }[c]));
}

/* ---------------------------- تنسيق ---------------------------- */

function defaultAvatarDataUri() {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<rect width="100" height="100" fill="#DBDBDB"/>' +
    '<circle cx="50" cy="40" r="18" fill="#F5F5F5"/>' +
    '<rect x="22" y="64" width="56" height="30" rx="15" fill="#F5F5F5"/>' +
    '</svg>'
  );
}

function formatTime(iso) {
  try {
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return `منذ ${mins} د`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `منذ ${hours} س`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `منذ ${days} يوم`;
    return d.toLocaleDateString('ar', { day: '2-digit', month: '2-digit', year: '2-digit' });
  } catch (e) { return ''; }
}

function updateCountSpan(span, delta) {
  if (!span) return;
  span.textContent = (parseInt(span.textContent || '0', 10) + delta);
}

/* ---------------------------- إشعارات Toast ---------------------------- */

function showToast(message, type) {
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  $('#toast-container').appendChild(el);
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 250);
  }, 3800);
}

function showAuthMessage(msg, type) {
  const el = $('#auth-message');
  el.textContent = msg;
  el.classList.remove('hidden');
  el.classList.toggle('info', type === 'info');
}

function translateAuthError(msg) {
  if (/Invalid login credentials/i.test(msg)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (/Email not confirmed/i.test(msg)) return 'يجب تأكيد البريد الإلكتروني أولًا، أو عطّل "Confirm email" من إعدادات Supabase للتجربة السريعة.';
  if (/User already registered/i.test(msg)) return 'هذا البريد الإلكتروني مسجّل بالفعل.';
  return msg;
}

/* ---------------------------- المودالات ---------------------------- */

function openModal(id) { $('#' + id).classList.remove('hidden'); }
function closeModal(id) { $('#' + id).classList.add('hidden'); }

/* ---------------------------- التنقّل بين الأقسام ---------------------------- */

function showSection(name) {
  $all('.view-section').forEach((s) => s.classList.remove('active'));
  $('#section-' + name).classList.add('active');
}

function setActiveNav(name) {
  $all('.nav-tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
}

/* ---------------------------- الوضع الفاتح / الداكن ---------------------------- */

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('bomb_theme', theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

/* Prevent page scroll on mobile when app is active */
function lockBodyScroll() { document.body.classList.add('scroll-locked'); }
function unlockBodyScroll() { document.body.classList.remove('scroll-locked'); }
