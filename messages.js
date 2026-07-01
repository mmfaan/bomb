/* =========================================================
   BOMB — messages.js
   المراسلة الخاصة الفورية + الرسائل الصوتية + واجهة موبايل كاملة
   ========================================================= */

/* ── هيكل تحميل محادثة ── */
function conversationSkeletonHtml() {
  return `<li class="conversation-item">
    <div class="skeleton" style="width:38px;height:38px;border-radius:50%;flex-shrink:0;"></div>
    <div style="flex:1">
      <div class="skeleton sk-line" style="width:65%;height:10px;margin-bottom:6px;"></div>
      <div class="skeleton sk-line" style="width:40%;height:9px;"></div>
    </div>
  </li>`;
}

/* ── محتوى فقاعة رسالة (نص أو صوت) ── */
function messageBubbleInner(m) {
  if (m.msg_type === 'voice' && m.media_url) {
    return `<audio controls src="${escapeHtml(m.media_url)}" preload="metadata" style="display:block;"></audio>`;
  }
  return escapeHtml(m.content || '');
}

function messageBubbleHtml(m, mine) {
  const isVoice = m.msg_type === 'voice' && m.media_url;
  return `<div class="msg-bubble ${mine ? 'msg-mine' : 'msg-theirs'}${isVoice ? ' msg-voice' : ''}">
    ${messageBubbleInner(m)}
    <span class="msg-time">${formatTime(m.created_at)}</span>
  </div>`;
}

/* ── معاينة آخر رسالة في قائمة المحادثات ── */
function conversationPreview(lastMsg) {
  if (!lastMsg) return '';
  if (lastMsg.msg_type === 'voice') return '🎤 رسالة صوتية';
  return lastMsg.content || '';
}

/* ── تحميل قائمة المحادثات ── */
async function loadConversations() {
  $('#conversations-list').innerHTML = Array(3).fill(conversationSkeletonHtml()).join('');
  $('#conversations-empty').classList.add('hidden');

  const { data, error } = await sb.from('messages')
    .select('*')
    .or(`sender_id.eq.${state.user.id},receiver_id.eq.${state.user.id}`)
    .order('created_at', { ascending: false });

  if (error) {
    showToast('فشل تحميل المحادثات: ' + error.message, 'error');
    $('#conversations-list').innerHTML = '';
    return;
  }

  const map = new Map();
  (data || []).forEach((m) => {
    const otherId = m.sender_id === state.user.id ? m.receiver_id : m.sender_id;
    if (!map.has(otherId)) {
      map.set(otherId, {
        otherId,
        lastMessage: m,
        unread: (m.receiver_id === state.user.id && !m.is_read) ? 1 : 0,
      });
    } else if (m.receiver_id === state.user.id && !m.is_read) {
      map.get(otherId).unread += 1;
    }
  });

  const otherIds = [...map.keys()];
  if (otherIds.length) {
    const { data: profiles } = await sb
      .from('profiles')
      .select('id,username,display_name,avatar_url')
      .in('id', otherIds);
    (profiles || []).forEach((p) => {
      if (map.has(p.id)) map.get(p.id).profile = p;
    });
  }

  state.conversationsCache = [...map.values()].sort(
    (a, b) => new Date(b.lastMessage.created_at) - new Date(a.lastMessage.created_at)
  );
  renderConversations();
  updateUnreadBadge();
}

/* ── عرض قائمة المحادثات ── */
function renderConversations() {
  const convos = state.conversationsCache;
  if (!convos.length) {
    $('#conversations-list').innerHTML = '';
    $('#conversations-empty').classList.remove('hidden');
    return;
  }
  $('#conversations-empty').classList.add('hidden');
  $('#conversations-list').innerHTML = convos
    .map((c) => {
      const p = c.profile || {};
      const isActive = state.currentChatUser && state.currentChatUser.id === c.otherId;
      return `
      <li class="conversation-item ${isActive ? 'active' : ''}"
          data-user-id="${c.otherId}"
          data-username="${escapeHtml(p.username || '')}"
          data-displayname="${escapeHtml(p.display_name || 'مستخدم')}"
          data-avatar="${escapeHtml(p.avatar_url || '')}">
        <img class="avatar avatar-sm" src="${escapeHtml(p.avatar_url || defaultAvatarDataUri())}" alt="">
        <div class="conversation-text">
          <div class="conversation-name">${escapeHtml(p.display_name || 'مستخدم')}</div>
          <div class="conversation-preview">${escapeHtml(conversationPreview(c.lastMessage))}</div>
        </div>
        ${c.unread > 0 ? '<span class="unread-dot"></span>' : ''}
      </li>`;
    })
    .join('');
}

/* ── إحصاء الرسائل غير المقروءة ── */
function updateUnreadBadge() {
  const total = state.conversationsCache.reduce((s, c) => s + c.unread, 0);
  $all('.badge-unread').forEach((b) => b.classList.toggle('hidden', total === 0));
}

/* ── فتح محادثة ── */
async function openConversation(userId, username, displayName, avatar) {
  state.currentChatUser = { id: userId, username, displayName, avatar };

  $('#chat-empty').classList.add('hidden');
  $('#chat-active').classList.remove('hidden');

  // رأس الدردشة (مع الصورة والاسم)
  const headerInfo = $('#chat-header-info');
  if (headerInfo) {
    headerInfo.innerHTML = `
      <img class="avatar avatar-sm" src="${escapeHtml(avatar || defaultAvatarDataUri())}" alt="">
      <div>
        <div style="font-weight:700;">${escapeHtml(displayName)}</div>
        <div class="muted" style="font-size:.75rem;">@${escapeHtml(username)}</div>
      </div>`;
  }

  // على الموبايل: أظهر الدردشة بشكل كامل
  const isMobile = window.innerWidth <= 720;
  if (isMobile) {
    $('#section-messages').classList.add('mobile-chat-open');
  }

  renderConversations();
  await loadMessages(userId);
  await markMessagesRead(userId);
}

/* ── إغلاق الدردشة على الموبايل (زر الرجوع) ── */
function closeMobileChat() {
  $('#section-messages').classList.remove('mobile-chat-open');
  state.currentChatUser = null;
  $('#chat-active').classList.add('hidden');
  $('#chat-empty').classList.remove('hidden');
}

/* ── تحميل رسائل محادثة ── */
async function loadMessages(otherId) {
  const container = $('#chat-messages');
  container.innerHTML = `<div style="text-align:center;padding:36px;"><span class="spinner"></span></div>`;

  const { data, error } = await sb
    .from('messages')
    .select('*')
    .or(
      `and(sender_id.eq.${state.user.id},receiver_id.eq.${otherId}),` +
      `and(sender_id.eq.${otherId},receiver_id.eq.${state.user.id})`
    )
    .order('created_at', { ascending: true });

  if (error) { showToast(error.message, 'error'); return; }

  container.innerHTML = data.length
    ? data.map((m) => messageBubbleHtml(m, m.sender_id === state.user.id)).join('')
    : `<p class="muted" style="text-align:center;padding:40px 20px;">لا رسائل بعد. ابدأ المحادثة الآن.</p>`;

  container.scrollTop = container.scrollHeight;
}

/* ── إضافة فقاعة رسالة جديدة ── */
function appendMessageBubble(m, mine) {
  const container = $('#chat-messages');
  const emptyMsg = container.querySelector('.muted');
  if (emptyMsg) container.innerHTML = '';
  container.insertAdjacentHTML('beforeend', messageBubbleHtml(m, mine));
  // تمرير سلس للأسفل
  container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
}

/* ── تعليم الرسائل كمقروءة ── */
async function markMessagesRead(otherId) {
  await sb
    .from('messages')
    .update({ is_read: true })
    .eq('sender_id', otherId)
    .eq('receiver_id', state.user.id)
    .eq('is_read', false);
  loadConversations();
}

/* ── إرسال رسالة نصية ── */
async function handleSendMessage(e) {
  e.preventDefault();
  if (!state.currentChatUser) return;
  const input = $('#message-input');
  const content = input.value.trim();
  if (!content) return;

  const submitBtn = e.target.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  const { data, error } = await sb
    .from('messages')
    .insert({
      sender_id: state.user.id,
      receiver_id: state.currentChatUser.id,
      content,
      msg_type: 'text',
    })
    .select()
    .single();

  if (submitBtn) submitBtn.disabled = false;
  if (error) { showToast(error.message, 'error'); return; }

  input.value = '';
  appendMessageBubble(data, true);
  loadConversations();
}

/* ── Realtime: استقبال الرسائل الجديدة فوريًا ── */
function setupRealtimeMessages() {
  if (state.realtimeChannel) {
    sb.removeChannel(state.realtimeChannel);
    state.realtimeChannel = null;
  }
  state.realtimeChannel = sb
    .channel('messages-' + state.user.id)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${state.user.id}` },
      (payload) => {
        const m = payload.new;
        if (state.currentChatUser && state.currentChatUser.id === m.sender_id) {
          appendMessageBubble(m, false);
          markMessagesRead(m.sender_id);
        } else {
          showToast('رسالة جديدة 📩');
          loadConversations();
        }
      }
    )
    .subscribe((status) => {
      if (status === 'CHANNEL_ERROR') {
        console.warn('Realtime channel error, will retry on next navigation');
      }
    });
}
