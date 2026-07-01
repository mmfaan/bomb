/* =========================================================
   BOMB — icons.js
   مكتبة أيقونات SVG بسيطة (خطوط نظيفة بدون رموز تعبيرية)
   تُستخدم داخل المحتوى المُولَّد ديناميكيًا بواسطة بقية الملفات
   ========================================================= */

const ICONS = {
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V19a1 1 0 0 0 1 1H17.5a1 1 0 0 0 1-1V9.5"/><path d="M9.5 20v-5.5h5V20"/>',
  search: '<circle cx="11" cy="11" r="7.2"/><line x1="21" y1="21" x2="16.4" y2="16.4"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  heart: '<path d="M12 20.8c-.2 0-.4-.1-.6-.2C7.9 18.1 3 14.6 3 9.9 3 6.9 5.3 4.5 8.2 4.5c1.6 0 3.1.8 3.8 2 .7-1.2 2.2-2 3.8-2 2.9 0 5.2 2.4 5.2 5.4 0 4.7-4.9 8.2-8.4 10.7-.2.1-.4.2-.6.2Z"/>',
  comment: '<path d="M21 11.6c0 4.7-4 8.5-9 8.5-1.4 0-2.7-.3-3.9-.8L3 21l1.9-4.6C4.1 15.2 3.5 13.5 3.5 11.6 3.5 6.9 7.5 3 12.5 3S21 6.9 21 11.6Z"/>',
  send: '<path d="M21 3 3 10.2l6.4 2.4L12 21l3-6.4L21 3Z"/><path d="M9.4 12.6 21 3"/>',
  more: '<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>',
  close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
  chevron: '<polyline points="15 6 9 12 15 18"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><line x1="12" y1="2.5" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="21.5"/><line x1="4.5" y1="12" x2="2" y2="12"/><line x1="22" y1="12" x2="19.5" y2="12"/><line x1="5.6" y1="5.6" x2="3.9" y2="3.9"/><line x1="20.1" y1="20.1" x2="18.4" y2="18.4"/><line x1="5.6" y1="18.4" x2="3.9" y2="20.1"/><line x1="20.1" y1="3.9" x2="18.4" y2="5.6"/>',
  moon: '<path d="M20.2 14.7A8.5 8.5 0 1 1 9.3 3.8a7 7 0 0 0 10.9 10.9Z"/>',
  camera: '<path d="M4 8.2h2.6L8 6h8l1.4 2.2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.2a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.2" r="3.4"/>',
  logout: '<path d="M9.5 21H5.8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.7"/><polyline points="16 16.5 21 12 16 7.5"/><line x1="21" y1="12" x2="9.5" y2="12"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.6 3.1-6.5 7-6.5s7 2.9 7 6.5"/>',
  check: '<polyline points="5 13 9.5 17.5 19 7"/>',
  trash: '<polyline points="4 7 20 7"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>',
  bell: '<path d="M6 9.5a6 6 0 1 1 12 0c0 3.2 1 4.8 2 6.2H4c1-1.4 2-3 2-6.2Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c0-3 2.5-5.3 5.5-5.3s5.5 2.3 5.5 5.3"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 13.2c2.5.2 4.5 2.3 4.5 4.8"/>',
  menu: '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/>',
  mic: '<path d="M12 2a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
  play: '<polygon points="5 3 19 12 5 21 5 3" fill="currentColor"/>',
  pause: '<rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/>',
  back: '<polyline points="15 6 9 12 15 18"/>',
};

function icon(name, extraClass) {
  const inner = ICONS[name] || '';
  return `<svg class="icon ${extraClass || ''}" viewBox="0 0 24 24">${inner}</svg>`;
}

const LOGO_BURST_PATH = 'M32 2 L38.5 20.7 L58 17 L45 32 L58 47 L38.5 43.3 L32 62 L25.5 43.3 L6 47 L19 32 L6 17 L25.5 20.7 Z';

function logoMark(extraClass) {
  return `<svg class="logo-mark ${extraClass || ''}" viewBox="0 0 64 64"><path d="${LOGO_BURST_PATH}" fill="currentColor"/></svg>`;
}
