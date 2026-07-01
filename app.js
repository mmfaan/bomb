/* =========================================================
   BOMB — app.js
   نقطة التشغيل: التنقل بين الأقسام، تفويض الأحداث، بدء التطبيق
   ========================================================= */

function switchView(name) {
  showSection(name);
  setActiveNav(name);
  if (name === 'feed') loadFeed();
  if (name === 'communities') loadCommunities();
  if (name === 'messages') loadConversations();
  if (name === 'profile') { renderMyProfileHeader(); loadMyPosts(); }
}

function injectEmptyStateIcons() {
  document.querySelectorAll('[data-empty-icon]').forEach((el) => {
    if (el.querySelector('svg')) return;
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.emptyIcon, 'icon-lg'));
  });
}

/* ---------------------------- تفويض النقرات العام ---------------------------- */

function handleGlobalClick(e) {
  const openDropdown = document.querySelector('.dropdown-menu');
  if (openDropdown && !e.target.closest('.dropdown-menu') && !e.target.closest('[data-action="toggle-post-menu"]')) {
    closeAnyDropdown();
  }
  if (!e.target.closest('.nav-search-wrap')) closeNavSearchDropdown();

  const navBtn = e.target.closest('[data-action="switch-view"]');
  if (navBtn) return switchView(navBtn.dataset.view);

  const searchNavBtn = e.target.closest('[data-action="open-search-modal"]');
  if (searchNavBtn) return openSearchModal();

  const composerNavBtn = e.target.closest('[data-action="open-composer-global"]');
  if (composerNavBtn) return openComposer(null, null);

  const dbl = e.target.closest('[data-action="dbltap-like"]');
  if (dbl) {
    const now = Date.now();
    const last = parseInt(dbl.dataset.lastTap || '0', 10);
    dbl.dataset.lastTap = String(now);
    if (now - last < 320) {
      handleDoubleTapLike(dbl);
    }
    // لا نعيد هنا — نسمح لأحداث أخرى بالوصول إلى المستمعين الآخرين إن وُجدت
    return;
  }

  const likeBtn = e.target.closest('[data-action="toggle-like"]');
  if (likeBtn) return handleToggleLike(likeBtn, false);

  const commentToggle = e.target.closest('[data-action="toggle-comments"]');
  if (commentToggle) return handleToggleComments(commentToggle);

  const postMenuBtn = e.target.closest('[data-action="toggle-post-menu"]');
  if (postMenuBtn) return togglePostMenu(postMenuBtn);

  const deleteBtn = e.target.closest('[data-action="delete-post"]');
  if (deleteBtn) return handleDeletePost(deleteBtn);

  const authorBtn = e.target.closest('.post-author-name');
  if (authorBtn && authorBtn.dataset.username) return openPublicProfileByUsername(authorBtn.dataset.username);

  const followBtn = e.target.closest('[data-action="toggle-follow"]');
  if (followBtn) return handleFollowButtonClick(followBtn);

  const openProfileEl = e.target.closest('[data-action="open-profile"]');
  if (openProfileEl) return openPublicProfileByUsername(openProfileEl.dataset.username);

  const openProfileModalEl = e.target.closest('[data-action="open-profile-modal"]');
  if (openProfileModalEl) {
    closeModal('modal-follow-list');
    closeModal('modal-search');
    return openPublicProfileByUsername(openProfileModalEl.dataset.username);
  }

  const followersBtn = e.target.closest('[data-action="open-followers"]');
  if (followersBtn) {
    const isPublic = !!followersBtn.closest('#section-public-profile');
    const uid = isPublic ? (state.viewingProfile && state.viewingProfile.id) : state.user.id;
    if (uid) openFollowListModal(uid, 'followers');
    return;
  }
  const followingBtn = e.target.closest('[data-action="open-following"]');
  if (followingBtn) {
    const isPublic = !!followingBtn.closest('#section-public-profile');
    const uid = isPublic ? (state.viewingProfile && state.viewingProfile.id) : state.user.id;
    if (uid) openFollowListModal(uid, 'following');
    return;
  }

  const joinBtn = e.target.closest('[data-action="join-community"]');
  if (joinBtn) return handleJoinCommunity(joinBtn);
  const leaveBtn = e.target.closest('[data-action="leave-community"]');
  if (leaveBtn) return handleLeaveCommunity(leaveBtn);
  const openCommBtn = e.target.closest('[data-action="open-community"]');
  if (openCommBtn) return openCommunity(openCommBtn.dataset.communityId);
  const composeCommBtn = e.target.closest('[data-action="open-composer-community"]');
  if (composeCommBtn) return openComposer(composeCommBtn.dataset.communityId, composeCommBtn.dataset.communityName);

  const convoItem = e.target.closest('.conversation-item');
  if (convoItem) return openConversation(convoItem.dataset.userId, convoItem.dataset.username, convoItem.dataset.displayname, convoItem.dataset.avatar);
}

/* ---------------------------- ربط الأحداث الثابتة ---------------------------- */

function bindStaticEvents() {
  // المصادقة
  $('#btn-show-login').addEventListener('click', () => setAuthTab('login'));
  $('#btn-show-signup').addEventListener('click', () => setAuthTab('signup'));
  $('#form-login').addEventListener('submit', handleLogin);
  $('#form-signup').addEventListener('submit', handleSignup);

  // الوضع الفاتح/الداكن
  $all('.theme-toggle').forEach((btn) => btn.addEventListener('click', toggleTheme));

  // البحث
  $('#form-nav-search').addEventListener('submit', handleNavSearchSubmit);
  $('#nav-search-input').addEventListener('input', handleNavSearchInput);
  $('#search-modal-input').addEventListener('input', handleSearchModalInput);

  // إنشاء منشور
  $('#form-composer').addEventListener('submit', handleComposerSubmit);
  $('#composer-image').addEventListener('change', (e) => { $('#composer-image-name').textContent = e.target.files[0] ? e.target.files[0].name : ''; });
  $('#composer-trigger').addEventListener('click', () => openComposer(null, null));

  // المجتمعات
  $('#btn-open-create-community').addEventListener('click', () => openModal('modal-create-community'));
  $('#form-create-community').addEventListener('submit', handleCreateCommunitySubmit);
  $('#btn-back-communities').addEventListener('click', () => switchView('communities'));

  // الرسائل
  $('#form-send-message').addEventListener('submit', handleSendMessage);
  $('#btn-chat-back').addEventListener('click', closeMobileChat);

  // زر التسجيل الصوتي
  $('#btn-voice-record').addEventListener('click', () => {
    if (state.isRecording) {
      stopVoiceRecording(true);
    } else {
      startVoiceRecording();
    }
  });
  $('#btn-send-voice').addEventListener('click', () => stopVoiceRecording(true));
  $('#btn-cancel-voice').addEventListener('click', () => stopVoiceRecording(false));

  // الملف الشخصي
  $('#avatar-input').addEventListener('change', handleAvatarUpload);
  $('#btn-open-edit-profile').addEventListener('click', openEditProfileModal);
  $('#form-edit-profile').addEventListener('submit', handleEditProfile);
  $('#btn-open-account-menu').addEventListener('click', () => openModal('modal-account-menu'));
  $('#btn-logout').addEventListener('click', handleLogout);
  $('#btn-back-from-public').addEventListener('click', () => switchView('feed'));
  $('#btn-message-user').addEventListener('click', () => { if (state.viewingProfile) goToConversationWith(state.viewingProfile); });

  // إغلاق المودالات
  $all('[data-close-modal]').forEach((btn) => btn.addEventListener('click', () => closeModal(btn.dataset.closeModal)));
  $all('.modal-overlay').forEach((overlay) => overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.add('hidden'); }));

  // تفويض عام للنقرات وللتعليقات
  document.body.addEventListener('click', handleGlobalClick);
  document.body.addEventListener('submit', (e) => {
    const form = e.target.closest('.form-add-comment');
    if (form) { e.preventDefault(); handleAddComment(form); }
  });
}

/* ---------------------------- بدء التشغيل ---------------------------- */

async function init() {
  const savedTheme = localStorage.getItem('bomb_theme')
    || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(savedTheme);

  injectEmptyStateIcons();
  bindStaticEvents();
  await initAuth();
}

document.addEventListener('DOMContentLoaded', init);
