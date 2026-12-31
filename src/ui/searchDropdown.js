const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));

export function getSearchScopes(state) {
  return Array.isArray(state.searchScopes) && state.searchScopes.length ? state.searchScopes : ['all'];
}

export function getSearchPlaceholder(state, fallback) {
  const sc = getSearchScopes(state);
  if (sc.includes('all')) return fallback;
  const isRu = state.lang === 'ru';
  const names = { tag: isRu ? '#тегу' : '#tag', name: isRu ? 'имени' : 'name', posts: isRu ? 'постам' : 'posts' };
  return (isRu ? 'Поиск по: ' : 'Search by: ') + sc.map(k => names[k] || k).join(', ') + '...';
}

export function renderSearchMultiBar(state, rawQ) {
  const sc = getSearchScopes(state);
  const isCustom = !sc.includes('all');
  if (!state.searchBarOpen && !rawQ && !isCustom) return '';
  const isRu = state.lang === 'ru';
  const items = [
    ['all', isRu ? 'Все' : 'All'],
    ['tag', isRu ? '#Тег' : '#Tag'],
    ['name', isRu ? 'Имя' : 'Name'],
    ['posts', isRu ? 'Посты' : 'Posts']
  ];
  return '<div class="search-multi-bar" id="searchMultiBar">' +
    '<span style="font-size:11px;color:var(--text-3);margin-right:2px">' + (isRu ? 'Искать:' : 'Filter:') + '</span>' +
    items.map(([k, lbl]) => {
      const on = sc.includes(k);
      return '<button type="button" class="search-chip ' + (on ? 'active' : '') + '" data-search-toggle="' + k + '">' + (on ? '\u2713 ' : '') + lbl + '</button>';
    }).join('') +
    '<button type="button" id="searchHideBar" style="margin-left:auto;background:none;border:none;color:var(--text-3);cursor:pointer;font-size:12px;padding:2px 6px" title="' + (isRu ? 'Свернуть' : 'Close') + '">\u2715</button>' +
  '</div>';
}

export function renderSearchPeopleCard(state, rawQ) {
  const q = String(rawQ || '').trim().toLowerCase();
  const sc = getSearchScopes(state);
  const canPeople = sc.includes('all') || sc.includes('tag') || sc.includes('name');
  if (!q || !canPeople) return '';
  const isRu = state.lang === 'ru';
  const uMap = new Map();
  const addU = (tag, nick, bg) => {
    const t = String(tag || '').trim().toUpperCase();
    if (!t || t === '#••••') return;
    if (!uMap.has(t)) uMap.set(t, { tag: t, nick: String(nick || t).trim() || t, bg: bg || '#EA3800' });
    else if (nick && uMap.get(t).nick === t) uMap.get(t).nick = String(nick).trim();
  };
  if (state.identity?.tag) addU(state.identity.tag, state.identity.nickname, '#EA3800');
  Object.entries(state.peerProfiles || {}).forEach(([k, v]) => addU(k, v?.nickname || v?.name, v?.bg));
  (state.followingList || []).forEach(u => typeof u === 'string' ? addU(u, u) : addU(u?.tag, u?.nickname || u?.name));
  (state.followersList || []).forEach(u => typeof u === 'string' ? addU(u, u) : addU(u?.tag, u?.nickname || u?.name));
  (state.posts || []).forEach(p => { if (!p.isMirage) addU(p.tag, p.author, p.bg); });

  const users = Array.from(uMap.values()).filter(u => {
    if (sc.includes('all')) return u.tag.toLowerCase().includes(q) || u.nick.toLowerCase().includes(q);
    return (sc.includes('tag') && u.tag.toLowerCase().includes(q)) || (sc.includes('name') && u.nick.toLowerCase().includes(q));
  });
  const mTag = rawQ.trim().match(/^#?[0-9A-Fa-f]{4}$/);
  const nTag = mTag ? (rawQ.trim().startsWith('#') ? rawQ.trim() : '#' + rawQ.trim()).toUpperCase() : '';
  const showNetLookup = Boolean(nTag && !uMap.has(nTag) && (sc.includes('all') || sc.includes('tag')));
  if (!users.length && !showNetLookup) return '';

  return '<div class="card" style="padding:12px 14px;margin-bottom:10px">' +
    '<div style="font-size:11px;font-weight:600;color:var(--text-3);margin-bottom:8px;letter-spacing:.3px">' + (isRu ? 'Найденные профили' : 'Matching Profiles') + '</div>' +
    '<div style="display:flex;flex-direction:column;gap:6px">' +
      users.map(u => '<div data-search-pick-user="' + esc(u.tag) + '" style="display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:8px;border:1px solid var(--line);cursor:pointer">' +
        '<span class="av" style="width:28px;height:28px;font-size:12px;background:' + esc(u.bg) + '">' + esc((u.nick || '?')[0]) + '</span>' +
        '<span style="font-weight:600;font-size:13.5px;color:var(--text)">' + esc(u.nick) + '</span>' +
        '<span style="font-size:12px;color:var(--text-3)">' + esc(u.tag) + '</span>' +
        '<span style="margin-left:auto;font-size:11.5px;color:var(--text-3)">\u2192</span>' +
      '</div>').join('') +
      (showNetLookup ? '<div data-search-net-tag="' + esc(nTag) + '" style="display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:8px;border:1px dashed var(--line);cursor:pointer;font-size:12.5px;color:var(--text-2)">' +
        '<span>\u2315</span><span>' + (isRu ? 'Запросить профиль ' + esc(nTag) + ' в сети' : 'Query profile ' + esc(nTag) + ' on network') + '</span>' +
      '</div>' : '') +
    '</div>' +
  '</div>';
}
