/* =========================================================
   BOMB — voice.js
   تسجيل الرسائل الصوتية وإرسالها
   ========================================================= */

function formatVoiceTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/* ── الحصول على امتداد الملف من نوع MIME ── */
function mimeToExt(mimeType) {
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mp4')) return 'mp4';
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  return 'webm';
}

/* ── اختيار أفضل صيغة صوتية يدعمها المتصفح ── */
function bestAudioMime() {
  const types = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/mpeg',
  ];
  for (const t of types) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) { /* ignore */ }
  }
  return '';
}

/* ── بدء التسجيل ── */
async function startVoiceRecording() {
  if (state.isRecording) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('المتصفح لا يدعم تسجيل الصوت', 'error');
    return;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  } catch (err) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      showToast('يرجى السماح بالوصول للميكروفون من إعدادات المتصفح', 'error');
    } else {
      showToast('تعذّر الوصول للميكروفون', 'error');
    }
    return;
  }

  state.voiceChunks = [];
  state.voiceSeconds = 0;
  state.isRecording = true;

  const mimeType = bestAudioMime();
  const options = mimeType ? { mimeType } : {};

  try {
    state.mediaRecorder = new MediaRecorder(stream, options);
  } catch (e) {
    state.mediaRecorder = new MediaRecorder(stream);
  }

  state.mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) state.voiceChunks.push(e.data);
  };

  state.mediaRecorder.onstop = () => {
    // إيقاف جميع مسارات الصوت لتحرير الميكروفون
    stream.getTracks().forEach((t) => t.stop());
    if (state._sendVoice) {
      const finalMime = state.mediaRecorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(state.voiceChunks, { type: finalMime });
      uploadAndSendVoice(blob, finalMime);
    }
    state.voiceChunks = [];
    state.isRecording = false;
    state.mediaRecorder = null;
  };

  state.mediaRecorder.start(200);

  // إظهار واجهة التسجيل
  $('#voice-recording-ui').classList.remove('hidden');
  $('#form-send-message').classList.add('hidden');
  $('#btn-voice-record').classList.add('recording');

  // تحديث المؤقت
  const timerEl = $('#voice-timer');
  if (timerEl) timerEl.textContent = '0:00';
  state.voiceTimerInterval = setInterval(() => {
    state.voiceSeconds++;
    if (timerEl) timerEl.textContent = formatVoiceTimer(state.voiceSeconds);
    // الحد الأقصى 3 دقائق
    if (state.voiceSeconds >= 180) stopVoiceRecording(true);
  }, 1000);
}

/* ── إيقاف التسجيل ── */
function stopVoiceRecording(send = true) {
  clearInterval(state.voiceTimerInterval);
  state._sendVoice = send;

  if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
    state.mediaRecorder.stop();
  } else {
    state.isRecording = false;
  }

  // إعادة واجهة الإدخال
  $('#voice-recording-ui').classList.add('hidden');
  $('#form-send-message').classList.remove('hidden');
  $('#btn-voice-record').classList.remove('recording');
}

/* ── رفع الصوت وإرساله ── */
async function uploadAndSendVoice(blob, mimeType) {
  if (!state.currentChatUser) return;
  if (blob.size < 1000) { showToast('التسجيل قصير جدًا', 'error'); return; }

  showToast('جارٍ إرسال الرسالة الصوتية…');

  const ext = mimeToExt(mimeType);
  const path = `${state.user.id}/${Date.now()}.${ext}`;

  const { error: uploadErr } = await sb.storage.from('voice').upload(path, blob, { contentType: mimeType, cacheControl: '3600' });
  if (uploadErr) { showToast('فشل رفع الصوت: ' + uploadErr.message, 'error'); return; }

  const { data: urlData } = sb.storage.from('voice').getPublicUrl(path);
  const mediaUrl = urlData.publicUrl;

  const { data, error } = await sb.from('messages')
    .insert({
      sender_id: state.user.id,
      receiver_id: state.currentChatUser.id,
      content: '🎤 رسالة صوتية',
      msg_type: 'voice',
      media_url: mediaUrl,
    })
    .select()
    .single();

  if (error) { showToast('فشل إرسال الرسالة الصوتية: ' + error.message, 'error'); return; }

  appendMessageBubble(data, true);
  loadConversations();
}
