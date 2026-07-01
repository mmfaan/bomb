/* =========================================================
   BOMB — search.js
   البحث عن المستخدمين: نتائج منسدلة في الشريط العلوي + نافذة بحث كاملة للموبايل
   ========================================================= */

let navSearchDebounceId = null;
let modalSearchDebounceId = null;

async function searchProfiles(query) {
  const q = query.trim();
  if (!q) return [];
  const { data, error } = await sb.from('profiles')
    .select('*')
    .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
    .neq('id', state.user.id)
    .limit(10);
  if (error) { console.error(error); return []; }
  return data || [];
}

function searchResultRowHtml(p) {
  return `<li class="follow-list-item">
    <img class="avatar avatar-sm pressable" src="${escapeHtml(p.avatar_url || defaultAvatarDataUri())}" alt="" data-action="open-profile-modal" data-username="${escapeHtml(p.username)}">
    <div class="info" data-action="open-profile-modal" data-username="${escapeHtml(p.username)}">
      <div class="display-name">${escapeHtml(p.display_name)}</div>
      <div class="username">@${escapeHtml(p.username)}</div>
    </div>
    ${followButtonHtml(p.id)}
  </li>`;
}

/* ---------------------------- نتائج منسدلة في شريط التنقل ---------------------------- */

function closeNavSearchDropdown() {
  const dd = $('#nav-search-dropdown');
  dd.classList.add('hidden');
  dd.innerHTML = '';
}

function handleNavSearchInput(e) {
  const q = e.target.value;
  clearTimeout(navSearchDebounceId);
  if (!q.trim()) { closeNavSearchDropdown(); return; }
  navSearchDebounceId = setTimeout(async () => {
    const results = await searchProfiles(q);
    const dropdown = $('#nav-search-dropdown');
    dropdown.innerHTML = results.length
      ? `<ul class="follow-list" style="max-height:300px;">${results.map(searchResultRowHtml).join('')}</ul>`
      : `<p class="muted" style="padding:18px;text-align:center;font-size:.85rem;">لا نتائج لـ «${escapeHtml(q)}»</p>`;
    dropdown.classList.remove('hidden');
  }, 280);
}

function handleNavSearchSubmit(e) {
  e.preventDefault();
  const input = $('#nav-search-input');
  const q = input.value.trim();
  if (!q) return;
  closeNavSearchDropdown();
  openPublicProfileByUsername(q);
  input.value = '';
}

/* ---------------------------- نافذة البحث الكاملة (موبايل) ---------------------------- */

const SEARCH_MODAL_PLACEHOLDER = '<p class="muted" style="padding:34px 20px;text-align:center;">ابحث عن أشخاص بالاسم أو اسم المستخدم.</p>';

function openSearchModal() {
  $('#search-modal-input').value = '';
  $('#search-modal-results').innerHTML = SEARCH_MODAL_PLACEHOLDER;
  openModal('modal-search');
  setTimeout(() => $('#search-modal-input').focus(), 80);
}

function handleSearchModalInput(e) {
  const q = e.target.value;
  clearTimeout(modalSearchDebounceId);
  if (!q.trim()) { $('#search-modal-results').innerHTML = SEARCH_MODAL_PLACEHOLDER; return; }
  modalSearchDebounceId = setTimeout(async () => {
    $('#search-modal-results').innerHTML = `<div style="text-align:center;padding:30px;"><span class="spinner"></span></div>`;
    const results = await searchProfiles(q);
    $('#search-modal-results').innerHTML = results.length
      ? `<ul class="follow-list">${results.map(searchResultRowHtml).join('')}</ul>`
      : `<p class="muted" style="padding:34px 20px;text-align:center;">لا نتائج لـ «${escapeHtml(q)}»</p>`;
  }, 280);
}
