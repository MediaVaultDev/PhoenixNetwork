import { generateIdentity, derivePubkeyFromWords, deriveFullIdentityFromWords } from "../core/crypto.js?v=3830";
import { escHtml } from "../core/sanitize.js";
import { formatSafeText } from "../core/linkGuard.js?v=2500";
import { formatPostTime } from "../core/i18n.js?v=1220";
import { ICONS } from "./icons.js";
import { renderFaqHTML, bindFaqEvents } from "./faqView.js?v=1400";

const TAGS_RU = ["#Приватность", "#Monero", "#Децентрализация", "#СвободаСлова", "#Кибербезопасность", "#OpenSource"];
const TAGS_EN = ["#Privacy", "#Monero", "#Decentralization", "#FreeSpeech", "#CyberSecurity", "#OpenSource"];

function parseAuthorTag(rawAuthor) {
  const s = String(rawAuthor || "").trim();
  const m = s.match(/^(.*?)\s+(#[0-9A-Za-zА-Яа-я]{4}|[a-z0-9.-]+\.[a-z]{2,})$/i);
  return m ? { name: m[1], tag: m[2] } : { name: s, tag: "" };
}

function groupGuestPosts(posts) {
  const out = [];
  let cur = null;
  for (const p of posts) {
    if (p.threadRole === "start") { cur = [p]; }
    else if ((p.threadRole === "mid" || p.threadRole === "end") && cur) {
      cur.push(p);
      if (p.threadRole === "end") { out.push({ type: "thread", id: cur[0].id, items: cur }); cur = null; }
    } else {
      if (cur) { out.push({ type: "thread", id: cur[0].id, items: cur }); cur = null; }
      out.push({ type: "single", post: p });
    }
  }
  if (cur) out.push({ type: "thread", id: cur[0].id, items: cur });
  return out;
}

function renderGuestNativeCard(p, isRu, state, overrideThCls = null, threadFooterHtml = "") {
  const thCls = overrideThCls !== null ? overrideThCls : (p.threadRole === "start" ? "thread-item" : p.threadRole === "mid" ? "thread-item thread-mid" : p.threadRole === "end" ? "thread-end" : "");
  const hasLine = thCls.includes("thread-item");
  const isMir = !!p.isMirage;
  const dispName = isMir ? (isRu ? "Мираж" : "Mirage") : (p.author || "");
  const dispTag = isMir ? "#••••" : (p.tag || "");
  const openCmts = state.guestOpenCmtId === p.id;
  const copied = state.guestCopiedPostId === p.id;

  const flatItems = [];
  (p.commentList || []).forEach(c => {
    flatItems.push({ ...c, isReply: false });
    (c.replies || []).forEach(r => flatItems.push({ ...r, isReply: true, parentAuthor: c.author }));
  });
  const totalCmts = Math.max(Number(p.comments || 0), flatItems.length);
  const shownCmts = flatItems.slice(0, 6);
  const hiddenMore = Math.max(0, totalCmts - shownCmts.length);

  const cmtsHtml = openCmts ? `<div style="margin-top:8px;padding:2px 0 2px 12px;border-left:1px solid rgba(148,163,184,0.14)">
    ${shownCmts.length ? shownCmts.map(c => {
      const cMir = !!c.isMirage;
      const parsed = parseAuthorTag(c.author);
      const cName = cMir ? (isRu ? "Мираж" : "Mirage") : parsed.name;
      const cTag = cMir ? "#••••" : (c.tag || parsed.tag);
      const authorEl = cMir
        ? `<strong style="color:var(--text-2)" title="${isRu ? "Участник скрыл профиль в режиме Мираж" : "Participant hid profile in Mirage mode"}">◌ ${escHtml(cName)} #••••</strong>`
        : `<strong class="author-name" data-g-open-prof="${escHtml(cTag)}">${escHtml(c.author)}</strong>`;
      return `<div style="padding:5px 0;${c.isReply ? "margin-left:16px;padding-left:10px;border-left:1px solid rgba(148,163,184,0.12)" : ""}">
        <div style="display:flex;align-items:center;gap:6px;font-size:12px">${authorEl}<span style="color:var(--text-3)">• ${formatPostTime(c.time, state.lang)}</span></div>
        <div style="margin-top:2px;font-size:13px;line-height:1.45;color:var(--text)">${c.isReply && c.parentAuthor ? `<span style="color:var(--amber);font-weight:600">@${escHtml(c.parentAuthor)}</span> ` : ""}${formatSafeText(c.text)}</div>
        <div class="cmt-mini-bar" style="pointer-events:none">
          <span class="act-btn reposted">${ICONS.repost}<span>${c.reposts || 0}</span></span>
          <span class="act-btn liked">${ICONS.heart(true)}<span>${c.likes || 0}</span></span>
        </div>
      </div>`;
    }).join("") : `<div style="font-size:12px;color:var(--text-3);padding:4px 0">${isRu ? "Комментариев пока нет" : "No comments yet"}</div>`}
    ${hiddenMore > 0 ? `<div style="margin-top:6px;padding:6px 10px;border-radius:6px;background:rgba(86,168,245,.06);font-size:11.5px;color:var(--text-3);display:flex;align-items:center;gap:6px">
      <span style="color:#56A8F5;letter-spacing:1.5px;font-weight:700">•••</span>
      <span>${isRu ? `Ещё ${hiddenMore} в ветке обсуждения • доступно после входа по ключу` : `${hiddenMore} more in thread • available after sign in`}</span>
    </div>` : ""}
  </div>` : "";

  return `<article class="card ${thCls}">
    ${hasLine ? '<div class="thread-line"></div>' : ""}
    ${p.repostedBy ? `<div class="repost-tag">${ICONS.repost}<span>${escHtml(p.repostedBy)} ${isRu ? "сделал репост" : "reposted"}</span></div>` : ""}
    <div class="post-head">
      ${((p.threadRole === "mid" || p.threadRole === "end") && !p.repostedBy) ? `<div class="post-meta" style="display:flex;align-items:center;gap:6px">
        ${p.threadPart ? `<span class="thread-badge" style="margin-left:0">${escHtml(p.threadPart)}</span>` : ""}
        <span class="post-time">${formatPostTime(p.time, state.lang)}</span>
      </div>` : `<div class="author-link-zone" ${!isMir ? `data-g-open-prof="${escHtml(p.tag || "")}"` : `style="cursor:default"`}>
        <div class="av" style="background:${isMir ? "rgba(255,255,255,.08)" : (p.bg || "#EA3800")};${isMir ? "color:var(--text-3)" : ""}">${isMir ? "◌" : escHtml((dispName || "?")[0])}</div>
        <div class="post-meta">
          <div class="author-line" style="justify-content:flex-start;gap:5px">
            <span class="author-name" ${isMir ? `style="cursor:default;color:var(--text-2)" title="${isRu ? "Профиль скрыт автором [режим Мираж]" : "Profile hidden by author [Mirage mode]"}"` : ""}>${escHtml(dispName)}</span>
            <span class="post-tag">${escHtml(dispTag)}</span>
            ${!isMir && p.verified ? ICONS.verified : ""}
            ${!isMir && p.org ? `<span class="org-pill">${escHtml(p.org)}</span>` : ""}${p.threadPart ? `<span class="thread-badge">${escHtml(p.threadPart)}</span>` : ""}
          </div>
          <div class="post-time">${formatPostTime(p.time, state.lang)}</div>
        </div>
      </div>`}
      <div style="margin-left:auto;display:flex;align-items:center;gap:6px;align-self:flex-start;margin-top:2px">
        ${copied ? `<span style="font-size:11px;color:#56A8F5;font-weight:600">✓</span>` : ""}
        <button class="act-btn" data-g-copy-link="${escHtml(p.id)}" style="width:24px;justify-content:center;padding:0" title="${isRu ? "Скопировать ссылку" : "Copy link"}">${ICONS.share}</button>
      </div>
    </div>
    ${(() => {
      const isLong = Boolean(p.articleTitle) || (p.text || "").length > 135 || (p.text || "").split("\n").length > 3;
      const isRoot = p.threadRole === "start";
      const isOpen = isRoot
        ? Boolean(state.guestExpandedThreads && state.guestExpandedThreads[p.id])
        : Boolean(state.guestExpandedPosts && state.guestExpandedPosts[p.id]);
      const clampCls = (isLong && !isOpen) ? "post-clamped" : "";
      const moreLbl = isOpen ? (isRu ? "Свернуть" : "Show less") : (isRu ? "Развернуть" : "Show more");
      const body = p.articleTitle
        ? `<div class="art-box" style="margin-bottom:${isLong ? "2px" : "10px"}"><h3>${escHtml(p.articleTitle)}</h3><div class="post-text ${clampCls}" style="margin:0">${formatSafeText(p.text)}</div></div>`
        : `<div class="post-text ${clampCls}" style="margin-bottom:${isLong ? "2px" : "10px"}">${formatSafeText(p.text)}</div>`;
      const togAttr = isRoot ? `data-g-toggle-thread="${escHtml(p.id)}"` : `data-g-expand-post="${escHtml(p.id)}"`;
      return body + (isLong ? `<span class="expand-link" ${togAttr}>${moreLbl}</span>` : "");
    })()}
    ${p.media ? `<div style="margin:6px 0 10px"><img src="${p.media}" style="max-height:320px;width:100%;object-fit:cover;border-radius:6px;border:1px solid var(--line);display:block"/></div>` : ""}
    ${cmtsHtml}
    <div class="act-bar">
      <button class="act-btn ${openCmts ? "reposted" : ""}" data-g-toggle-cmt="${escHtml(p.id)}">${ICONS.comment}<span>${totalCmts}</span></button>
      <span class="act-btn reposted w-stat-only">${ICONS.repost}<span>${p.reposts || 0}</span></span>
      <span class="act-btn liked w-stat-only">${ICONS.heart(true)}<span>${p.likes || 0}</span></span>
      <span class="act-views">${ICONS.views}<span>${p.views || 0}</span></span>
    </div>
    ${threadFooterHtml}
  </article>`;
}

function renderGuestFeedEntry(entry, isRu, state) {
  if (entry.type === "single") return renderGuestNativeCard(entry.post, isRu, state, "");
  const items = entry.items;
  const root = items[0];
  const expanded = !!(state.guestExpandedThreads && state.guestExpandedThreads[entry.id]);
  if (!expanded) {
    return `<div class="thread-group">${renderGuestNativeCard(root, isRu, state, "")}</div>`;
  }
  const html = items.map((p, i) => {
    const roleCls = items.length > 1
      ? (i === 0 ? "thread-item" : (i === items.length - 1 ? "thread-end" : "thread-item thread-mid"))
      : "";
    return renderGuestNativeCard(p, isRu, state, roleCls);
  }).join("");
  return `<div class="thread-group">${html}</div>`;
}

export function renderWelcomeHTML(state) {
  const isRu = state.lang === "ru";
  const tab = state.welcomeTab || "create";
  const sub = state.welcomeSubView || "";
  const tags = isRu ? TAGS_RU : TAGS_EN;
  const selTags = Array.isArray(state.guestSelectedTags) ? state.guestSelectedTags : [];

  const langSwitcher = `<div style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600">
    <span data-set-lang="ru" class="w-lang-opt ${isRu ? "active" : ""}">RU</span>
    <span style="color:var(--line);user-select:none">|</span>
    <span data-set-lang="en" class="w-lang-opt ${!isRu ? "active" : ""}">EN</span>
  </div>`;

  const topBar = `<header class="topbar"><div class="topbar-inner" style="display:flex;align-items:center;justify-content:space-between;max-width:980px;margin:0 auto;padding:0 16px">
    <div>${sub ? `<button class="side-item" id="wBackToAuth" style="padding:6px 12px;font-size:13px">${sub === "guestProfile" ? (isRu ? "← В эфир Live" : "← Back to Live") : (isRu ? "← Ко входу" : "← Back to Sign In")}</button>` : ""}</div>
    ${langSwitcher}
  </div></header>`;

  if (sub === "faq") return `${topBar}<div class="w-fade-wrap" style="max-width:640px;margin:32px auto 48px;padding:0 16px">${renderFaqHTML(state)}</div>`;

  if (sub === "source") {
    return `${topBar}<div class="w-fade-wrap" style="max-width:500px;margin:48px auto;padding:0 16px">
      <div class="card w-panel-fade" style="padding:22px 24px">
        <div style="font-size:15px;font-weight:600;margin-bottom:6px">${isRu ? "Открытый исходный код и целостность сборки" : "Open Source Code & Build Integrity"}</div>
        <div style="font-size:13px;line-height:1.55;color:var(--text-2);margin-bottom:14px">${isRu
          ? "Весь клиентский код Phoenix Network открыт, работает автономно без центральных серверов регистрации и не содержит скрытой телеметрии или обращений к камере/микрофону."
          : "The entire Phoenix Network client codebase is open source, runs serverless without central registration, and contains zero telemetry or camera/microphone APIs."}</div>
        <div style="background:rgba(86,168,245,.07);border:1px solid rgba(86,168,245,.25);border-radius:10px;padding:12px 14px;margin-bottom:12px">
          <div style="font-size:11px;color:#56A8F5;font-weight:600;margin-bottom:4px">${isRu ? "Архитектура безопасности клиента:" : "Client Security Architecture:"}</div>
          <div style="font-size:12.5px;color:var(--text-2);line-height:1.5">• Web Crypto ECDSA P-256 (RAM-only private keys)<br>• AES-256-GCM session PIN + Mirage Monero subaddress burn<br>• 3-of-21 cryptographic relay rotation + E2EE / WebRTC P2P</div>
        </div>
        <div style="font-size:12px;color:var(--text-3)">${isRu ? "Лицензия <b>AGPL-3.0</b>. Исходный код и подписанные релизы: <a href='https://github.com/MediaVaultDev/PhoenixNetwork' target='_blank' rel='noopener noreferrer' style='color:var(--accent);text-decoration:underline'>github.com/MediaVaultDev/PhoenixNetwork</a>." : "Licensed under <b>AGPL-3.0</b>. Source code &amp; signed releases: <a href='https://github.com/MediaVaultDev/PhoenixNetwork' target='_blank' rel='noopener noreferrer' style='color:var(--accent);text-decoration:underline'>github.com/MediaVaultDev/PhoenixNetwork</a>."}</div>
      </div>
    </div>`;
  }

  if (sub === "guestProfile" && state.guestProfileTag) {
    const pTag = state.guestProfileTag;
    const authorPosts = (state.posts || []).filter(p => !p.hidden && !p.isMirage && String(p.tag || "").toLowerCase() === String(pTag).toLowerCase());
    const sample = authorPosts[0] || { author: pTag, tag: pTag, bg: "#EA3800", org: "" };
    const grouped = groupGuestPosts(authorPosts);
    return `${topBar}<div class="w-fade-wrap" style="max-width:600px;margin:24px auto 48px;padding:0 16px">
      <div class="card" style="padding:12px;margin-bottom:12px">
        <div class="cover no-edit" style="cursor:default"></div>
        <div class="profile-avatar-wrap">
          <div class="profile-avatar no-edit" style="background:${sample.bg || "#EA3800"};cursor:default">${escHtml((sample.author || "?")[0])}</div>
          <div class="profile-cta-group"><span id="gProfSignIn" class="w-repost-link" style="font-size:12.5px;font-weight:600">${isRu ? "Войти по ключу →" : "Sign in with Key →"}</span></div>
        </div>
        <div class="author-line" style="justify-content:flex-start;gap:5px"><strong style="font-size:18px">${escHtml(sample.author || pTag)}</strong><span class="key-tag">${escHtml(pTag)}</span>${sample.verified ? ICONS.verified : ""}</div>
        <div class="status-row"><span style="font-size:12.5px;color:var(--text-3)">${sample.org ? escHtml(sample.org) : (isRu ? "Публичный профиль • Режим чтения" : "Public Profile • Read-only")}</span></div>
      </div>
      ${grouped.length ? grouped.map(e => renderGuestFeedEntry(e, isRu, state)).join("") : `<div class="card" style="padding:20px;text-align:center;color:var(--text-3);font-size:13px">${isRu ? "Открытых записей пока нет" : "No public posts yet"}</div>`}
    </div>`;
  }

  if (sub === "live") {
    const q = (state.guestQuery || "").trim().toLowerCase();
    const list = (state.posts || []).filter(p => {
      if (p.hidden || p.privateOnly) return false;
      const cmtsTxt = (p.commentList || []).map(c => c.text || "").join(" ");
      const hay = `${p.text || ""} ${p.isMirage ? "" : (p.author || "")} ${p.articleTitle || ""} ${cmtsTxt}`.toLowerCase();
      const matchQuery = !q || hay.includes(q);
      const matchTags = !selTags.length || selTags.some(tg => hay.includes(tg.toLowerCase()));
      return matchQuery && matchTags;
    });
    const grouped = groupGuestPosts(list);

    const chosenLine = selTags.length ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:9px;font-size:12px;color:var(--text-3)">
      <span>${isRu ? "Выбрано:" : "Selected:"}</span>
      ${selTags.map(tg => `<span data-remove-gtag="${escHtml(tg)}" style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:rgba(86,168,245,.12);color:#56A8F5;font-weight:500">${escHtml(tg)} <span style="opacity:.75">×</span></span>`).join("")}
      <span id="wClearAllTags" class="w-repost-link" style="margin-left:auto;font-size:11.5px">${isRu ? "Сбросить все" : "Clear all"}</span>
    </div>` : "";

    return `${topBar}<div class="w-fade-wrap" style="max-width:600px;margin:24px auto 48px;padding:0 16px">
      <div class="card" style="padding:12px 14px;margin-bottom:10px">
        <div style="font-size:12px;color:var(--text-3);margin-bottom:8px">${isRu ? "Гостевой эфир Live • Только чтение" : "Guest Live Feed • Read-only"}</div>
        <input class="modal-input-clean" id="wGuestSearch" value="${escHtml(state.guestQuery || "")}" placeholder="${isRu ? "Введите дополнительные #теги или слова для поиска..." : "Enter additional #tags or keywords to search..."}" style="margin:0;height:36px"/>
        ${chosenLine}
      </div>
      ${grouped.length ? grouped.map(e => renderGuestFeedEntry(e, isRu, state)).join("") : `<div class="card" style="padding:20px;text-align:center;color:var(--text-3);font-size:13px">${isRu ? "По выбранным тегам записей в эфире пока нет" : "No live posts matching selected tags"}</div>`}
    </div>`;
  }
  return `${topBar}<div class="w-fade-wrap" style="max-width:500px;margin:48px auto;padding:0 16px">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px">
      <img class="phoenix-mark" src="assets/logo-clean.png?v=30" alt="Phoenix" style="width:36px;height:36px;object-fit:contain;flex-shrink:0"/>
      <div>
        <div style="font-size:19px;font-weight:700;letter-spacing:-.2px;line-height:1.2">Phoenix Network</div>
        <div style="font-size:12.5px;color:var(--text-3);margin-top:2px">${isRu ? "Если мне нечего скрывать — это не значит, что мои личные данные можно монетизировать." : "Nothing to hide doesn't make my data yours to monetize."}</div>
      </div>
    </div>
    <div style="display:flex;gap:22px;border-bottom:1px solid var(--line);margin-bottom:16px">
      <span data-wtab="create" class="w-tab-item ${tab==="create"?"active":""}">${isRu ? "Создать профиль" : "Create Profile"}</span>
      <span data-wtab="restore" class="w-tab-item ${tab==="restore"?"active":""}">${isRu ? "Войти" : "Sign In"}</span>
      <span data-wtab="guest" class="w-tab-item ${tab==="guest"?"active":""}">${isRu ? "Гость" : "Guest"}</span>
    </div>
    ${tab === "create" ? `<div class="card w-panel-fade" style="padding:24px 26px">
      <div style="font-size:13px;line-height:1.5;color:var(--text-2);margin-bottom:12px">${isRu ? "Ключ создаётся локально в оперативной памяти. Почта и телефон не требуются." : "Key is generated locally in RAM. No email or phone required."}</div>
      <input class="modal-input-clean" id="wNickIn" maxlength="15" placeholder="${isRu ? "Никнейм" : "Display nickname"}" value="${escHtml(state.draftNick || "Alex_Freedom")}" style="margin:0 0 12px;height:38px"/>
      ${state.generatedSeed ? `<div style="background:rgba(86,168,245,.08);border:1px solid rgba(86,168,245,.28);border-radius:10px;padding:11px 13px;margin-bottom:12px">
        <div style="font-size:11px;color:#56A8F5;font-weight:600;margin-bottom:5px">${isRu ? "Запишите 12 секретных слов — показываются один раз и не сохраняются на диск:" : "Save these 12 secret words — shown once, never saved to disk:"}</div>
        <div id="wSeedBox" style="font-family:monospace;font-size:12.5px;line-height:1.55;color:var(--text)">${escHtml(state.generatedSeed)}</div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span id="wCopySeed" class="w-repost-link" style="font-size:12px;opacity:.8">${isRu ? "Скопировать слова" : "Copy words"}</span>
        <span id="wEnterBtn" class="w-repost-link" style="font-size:13.5px;font-weight:700">${isRu ? "Войти в сеть →" : "Enter Network →"}</span>
      </div>` : `<div style="display:flex;justify-content:flex-end"><span id="wGenBtn" class="w-repost-link" style="font-size:13.5px;font-weight:700">${isRu ? "Сгенерировать ключ →" : "Generate Key →"}</span></div>`}
    </div>` : ""}
    ${tab === "restore" ? `<div class="card w-panel-fade" style="padding:24px 26px">
      <div style="font-size:13px;line-height:1.5;color:var(--text-2);margin-bottom:12px">${isRu ? "Введите 12 секретных слов или 64-значный публичный ключ для восстановления доступа:" : "Enter your 12 secret words or 64-char public key to restore access:"}</div>
      <input class="modal-input-clean" id="wRestNick" maxlength="15" placeholder="${isRu ? "Никнейм для отображения" : "Display nickname"}" value="Alex_Freedom" style="margin:0 0 10px;height:36px"/>
      <textarea class="modal-input-clean" id="wRestWords" rows="3" placeholder="${isRu ? "12 слов через пробел или hex-ключ..." : "12 words separated by spaces or hex key..."}" style="margin:0 0 12px;height:72px;padding:9px;resize:none"></textarea>
      <div style="display:flex;justify-content:flex-end"><span id="wDoRestore" class="w-repost-link" style="font-size:13.5px;font-weight:700">${isRu ? "Восстановить профиль →" : "Restore Profile →"}</span></div>
    </div>` : ""}
    ${tab === "guest" ? `<div class="card w-panel-fade" style="padding:24px 26px">
      <div style="font-size:13px;line-height:1.5;color:var(--text-2);margin-bottom:12px">${isRu ? "Выберите интересующие темы и откройте глобальный эфир Live без ключа и записи на диск:" : "Select one or more topics of interest and open the global Live feed with zero keys or disk storage:"}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px">${tags.map(t => `<span data-gtag-pick="${t}" class="w-tag-chip ${selTags.includes(t) ? "active" : ""}">${t}</span>`).join("")}</div>
      <div style="display:flex;justify-content:flex-end"><span id="wGuestGo" class="w-heart-link" style="font-size:13.5px;font-weight:700">${isRu ? "Открыть эфир Live →" : "Open Live Feed →"}</span></div>
    </div>` : ""}
    <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-top:16px">
      <button class="side-item" id="wOpenFaq" style="width:auto;padding:6px 12px;font-size:12.5px">FAQ</button>
      <button class="side-item" id="wOpenSource" style="width:auto;padding:6px 12px;font-size:12.5px">${isRu ? "Открытый код • SHA-256" : "Open Source • SHA-256"}</button>
    </div>
  </div>`;
}
export function bindWelcomeEvents(state, renderApp) {
  document.querySelectorAll("[data-g-expand-post]").forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      const pid = el.getAttribute("data-g-expand-post");
      state.guestExpandedPosts = state.guestExpandedPosts || {};
      state.guestExpandedPosts[pid] = !state.guestExpandedPosts[pid];
      renderApp();
    };
  });
  if (state.welcomeSubView === "faq") bindFaqEvents(state, renderApp);
  document.querySelectorAll("[data-set-lang]").forEach(el => el.onclick = () => {
    const next = el.dataset.setLang;
    if (state.lang !== next) { state.lang = next; renderApp(); }
  });
  const backBtn = document.getElementById("wBackToAuth");
  if (backBtn) backBtn.onclick = () => {
    if (state.welcomeSubView === "guestProfile") { state.welcomeSubView = "live"; state.guestProfileTag = ""; }
    else { state.welcomeSubView = ""; state.guestQuery = ""; state.guestOpenCmtId = null; }
    renderApp();
  };
  const gProfSignIn = document.getElementById("gProfSignIn");
  if (gProfSignIn) gProfSignIn.onclick = () => { state.welcomeSubView = ""; state.guestProfileTag = ""; renderApp(); };
  document.querySelectorAll("[data-g-open-prof]").forEach(el => el.onclick = () => {
    const tg = el.dataset.gOpenProf;
    if (tg && tg !== "#••••") { state.guestProfileTag = tg; state.welcomeSubView = "guestProfile"; renderApp(); }
  });
  document.querySelectorAll("[data-g-toggle-thread]").forEach(el => el.onclick = () => {
    const tid = el.dataset.gToggleThread;
    state.guestExpandedThreads = state.guestExpandedThreads || {};
    const nextVal = !state.guestExpandedThreads[tid]; state.guestExpandedThreads[tid] = nextVal; if (!nextVal && state.guestExpandedPosts) { (state.posts || []).filter(x => x.threadRole === 'mid' || x.threadRole === 'end').forEach(x => delete state.guestExpandedPosts[x.id]); }
    renderApp();
  });
  document.querySelectorAll("[data-g-toggle-cmt]").forEach(el => el.onclick = () => {
    const pid = el.dataset.gToggleCmt;
    state.guestOpenCmtId = state.guestOpenCmtId === pid ? null : pid;
    renderApp();
  });
  document.querySelectorAll("[data-g-copy-link]").forEach(el => el.onclick = () => {
    const pid = el.dataset.gCopyLink;
    const url = `${location.origin}${location.pathname}?post=${encodeURIComponent(pid)}`;
    navigator.clipboard?.writeText(url);
    state.guestCopiedPostId = pid;
    renderApp();
    setTimeout(() => { if (state.guestCopiedPostId === pid) { state.guestCopiedPostId = null; renderApp(); } }, 1600);
  });
  const faqBtn = document.getElementById("wOpenFaq");
  if (faqBtn) faqBtn.onclick = () => { state.welcomeSubView = "faq"; renderApp(); };
  const srcBtn = document.getElementById("wOpenSource");
  if (srcBtn) srcBtn.onclick = () => { state.welcomeSubView = "source"; renderApp(); };
  document.querySelectorAll("[data-wtab]").forEach(el => el.onclick = () => { state.welcomeTab = el.dataset.wtab; renderApp(); });
  const genBtn = document.getElementById("wGenBtn");
  if (genBtn) genBtn.onclick = async () => {
    const nick = (document.getElementById("wNickIn")?.value || "").trim() || "Alex_Freedom";
    state.draftNick = nick;
    const id = await generateIdentity(nick);
    state.pendingIdentity = id; state.generatedSeed = id.seedWords; renderApp();
  };
  const copyBtn = document.getElementById("wCopySeed");
  if (copyBtn) copyBtn.onclick = () => { if (state.generatedSeed) navigator.clipboard?.writeText(state.generatedSeed); copyBtn.textContent = "✓"; };
  const enterBtn = document.getElementById("wEnterBtn");
  if (enterBtn) enterBtn.onclick = () => {
    if (state.pendingIdentity) {
      const typedNick = (document.getElementById("wNickIn")?.value || "").trim();
      if (typedNick) state.pendingIdentity.nickname = typedNick.slice(0, 24);
      state.identity = state.pendingIdentity; delete state.pendingIdentity; delete state.generatedSeed;
      state.followingList = []; state.followersList = []; state.notifs = []; state.msgs = []; state.dmThreads = {}; state.wallets = { XMR: "", DASH: "", ZEC: "" }; state.status = "";
      state.guestMode = false; state.onboarded = true; state.showWelcome = false; state.welcomeSubView = ""; renderApp();
    }
  };
  const restBtn = document.getElementById("wDoRestore");
  if (restBtn) restBtn.onclick = async () => {
    const raw = (document.getElementById("wRestWords")?.value || "").trim();
    const nick = (document.getElementById("wRestNick")?.value || "").trim() || "Alex_Freedom";
    if (!raw) return;
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      const pubHex = raw.toLowerCase();
      state.identity = { nickname: nick, pubkeyHex: pubHex, tag: "#" + pubHex.slice(0, 4).toUpperCase(), createdAt: Date.now() };
    } else {
      state.identity = await deriveFullIdentityFromWords(raw, nick);
      delete state.identity.seedWords;
    }
    state.followingList = Array.of(); state.followersList = Array.of(); state.notifs = Array.of(); state.msgs = Array.of(); state.dmThreads = {};
    if (window.__phxRelayBridge) window.__phxRelayBridge.announceSelf();
    state.guestMode = false; state.onboarded = true; state.showWelcome = false; state.welcomeSubView = ""; renderApp();
  };
  document.querySelectorAll("[data-gtag-pick]").forEach(el => el.onclick = () => {
    const tg = el.dataset.gtagPick;
    const arr = Array.isArray(state.guestSelectedTags) ? [...state.guestSelectedTags] : [];
    const ix = arr.indexOf(tg);
    if (ix >= 0) { arr.splice(ix, 1); el.classList.remove("active"); }
    else { arr.push(tg); el.classList.add("active"); }
    state.guestSelectedTags = arr;
  });
  const guestGo = document.getElementById("wGuestGo");
  if (guestGo) guestGo.onclick = () => { state.identity = null; state.onboarded = false; state.showWelcome = true; state.guestMode = true; state.guestQuery = ""; const invTags = Object.keys(state.invitedPeers || {}); if (invTags.length && state.viewUserTag) { state.guestProfileTag = state.viewUserTag; state.welcomeSubView = "guestProfile"; } else { state.welcomeSubView = "live"; } renderApp(); };
  document.querySelectorAll("[data-remove-gtag]").forEach(el => el.onclick = () => {
    state.guestSelectedTags = (state.guestSelectedTags || []).filter(x => x !== el.dataset.removeGtag); renderApp();
  });
  const clrAll = document.getElementById("wClearAllTags");
  if (clrAll) clrAll.onclick = () => { state.guestSelectedTags = []; state.guestQuery = ""; renderApp(); };
  const gSearch = document.getElementById("wGuestSearch");
  if (gSearch) gSearch.oninput = () => {
    state.guestQuery = gSearch.value; renderApp();
    setTimeout(() => { const el = document.getElementById("wGuestSearch"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0);
  };
}
