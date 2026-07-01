/* =========================================================
   BOMB — posts.js
   الخلاصة (للمتابَعين فقط)، المنشورات، الإعجابات، التعليقات
   ========================================================= */

/* ---------------------------- رفع الصور ---------------------------- */

async function uploadImage(file, bucket) {
  try {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${state.user.id}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await sb.storage.from(bucket).upload(path, file);
    if (error) { showToast('فشل رفع الصورة: ' + error.message, 'error'); return null; }
    const { data } = sb.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  } catch (e) {
    showToast('فشل رفع الصورة.', 'error');
    return null;
  }
}

/* ---------------------------- هيكل تحميل ---------------------------- */

function postSkeletonHtml() {
  return `<div class="post-skeleton">
    <div class="sk-head">
      <div class="skeleton sk-avatar"></div>
      <div style="flex:1">
        <div class="skeleton sk-line" style="width:35%;margin-bottom:7px;"></div>
        <div class="skeleton sk-line" style="width:20%;"></div>
      </div>
    </div>
    <div class="skeleton sk-img"></div>
  </div>`;
}

function renderSkeletons(container, count) {
  container.innerHTML = Array(count || 3).fill(postSkeletonHtml()).join('');
}

/* ---------------------------- التفاعل (إعجابات/تعليقات) ---------------------------- */

async function attachEngagement(posts) {
  if (!posts || !posts.length) return posts;
  const ids = posts.map((p) => p.id);
  const [likesRes, commentsRes] = await Promise.all([
    sb.from('likes').select('post_id,user_id').in('post_id', ids),
    sb.from('comments').select('post_id').in('post_id', ids),
  ]);
  const likeCounts = {}; const myLikes = new Set(); const commentCounts = {};
  (likesRes.data || []).forEach((l) => {
    likeCounts[l.post_id] = (likeCounts[l.post_id] || 0) + 1;
    if (l.user_id === state.user.id) myLikes.add(l.post_id);
  });
  (commentsRes.data || []).forEach((c) => {
    commentCounts[c.post_id] = (commentCounts[c.post_id] || 0) + 1;
  });
  posts.forEach((p) => {
    p.likes_count = likeCounts[p.id] || 0;
    p.liked_by_me = myLikes.has(p.id);
    p.comments_count = commentCounts[p.id] || 0;
  });
  return posts;
}

/* ---------------------------- بطاقة منشور ---------------------------- */

function postCardHtml(p) {
  const author = p.profiles || {};
  const avatarUrl = author.avatar_url || defaultAvatarDataUri();
  const mine = p.author_id === state.user.id;
  return `
  <article class="post-card" data-post-id="${p.id}" data-author-id="${p.author_id}">
    <div class="post-head">
      <img class="avatar avatar-sm" src="${escapeHtml(avatarUrl)}" alt="">
      <div class="post-author">
        <button type="button" class="post-author-name" data-username="${escapeHtml(author.username || '')}">${escapeHtml(author.display_name || 'مستخدم')}</button>
        <span class="post-time">${formatTime(p.created_at)}${p.community_id ? ' <span class="post-community-tag">• مجتمع</span>' : ''}</span>
      </div>
      ${mine ? `<div class="post-more-wrap"><button type="button" class="btn-icon" data-action="toggle-post-menu" data-post-id="${p.id}">${icon('more')}</button></div>` : ''}
    </div>
    ${p.image_url ? `<div class="post-image-wrap" data-action="dbltap-like" data-post-id="${p.id}"><img class="post-image fade-img" src="${escapeHtml(p.image_url)}" alt="" loading="lazy" onload="this.classList.add('loaded')"></div>` : ''}
    <div class="post-body">
      <div class="post-actions">
        <button type="button" class="btn-icon btn-like ${p.liked_by_me ? 'liked' : ''}" data-action="toggle-like" data-post-id="${p.id}">${icon('heart', p.liked_by_me ? 'icon-fill' : '')}</button>
        <button type="button" class="btn-icon" data-action="toggle-comments" data-post-id="${p.id}">${icon('comment')}</button>
      </div>
      ${p.likes_count > 0 ? `<span class="like-count">الإعجابات: ${p.likes_count}</span>` : ''}
      <p class="post-content"><span class="author-inline">${escapeHtml(author.display_name || '')}</span>${escapeHtml(p.content)}</p>
      ${p.comments_count > 0 ? `<button type="button" class="btn-ghost btn-sm" data-action="toggle-comments" data-post-id="${p.id}" style="padding:4px 0 0;">عرض كل التعليقات (${p.comments_count})</button>` : ''}
    </div>
    <div class="comments-box hidden" data-comments-for="${p.id}">
      <div class="comments-list"></div>
      <form class="form-add-comment" data-post-id="${p.id}">
        <input type="text" maxlength="300" placeholder="أضف تعليقًا…" required>
        <button type="submit">نشر</button>
      </form>
    </div>
  </article>`;
}

function renderPostList(posts, container) {
  container.innerHTML = posts.length ? posts.map(postCardHtml).join('') : '';
}

/* ---------------------------- الخلاصة الرئيسية ---------------------------- */

async function loadFeed() {
  renderSkeletons($('#feed-list'), 3);
  $('#feed-empty').classList.add('hidden');
  const authorIds = [...state.followingIds, state.user.id];
  const { data, error } = await sb.from('posts')
    .select('*, profiles(username,display_name,avatar_url)')
    .is('community_id', null)
    .in('author_id', authorIds)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) { showToast('فشل تحميل المنشورات: ' + error.message, 'error'); $('#feed-list').innerHTML = ''; return; }
  await attachEngagement(data);
  renderPostList(data, $('#feed-list'));
  $('#feed-empty').classList.toggle('hidden', data.length > 0);
  loadSuggestions();
}

/* ---------------------------- إنشاء منشور (مودال موحّد) ---------------------------- */

function openComposer(communityId, communityName) {
  state.composerTarget = communityId || null;
  $('#composer-target-label').textContent = communityId ? `النشر في مجتمع «${communityName}»` : 'منشور جديد على صفحتك الرئيسية';
  $('#composer-content').value = '';
  $('#composer-image').value = '';
  $('#composer-image-name').textContent = '';
  openModal('modal-composer');
  setTimeout(() => $('#composer-content').focus(), 50);
}

async function handleComposerSubmit(e) {
  e.preventDefault();
  const content = $('#composer-content').value.trim();
  if (!content) return;
  const fileInput = $('#composer-image');
  const submitBtn = e.target.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  let imageUrl = null;
  if (fileInput.files[0]) {
    imageUrl = await uploadImage(fileInput.files[0], 'posts');
    if (imageUrl === null) { submitBtn.disabled = false; return; }
  }
  const communityId = state.composerTarget || null;
  const { data, error } = await sb.from('posts')
    .insert({ author_id: state.user.id, content, image_url: imageUrl, community_id: communityId })
    .select('*, profiles(username,display_name,avatar_url)')
    .single();
  submitBtn.disabled = false;
  if (error) { showToast('فشل النشر: ' + error.message, 'error'); return; }
  data.likes_count = 0; data.liked_by_me = false; data.comments_count = 0;
  closeModal('modal-composer');

  if (communityId) {
    $('#community-posts-list').insertAdjacentHTML('afterbegin', postCardHtml(data));
    $('#community-posts-empty').classList.add('hidden');
  } else {
    $('#feed-list').insertAdjacentHTML('afterbegin', postCardHtml(data));
    $('#feed-empty').classList.add('hidden');
  }
  showToast('تم النشر 💥', 'success');
}

/* ---------------------------- الإعجاب ---------------------------- */

function updateLikeCountText(postId, delta) {
  const card = document.querySelector(`.post-card[data-post-id="${postId}"]`);
  if (!card) return;
  const actions = card.querySelector('.post-actions');
  let span = card.querySelector('.like-count');
  const current = span ? parseInt(span.textContent.replace(/[^0-9]/g, ''), 10) : 0;
  const next = Math.max(0, current + delta);
  if (next > 0) {
    if (!span) {
      span = document.createElement('span');
      span.className = 'like-count';
      actions.insertAdjacentElement('afterend', span);
    }
    span.textContent = `الإعجابات: ${next}`;
  } else if (span) {
    span.remove();
  }
}

async function handleToggleLike(btn, doubleTapOnly) {
  const postId = btn.dataset.postId;
  const liked = btn.classList.contains('liked');
  if (liked && doubleTapOnly) return;
  const svg = btn.querySelector('svg');
  if (liked) {
    const { error } = await sb.from('likes').delete().eq('post_id', postId).eq('user_id', state.user.id);
    if (error) return showToast(error.message, 'error');
    btn.classList.remove('liked');
    svg.classList.remove('icon-fill');
    updateLikeCountText(postId, -1);
  } else {
    const { error } = await sb.from('likes').insert({ post_id: postId, user_id: state.user.id });
    if (error) return showToast(error.message, 'error');
    btn.classList.add('liked');
    svg.classList.add('icon-fill');
    updateLikeCountText(postId, 1);
  }
  btn.classList.add('bump');
  setTimeout(() => btn.classList.remove('bump'), 350);
}

function handleDoubleTapLike(wrap) {
  const postId = wrap.dataset.postId;
  const likeBtn = document.querySelector(`.btn-like[data-post-id="${postId}"]`);
  if (likeBtn) handleToggleLike(likeBtn, true);
  const overlay = document.createElement('div');
  overlay.className = 'heart-burst-overlay';
  overlay.innerHTML = `<svg viewBox="0 0 24 24" fill="#ffffff">${ICONS.heart}</svg>`;
  wrap.appendChild(overlay);
  setTimeout(() => overlay.remove(), 900);
}

/* ---------------------------- قائمة "المزيد" وحذف المنشور ---------------------------- */

function closeAnyDropdown() {
  const existing = document.querySelector('.dropdown-menu');
  if (existing) existing.remove();
}

function togglePostMenu(btn) {
  const postId = btn.dataset.postId;
  const existing = document.querySelector('.dropdown-menu');
  const wasForThis = existing && existing.dataset.for === postId;
  closeAnyDropdown();
  if (wasForThis) return;
  const wrap = btn.closest('.post-more-wrap');
  const menu = document.createElement('div');
  menu.className = 'dropdown-menu';
  menu.dataset.for = postId;
  menu.innerHTML = `<button type="button" class="post-delete-btn" data-action="delete-post" data-post-id="${postId}">${icon('trash', 'icon-sm')}<span>حذف المنشور</span></button>`;
  wrap.appendChild(menu);
}

async function handleDeletePost(btn) {
  const postId = btn.dataset.postId;
  closeAnyDropdown();
  if (!confirm('حذف هذا المنشور نهائيًا؟')) return;
  const { error } = await sb.from('posts').delete().eq('id', postId);
  if (error) return showToast(error.message, 'error');
  const card = document.querySelector(`.post-card[data-post-id="${postId}"]`);
  if (card) card.remove();
  showToast('تم حذف المنشور', 'success');
}

/* ---------------------------- التعليقات ---------------------------- */

async function handleToggleComments(btn) {
  const postId = btn.dataset.postId;
  const box = document.querySelector(`[data-comments-for="${postId}"]`);
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden') && !box.dataset.loaded) {
    await loadComments(postId, box);
    box.dataset.loaded = '1';
  }
}

async function loadComments(postId, box) {
  const { data, error } = await sb.from('comments')
    .select('*, profiles(display_name)')
    .eq('post_id', postId)
    .order('created_at', { ascending: true });
  if (error) return showToast(error.message, 'error');
  const list = box.querySelector('.comments-list');
  list.innerHTML = data.length
    ? data.map((c) => `<div class="comment-item"><span class="comment-author">${escapeHtml(c.profiles ? c.profiles.display_name : 'مستخدم')}</span>${escapeHtml(c.content)}</div>`).join('')
    : '<p class="muted" style="font-size:.82rem">لا تعليقات بعد. كن أول من يعلّق.</p>';
}

async function handleAddComment(form) {
  const postId = form.dataset.postId;
  const input = form.querySelector('input');
  const content = input.value.trim();
  if (!content) return;
  const { data, error } = await sb.from('comments')
    .insert({ post_id: postId, author_id: state.user.id, content })
    .select('*, profiles(display_name)')
    .single();
  if (error) return showToast(error.message, 'error');
  input.value = '';
  const box = document.querySelector(`[data-comments-for="${postId}"]`);
  const list = box.querySelector('.comments-list');
  const emptyMsg = list.querySelector('.muted');
  if (emptyMsg) list.innerHTML = '';
  list.insertAdjacentHTML('beforeend', `<div class="comment-item"><span class="comment-author">${escapeHtml(data.profiles ? data.profiles.display_name : state.profile.display_name)}</span>${escapeHtml(data.content)}</div>`);
  list.scrollTop = list.scrollHeight;
}
