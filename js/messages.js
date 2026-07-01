/* =========================================================
   BOMB — messages.js
   المراسلة الخاصة الفورية بين المستخدمين
   ========================================================= */

function conversationSkeletonHtml() {
  return `<li class="conversation-item">
    <div class="skeleton" style="width:38px;height:38px;border-radius:50%;flex-shrink:0;"></div>
    <div style="flex:1">
      <div class="skeleton sk-line" style="width:65%;height:10px;margin-bottom:6px;"></div>
      <div class="skeleton sk-line" style="width:40%;height:9px;"></div>
    </div>
  </li>`;
}

async function loadConversations() {
  $('#conversations-list').innerHTML = Array(4).fill(conversationSkeletonHtml()).join('');
  $('#conversations-empty').classList.add('hidden');

  const { data, error } = await sb.from('messages')
    .select('*')
    .or(`sender_id.eq.${state.user.id},receiver_id.eq.${state.user.id}`)
    .order('created_at', { ascending: false });
  if (error) { showToast('فشل تحميل المحادثات: ' + error.message, 'error'); $('#conversations-list').innerHTML = ''; return; }

  const map = new Map();
  (data || []).forEach((m) => {
    const otherId = m.sender_id === state.user.id ? m.receiver_id : m.sender_id;
    if (!map.has(otherId)) {
      map.set(otherId, { otherId, lastMessage: m, unread: (m.receiver_id === state.user.id && !m.is_read) ? 1 : 0 });
    } else if (m.receiver_id === state.user.id && !m.is_read) {
      map.get(otherId).unread += 1;
    }
  });

  const otherIds = [...map.keys()];
  if (otherIds.length) {
    const { data: profiles } = await sb.from('profiles').select('id,username,display_name,avatar_url').in('id', otherIds);
    (profiles || []).forEach((p) => { if (map.has(p.id)) map.get(p.id).profile = p; });
  }

  state.conversationsCache = [...map.values()].sort((a, b) => new Date(b.lastMessage.created_at) - new Date(a.lastMessage.created_at));
  renderConversations();
  updateUnreadBadge();
}

function renderConversations() {
  const convos = state.conversationsCache;
  $('#conversations-list').innerHTML = convos.map((c) => {
    const p = c.profile || {};
    return `
    <li class="conversation-item ${state.currentChatUser && state.currentChatUser.id === c.otherId ? 'active' : ''}"
        data-user-id="${c.otherId}" data-username="${escapeHtml(p.username || '')}"
        data-displayname="${escapeHtml(p.display_name || 'مستخدم')}" data-avatar="${escapeHtml(p.avatar_url || '')}">
      <img class="avatar avatar-sm" src="${escapeHtml(p.avatar_url || defaultAvatarDataUri())}" alt="">
      <div class="conversation-text">
        <div class="conversation-name">${escapeHtml(p.display_name || 'مستخدم')}</div>
        <div class="conversation-preview">${escapeHtml(c.lastMessage.content)}</div>
      </div>
      ${c.unread > 0 ? '<span class="unread-dot"></span>' : ''}
    </li>`;
  }).join('');
  $('#conversations-empty').classList.toggle('hidden', convos.length > 0);
}

function updateUnreadBadge() {
  const total = state.conversationsCache.reduce((s, c) => s + c.unread, 0);
  $all('.badge-unread').forEach((b) => b.classList.toggle('hidden', total === 0));
}

async function openConversation(userId, username, displayName, avatar) {
  state.currentChatUser = { id: userId, username, displayName, avatar };
  $('#chat-empty').classList.add('hidden');
  $('#chat-active').classList.remove('hidden');
  $('#chat-header').innerHTML = `
    <img class="avatar avatar-sm" src="${escapeHtml(avatar || defaultAvatarDataUri())}" alt="">
    <span>${escapeHtml(displayName)}</span>`;
  renderConversations();
  await loadMessages(userId);
  await markMessagesRead(userId);
}

async function loadMessages(otherId) {
  $('#chat-messages').innerHTML = `<div style="text-align:center;padding:36px;"><span class="spinner"></span></div>`;
  const { data, error } = await sb.from('messages')
    .select('*')
    .or(`and(sender_id.eq.${state.user.id},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${state.user.id})`)
    .order('created_at', { ascending: true });
  if (error) { showToast(error.message, 'error'); return; }
  const container = $('#chat-messages');
  container.innerHTML = data.length
    ? data.map((m) => `<div class="msg-bubble ${m.sender_id === state.user.id ? 'msg-mine' : 'msg-theirs'}">${escapeHtml(m.content)}<span class="msg-time">${formatTime(m.created_at)}</span></div>`).join('')
    : `<p class="muted" style="text-align:center;padding:36px;">لا رسائل بعد. ابدأ المحادثة الآن.</p>`;
  container.scrollTop = container.scrollHeight;
}

function appendMessageBubble(m, mine) {
  const container = $('#chat-messages');
  const emptyMsg = container.querySelector('.muted');
  if (emptyMsg) container.innerHTML = '';
  container.insertAdjacentHTML('beforeend', `<div class="msg-bubble ${mine ? 'msg-mine' : 'msg-theirs'}">${escapeHtml(m.content)}<span class="msg-time">${formatTime(m.created_at)}</span></div>`);
  container.scrollTop = container.scrollHeight;
}

async function markMessagesRead(otherId) {
  await sb.from('messages').update({ is_read: true }).eq('sender_id', otherId).eq('receiver_id', state.user.id).eq('is_read', false);
  loadConversations();
}

async function handleSendMessage(e) {
  e.preventDefault();
  if (!state.currentChatUser) return;
  const input = $('#message-input');
  const content = input.value.trim();
  if (!content) return;
  const { data, error } = await sb.from('messages')
    .insert({ sender_id: state.user.id, receiver_id: state.currentChatUser.id, content })
    .select().single();
  if (error) return showToast(error.message, 'error');
  input.value = '';
  appendMessageBubble(data, true);
  loadConversations();
}

function setupRealtimeMessages() {
  if (state.realtimeChannel) { sb.removeChannel(state.realtimeChannel); state.realtimeChannel = null; }
  state.realtimeChannel = sb.channel('messages-listen-' + state.user.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${state.user.id}` }, (payload) => {
      const m = payload.new;
      if (state.currentChatUser && state.currentChatUser.id === m.sender_id) {
        appendMessageBubble(m, false);
        markMessagesRead(m.sender_id);
      } else {
        showToast('رسالة جديدة 📩', 'info');
        loadConversations();
      }
    })
    .subscribe();
}
