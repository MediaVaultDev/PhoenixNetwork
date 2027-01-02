import { renderPollComposerBarHTML, bindPollEvents, buildPollPayload, renderPostPollHTML } from "../core/polls.js?v=220";
import { getSearchScopes, getSearchPlaceholder, renderSearchMultiBar, renderSearchPeopleCard } from "./searchDropdown.js?v=005142";
import { initGestures } from "../core/gestures.js";
const PHX_APP_VERSION = "0.5.143";
function formatStatusAge(ts, lang) {
  const diff = Math.max(0, Date.now() - Number(ts || 0));
  const mins = Math.floor(diff / 60000);
  const isRu = lang === 'ru';
  if (mins < 1) return isRu ? 'только что' : 'just now';
  if (mins < 60) return isRu ? `${mins} мин назад` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return isRu ? `${hrs} ч назад` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (!isRu) return days === 1 ? '1 day ago' : `${days} days ago`;
  const m10 = days % 10, m100 = days % 100;
  const word = (m10 === 1 && m100 !== 11) ? 'день' : ((m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) ? 'дня' : 'дней');
  return `${days} ${word} назад`;
}
import { renderFaqHTML, bindFaqEvents } from './faqView.js?v=1400';
import { renderWelcomeHTML, bindWelcomeEvents } from './welcomeView.js?v=2720';
import { putMediaBlob, assembleMediaUrl } from "../core/p2pMediaStore.js?v=100";
import { prepareMediaForPost } from "../core/mediaProcessor.js?v=300";
import { setupAdaptiveViewCounter } from "../core/viewCounter.js?v=120";
import { formatSafeText, inspectUrl, checkDomainAgeDays } from "../core/linkGuard.js?v=2500";
import { escHtml } from "../core/sanitize.js";
import { renderMediaHTML, bindMediaEvents } from "./mediaView.js?v=1600";
import { renderNotificationsHTML, bindNotificationsEvents } from './notificationsView.js?v=1490';
import { renderMessagesHTML, bindMessagesEvents, initGlobalRtcSignaling } from './messagesView.js?v=1604';
import { initNostrBridge } from "../net/nostrBridge.js?v=106";
import { initLocalRelayBridge } from '../net/localRelayBridge.js?v=1660';
import { buildQrSvg } from '../core/qr.js?v=904';
import { LANGS, getT, getRewardT, getExtraT, getPolishT, formatPostTime, getProfExtT, getLiveLabel } from '../core/i18n.js?v=1220';
import { ICONS } from './icons.js';
import { decryptWithPin, ensureSignKey, generateIdentity, formatRelativeDays, verifyDomainProof, mineProofOfWork, signPayload, verifyPayload, verifyProofOfWork, isVerifiedByActivity, signMirageEphemeral, purgeExpiredMirageKeys } from '../core/crypto.js?v=3830';
import { loadLocalState, saveLocalState } from '../core/storage.js?v=250';
import { ensureDefaults, renderSettingsHTML, bindSettingsEvents } from './settingsView.js?v=2400';

const COIN_META = {
  XMR: { label: 'Monero [XMR]', note: 'Кольцевые подписи и скрытые адреса по умолчанию.', scheme: 'monero:' },
  DASH: { label: 'Dash [DASH]', note: 'InstantSend: подтверждение перевода за 1–2 секунды.', scheme: 'dash:' },
  ZEC: { label: 'Zcash [ZEC]', note: 'Защищённые Unified-адреса [zk-SNARKs] с заметкой memo.', scheme: 'zcash:' }
};

const SEED_POSTS = Array.of();

function getTenureStats(st) {
  const id = st.identity || {};
  const createdAt = Number(id.createdAt || st.accountCreatedAt || Date.now());
  const activeMs = Number(st.tenure?.activeMs || 0);
  const activeHours = Math.floor(activeMs / 3600000);
  const ageDays = Math.floor((Date.now() - createdAt) / 86400000);
  const fastVerified = Boolean(id.proofDomain || id.verifiedExternal);
  const tenureVerified = activeHours >= 240 && ageDays >= 120;
  return { activeHours, ageDays, fastVerified, tenureVerified, verified: fastVerified || tenureVerified };
}

const state = Object.assign({
  view: 'home', feedTab: 'blaze', expandedPosts: {}, draftMedia: null, saveDraftToMedia: false, userMedia: [], profileTab: 'posts', mediaTab: 'photo', isReading: false,
  lang: 'en', theme: 'dark',
  priv: { encFollowing: true, hideInFollowers: true, hideBelowTrust2: false, hideGlobal: false },
  dmPolicy: 'following', sec: { clickToLoadMedia: true, stripMetaAlways: true, autoLockMin: 15 },
  circleMode: 'following', previewPublic: true,
  followingList: [],
  followersList: [],
  accountCreatedAt: Date.now(), tenure: { activeMs: 0 }, isArticle: false, stripMeta: true, status: '', statusAt: 0,
  coverData: '', avatarData: '',
  wallets: { XMR: '', DASH: '', ZEC: '' },
  posts: SEED_POSTS,
  notifs: [],
  msgs: []
});


async function consumeAndBurnMirageSubaddress() {
  if (!Array.isArray(state.mirageSubaddresses) || !state.mirageSubaddresses.length) return "";
  const addr = state.mirageSubaddresses[0];
  state.mirageSubaddresses[0] = "0".repeat(95);
  state.mirageSubaddresses.shift();
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(addr));
  const h = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  state.burnedMirageHashes = Array.isArray(state.burnedMirageHashes) ? state.burnedMirageHashes : [];
  if (!state.burnedMirageHashes.includes(h)) state.burnedMirageHashes.push(h);
  return addr;
}

function mergeLegacyArticleThreads(st) {
  if (!st || st._articleMerged4444 || !Array.isArray(st.posts)) return;
  const groups = new Map();
  for (const p of st.posts) {
    if (!p || !p.id || !p.threadRole) continue;
    const m = String(p.id).match(/^(p\d+)_(\d+)$/);
    if (!m) continue;
    if (!groups.has(m[1])) groups.set(m[1], []);
    groups.get(m[1]).push({ idx: Number(m[2]), post: p });
  }
  const dropIds = new Set();
  for (const [, arr] of groups.entries()) {
    if (arr.length < 2) continue;
    arr.sort((a, b) => a.idx - b.idx);
    const root = arr[0].post, tail = arr[arr.length - 1].post;
    if (!root.articleTitle) continue;
    root.text = arr.map(x => x.post.text || "").filter(Boolean).join("\n\n");
    if (!root.media && tail.media) root.media = tail.media;
    if (!root.p2pMedia && tail.p2pMedia) root.p2pMedia = tail.p2pMedia;
    if ((!root.wallets || !Object.keys(root.wallets).length) && tail.wallets) root.wallets = tail.wallets;
    root.threadRole = ""; root.threadPart = "";
    for (let i = 1; i < arr.length; i++) dropIds.add(arr[i].post.id);
  }
  if (dropIds.size) st.posts = st.posts.filter(p => !dropIds.has(p.id));
  st._articleMerged4444 = true;
}
function hasAnyWallet(w) { return Boolean(w && (w.XMR || w.DASH || w.ZEC)); }

function renderPost(p, t, overrideCls = null, thCtrl = null) {
  const canReward = !p.org && hasAnyWallet(p.wallets);
  const thCls = overrideCls !== null ? overrideCls : (p.threadRole === 'start' ? 'thread-item' : p.threadRole === 'mid' ? 'thread-item thread-mid' : p.threadRole === 'end' ? 'thread-end' : '');
  return `<article class="card ${thCls}" data-post-card="${p.id}">
    ${(p.threadRole === 'start' || p.threadRole === 'mid') ? '<div class="thread-line"></div>' : ''}
    ${p.pinned && state.view === 'profile' ? `<div class="repost-tag" style="color:var(--amber)"><span><span class="pinned-label">${getPolishT(state.lang).pinned}</span></span></div>` : ''}
    ${p.repostedBy ? `<div class="repost-tag">${ICONS.repost}<span>${p.repostedBy} ${t.reposted}</span>${p.repostTs ? `<span class="utc-tap" data-utc="${formatUtcHover({ts:p.repostTs})}" title="${formatUtcHover({ts:p.repostTs})}" style="margin-left:4px;opacity:0.75;cursor:pointer">• ${formatPostTime('now', state.lang, p.repostTs)}</span>` : ''}</div>` : ''}
    <div class="post-head">
      ${(() => {
        const isMir = Boolean(p.isMirage || p.tag === "#••••" || p.author === "Мираж" || p.author === "Mirage");
        const isChildInTree = (p.threadRole === "mid" || p.threadRole === "end") && !p.repostedBy;
        if (isChildInTree) {
          return `<div class="post-meta" style="display:flex;align-items:center;gap:6px">
            ${p.threadPart ? `<span class="thread-badge" style="margin-left:0">${p.threadPart}</span>` : ""}
            <span class="post-time"><span class="utc-tap" data-utc="${formatUtcHover(p)}" title="${formatUtcHover(p)}" style="cursor:pointer">${formatPostTime(p.time, state.lang, resolveItemTs(p))}</span></span>
          </div>`;
        }
        return `<div class="author-link-zone" ${isMir ? `style="cursor:default"` : `data-open-user="${p.tag}"`}>
          ${(() => { const pAv = isMir ? "" : (p.tag === state.identity?.tag ? (state.avatarData || "") : getPeerAvatar(p.tag)); const st = pAv ? `background-image:url('${pAv}');background-size:cover;background-position:center;color:transparent` : `background:${isMir ? "rgba(255,255,255,.08)" : p.bg};${isMir ? "color:var(--text-3)" : ""}`; return `<div class="av" style="${st}">${isMir ? "◌" : escHtml((p.author||"?")[0])}</div>`; })()}
          <div class="post-meta">
            <div class="author-line" style="justify-content:flex-start;gap:5px">
              <span class="author-name" ${isMir ? `style="cursor:default;color:var(--text-2)"` : ""}>${isMir ? (state.lang === "ru" ? "Мираж" : "Mirage") : escHtml(p.author)}</span>
              <span class="post-tag" style="font-size:10.5px;font-weight:400;color:var(--text-3);opacity:0.68;letter-spacing:0.2px">${isMir ? "#••••" : escHtml(p.tag)}</span>
              ${!isMir && p.verified ? ICONS.verified : ""}
              ${!isMir && p.org ? `<span class="org-pill">${escHtml(p.org)}</span>` : ""}${p.threadPart ? `<span class="thread-badge">${p.threadPart}</span>` : ""}
            </div>
            <div class="post-time"><span class="utc-tap" data-utc="${formatUtcHover(p)}" title="${formatUtcHover(p)}" style="cursor:pointer">${formatPostTime(p.time, state.lang, resolveItemTs(p))}</span></div>
          </div>
        </div>`;
      })()}
      <div style="margin-left:auto;display:flex;align-items:center;gap:4px;align-self:flex-start;margin-top:2px">
        ${(() => {
          const myTag = String(state.identity?.tag || '').trim().toUpperCase();
          const pTagNorm = String(p.tag || '').trim().toUpperCase();
          const isMyRepost = Boolean((p.repostedBy && myTag && String(p.repostedBy).toUpperCase().includes(myTag)) || p.repostGroup || (!p.repostedBy && p.reposted));
          const isAuthor = Boolean(!p.isMirage && pTagNorm && myTag && pTagNorm === myTag);
          const isOwn = (!p.repostedBy && isAuthor) || (Boolean(p.repostOfComment) && isAuthor);
          const rpObj = (!isOwn && isMyRepost) ? (p.repostOf ? p : state.posts.find(x => x.repostOf === p.id && String(x.repostedBy || '').toUpperCase().includes(myTag))) : null;
          const isPinnedItem = Boolean(isOwn ? p.pinned : (rpObj?.pinned || p.pinned));
          return `<div class="post-menu-wrap">
            <button class="act-btn" data-post-menu="${p.id}" style="width:22px;justify-content:center;padding:0;font-weight:700;letter-spacing:1px">•••</button>
            ${state.openPostMenu === p.id ? `<div class="post-dropdown">
              ${isOwn ? `
                ${!p.repostOfComment ? `<button class="post-drop-item" data-pin-post="${p.id}">${isPinnedItem ? (state.lang === 'ru' ? 'Открепить' : 'Unpin') : (state.lang === 'ru' ? 'Закрепить' : 'Pin')}</button>` : ''}
                <button class="post-drop-item danger" data-del-post="${p.id}">${state.lang === 'ru' ? 'Удалить' : 'Delete'}</button>
              ` : isMyRepost ? `
                ${!p.repostOfComment ? `<button class="post-drop-item" data-pin-post="${p.id}">${isPinnedItem ? (state.lang === 'ru' ? 'Открепить' : 'Unpin') : (state.lang === 'ru' ? 'Закрепить' : 'Pin')}</button>` : ''}
                <button class="post-drop-item danger" data-undo-repost="${p.id}">${state.lang === 'ru' ? 'Отменить репост' : 'Undo repost'}</button>
              ` : `
                <button class="post-drop-item" data-mute-post="${p.id}">${state.lang === 'ru' ? 'Мьют' : 'Mute'}</button>
                ${!p.org ? `<button class="post-drop-item danger" data-strike-post="${p.id}">${state.lang === 'ru' ? 'Страйк' : 'Strike'}</button>` : ''}
              `}
            </div>` : ''}
          </div>`;
        })()}
        <button class="act-btn" data-share-post="${p.id}" style="width:24px;justify-content:center;padding:0" title="Share">${ICONS.share}</button>
      </div>
    </div>
    ${p.burnedByAuthor ? `<div style="margin:6px 0;padding:10px 12px;border-radius:8px;border:1px dashed var(--line);background:var(--surface-2);color:var(--text-3);font-size:13px;font-style:italic">${state.lang === 'ru' ? 'Удалён автором' : 'Deleted by author'}</div>` : (() => {
      const isLong = Boolean(p.articleTitle) || p.threadRole === 'start' || p.text.length > 135 || p.text.split('\n').length > 3;
      const isOpen = Boolean(state.expandedPosts?.[p.id]);
      const clampCls = (isLong && !isOpen) ? 'post-clamped' : '';
      const ext = getExtraT(state.lang), moreLbl = isOpen ? ext.less : ext.more;
      const bodyHtml = p.articleTitle
        ? `<div class="art-box" style="margin-bottom:${isLong?'2px':'10px'}"><h3>${escHtml(p.articleTitle)}</h3><div class="post-text ${clampCls}" style="margin:0">${formatSafeText(p.text)}</div></div>`
        : `<div class="post-text ${clampCls}" style="margin-bottom:${isLong?'2px':'10px'}">${formatSafeText(p.text)}</div>`;
      const pollHtml = renderPostPollHTML(p, state);
      const myTagM = state.identity?.tag || '';
      const hasAnyMedia = Boolean(p.media || p.p2pMedia?.mediaHash);
      const isTrustedMedia = !hasAnyMedia || Boolean(
        (!p.isMirage && p.tag && p.tag === myTagM) ||
        p.verified ||
        (p.tag && (state.followingList || Array.of()).some(u => (typeof u === 'string' ? u : u.tag) === p.tag)) ||
        (p.tag && (state.followersList || Array.of()).some(u => (typeof u === 'string' ? u : u.tag) === p.tag)) ||
        (p.tag && state.invitedPeers && state.invitedPeers[p.tag]) ||
        state.revealedMedia?.[p.id]
      );
      const imgHtml = !hasAnyMedia ? '' : !isTrustedMedia
        ? `<div data-reveal-media="${p.id}" style="margin:6px 0 10px;padding:14px 12px;border-radius:8px;border:1px dashed var(--line);background:var(--surface-2);color:var(--text-2);font-size:12.5px;text-align:center;cursor:pointer">${state.lang === 'ru' ? 'Медиа от незнакомого ключа скрыто для защиты от шок-контента • Нажмите, чтобы показать' : 'Media from unknown key hidden • Click to reveal'}</div>`
        : p.p2pMedia?.mediaHash
          ? (() => {
              const pm = p.p2pMedia, isVid = String(pm.mime || "").startsWith("video/");
              const dur = Number(pm.durationSec || 0), durTxt = dur > 0 ? `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, "0")}` : "↻ GIF";
              const szMb = pm.size ? `${(pm.size / (1024 * 1024)).toFixed(1)} MB` : "";
              return `<div data-p2p-media-box="${p.id}" data-media-kind="${isVid ? "video" : "gif"}" data-loop-ms="${pm.loopMs || 3000}" style="margin:6px 0 10px;position:relative;border-radius:6px;overflow:hidden;border:1px solid var(--line);background:#070B14;cursor:pointer">
                ${pm.poster ? `<img data-poster-img="1" src="${pm.poster}" style="max-height:380px;width:100%;object-fit:cover;display:block;filter:brightness(0.9)"/>` : `<div style="height:220px;display:flex;align-items:center;justify-content:center;color:var(--text-3)">${isVid ? "Video" : "GIF"}</div>`}
                <div data-p2p-overlay="${p.id}" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(3,7,18,0.24)">
                  <div style="width:44px;height:44px;border-radius:50%;background:rgba(15,23,42,0.82);border:1px solid rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;color:#fff;font-size:16px;padding-left:${isVid ? "3px" : "0"}">${isVid ? "▶" : "GIF"}</div>
                  <span data-p2p-status="${p.id}" style="font-size:11px;font-weight:600;color:#fff;background:rgba(3,7,18,0.72);padding:2px 8px;border-radius:999px">${durTxt}${szMb ? " • " + szMb : ""}</span>
                </div>
              </div>`;
            })()
          : `<div style="margin:6px 0 10px"><img src="${p.media}" style="max-height:320px;width:100%;object-fit:cover;border-radius:6px;border:1px solid var(--line);display:block"/></div>`;
      const qp = p.quotePost;
      const quoteHtml = qp ? (() => {
        const qMir = Boolean(qp.isMirage || qp.tag === "#\u2022\u2022\u2022\u2022");
        const qCoin = Boolean(qp.wallets?.XMR || qp.wallets?.DASH || qp.wallets?.ZEC);
        return `<div data-open-quote="${escHtml(qp.id || "")}" style="margin:8px 0 10px;padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:var(--surface-2);cursor:${qp.id ? "pointer" : "default"}"><div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:4px"><strong style="color:${qMir ? "var(--text-2)" : "var(--text)"}">${qMir ? (state.lang === "ru" ? "\u041c\u0438\u0440\u0430\u0436" : "Mirage") : escHtml(qp.author || "")}</strong><span style="font-size:10.5px;color:var(--text-3);opacity:0.75">${qMir ? "#\u2022\u2022\u2022\u2022" : escHtml(qp.tag || "")}</span>${!qMir && qp.verified ? ICONS.verified : ""}${qCoin ? `<span data-reward-quote="${p.id}" style="margin-left:auto;display:inline-flex;color:#56A8F5;cursor:pointer">${ICONS.coin}</span>` : ""}</div>${qp.articleTitle ? `<div style="font-weight:600;font-size:13px;margin-bottom:3px">${escHtml(qp.articleTitle)}</div>` : ""}<div style="font-size:13px;line-height:1.45;color:var(--text-2);white-space:pre-wrap;word-break:break-word">${formatSafeText(qp.text || "")}</div></div>`;
      })() : "";
      return bodyHtml + (isLong ? `<span class="expand-link" data-expand-post="${p.id}">${moreLbl}</span>` : "") + pollHtml + imgHtml + quoteHtml;
    })()}
            ${state.openCmt === p.id ? `<div style="margin-top:8px;padding:2px 0 2px 12px;border-left:1px solid rgba(148,163,184,0.14)">
      ${(state.guestMode ? (p.commentList || Array.of()).slice(0, 6) : (p.commentList || Array.of())).map((c, idx) => {
        const myT = state.identity?.tag || '#8F2A';
        const cT = c.isMirage ? '#••••' : (c.tag || ((String(c.author || '').match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || ''));
        const isMyCmt = Boolean(!c.isMirage && cT && cT === myT);
        return `<div style="padding:5px 0">
        <div style="display:flex;align-items:center;gap:6px;font-size:12px">${c.isMirage ? `<strong style="color:var(--text-2)">${fmtAuthorSubtleTag(state.lang === "ru" ? "Мираж #••••" : "Mirage #••••")}</strong>` : `<strong ${cT ? `data-open-user="${cT}" style="cursor:pointer"` : ''}>${fmtAuthorSubtleTag(c.author, cT)}</strong>`}<span class="utc-tap" data-utc="${formatUtcHover(c)}" title="${formatUtcHover(c)}" style="color:var(--text-3);cursor:pointer">• ${formatPostTime(c.time, state.lang, resolveItemTs(c))}</span>${(c.wallets?.XMR || c.wallets?.DASH || c.wallets?.ZEC) ? `<span style="display:inline-flex;align-items:center;gap:4px;color:#56A8F5;pointer-events:none;filter:drop-shadow(0 0 4px rgba(86,168,245,0.45))">• <span style="display:inline-flex;width:12px;height:12px">${ICONS.coin}</span></span>` : ""}</div>
        <div style="margin-top:2px;font-size:13px;line-height:1.45;color:var(--text)">${formatSafeText(c.text)}</div>
        <div class="cmt-mini-bar">
          <span class="status-edit-link" data-open-sub="${p.id}_${idx}" data-mention="${escHtml(c.author)}">${t.replyTo}</span>
          <button class="act-btn ${c.reposted?'reposted':''}" data-crep="${p.id}_${idx}">${ICONS.repost}<span>${c.reposts||0}</span></button>
          <button class="act-btn ${c.liked?'liked':''}" data-clike="${p.id}_${idx}">${ICONS.heart(c.liked)}<span>${c.likes||0}</span></button>
          ${isMyCmt ? `<span class="status-edit-link" data-del-cmt="${p.id}_${idx}" style="color:var(--danger,#ef4444);margin-left:auto">${state.lang === 'ru' ? 'Удалить' : 'Delete'}</span>` : ''}
        </div>
        ${(c.replies || []).length ? `<div style="margin:5px 0 0 18px;padding-left:10px;border-left:1px solid rgba(148,163,184,0.12)">
          ${c.replies.map((r, ridx) => {
            const rIsMir = Boolean(r.isMirage || r.tag === '#\u2022\u2022\u2022\u2022' || String(r.author || '').includes('#\u2022\u2022\u2022\u2022'));
            const rT = rIsMir ? '#\u2022\u2022\u2022\u2022' : (r.tag || ((String(r.author || '').match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || '')); const isMyRep = Boolean(!rIsMir && rT && rT === myT);
            return `<div style="font-size:12px;padding:4px 0">
            <div>${rIsMir ? `<strong style="color:var(--text-2)">${fmtAuthorSubtleTag(state.lang === 'ru' ? '\u041c\u0438\u0440\u0430\u0436 #\u2022\u2022\u2022\u2022' : 'Mirage #\u2022\u2022\u2022\u2022')}</strong>` : `<strong ${rT ? `data-open-user="${rT}" style="cursor:pointer"` : ''}>${fmtAuthorSubtleTag(r.author, rT)}</strong>`} <span class="utc-tap" data-utc="${formatUtcHover(r)}" title="${formatUtcHover(r)}" style="color:var(--text-3);cursor:pointer">• ${formatPostTime(r.time, state.lang, resolveItemTs(r))}</span></div>
            <div style="margin-top:2px;color:var(--text)"><span style="color:var(--amber);font-weight:600">@${r.replyToUser || c.author}</span> ${formatSafeText(r.text)}</div>
            <div class="cmt-mini-bar">
              <span class="status-edit-link" data-open-sub="${p.id}_${idx}" data-mention="${escHtml(r.author)}">${t.replyTo}</span>
              <button class="act-btn ${r.reposted?'reposted':''}" data-rrep="${p.id}_${idx}_${ridx}">${ICONS.repost}<span>${r.reposts||0}</span></button>
              <button class="act-btn ${r.liked?'liked':''}" data-rlike="${p.id}_${idx}_${ridx}">${ICONS.heart(r.liked)}<span>${r.likes||0}</span></button>
              ${isMyRep ? `<span class="status-edit-link" data-del-rep="${p.id}_${idx}_${ridx}" style="color:var(--danger,#ef4444);margin-left:auto">${state.lang === 'ru' ? 'Удалить' : 'Delete'}</span>` : ''}
            </div>
          </div>`; }).join('')}
        </div>` : ''}
        ${state.subReply === `${p.id}_${idx}` ? `<div style="display:flex;gap:8px;margin:6px 0 0 18px">
          <input class="field-input" id="subInp_${p.id}_${idx}" placeholder="@${state.subMention || c.author} ${t.replyPh}" style="margin-top:0;height:28px;font-size:12px"/>
          <button class="pill-btn" data-send-sub="${p.id}_${idx}">${t.replyBtn}</button>
          <label class="round-opt" style="font-size:11px;color:var(--text-3);white-space:nowrap"><input type="checkbox" id="subMirage_${p.id}_${idx}" ${state.subMirage ? 'checked' : ''}/><span class="ios-check">${ICONS.check}</span><span>${state.lang === 'ru' ? '\u041c\u0438\u0440\u0430\u0436' : 'Mirage'}</span></label>
        </div>` : ''}
      </div>`; }).join('')}
      <div style="margin-top:6px">
        <div style="display:flex;gap:8px">
          <input class="field-input" id="cmtInp_${p.id}" placeholder="${t.replyPh}" style="margin-top:0;height:30px;font-size:12px"/>
          <button class="pill-btn" data-send-cmt="${p.id}">${t.replyBtn}</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:5px;font-size:11.5px;color:var(--text-3)">
          <label class="round-opt"><input type="checkbox" id="cmtMirage_${p.id}" ${state.cmtMirage ? "checked" : ""}/><span class="ios-check">${ICONS.check}</span><span>${state.lang === "ru" ? "Мираж [PoW x11]" : "Mirage [PoW x11]"}</span></label>
          ${state.cmtMirage ? `<label class="round-opt" style="opacity:${(state.mirageSubaddresses||[]).length ? "1" : "0.5"}"><input type="checkbox" id="cmtMirageRew_${p.id}" ${state.cmtMirageReward && (state.mirageSubaddresses||[]).length ? "checked" : ""} ${(state.mirageSubaddresses||[]).length ? "" : "disabled"}/><span class="ios-check">${ICONS.check}</span><span>${state.lang === "ru" ? "Применить награду" : "Apply Reward" }</span></label>` : ""}
        </div>
      </div>
    </div>` : ''}
    <div class="act-bar">
      <button class="act-btn" data-toggle-cmt="${p.id}">${ICONS.comment}<span>${(p.commentList || []).reduce((a, c) => a + 1 + (c.replies?.length || 0), 0)}</span></button>
      ${(() => {
        const myTag = state.identity?.tag || '#8F2A';
        const myNick = state.identity?.nickname || 'Alex_Freedom';
        const isForeignRepost = Boolean(p.repostedBy && !(p.repostedBy.includes(myTag) || p.repostedBy.startsWith(myNick)));
        const canonId = p.repostOf || p.id;
        const orig = p.repostOf ? state.posts.find(x => x.id === p.repostOf) : p;
        const isRepByMe = Boolean(orig?.reposted || (myTag && state.posts.some(x => x.id === 'rp_post_' + canonId || (x.repostOf === canonId && String(x.repostedBy || '').includes(myTag)))));
        const repCount = orig ? orig.reposts : p.reposts;
        const isRuQ = state.lang === "ru";
        return `<div class="post-menu-wrap" style="position:relative;display:inline-flex"><button class="act-btn ${isRepByMe ? "reposted" : ""}" data-repost-menu="${p.id}">${ICONS.repost}<span>${repCount}</span></button>${state.openRepostMenu === p.id ? `<div class="post-dropdown" style="left:0;right:auto;min-width:168px;z-index:55"><button class="post-drop-item" data-repost="${p.id}">${isRepByMe ? (isRuQ ? "\u041e\u0442\u043c\u0435\u043d\u0438\u0442\u044c \u0440\u0435\u043f\u043e\u0441\u0442" : "Undo repost") : (isRuQ ? "\u0420\u0435\u043f\u043e\u0441\u0442" : "Repost")}</button><button class="post-drop-item" data-quote-post="${p.id}">${isRuQ ? "\u0426\u0438\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c" : "Quote"}</button></div>` : ""}</div>`;
      })()}
      <button class="act-btn ${p.liked ? 'liked' : ''}" data-like="${p.id}">${ICONS.heart(p.liked)}<span>${p.likes}</span></button>
      ${canReward ? `<button class="act-btn coin" data-reward-post="${p.id}" title="Reward">${ICONS.coin}</button>` : ''}
      <span class="act-views" data-views-for="${p.id}">${ICONS.views}<span>${p.views}</span></span>
      <button class="act-btn bm ${p.bm ? 'active' : ''}" data-bm="${p.id}" style="width:24px;justify-content:center;padding:0">${ICONS.bookmark(p.bm)}</button>
    </div>
  </article>`;
}

function renderPostList(list, t) {
  let out = '', cur = [];
  const flush = () => {
    if (!cur.length) return;
    if (cur.length === 1) {
      out += renderPost(cur[0], t, '', null);
    } else {
      const root = cur[0];
      const isRootOpen = Boolean(state.expandedPosts?.[root.id]);
      if (!isRootOpen) {
        out += renderPost(root, t, '', null);
      } else {
        const cardsHtml = cur.map((item, idx) => {
          const role = idx === 0 ? 'thread-item' : (idx === cur.length - 1 ? 'thread-end' : 'thread-item thread-mid');
          return renderPost(item, t, role, null);
        }).join('');
        out += `<div class="thread-group">${cardsHtml}</div>`;
      }
    }
    cur = [];
  };
  for (const p of list) {
    if (p.threadRole === 'start') {
      flush();
      cur.push(p);
    } else if ((p.threadRole === 'mid' || p.threadRole === 'end') && cur.length) {
      cur.push(p);
      if (p.threadRole === 'end') flush();
    } else {
      flush();
      out += renderPost(p, t, '', null);
    }
  }
  flush();
  return out;
}

function isAccountBurned(targetTag) {
  const t = String(targetTag || "").trim().toUpperCase();
  if (!t || t === "#••••") return false;
  const BURN_TTL_MS = 50 * 86400 * 1000;
  if (state.burnedAccountMap && state.burnedAccountMap[t]) {
    if (Date.now() - Number(state.burnedAccountMap[t]) <= BURN_TTL_MS) return true;
    delete state.burnedAccountMap[t];
    if (Array.isArray(state.burnedAccounts)) state.burnedAccounts = state.burnedAccounts.filter(x => String(x).toUpperCase() !== t);
    return false;
  }
  return Boolean(Array.isArray(state.burnedAccounts) && state.burnedAccounts.some(x => String(x).toUpperCase() === t));
}
function getTrustLevel(targetTag) {
  const t = String(targetTag || "").trim().toUpperCase();
  const me = String(state.identity?.tag || "").trim().toUpperCase();
  if (!t || t === "#••••" || t === me) return 1;
  const fSet = new Set((state.followingList || Array.of()).map(x => String(typeof x === "string" ? x : x?.tag || "").trim().toUpperCase()).filter(Boolean));
  const rSet = new Set((state.followersList || Array.of()).map(x => String(typeof x === "string" ? x : x?.tag || "").trim().toUpperCase()).filter(Boolean));
  const invSet = new Set(Object.keys(state.invitedPeers || {}).map(k => String(k).trim().toUpperCase()));
  if ((fSet.has(t) && rSet.has(t)) || invSet.has(t)) return 1;
  if (fSet.has(t) || rSet.has(t)) return 2;
  for (const mTag of fSet) {
    if (!rSet.has(mTag) && !invSet.has(mTag)) continue;
    const pProf = state.peerProfiles?.[mTag];
    if (Array.isArray(pProf?.mutualTags) && pProf.mutualTags.some(x => String(x || "").trim().toUpperCase() === t)) return 3;
  }
  return 0;
}
function getTrustBadgeText(lvl, lang) {
  const ru = lang === "ru";
  if (lvl === 1) return ru ? "1-й круг" : "1st circle";
  if (lvl === 2) return ru ? "2-й круг" : "2nd circle";
  if (lvl === 3) return ru ? "3-й круг" : "3rd circle";
  return "";
}
function isPostBlockedByTrust(p) {
  if (!p) return false;
  const ids = Array.of(String(p.id || ""), String(p.repostOf || "")).filter(Boolean);
  for (const pid of ids) {
    if (state.postStrikes && state.postStrikes[pid]) return true;
    const voters = state.peerPostStrikeVotes?.[pid];
    if (Array.isArray(voters) && voters.length) {
      let c23 = 0;
      for (const v of voters) {
        const lvl = getTrustLevel(v);
        if (lvl === 1) return true;
        if (lvl === 2 || lvl === 3) c23++;
      }
      if (c23 >= 3) return true;
    }
  }
  return false;
}
function getProfileNetworkLists(id) {
  const me = state.identity || { nickname: "Alex_Freedom", tag: "#8F2A", bg: "#EA3800" };
  const isMe = !id || id.tag === me.tag;
  if (isMe) {
    return { isMe: true, following: state.followingList || [], followers: state.followersList || [] };
  }
  const map = new Map();
  (state.posts || []).forEach(p => {
    if (p.tag && p.tag !== id.tag && p.tag !== me.tag && !map.has(p.tag)) {
      map.set(p.tag, { name: p.author, tag: p.tag, bg: p.bg || "#1E3A8A", verified: !!p.verified, circle: "" });
    }
  });
  const pool = Array.from(map.values());
  const iFollowHim = (state.followingList || []).some(x => (typeof x === "string" ? x : x.tag) === id.tag);
  const heFollowsMe = (state.followersList || []).some(x => (typeof x === "string" ? x : x.tag) === id.tag);
  const following = [
    ...(heFollowsMe ? [{ name: me.nickname, tag: me.tag, bg: "#EA3800", verified: getTenureStats(state).verified, circle: "" }] : []),
    ...pool.slice(0, 2)
  ];
  const followers = [
    ...(iFollowHim ? [{ name: me.nickname, tag: me.tag, bg: "#EA3800", verified: getTenureStats(state).verified, circle: "" }] : []),
    ...pool.slice(1, 4)
  ];
  const uKey = String(id.tag || "").trim().toUpperCase();
  const prof = state.peerProfiles?.[uKey] || state.peerProfiles?.[id.tag] || {};
  const fIngCnt = prof.followingCount === null ? "—" : (typeof prof.followingCount === "number" ? Math.max(prof.followingCount, heFollowsMe ? 1 : 0) : following.length);
  const fErsCnt = prof.followersCount === null ? "—" : (typeof prof.followersCount === "number" ? Math.max(prof.followersCount, iFollowHim ? 1 : 0) : followers.length);
  return { isMe: false, following, followers, followingCount: fIngCnt, followersCount: fErsCnt };
}

function calcCommentsCount(p) {
  if (!p) return 0;
  const list = Array.isArray(p.commentList) ? p.commentList : Array.of();
  if (!list.length) return Number(p.comments || 0);
  return list.reduce((sum, c) => sum + 1 + (Array.isArray(c?.replies) ? c.replies.length : 0), 0);
}

function getPeerAvatar(tag) {
  if (!tag || tag === "#••••") return "";
  const k = String(tag).trim().toUpperCase();
  return state.peerProfiles?.[k]?.avatarData || state.peerProfiles?.[tag]?.avatarData || "";
}

function renderNetwork(id, t) {
  const net = getProfileNetworkLists(id);
  const isMe = net.isMe;
  const pProf = !isMe && id?.tag ? (state.peerProfiles?.[String(id.tag).toUpperCase()] || state.peerProfiles?.[id.tag] || null) : null;
  const peerEncFollowing = Boolean(!isMe && (pProf?.priv ? pProf.priv.encFollowing : true));
  const activeMode = state.circleMode === "followers" ? "followers" : "following";
  const isLocked = !isMe && activeMode === "following" && peerEncFollowing;
  const rows = activeMode === "followers" ? net.followers : net.following;
  if (window.__phxRelayBridge?.requestMissingAvatars) {
    const missTags = [...net.following, ...net.followers].map(x => typeof x === "string" ? x : x?.tag).filter(Boolean);
    if (missTags.length) window.__phxRelayBridge.requestMissingAvatars(missTags);
  }
  const userCard = (u) => {
    const lvl = getTrustLevel(u.tag);
    const badge = getTrustBadgeText(lvl, state.lang);
    return `<div class="post-head" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line);margin-bottom:0">
      <div style="display:flex;align-items:center;gap:10px">
        ${(() => { const pAv = u.tag === state.identity?.tag ? (state.avatarData || "") : getPeerAvatar(u.tag); const st = pAv ? `background-image:url('${pAv}');background-size:cover;background-position:center;color:transparent` : `background:${u.bg || "#EA3800"}`; return `<div class="av" data-open-user="${escHtml(u.tag)}" style="width:34px;height:34px;font-size:13px;${st}">${escHtml((u.name||"?")[0])}</div>`; })()}
        <div>
          <div class="author-line" style="justify-content:flex-start;gap:5px"><strong class="author-name" data-open-user="${escHtml(u.tag)}">${escHtml(u.name)}</strong><span class="key-tag">${escHtml(u.tag)}</span>${u.verified ? ICONS.verified : ""}</div>
          <div style="font-size:11px;color:var(--text-3)">${lvl === 1 ? (state.lang === "ru" ? "Взаимное чтение" : "Mutual follow") : (activeMode === "followers" ? t.followsYou : t.youFollow)}</div>
        </div>
      </div>
      ${badge ? `<span class="circle-chip" style="${lvl === 1 ? "border-color:rgba(245,158,11,0.45);color:var(--amber)" : ""}">${escHtml(badge)}</span>` : ""}
    </div>`;
  };
  const sectionTitle = activeMode === "followers" ? t.followers : t.following;
  return `<div class="card">
    <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:10px;margin-bottom:8px;border-bottom:1px solid var(--line)">
      <strong style="font-size:14px">${escHtml(sectionTitle)}</strong>
      <span class="status-edit-link" data-ptab="posts" style="font-size:15px;color:var(--text-2);padding:0 4px" title="${t.close}">✕</span>
    </div>
    ${isLocked
      ? `<div class="nip44-shield" style="padding:18px;font-size:13px;color:var(--text-2)">${t.encryptedTitle}</div>`
      : (rows.length ? rows.map(userCard).join("") : `<div style="padding:12px 4px;font-size:13px;color:var(--text-3)">${state.lang === "ru" ? "Список пока пуст" : "List is empty"}</div>`)}
  </div>`;
}

function resolveItemTs(p) {
  if (!p) return 0;
  const direct = Number(p.ts || p.createdAt || 0);
  if (Number.isFinite(direct) && direct >= 1000000000000) return direct;
  const m = String(p.id || '').match(/(\d{13})/);
  return m ? Number(m[1]) : 0;
}
function formatUtcHover(p) {
  const raw = resolveItemTs(p);
  if (!raw) return '';
  const d = new Date(raw);
  const pad = (v) => String(v).padStart(2, '0');
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} • ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function fmtAuthorSubtleTag(rawAuthor, fallbackTag = "") {
  const s = String(rawAuthor || "").trim();
  const m = s.match(/(#[0-9A-Fa-f]{4}|#••••)$/);
  const tag = m ? m[1] : String(fallbackTag || "").trim();
  const name = m ? s.slice(0, m.index).trim() : s;
  const tagHtml = tag ? `<span class="post-tag" style="font-size:10.5px;font-weight:400;color:var(--text-3);opacity:0.68;margin-left:3px;letter-spacing:0.2px">${escHtml(tag)}</span>` : "";
  return `${escHtml(name)}${tagHtml}`;
}

async function stripGifMetaDataUrl(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf.length < 13 || buf[0] !== 0x47 || buf[1] !== 0x49 || buf[2] !== 0x46) return null;
  const out = [];
  const skipSub = (pos) => { while (pos < buf.length) { const sz = buf[pos++]; if (!sz) break; pos += sz; } return pos; };
  const copySub = (pos) => { while (pos < buf.length) { const sz = buf[pos]; out.push(sz); pos++; if (!sz) break; for (let k = 0; k < sz && pos < buf.length; k++) out.push(buf[pos++]); } return pos; };
  const packed = buf[10], gctLen = (packed & 0x80) ? 3 * (1 << ((packed & 0x07) + 1)) : 0;
  let i = 13 + gctLen;
  for (let k = 0; k < Math.min(i, buf.length); k++) out.push(buf[k]);
  while (i < buf.length) {
    const b = buf[i];
    if (b === 0x3B) { out.push(0x3B); break; }
    if (b === 0x2C) {
      for (let k = 0; k < 10 && i < buf.length; k++) out.push(buf[i++]);
      const lp = out[out.length - 1], lctLen = (lp & 0x80) ? 3 * (1 << ((lp & 0x07) + 1)) : 0;
      for (let k = 0; k < lctLen && i < buf.length; k++) out.push(buf[i++]);
      if (i < buf.length) out.push(buf[i++]);
      i = copySub(i);
    } else if (b === 0x21 && i + 1 < buf.length) {
      const lbl = buf[i + 1];
      if (lbl === 0xFE) { i = skipSub(i + 2); }
      else if (lbl === 0xFF) {
        const isNetscape = i + 13 <= buf.length && String.fromCharCode(...buf.slice(i + 3, i + 14)) === "NETSCAPE2.0";
        if (isNetscape) { out.push(0x21, 0xFF); i = copySub(i + 2); }
        else { i = skipSub(i + 2); }
      } else { out.push(0x21, lbl); i = copySub(i + 2); }
    } else { out.push(buf[i++]); }
  }
  const clean = new Uint8Array(out);
  let bin = "";
  for (let j = 0; j < clean.length; j += 8192) bin += String.fromCharCode(...clean.subarray(j, j + 8192));
  return "data:image/gif;base64," + btoa(bin);
}

function renderCenter(id, filtered, t) {
  if (state.view === 'settings') return renderSettingsHTML(state, id, ICONS);
  if (state.view === 'profile') {
    if (state.viewUserTag === '#••••') { state.viewUserTag = null; state.view = 'home'; }
    const me = id;
    const viewTag = state.viewUserTag && state.viewUserTag !== me.tag ? state.viewUserTag : null;
    const foreignPost = viewTag ? state.posts.find(x => x.tag === viewTag) : null;
    const foreignInv = viewTag && state.invitedPeers ? state.invitedPeers[viewTag] : null;
    const foreignFol = viewTag ? [...(state.followersList || []), ...(state.followingList || [])].find(x => (typeof x === "string" ? x : x.tag) === viewTag) : null;
    const pProf = viewTag ? (state.peerProfiles?.[String(viewTag).toUpperCase()] || state.peerProfiles?.[viewTag] || null) : null;
    if (viewTag && isAccountBurned(viewTag)) {
      return `<div class="card"><div class="nip44-shield" style="padding:26px;text-align:center"><div style="font-size:15px;font-weight:600;color:var(--heart);margin-bottom:6px">${state.lang === "ru" ? "Аккаунт сожжён" : "Account burned"}</div><div style="font-size:12px;color:var(--text-3)">${escHtml(viewTag)}</div></div></div>`;
    }
    const trustLvl = viewTag ? getTrustLevel(viewTag) : 1;
    const peerPriv = pProf?.priv || {};
    const hiddenByGlobal = Boolean(viewTag && peerPriv.hideGlobal && trustLvl !== 1 && trustLvl !== 2);
    const hiddenByT2 = Boolean(viewTag && peerPriv.hideBelowTrust2 && trustLvl !== 1 && trustLvl !== 2);
    const hiddenByCircle = Boolean(viewTag && peerPriv.hideInFollowers && trustLvl !== 1 && !foreignInv);
    if (hiddenByGlobal || hiddenByT2 || hiddenByCircle) {
      return `<div class="card" style="padding:18px;text-align:center">
        <div style="margin-bottom:10px;text-align:left"><span id="backFromProfile" style="font-size:11.5px;color:var(--text-2);cursor:pointer">${getProfExtT(state.lang).back}</span></div>
        <div style="font-size:14px;font-weight:600;margin-bottom:4px">${state.lang === 'ru' ? 'Профиль скрыт настройками приватности' : 'Profile hidden by privacy settings'}</div>
        <div style="font-size:12px;color:var(--text-3)">${state.lang === 'ru' ? 'Автор ограничил видимость своей карточки.' : 'Author restricted profile visibility.'}</div>
      </div>`;
    }
    const foreign = viewTag ? (foreignPost ? { ...foreignPost, author: pProf?.nickname || foreignPost.author } : (foreignInv ? { author: pProf?.nickname || foreignInv.nickname, tag: viewTag, bg: foreignInv.bg || "#EA3800", verified: !!foreignInv.verified } : (foreignFol ? { author: pProf?.nickname || foreignFol.name || viewTag, tag: viewTag, bg: foreignFol.bg || "#EA3800", verified: !!foreignFol.verified } : { author: pProf?.nickname || viewTag, tag: viewTag, bg: "#EA3800", verified: false }))) : null;
    const isMe = !foreign;
    id = isMe ? me : { nickname: foreign.author, tag: foreign.tag, bg: foreign.bg, verified: foreign.verified };
    const repGroups = new Set();
    let curGrp = [], hasRep = false;
    for (const x of state.posts) {
      if (x.threadRole) {
        curGrp.push(x);
        if (x.reposted) hasRep = true;
        if (x.threadRole === 'end') { if (hasRep) curGrp.forEach(g => repGroups.add(g.id)); curGrp = []; hasRep = false; }
      }
    }
    const myTagNorm = String(id.tag || "").trim().toUpperCase();
    const rpOrigIds = new Set(state.posts.filter(x => x.repostOf).map(x => x.repostOf));
    const pinnedGroupIds = new Set();
    let tGrp = [], tPinned = false;
    for (const x of state.posts) {
      if (x.threadRole) {
        tGrp.push(x);
        if (x.pinned) tPinned = true;
        if (x.threadRole === "end") {
          if (tPinned) tGrp.forEach(g => pinnedGroupIds.add(g.id));
          tGrp = []; tPinned = false;
        }
      } else {
        if (x.pinned) pinnedGroupIds.add(x.id);
        tGrp = []; tPinned = false;
      }
    }
    if (tPinned) tGrp.forEach(g => pinnedGroupIds.add(g.id));
    const mine = state.posts.filter(p => { const pTag = String(p.tag || "").trim().toUpperCase(); const isMyRp = Boolean(p.repostOf || String(p.id || "").startsWith("rp_") || String(p.repostedBy || "").toUpperCase().includes(myTagNorm)); if (!isMe) return (pTag === myTagNorm && !p.repostOf) || String(p.repostedBy || "").toUpperCase().includes(myTagNorm); if (isMyRp) return true; if (rpOrigIds.has(p.id)) return false; return pTag === myTagNorm || repGroups.has(p.id); }).sort((a, b) => ((b.pinned || pinnedGroupIds.has(b.id)) ? 1 : 0) - ((a.pinned || pinnedGroupIds.has(a.id)) ? 1 : 0));
    const targetCov = isMe ? (state.coverData || '') : (state.peerProfiles?.[String(id.tag || '').trim().toUpperCase()]?.coverData || '');
    const covSt = targetCov ? `style="background-image:url('${targetCov}')"` : '';
    if (!isMe && id.tag && window.__phxRelayBridge?.requestMissingAvatars) window.__phxRelayBridge.requestMissingAvatars(Array.of(id.tag)); if (!isMe && id.tag && window.__phxRelayBridge?.requestPeerPosts) window.__phxRelayBridge.requestPeerPosts(id.tag);
    const targetAv = isMe ? (state.avatarData || '') : getPeerAvatar(id.tag);
    const avSt = targetAv ? `style="background-image:url('${targetAv}');background-size:cover;background-position:center;color:transparent"` : (!isMe ? `style="background:${id.bg}"` : '');
    return `<div class="card" style="padding:12px">
      ${!isMe ? `<div style="margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;position:relative">
        <span id="backFromProfile" style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--text-2);cursor:pointer;padding:2px 0">← ${getProfExtT(state.lang).back}</span>
        <div class="post-menu-wrap">
          <button type="button" class="act-btn" id="profMoreBtn" style="width:24px;justify-content:center;padding:0;font-weight:700;letter-spacing:1px" aria-label="Profile options">•••</button>
          ${state.openProfMenu ? `<div class="post-dropdown" style="right:0;top:24px">
            <button type="button" class="post-drop-item" id="profMuteBtn">${state.lang === "ru" ? "Мьют" : "Mute"}</button>
            ${(() => { const isLegacyMedia = Boolean(id.org) || String(id.tag || "").toLowerCase() === "reuters.com" || Number(id.mediaAgeYears || 0) > 18; return isLegacyMedia ? "" : `<button type="button" class="post-drop-item danger" id="profStrikeBtn">${state.lang === "ru" ? "Страйк" : "Strike"}</button>`; })()}
          </div>` : ""}
        </div>
      </div>` : `<div style="margin-bottom:6px;display:flex;align-items:center;justify-content:flex-end">
        <button type="button" class="act-btn" id="shareMyProfileBtn" style="width:28px;height:26px;justify-content:center;padding:0;color:var(--amber)" title="${state.lang === "ru" ? "Пригласить / Поделиться профилем" : "Invite / Share Profile"}" aria-label="Invite">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9"/><polyline points="16 3 21 3 21 8"/><line x1="14" y1="10" x2="21" y2="3"/></svg>
        </button>
      </div>`}
      <div class="cover ${!isMe ? 'no-edit' : ''}" id="${isMe ? 'covPick' : ''}" ${covSt} style="${!isMe ? 'cursor:default' : ''}"></div>
      <div class="profile-avatar-wrap">
        <div class="profile-avatar ${!isMe ? 'no-edit' : ''}" id="${isMe ? 'avPick' : 'avZoom'}" ${avSt} style="${!isMe ? 'cursor:pointer' : ''}">${id.nickname[0]}</div>
        <div class="profile-cta-group" style="display:flex;align-items:center;gap:8px">
          ${!isMe ? `<button class="pill-btn" id="msgAuthorBtn" style="width:34px;height:34px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:50%" title="${t.nav.messages}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></button>` : ''}
          ${!isMe ? (() => { const act = (state.followingList || []).some(x => (typeof x === "string" ? x : x.tag) === id.tag); return `<button class="btn-read ${act ? 'reading' : ''}" id="readToggle">${act ? t.reading : t.read}</button>`; })() : ''}
        </div>
      </div>
      <div class="author-line" style="justify-content:flex-start;gap:5px"><strong id="${isMe ? 'nickTap' : ''}" class="${isMe ? 'author-name' : ''}" style="font-size:18px">${escHtml(id.nickname)}</strong><span class="key-tag">${escHtml(id.tag)}</span>${(() => {
        const showVer = isMe ? getTenureStats(state).verified : !!id.verified;
        if (!showVer) return '';
        return `<span id="profVerifyTap" class="status-edit-link" style="display:inline-flex;align-items:center;gap:4px;margin-left:0">${ICONS.verified}${id.proofDomain ? `<span style="font-size:11.5px;color:var(--text-3)">${escHtml(id.proofDomain)}</span>` : ''}</span>`;
      })()}<span id="proofStatusTxt" style="font-size:11px;margin-left:4px"></span></div>
      ${(() => {
        const peerStatuses = {
          '#3C91': { text: 'Исследую архитектуру приватных P2P-сетей.', days: 184 },
          '#7A10': { text: 'Держу собственный ретранслятор 24/7.', days: 96 },
          '#9A41': { text: 'Криптография, свобода слова и локальные узлы.', days: 63 },
          '#71D4': { text: 'Проверяю маршрутизацию без метаданных.', days: 41 },
          '#5E12': { text: 'На связи через Tor и независимые пиры.', days: 19 }
        };
        const uTag = String(id.tag || '').trim().toUpperCase();
        const peer = !isMe ? (peerStatuses[uTag] || { text: 'В сети Phoenix без центральных серверов.', days: (uTag.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 120) + 7 }) : null;
        const stText = String(isMe ? (state.status || '') : (id.status || '')).trim();
        const stAt = Number(isMe ? state.statusAt : id.statusAt) || 0;
        if (!stText && !isMe) return '';
        return `<div class="status-row">
          ${stText ? `<span style="font-size:13px;color:var(--text-2)">${escHtml(stText)}</span>${stAt ? `<span style="font-size:12px;color:var(--text-3)">• ${formatStatusAge(stAt, state.lang)}</span>` : ''}` : ''}
          ${isMe ? `<span class="status-edit-link" id="editStatusBtn">${t.edit}</span>` : ''}
        </div>`;
      })()}
      ${!isMe ? (() => {
        const pe = getProfExtT(state.lang);
        const inF = state.followingList.some(x => x.tag === id.tag);
        const inFlw = state.followersList.some(x => x.tag === id.tag);
        const circleTxt = (inF && inFlw) ? pe.c1 : ((inF || inFlw) ? pe.c2 : pe.cOut);
        const mutualTxt = inFlw ? ` • ${t.followsYou}` : '';
        return `<div style="font-size:12px;color:var(--amber);margin:4px 0 6px;font-weight:500">${circleTxt}${mutualTxt}</div>`;
      })() : ''}
      ${(() => { const nl = getProfileNetworkLists(id); const c1 = nl.isMe ? nl.following.length : nl.followingCount; const c2 = nl.isMe ? nl.followers.length : nl.followersCount; const l1 = state.lang === "ru" ? "Читаю" : t.following; const l2 = state.lang === "ru" ? "Читают" : t.followers; return `<div class="follow-stats">
        <span class="follow-stat-link" data-open-circle="following"><strong>${c1}</strong> ${l1}</span>
        <span class="follow-stat-link" data-open-circle="followers"><strong>${c2}</strong> ${l2}</span>`; })()}
      </div>
      <div class="tabs" style="margin-top:8px;margin-bottom:0">
        <button class="tab ${state.profileTab === 'posts' ? 'active' : ''}" data-ptab="posts">${t.posts}</button>
        <button class="tab ${state.profileTab === 'media' ? 'active' : ''}" data-ptab="media">${t.nav.media}</button>
      </div>
    </div>${state.profileTab === 'media'
      ? isMe ? renderMediaHTML(state) : `<div class="card" style="padding:24px;text-align:center;color:var(--text-3);font-size:13px">${t.nav.media}</div>`
      : state.profileTab === 'network' ? renderNetwork(id, t) : renderPostList(mine, t)}`;
  }
  if (state.view === 'notifications') return renderNotificationsHTML(state, t);
  if (state.view === 'messages') return renderMessagesHTML(state, id);
  if (state.view === 'bookmarks') return state.posts.filter(p=>p.bm).map(p => renderPost(p, t)).join('') || `<div class="card" style="color:var(--text-3);text-align:center;padding:24px">${getPolishT(state.lang).emptyBm}</div>`;
  if (state.view === 'media') return renderMediaHTML(state);
  if (state.view === 'faq') return renderFaqHTML(state);
  return `<div class="card">
    <input class="art-title" id="artTitle" value="${escHtml(state.draftTitle || '')}" placeholder="${t.titlePh}" style="display:${state.isArticle?'block':'none'}"/>
    <textarea class="comp-area" id="postInput" style="${state.composePoll ? "min-height:46px;height:46px" : ""}" placeholder="${t.sparkPh}">${escHtml(state.draftText || '')}</textarea>
    ${state.draftMediaProgress ? `<div style="margin:6px 0 8px;font-size:12px;color:var(--amber)">${state.draftMediaProgress}</div>` : ''}${(state.draftMedia || state.draftP2pMedia?.poster) ? `<div style="margin:6px 0 8px"><div style="position:relative;display:inline-block"><img src="${state.draftMedia || state.draftP2pMedia.poster}" style="max-height:140px;max-width:100%;border-radius:6px;border:1px solid var(--line);display:block"/><span id="clearDraftMedia" class="status-edit-link" style="position:absolute;top:5px;right:7px;font-size:12px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.85)">✕</span></div>${state.draftMedia ? `<div style="margin-top:6px"><label class="round-opt"><input type="checkbox" id="optSaveMedia" ${state.saveDraftToMedia?'checked':''}/><span class="ios-check">${ICONS.check}</span><span>${t.nav.media}</span></label></div>` : `<div style="margin-top:4px;font-size:11px;color:var(--text-3)">P2P • ${state.draftP2pMedia.durationSec ? state.draftP2pMedia.durationSec + "s" : "GIF"} • ${(state.draftP2pMedia.size / (1024 * 1024)).toFixed(1)} MB</div>`}</div>` : ''}
    ${renderPollComposerBarHTML(state, t, ICONS)}<span class="char-meter" id="charMeter" style="display:${state.isArticle ? 'none' : 'inline'}">120</span>
        <button class="btn-spark ${(state.draftMedia || state.draftP2pMedia) ? 'ready' : ''}" id="pubBtn" ${(state.draftMedia || state.draftP2pMedia) ? '' : 'disabled'}>${(state.draftMedia || state.draftP2pMedia) ? t.pubReady : t.pubIdle}</button>
      </div>
    </div>
    ${state.composeMirage ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--text-3)">
      <span>${state.lang === "ru" ? "Режим Мираж: награда отключена по умолчанию, узел связи меняется автоматически." : "Mirage mode: reward disabled by default, relay circuit rotates automatically."}</span>
      <label class="round-opt" style="opacity:${(state.mirageSubaddresses||[]).length ? "1" : "0.5"}"><input type="checkbox" id="optMirageReward" ${state.composeMirageReward && (state.mirageSubaddresses||[]).length ? "checked" : ""} ${(state.mirageSubaddresses||[]).length ? "" : "disabled"}/><span class="ios-check">${ICONS.check}</span><span>${state.lang === "ru" ? "Применить награду" : "Apply Reward" }</span></label>
    </div>` : ""}
  </div>
  <div class="tabs" style="margin:6px 0 10px;padding:0 4px">
    <button class="tab ${state.feedTab !== 'following' ? 'active' : ''}" data-ftab="blaze">${getLiveLabel(state.lang)}</button>
    <button class="tab ${state.feedTab === 'following' ? 'active' : ''}" data-ftab="following">${t.following}</button>
  </div>
  ${renderPostList(filtered, t)}`;
}

function openDmModal(recipientTitle, onSend) {
  const modal = document.getElementById('rewModal'), box = modal?.querySelector('.modal');
  if (!modal || !box) return;
  const sendLbl = getT(state.lang).replyBtn, phLbl = getT(state.lang).replyPh;
  let attachedName = '';
  box.style.maxWidth = '520px';
  box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong>${escHtml(recipientTitle)}</strong><button class="pill-btn" id="closeRew">✕</button></div>
    <textarea class="comp-area" id="dmTextArea" placeholder="${phLbl}" style="min-height:92px;background:var(--surface-2);border:1px solid var(--line);border-radius:6px;padding:10px;margin-bottom:8px"></textarea>
    <div id="dmFileBadge" style="font-size:12px;color:var(--amber);margin-bottom:6px;display:none"></div>
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="pill-btn" id="dmAttachBtn" title="Attach file"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg></button>
      <button class="btn-spark ready" id="dmSendBtn">${sendLbl}</button>
    </div>`;
  document.getElementById('closeRew').onclick = () => { box.style.maxWidth = ''; modal.classList.remove('open'); };
  document.getElementById('dmAttachBtn').onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file';
    inp.onchange = () => { const f = inp.files?.[0]; if (!f) return; attachedName = f.name; const b = document.getElementById('dmFileBadge'); b.style.display = 'block'; b.textContent = '📎 ' + f.name; };
    inp.click();
  };
  document.getElementById('dmSendBtn').onclick = () => {
    const txt = document.getElementById('dmTextArea').value.trim();
    if (!txt && !attachedName) return;
    onSend(txt, attachedName); box.style.maxWidth = ''; modal.classList.remove('open');
  };
  modal.classList.add('open');
  setTimeout(() => document.getElementById('dmTextArea')?.focus(), 30);
}
function openRewardModal(authorName, wallets) {
  const modal = document.getElementById('rewModal'), box = modal?.querySelector('.modal');
  if (!modal || !box) return;
  const rt = getRewardT(state.lang), coins = Object.entries(wallets || {}).filter(([, addr]) => addr && addr.trim());
  if (!coins.length) return;
  let activeCoin = coins[0][0];
  const closeFn = () => { box.style.maxWidth = ''; modal.classList.remove('open'); };
  modal.onclick = (e) => { if (e.target === modal) closeFn(); };
  const renderModal = () => {
    const addr = wallets[activeCoin], meta = COIN_META[activeCoin] || { scheme: '' }, qr = buildQrSvg(meta.scheme + addr, 132);
    const note = rt[activeCoin] || '';
    box.style.maxWidth = '520px';
    const isMyLocked = authorName !== 'Мираж' && authorName === (state.identity?.nickname || '') && state.walletLockUntil && state.walletLockUntil > Date.now();
    const lockBanner = isMyLocked ? `<div style="font-size:11.5px;color:var(--amber);background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.3);border-radius:8px;padding:6px 8px;margin-bottom:8px">${state.lang === 'ru' ? 'Внимание: адрес кошелька обновлён менее 12 часов назад. Дождитесь завершения 12-часового таймлока.' : 'Notice: wallet address updated less than 12h ago. Wait for the 12h security timelock to complete.'}</div>` : '';
    box.innerHTML = `${lockBanner}<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <div style="display:flex;align-items:center;gap:12px">${coins.map(([c]) => `<span class="status-edit-link" data-coin="${c}" style="font-size:13px;font-weight:${c===activeCoin?'700':'500'};color:${c===activeCoin?'var(--amber)':'var(--text-3)'}">${c}</span>`).join('')}</div>
        <span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span>
      </div>
      <div style="display:flex;gap:16px;align-items:center">
        <div class="qr-box" style="margin:0;flex-shrink:0;padding:8px">${qr}</div>
        <div style="min-width:0;flex:1">
          <div style="font-size:12px;color:var(--text-2);margin-bottom:8px;line-height:1.4">${note}</div>
          <div class="addr-box" style="margin:0 0 8px;padding:7px 9px;font-size:11px"><span class="addr-val">${addr}</span></div>
          <div style="display:flex;justify-content:flex-end"><span id="copyAddr" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--amber)">${rt.copy}</span></div>
        </div>
      </div>`;
    document.getElementById('closeRew').onclick = closeFn;
    box.querySelectorAll('[data-coin]').forEach(b => b.onclick = () => { activeCoin = b.dataset.coin; renderModal(); });
    document.getElementById('copyAddr').onclick = (e) => { navigator.clipboard?.writeText(addr); e.target.textContent = '✓ ' + rt.copy; setTimeout(() => e.target.textContent = rt.copy, 1500); };
  };
  renderModal(); modal.classList.add('open');
}

function renderApp() {
  purgeExpiredMirageKeys(state);
  if (window.__phxRelayBridge?.syncSub) window.__phxRelayBridge.syncSub(false);
  const root = document.getElementById("app") || document.body;
  const hasCryptoKey = Boolean(state.identity && state.identity.pubkeyHex && state.identity.tag && state.identity.tag !== '#GUEST' && state.identity.tag !== '#8F2A');
  if (!hasCryptoKey || state.guestMode || (state.showWelcome && !state.onboarded)) {
    state.onboarded = false;
    state.showWelcome = true;
    root.innerHTML = renderWelcomeHTML(state);
    bindWelcomeEvents(state, () => { try { localStorage.removeItem('phx_logged_out'); } catch (_) {} state.onboarded = true; state.showWelcome = false; saveLocalState(state); renderApp(); });
    return;
  }
  if (Array.isArray(state.notifs) && state.notifs.length > 0 && !state.notifs.some(x => x.actionKey)) {
    state.notifs = [
      { id: 301, type: 'reply', from: 'Елена #9A41', tag: '#9A41', postId: 'p1', isMirageThread: false, actionKey: 'replyCmt', replyText: 'Согласна, децентрализованные ретрансляторы без логов решают главную проблему.', time: '2m', unread: true },
      { id: 302, type: 'reply', actorRole: 'mirage', tag: '#••••', postId: 'p2', isMirageThread: true, actionKey: 'replyMir', replyText: 'Проверял через Tor Browser — ключ ветки сгорает строго по таймеру.', time: '6m', unread: true },
      { id: 303, type: 'like', from: 'Мария #3C91', tag: '#3C91', postId: 'th1', targetKind: 'article', actionKey: 'likedArt', targetSnippet: 'Архитектура приватности', time: '10m', unread: false },
      { id: 304, type: 'like', from: 'Виктор #71D4', tag: '#71D4', postId: 'th1', targetKind: 'article', actionKey: 'likedArt', targetSnippet: 'Архитектура приватности', time: '12m', unread: false },
      { id: 305, type: 'like', from: 'Олег #5E12', tag: '#5E12', postId: 'th1', targetKind: 'article', actionKey: 'likedArt', targetSnippet: 'Архитектура приватности', time: '15m', unread: false },
      { id: 306, type: 'like', from: 'Анна #2B88', tag: '#2B88', postId: 'th1', targetKind: 'article', actionKey: 'likedArt', targetSnippet: 'Архитектура приватности', time: '18m', unread: false },
      { id: 307, type: 'like', from: 'Кирилл #6F09', tag: '#6F09', postId: 'th1', targetKind: 'article', actionKey: 'likedArt', targetSnippet: 'Архитектура приватности', time: '21m', unread: false },
      { id: 308, type: 'repost', from: 'Дмитрий #7A10', tag: '#7A10', actionKey: 'reposted', time: '42m', unread: false },
      { id: 309, type: 'reward', actorRole: 'anon', tag: '#••••', actionKey: 'rewarded', amount: '0.05 XMR', time: '1h', unread: false }
    ];
  }
  if (Array.isArray(state.posts)) {
    state.posts = state.posts.filter(x => !String(x.id || '').startsWith('rp_post_rp_')).map(x => (String(x.id || '').startsWith('rp_post_') && !x.repostOf) ? { ...x, repostOf: String(x.id).slice(8) } : x);
  }
  const { tr: t } = ensureDefaults(state);
  t.widgets = t.widgets || (state.lang === 'ru' ? { node: 'Узел связи', peers: 'Пиры', relay: 'Ретранслятор', pow: 'Сложность PoW', status: 'Статус', online: 'В сети', topics: 'Темы' } : { node: 'Relay Node', peers: 'Peers', relay: 'Relay', pow: 'PoW Difficulty', status: 'Status', online: 'Online', topics: 'Topics' });
  saveLocalState(state);
  const id = state.identity || { nickname: 'Alex_Freedom', tag: '#8F2A', seed: '' };
  const sEl = document.getElementById('searchInput'), wasSearch = document.activeElement === sEl, rawQ = String(state.searchText !== undefined ? state.searchText : (sEl?.value || '')), q = rawQ.trim().toLowerCase();
  const normTag = (v) => String(v || '').trim().toUpperCase(), fTags = new Set((state.followingList || []).map(x => normTag(typeof x === 'string' ? x : x.tag)));
  const nowTs = Date.now();
  if (state.mutedBook) { for (const [k, v] of Object.entries(state.mutedBook)) { if (v && v.expiresAt && nowTs >= v.expiresAt) { delete state.mutedBook[k]; if (Array.isArray(state.mutedTags)) state.mutedTags = state.mutedTags.filter(x => x !== k); } } }
  const activeMutedSet = new Set([...(state.mutedTags || []), ...Object.keys(state.mutedBook || {})]);
  const curMyTag = state.identity?.tag || '';
  let filtered = state.posts.filter(p => {
    if (p.repostOf && curMyTag && String(p.repostedBy || '').includes(curMyTag)) return false;
    if (isPostBlockedByTrust(p)) return false;
    if (p.tag && isAccountBurned(p.tag)) return false;
    if (state.strikeBook && state.strikeBook[p.tag]) return false;
    if (p.tag && p.tag !== "#••••" && activeMutedSet.has(p.tag)) return false;
    if (p.tag && !p.isMirage && curMyTag && String(p.tag).toUpperCase() !== String(curMyTag).toUpperCase()) {
      const pp = state.peerProfiles?.[String(p.tag).toUpperCase()] || state.peerProfiles?.[p.tag];
      const lvl = getTrustLevel(p.tag);
      if (pp?.priv?.hideInFollowers && lvl !== 1) return false;
      if ((pp?.priv?.hideBelowTrust2 || pp?.priv?.hideGlobal) && lvl !== 1 && lvl !== 2) return false;
    }
    if (!q) return true; const sc = getSearchScopes(state); if (sc.includes('all')) return (p.text || '').toLowerCase().includes(q) || (p.author || '').toLowerCase().includes(q) || (p.tag || '').toLowerCase().includes(q) || (p.articleTitle || '').toLowerCase().includes(q); return (sc.includes('tag') && (p.tag || '').toLowerCase().includes(q)) || (sc.includes('name') && (p.author || '').toLowerCase().includes(q)) || (sc.includes('posts') && ((p.text || '').toLowerCase().includes(q) || (p.articleTitle || '').toLowerCase().includes(q)));
  });
  const getOrderTs = (x) => Number(x.repostTs || resolveItemTs(x) || 0);
  if (state.feedTab === 'following') {
    filtered = filtered.filter(p => fTags.has(normTag(p.tag)));
    const fBlocks = []; let fGrp = [];
    for (const p of filtered) {
      if (p.threadRole) {
        fGrp.push(p);
        if (p.threadRole === 'end') { fBlocks.push({ items: fGrp, ts: Math.max(...fGrp.map(getOrderTs)) }); fGrp = []; }
      } else { fBlocks.push({ items: [p], ts: getOrderTs(p) }); }
    }
    if (fGrp.length) fBlocks.push({ items: fGrp, ts: Math.max(...fGrp.map(getOrderTs)) });
    fBlocks.sort((a, b) => b.ts - a.ts);
    filtered = fBlocks.flatMap(b => b.items);
  } else {
    const blocks = []; let grp = [];
    for (const p of filtered) {
      if (p.threadRole) {
        grp.push(p);
        if (p.threadRole === 'end') { blocks.push({ items: grp, ts: Math.max(...grp.map(getOrderTs)) }); grp = []; }
      } else {
        blocks.push({ items: [p], ts: getOrderTs(p) });
      }
    }
    if (grp.length) blocks.push({ items: grp, ts: Math.max(...grp.map(getOrderTs)) });
    const womWeight = (items) => {
      const top = items[0] || {};
      const lvl = getTrustLevel(top.tag);
      const mult = lvl === 1 ? 4 : (lvl === 2 ? 2.5 : (lvl === 3 ? 1.5 : 1));
      const eng = (Number(top.likes || 0) * 2 + Number(top.reposts || 0) * 4 + calcCommentsCount(top) * 3) * mult;
      return eng >= 12 ? Math.min(eng * 15000, 1800000) : 0;
    };
    blocks.sort((a, b) => (b.ts + womWeight(b.items)) - (a.ts + womWeight(a.items)));
    filtered = blocks.flatMap(b => b.items);
  }
  const dotN = state.notifsMuted ? 0 : state.notifs.filter(x => x.unread && !x.seen).length, dotM = state.msgs.filter(x => x.unread).length + Object.values(state.incomingP2pOffers || {}).filter(o => o && (Date.now() - Number(o.ts || 0) < 100000)).length;
  document.getElementById('app').innerHTML = `<header class="topbar"><div class="topbar-inner">
      <button class="brand-btn" id="homeBtn"><img class="phoenix-mark" src="assets/logo-clean.png?v=30" alt="Phoenix"/></button>
      <div class="search-wrap" id="searchWrap"><div class="search-box" style="display:flex;align-items:center;gap:6px">${ICONS.search}<input class="search-input" id="searchInput" autocomplete="off" placeholder="${escHtml(getSearchPlaceholder(state, t.search))}" value="${escHtml(rawQ)}" style="flex:1"/>${rawQ ? '<button type="button" id="searchClearInput" style="background:none;border:none;color:var(--text-3);cursor:pointer;font-size:12px;padding:0 4px">✕</button>' : ''}<button type="button" id="searchGoBtn" class="status-edit-link" style="background:none;border:none;padding:2px 6px;font-size:12px;font-weight:600;color:var(--amber);cursor:pointer;white-space:nowrap">${state.lang === "ru" ? "Найти" : "Search"}</button></div></div><div class="top-right"></div>
    </div></header>
    <main class="shell">
      <nav class="side-menu">${[['profile',t.nav.profile,0],['notifications',t.nav.notifications,dotN],['messages',t.nav.messages,dotM],['bookmarks',t.nav.bookmarks,0],['media',t.nav.media,0],['settings',t.nav.settings,0],['faq',t.nav.faq,0]].map(([v,l,d])=>`<button class="side-item ${state.view===v?'active':''}" data-nav="${v}"><span>${l}</span>${d?'<span class="nav-count">'+(d>9?'9+':d)+'</span>':''}</button>`).join('')}<div class="phx-ver-mark" style="font-size:10px;line-height:1.2;color:var(--text-3);opacity:0.58;letter-spacing:0.35px;padding:6px 12px 2px;user-select:none;pointer-events:none">v${PHX_APP_VERSION}</div></nav>
      <section>${state.view === "home" ? renderSearchMultiBar(state, rawQ) : ""}${(state.view === "home" && q) ? renderSearchPeopleCard(state, rawQ) : ""}${renderCenter(id, filtered, t)}</section>
      <aside class="right-col">
        <div class="card" style="padding:12px 14px;display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px">
            <span style="color:var(--text-2);font-weight:500">${state.lang === 'ru' ? 'Ретранслятор' : 'Relay'}</span>
            ${(() => {
              const online = window.__phxRelayBridge?.isConnected?.();
              const isTor = typeof location !== 'undefined' && String(location.hostname || '').endsWith('.onion');
              const proto = isTor ? 'Tor / P2P' : 'WSS / P2P';
              if (state.netSync === false) return '<span style="color:var(--text-3);font-weight:600">● OFF</span>';
              return online
                ? '<span id="phxRelayBadge" style="color:#22C55E;font-weight:600">● ' + proto + '</span>'
                : '<span id="phxRelayBadge" style="color:var(--amber);font-weight:600">● Sync...</span>';
            })()}
          </div>
          ${(() => {
            const isRu = state.lang === 'ru';
            const on = Boolean(state.nostrBridgeEnabled) && state.netSync !== false;
            const tr = (Array.isArray(state.nostrActiveTriple) && state.nostrActiveTriple.length) ? state.nostrActiveTriple.slice(0, 3) : [];
            const sm = state.nostrStatus || {};
            const rtt = state.nostrRtt || {};
            const ps = state.nostrPoolSize || 13;
            const openCnt = on ? tr.filter(u => sm[u] === 'open').length : 0;
            const shortHost = (u) => String(u || '').replace(/^wss?:\/\//i, '').replace(/^relay\./i, '').replace(/\/.*$/, '');
            const listHtml = (on && tr.length)
              ? '<div style="display:flex;flex-direction:column;gap:4px;margin-top:2px">' + tr.map(u => {
                  const st = sm[u] || 'idle';
                  const dotCol = st === 'open' ? '#22C55E' : 'var(--amber)';
                  const msTxt = (st === 'open' && rtt[u]) ? (rtt[u] + 'ms') : (st === 'open' ? 'open' : '…');
                  return '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;font-family:monospace">' +
                    '<span style="display:flex;align-items:center;gap:5px;min-width:0;color:var(--text-2)"><span style="color:' + dotCol + ';font-size:8px;flex-shrink:0">●</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escHtml(shortHost(u)) + '</span></span>' +
                    '<span style="color:' + dotCol + ';font-size:10.5px;flex-shrink:0">' + escHtml(msTxt) + '</span>' +
                  '</div>';
                }).join('') + '</div>'
              : '';
            return '<div style="display:flex;flex-direction:column;gap:5px;border-top:1px solid var(--line);padding-top:7px">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;font-size:11.5px">' +
                '<span style="color:var(--text-3)">' + (isRu ? 'Активные релеи' : 'Active relays') + '</span>' +
                '<span style="color:var(--text-2);font-weight:600;font-variant-numeric:tabular-nums">' + openCnt + ' / ' + ps + '</span>' +
              '</div>' +
              listHtml +
            '</div>';
          })()}
        </div>
      </aside>
    </main><div class="modal-bg" id="rewModal"><div class="modal"></div></div>`;
  document.getElementById('homeBtn').onclick = () => { state.openCmt = null; state.focusPostId = null; state.view = 'home'; renderApp(); };
  document.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { state.openCmt = null; state.focusPostId = null; state.viewUserTag = null; state.activeDmPeer = null; if (b.dataset.nav === 'profile') state.profileTab = 'posts'; if (b.dataset.nav === 'notifications') (state.notifs || []).forEach(x => { x.seen = true; }); state.view = b.dataset.nav; if (window.__phxRelayBridge?.syncSub) window.__phxRelayBridge.syncSub(true); renderApp(); });
  document.querySelectorAll('[data-ftab]').forEach(b => b.onclick = () => { state.feedTab = b.dataset.ftab; state.expandedPosts = {}; state.threadSteps = {}; renderApp(); });
  document.querySelectorAll('[data-open-circle]').forEach(el => el.onclick = () => { state.profileTab = 'network'; state.circleMode = el.dataset.openCircle; renderApp(); });
  document.querySelectorAll('[data-cmode]').forEach(el => el.onclick = () => { state.circleMode = el.dataset.cmode; renderApp(); });
  const tNip = document.getElementById('toggleNipView'); if (tNip) tNip.onclick = () => { state.previewPublic = !state.previewPublic; renderApp(); };
  document.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { state.profileTab = b.dataset.ptab; state.expandedPosts = {}; state.threadSteps = {}; renderApp(); });
  document.querySelectorAll('[data-mtab]').forEach(b => b.onclick = () => { state.mediaTab = b.dataset.mtab; renderApp(); });
  document.querySelectorAll('[data-open-user]').forEach(el => el.onclick = (e) => {
    e.stopPropagation();
    const tg = el.dataset.openUser;
    if (!tg || tg === '#••••') return;
    state.prevView = state.view;
    state.viewUserTag = (tg === state.identity.tag) ? null : tg;
    state.profileTab = 'posts';
    state.expandedPosts = {};
    state.threadSteps = {};
    state.view = 'profile';
    renderApp();
  });
  const runSearchSubmit = () => {
    const box = document.getElementById('searchInput');
    const val = String(box?.value || '').trim();
    if (!val) { state.view = 'home'; renderApp(); return; }
    const tagMatch = val.match(/^#?[0-9A-Fa-f]{4}$/);
    if (tagMatch) {
      const norm = (val.startsWith('#') ? val : '#' + val).toUpperCase();
      const isMyTag = norm === String(state.identity?.tag || '').toUpperCase();
      const existsKnown = isMyTag || Boolean(
        state.peerProfiles?.[norm] ||
        state.invitedPeers?.[norm] ||
        (state.posts || Array.of()).some(p => String(p.tag || '').toUpperCase() === norm) ||
        (state.followingList || Array.of()).some(u => String(typeof u === 'string' ? u : u?.tag || '').toUpperCase() === norm) ||
        (state.followersList || Array.of()).some(u => String(typeof u === 'string' ? u : u?.tag || '').toUpperCase() === norm)
      );
      if (!existsKnown) {
        if (window.__phxRelayBridge?.sendPacket && state.identity?.tag) {
          window.__phxRelayBridge.sendPacket({ id: 'kreq_' + norm + '_' + Date.now(), type: 'key_req', fromTag: state.identity.tag, toTag: norm });
        }
        state.searchNotFound = norm;
        renderApp();
        return;
      }
      state.searchNotFound = '';
      if (box) box.value = '';
      state.prevView = state.view;
      state.viewUserTag = isMyTag ? null : norm;
      state.profileTab = 'posts';
      state.view = 'profile';
      renderApp();
      return;
    }
    const ql = val.toLowerCase();
    const matchedPost = (state.posts || Array.of()).some(p =>
      String(p.text || '').toLowerCase().includes(ql) ||
      String(p.title || '').toLowerCase().includes(ql) ||
      String(p.author || '').toLowerCase().includes(ql)
    );
    state.searchNotFound = matchedPost ? '' : val;
    if (matchedPost && box) box.value = '';
    state.view = 'home';
    renderApp();
  };
  const focusS = () => setTimeout(() => document.getElementById('searchInput')?.focus(), 0);
  const execFeedSearch = () => { state.searchBarOpen = false; state.view = 'home'; renderApp(); };
  const sGo = document.getElementById('searchGoBtn'); if (sGo) sGo.onclick = execFeedSearch;
  const sClr = document.getElementById('searchClearInput'); if (sClr) sClr.onclick = () => { state.searchText = ''; state.searchNotFound = ''; renderApp(); focusS(); };
  const sReset = document.getElementById('searchHideBar'); if (sReset) sReset.onclick = () => { state.searchText = ''; state.searchScopes = ['all']; state.searchBarOpen = false; state.searchNotFound = ''; renderApp(); };
  document.querySelectorAll('[data-search-toggle]').forEach(el => el.onclick = () => {
    const k = el.dataset.searchToggle;
    let cur = getSearchScopes(state).slice();
    if (k === 'all') { cur = ['all']; }
    else {
      cur = cur.filter(x => x !== 'all');
      const ix = cur.indexOf(k);
      if (ix >= 0) cur.splice(ix, 1); else cur.push(k);
      if (!cur.length) cur = ['all'];
    }
    state.searchScopes = cur;
    state.searchBarOpen = true;
    renderApp();
    focusS();
  });
  document.querySelectorAll('[data-search-pick-user]').forEach(el => el.onclick = () => { const tg = el.dataset.searchPickUser; state.searchText = ''; state.searchBarOpen = false; state.searchNotFound = ''; state.prevView = state.view; state.viewUserTag = (tg === String(state.identity?.tag || '').toUpperCase()) ? null : tg; state.profileTab = 'posts'; state.view = 'profile'; renderApp(); });
  document.querySelectorAll('[data-search-net-tag]').forEach(el => el.onclick = () => { const norm = el.dataset.searchNetTag; if (window.__phxRelayBridge?.sendPacket && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: 'kreq_' + norm + '_' + Date.now(), type: 'key_req', fromTag: state.identity.tag, toTag: norm }); state.searchNotFound = norm; renderApp(); });
  const sIn = document.getElementById('searchInput');
  if (sIn) {
    if (wasSearch) { sIn.focus(); sIn.setSelectionRange(rawQ.length, rawQ.length); }
    const openSearchBar = () => { if (!state.searchBarOpen || state.view !== 'home') { state.searchBarOpen = true; state.view = 'home'; renderApp(); focusS(); } }; sIn.onfocus = openSearchBar; sIn.onclick = openSearchBar;
    sIn.oninput = () => { state.searchText = sIn.value; state.searchNotFound = ''; if (state.view !== 'home') state.view = 'home'; renderApp(); };
    sIn.onkeydown = (e) => { if (e.key === 'Enter' || e.code === 'Enter' || e.keyCode === 13) { e.preventDefault(); execFeedSearch(); } if (e.key === 'Escape') { state.searchBarOpen = false; sIn.blur(); renderApp(); } }; if (!window.__phxSOutside) { window.__phxSOutside = true; document.addEventListener('click', (ev) => { if (state.searchBarOpen && !ev.target.closest('#searchWrap') && !ev.target.closest('#searchMultiBar')) { state.searchBarOpen = false; renderApp(); } }); }
  }
  bindPollEvents(state, renderApp, () => { const pi2 = document.getElementById('postInput'); if (pi2) state.draftText = pi2.value; });
  document.querySelectorAll('[data-tag]').forEach(el => el.onclick = () => { state.searchText = el.dataset.tag; state.view = 'home'; renderApp(); });
  const pickImg = (elId, key) => { const el = document.getElementById(elId); if (el) el.onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; const sendProf = () => { if ((key === 'avatarData' || key === 'coverData') && window.__phxRelayBridge && state.identity?.tag) { window.__phxRelayBridge.sendPacket({ id: 'prof_' + Date.now(), type: 'profile', tag: state.identity.tag, nickname: state.identity.nickname || '', avatarData: state.avatarData || '', coverData: state.coverData || '', priv: state.priv || {} }); } }; if (f.type === 'image/gif') { if (f.size > 700 * 1024) { alert(state.lang === 'ru' ? 'Макс. размер GIF — 700 КБ' : 'Max GIF size is 700 KB'); return; } const gUrl = await stripGifMetaDataUrl(f); if (gUrl) { state[key] = gUrl; sendProf(); renderApp(); return; } } const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const maxSide = key === 'avatarData' ? 256 : (key === 'coverData' ? 1100 : (key === 'draftMedia' ? 1280 : 1400)); const scale = Math.min(1, maxSide / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); state[key] = c.toDataURL('image/jpeg', key === 'avatarData' ? 0.80 : (key === 'coverData' ? 0.76 : 0.82)); sendProf(); renderApp(); }; img.src = r.result; }; r.readAsDataURL(f); }; inp.click(); }; };
  pickImg('covPick', 'coverData'); pickImg('avPick', 'avatarData');
  const pi = document.getElementById('postInput');
  if (pi) {
    const syncDraft = () => { state.draftText = pi.value; const at = document.getElementById('artTitle'); if (at) state.draftTitle = at.value; };
    const atIn = document.getElementById('artTitle'); if (atIn) atIn.oninput = syncDraft;
    const optArt = document.getElementById('optArt'); if (optArt) optArt.onchange = (e) => { syncDraft(); state.isArticle = e.target.checked; renderApp(); };
    document.getElementById('optMeta').onchange = (e) => { state.stripMeta = e.target.checked; renderApp(); };
    const optNostr = document.getElementById('optNostr'); if (optNostr) optNostr.onchange = (e) => { state.composeNostr = e.target.checked; };
    const optMir = document.getElementById('optMirage'); if (optMir) optMir.onchange = (e) => { syncDraft(); state.composeMirage = e.target.checked; if (!state.composeMirage) state.composeMirageReward = false; renderApp(); };
    const optMirR = document.getElementById('optMirageReward'); if (optMirR) optMirR.onchange = (e) => { state.composeMirageReward = e.target.checked; };
    const mBtn = document.getElementById('pickPostMedia');
    if (mBtn) mBtn.onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,video/*';
      inp.onchange = async () => {
        const f = inp.files?.[0]; if (!f) return;
        const isRu = state.lang === 'ru';
        if (f.type === 'image/gif' || f.type.startsWith('video/')) {
          try {
            state.draftMediaProgress = isRu ? 'Подготовка медиа и выбор обложки...' : 'Preparing media & best poster...'; renderApp();
            const prep = await prepareMediaForPost(f, (pct) => { if (pct < 100) state.draftMediaProgress = (isRu ? 'Обработка видео: ' : 'Processing video: ') + pct + '%'; });
            state.draftMediaProgress = '';
            if (prep?.mode === 'inline') { state.draftMedia = prep.dataUrl; state.draftP2pMedia = null; renderApp(); return; }
            if (prep?.mode === 'p2p') {
              const man = await putMediaBlob(prep.blob, { own: true, mime: prep.mime });
              state.draftMedia = null;
              state.draftP2pMedia = { mediaHash: man.mediaHash, mime: man.mime, size: man.size, totalChunks: man.totalChunks, chunkHashes: man.chunkHashes, poster: prep.poster || '', durationSec: prep.durationSec || 0, loopMs: prep.loopMs || 3000 };
              renderApp(); return;
            }
          } catch (_) { state.draftMediaProgress = ''; renderApp(); return; }
        }
        const r = new FileReader(); r.onload = () => { state.draftP2pMedia = null; if (!state.stripMeta && !state.sec?.stripMetaAlways) { state.draftMedia = r.result; renderApp(); return; } const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); state.draftMedia = c.toDataURL('image/jpeg', 0.92); renderApp(); }; img.src = r.result; }; r.readAsDataURL(f);
      };
      inp.click();
    };
    const clrM = document.getElementById('clearDraftMedia'); if (clrM) clrM.onclick = () => { state.draftMedia = null; state.draftP2pMedia = null; state.saveDraftToMedia = false; renderApp(); };
    const optSm = document.getElementById('optSaveMedia'); if (optSm) optSm.onchange = (e) => { state.saveDraftToMedia = e.target.checked; };
    pi.oninput = () => {
      syncDraft(); const limit = state.isArticle ? 4444 : 120, len = pi.value.trim().length, rem = limit - pi.value.length, m = document.getElementById('charMeter'), pub = document.getElementById('pubBtn');
      if (state.isArticle) { if (rem < 0) { const parts = Math.ceil(pi.value.trim().length / 4444); m.style.display = 'inline'; m.textContent = `1/${parts}`; m.className = 'char-meter warn'; } else if (rem <= 30) { m.style.display = 'inline'; m.textContent = rem; m.className = 'char-meter warn'; } else { m.style.display = 'none'; } }
      else { m.style.display = 'inline'; m.textContent = rem; m.className = 'char-meter' + (rem < 0 ? ' over' : rem <= 15 ? ' warn' : ''); }
      const ok = (len > 0 || Boolean(state.draftMedia || state.draftP2pMedia)) && (state.isArticle || rem >= 0); pub.disabled = !ok; pub.classList.toggle('ready', ok); pub.textContent = ok ? t.pubReady : t.pubIdle;
    };
    if (pi.value || state.draftMedia || state.draftP2pMedia) pi.oninput();
    document.getElementById('pubBtn').onclick = async () => {
      const btn = document.getElementById('pubBtn');
      const full = pi.value.trim(), title = state.isArticle ? (document.getElementById('artTitle')?.value || '').trim() : '', mediaData = state.draftMedia || '', p2pData = state.draftP2pMedia || null;
      if (!full && !mediaData && !p2pData) return;
      if (btn) btn.disabled = true;
      try {
        const baseId = Date.now(), isMir = Boolean(state.composeMirage);
        const pubHex = isMir ? Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('') : String(id.pubkeyHex || id.tag || '');
        let pow = null;
        try { pow = await mineProofOfWork(pubHex + ":" + full + ":p" + baseId, 14); } catch (_) { pow = { nonce: 0, hash: '', difficulty: 0 }; }
        let postWallets = isMir ? {} : (state.wallets || {});
        if (isMir && state.composeMirageReward) { try { const subAddr = await consumeAndBurnMirageSubaddress(); if (subAddr) postWallets = { XMR: subAddr }; } catch (_) {} }
        let sigHex = "", ephPubJwk = null;
        if (isMir) {
          try {
            const eph = await signMirageEphemeral(state, 'p' + baseId, { text: full, ts: baseId, wallets: postWallets });
            sigHex = eph.sigHex; ephPubJwk = eph.signPubJwk;
          } catch (_) {}
        } else {
          if (!window.__phxSignKey && id.signPrivJwk) {
            try { window.__phxSignKey = await crypto.subtle.importKey("jwk", id.signPrivJwk, { name: "ECDSA", namedCurve: "P-256" }, false, Array.of("sign")); } catch (_) {}
          }
          if (window.__phxSignKey) {
            try { sigHex = await signPayload(window.__phxSignKey, { pub: pubHex, text: full, ts: baseId, wallets: postWallets }); } catch (_) {}
          }
        }
        const pollPayload = await buildPollPayload(state, baseId); if (state.composePoll && !pollPayload) { alert(state.lang === 'ru' ? 'Заполните минимум 2 варианта ответа для опроса' : 'Fill at least 2 poll options'); return; } const createdPosts = [];
        if (state.isArticle && full.length > 4444) {
          const chunks = []; for (let i = 0; i < full.length; i += 4444) chunks.push(full.slice(i, i + 4444).trim());
          for (let i = chunks.length - 1; i >= 0; i--) {
            const role = i === 0 ? 'start' : (i === chunks.length - 1 ? 'end' : 'mid');
            const isLast = i === chunks.length - 1;
            const cWallets = isLast ? postWallets : {};
            let chunkPow = pow;
            try { chunkPow = await mineProofOfWork(pubHex + ":" + chunks[i] + ":p" + baseId + "_" + i, 14); } catch (_) {}
            let cSig = sigHex;
            if (isMir) {
              try { const ephC = await signMirageEphemeral(state, 'p' + baseId + '_' + i, { text: chunks[i], ts: baseId, wallets: cWallets }); cSig = ephC.sigHex; } catch (_) {}
            } else if (window.__phxSignKey) {
              try { cSig = await signPayload(window.__phxSignKey, { pub: pubHex, text: chunks[i], ts: baseId, wallets: cWallets }); } catch (_) {}
            }
            state.lastSignedAt = Date.now();
            const item = { id: 'p' + baseId + '_' + i, createdAt: baseId, pubkeyHex: pubHex, threadRole: role, threadPart: `${i+1}/${chunks.length}`, isMirage: isMir, author: isMir ? 'Мираж' : id.nickname, tag: isMir ? '#••••' : id.tag, bg: '#EA3800', verified: !isMir && getTenureStats(state).verified, org: '', time: 'now', text: chunks[i], articleTitle: i === 0 ? title : '', media: isLast ? mediaData : '', p2pMedia: isLast ? p2pData : null, likes: 0, reposts: 0, comments: 0, views: 1, liked: false, reposted: false, bm: false, pow: chunkPow, sigHex: cSig, signPubJwk: isMir ? null : id.signPubJwk, wallets: cWallets };
            state.posts.unshift(item);
            createdPosts.unshift(item);
          }
        } else {
          const item = { id: 'p' + baseId, poll: pollPayload, createdAt: baseId, pubkeyHex: pubHex, isMirage: isMir, author: isMir ? 'Мираж' : id.nickname, tag: isMir ? '#••••' : id.tag, bg: '#EA3800', verified: !isMir && getTenureStats(state).verified, org: '', time: 'now', text: full, articleTitle: title, media: mediaData, p2pMedia: p2pData, likes: 0, reposts: 0, comments: 0, views: 1, liked: false, reposted: false, bm: false, pow, sigHex, signPubJwk: isMir ? null : id.signPubJwk, wallets: postWallets };
          state.posts.unshift(item); createdPosts.push(item);
        }
        if (window.__phxRelayBridge) {
          for (let idx = 0; idx < createdPosts.length; idx++) {
            const lp = createdPosts[idx];
            await window.__phxRelayBridge.sendPacket({ id: 'pkt_' + lp.id, type: 'post', fromTag: lp.tag, post: lp });
            if (createdPosts.length > 1 && idx < createdPosts.length - 1) await new Promise(r => setTimeout(r, 45));
          }
        }
        if (mediaData) { if (state.saveDraftToMedia) { state.userMedia = state.userMedia || []; state.userMedia.unshift({ src: mediaData, type: "photo" }); } state.draftMedia = null; state.saveDraftToMedia = false; } if (p2pData) { state.draftP2pMedia = null; }
        if (!isMir && full && state.nostrBridgeEnabled && state.composeNostr !== false && window.__phxNostrBridge?.publishNote) {
          const nostrBody = (title ? title + '\n\n' : '') + full;
          window.__phxNostrBridge.publishNote(nostrBody).catch(() => {});
        }
        state.draftText = ''; state.draftTitle = ''; state.composePoll = false; state.draftPoll = null;
      } finally {
        if (btn) btn.disabled = false;
        renderApp();
      }
    };
  }

  const readBtn = document.getElementById('readToggle');
  if (readBtn) readBtn.onclick = () => {
    const tg = state.viewUserTag;
    if (!tg || tg === state.identity.tag) { state.isReading = !state.isReading; }
    else {
      state.followingList = state.followingList || [];
      const ix = state.followingList.findIndex(x => (typeof x === 'string' ? x : x.tag) === tg);
      if (ix !== -1) {
        state.followingList.splice(ix, 1);
        if (window.__phxRelayBridge) window.__phxRelayBridge.sendPacket({ id: 'unfol_' + Date.now(), type: 'unfollow', fromTag: state.identity.tag, toTag: tg });
      } else {
        const f = state.posts.find(x => x.tag === tg) || (state.invitedPeers && state.invitedPeers[tg] ? { author: state.invitedPeers[tg].nickname, bg: state.invitedPeers[tg].bg } : null);
        state.followingList.push({ name: f ? f.author : tg, tag: tg, bg: f ? f.bg : '#EA580C' });
        if (window.__phxRelayBridge) window.__phxRelayBridge.sendPacket({ id: 'fol_' + Date.now(), type: 'follow', fromTag: state.identity.tag, fromName: state.identity.nickname, toTag: tg });
      }
    }
    renderApp();
  };
  const backProf = document.getElementById('backFromProfile');
  if (backProf) backProf.onclick = () => { const target = state.prevView || 'home'; state.viewUserTag = null; state.view = target; renderApp(); };
  const msgAuth = document.getElementById('msgAuthorBtn');
  if (msgAuth) msgAuth.onclick = () => {
    const f = state.posts.find(x => x.tag === state.viewUserTag) || (state.invitedPeers && state.invitedPeers[state.viewUserTag] ? { author: state.invitedPeers[state.viewUserTag].nickname, tag: state.viewUserTag } : null);
    if (!f) return;
    const peerLabel = `${String(f.author || '').trim()} ${String(f.tag || '').trim()}`.trim();
    const peerTag = String(f.tag || '').trim();
    openDmModal(`${t.nav.messages} → ${escHtml(peerLabel)}`, (txt) => {
      const nowTs = Date.now();
      const pktId = "dm_" + nowTs + "_" + Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, "0")).join("");
      state.dmThreads = state.dmThreads || {};
      const existingKey = Object.keys(state.dmThreads).find(k => k === peerLabel || (peerTag && k.includes(peerTag))) || peerLabel;
      if (existingKey !== peerLabel && state.dmThreads[existingKey]) {
        state.dmThreads[peerLabel] = state.dmThreads[existingKey];
        delete state.dmThreads[existingKey];
      }
      state.dmThreads[peerLabel] = state.dmThreads[peerLabel] || [];
      if (state.dmThreads[peerLabel].length === 1 && state.dmThreads[peerLabel][0]?.deleted) state.dmThreads[peerLabel] = [];
      state.dmThreads[peerLabel].push({ pktId, mine: true, text: txt, file: null, ts: nowTs, time: 'now' });
      state.msgs = (state.msgs || []).filter(x => !(x.from === peerLabel || (peerTag && String(x.from || '').includes(peerTag)) || (peerTag && x.tag === peerTag)));
      state.msgs.unshift({ id: nowTs, from: peerLabel, tag: peerTag, text: txt, time: 'now', unread: false });
      if (window.__phxRelayBridge) window.__phxRelayBridge.sendPacket({ id: pktId, type: 'dm', ts: nowTs, fromTag: state.identity.tag, fromName: state.identity.nickname, toTag: peerTag, text: txt });
      saveLocalState(state);
    });
  };
  const avZ = document.getElementById('avZoom');
  if (avZ && state.viewUserTag) avZ.onclick = (e) => {
    e.stopPropagation();
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:1800;background:rgba(3,7,18,0.42);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;transition:opacity .2s ease';
    const r = avZ.getBoundingClientRect();
    const clone = avZ.cloneNode(true);
    clone.removeAttribute('id');
    const bgImg = avZ.style.backgroundImage;
    clone.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:1801;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;color:${bgImg ? 'transparent' : '#fff'};background:${avZ.style.background || '#EA3800'};${bgImg ? `background-image:${bgImg};background-size:cover;background-position:center;` : ''}box-shadow:0 16px 40px rgba(0,0,0,0.55);transform-origin:top left;transform:scale(1);transition:transform .22s cubic-bezier(.22,1,.36,1);cursor:pointer`;
    document.body.append(ov, clone);
    requestAnimationFrame(() => { ov.style.opacity = '1'; clone.style.transform = 'scale(2)'; });
    const closeZoom = () => { ov.style.opacity = '0'; clone.style.transform = 'scale(1)'; setTimeout(() => { ov.remove(); clone.remove(); }, 200); };
    ov.onclick = closeZoom; clone.onclick = closeZoom;
  };
  bindMediaEvents(state, renderApp); bindNotificationsEvents(state, renderApp, async (nid, val, isMir) => {
    const n = (state.notifs || []).find(x => String(x.id) === String(nid));
    if (!n) return;
    const p = state.posts.find(x => String(x.id) === String(n.postId) || String(x.repostOf) === String(n.postId));
    if (p) {
      const origPid = p.repostOf || p.id;
      const isMirFlag = Boolean(isMir);
      const targetTag = (n.tag && n.tag !== '#••••' ? n.tag : (((String(n.from || '').match(/#[0-9A-Fa-f]{4}/) || Array.of())[0]) || p.tag || ''));
      const parentCmt = n.cmtId ? ((p.commentList || []).find(c => c.id === n.cmtId) || (p.commentList || []).find(c => Array.isArray(c.replies) && c.replies.some(r => r.id === n.cmtId))) : null;
      if (parentCmt) {
        if (isMirFlag) await mineProofOfWork('mirage_nsub:' + origPid + ':' + parentCmt.id + ':' + val + ':' + Date.now(), 18);
        const repId = 'r_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6);
        let repSig = '', repEphJwk = null;
        if (isMirFlag) { try { const eph = await signMirageEphemeral(state, repId, { postId: origPid, cmtId: parentCmt.id, repId, text: val }); repSig = eph.sigHex; repEphJwk = eph.signPubJwk; } catch (_) {} }
        const mentionStr = (n.from && n.from !== 'Мираж #••••') ? n.from : (parentCmt.author || '');
        const repObj = { id: repId, ts: Date.now(), isMirage: isMirFlag, author: isMirFlag ? '\u041c\u0438\u0440\u0430\u0436' : (id.nickname + ' ' + id.tag), tag: isMirFlag ? '#\u2022\u2022\u2022\u2022' : id.tag, replyToUser: mentionStr, time: 'now', text: val, wallets: isMirFlag ? {} : (state.wallets || {}), sigHex: repSig, signPubJwk: repEphJwk, likes: 0, reposts: 0, liked: false, reposted: false };
        state.posts.forEach(x => { if (x.id === origPid || x.repostOf === origPid) { const tc = (x.commentList || []).find(item => item.id === parentCmt.id); if (tc) { tc.replies = tc.replies || Array.of(); tc.replies.push(JSON.parse(JSON.stringify(repObj))); x.comments = calcCommentsCount(x); } } });
        if (window.__phxRelayBridge && state.identity?.tag && parentCmt.id) {
          window.__phxRelayBridge.sendPacket({ id: 'subp_' + repObj.id, type: 'subcomment', fromTag: isMirFlag ? '#\u2022\u2022\u2022\u2022' : state.identity.tag, fromName: isMirFlag ? '\u041c\u0438\u0440\u0430\u0436' : state.identity.nickname, toTag: targetTag, postId: origPid, cmtId: parentCmt.id, reply: repObj });
        }
      } else {
        if (isMirFlag) await mineProofOfWork('mirage_ncmt:' + origPid + ':' + val + ':' + Date.now(), 18);
        const cmtId = 'c_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6);
        let cmtSig = '', cmtEphJwk = null;
        if (isMirFlag) { try { const eph = await signMirageEphemeral(state, cmtId, { postId: origPid, text: val }); cmtSig = eph.sigHex; cmtEphJwk = eph.signPubJwk; } catch (_) {} }
        const cmtObj = { id: cmtId, ts: Date.now(), isMirage: isMirFlag, author: isMirFlag ? '\u041c\u0438\u0440\u0430\u0436' : (id.nickname + ' ' + id.tag), tag: isMirFlag ? '#\u2022\u2022\u2022\u2022' : id.tag, time: 'now', text: val, wallets: isMirFlag ? {} : (state.wallets || {}), sigHex: cmtSig, signPubJwk: cmtEphJwk, likes: 0, reposts: 0, liked: false, reposted: false, replies: [] };
        state.posts.forEach(x => { if (x.id === origPid || x.repostOf === origPid) { x.commentList = x.commentList || []; x.commentList.push(JSON.parse(JSON.stringify(cmtObj))); x.comments = calcCommentsCount(x); } });
        if (window.__phxRelayBridge && state.identity?.tag) {
          window.__phxRelayBridge.sendPacket({ id: 'cmtp_' + cmtObj.id, type: 'comment', fromTag: isMirFlag ? '#\u2022\u2022\u2022\u2022' : state.identity.tag, fromName: isMirFlag ? '\u041c\u0438\u0440\u0430\u0436' : state.identity.nickname, toTag: targetTag, postId: origPid, comment: cmtObj });
        }
      }
    }
    n.repliedOk = true; n.unread = false; n.seen = true; state.openNotifReplyId = null; renderApp();
  }); bindMessagesEvents(state, id, renderApp, openDmModal);
  const openInputModal = (titleTxt, curVal, maxLen, onSave) => {
    const modal = document.getElementById('rewModal'), box = modal?.querySelector('.modal');
    if (!modal || !box) return;
    const isRu = state.lang === 'ru';
    const closeFn = () => { box.style.maxWidth = ''; modal.classList.remove('open'); };
    modal.onclick = (e) => { if (e.target === modal) closeFn(); };
    box.style.maxWidth = '420px';
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${titleTxt}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <input class="modal-input-clean" id="modalTextIn" maxlength="${maxLen}" value="${escHtml(curVal || '')}" style="margin:0 0 10px;height:36px"/>
      <div style="display:flex;justify-content:flex-end"><span id="modalSaveIn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--amber)">${isRu ? 'Сохранить' : 'Save'}</span></div>`;
    document.getElementById('closeRew').onclick = closeFn;
    const inp = document.getElementById('modalTextIn'), saveBtn = document.getElementById('modalSaveIn');
    saveBtn.onclick = () => { const v = (inp?.value || '').trim(); if (v) { onSave(v); saveLocalState(state); closeFn(); renderApp(); } };
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); inp.onkeydown = (e) => { if (e.key === 'Enter') saveBtn.click(); }; }
    modal.classList.add('open');
  };
  const nickTap = document.getElementById('nickTap');
  if (nickTap) nickTap.onclick = () => openInputModal(state.lang === 'ru' ? 'Изменить имя' : 'Edit nickname', id.nickname, 24, (v) => {
    state.identity.nickname = v;
    state.posts.forEach(p => { if (p.tag === state.identity.tag && !p.isMirage) p.author = v; });
    if (window.__phxRelayBridge) window.__phxRelayBridge.sendPacket({ id: 'prof_' + Date.now(), type: 'profile', tag: state.identity.tag, nickname: v, avatarData: state.avatarData || '', coverData: state.coverData || '', priv: state.priv || {} });
  });
  const stBtn = document.getElementById('editStatusBtn');
  if (stBtn) stBtn.onclick = () => openInputModal(state.lang === 'ru' ? 'Новый статус' : 'New status', state.status, 90, (v) => {
    state.status = v; state.statusAt = Date.now();
  });
  document.querySelectorAll("[data-expand-post]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const k = b.dataset.expandPost; state.expandedPosts = state.expandedPosts || {}; state.expandedPosts[k] = !state.expandedPosts[k]; renderApp(); });
  document.querySelectorAll('[data-toggle-cmt]').forEach(b => b.onclick = () => { state.openCmt = state.openCmt === b.dataset.toggleCmt ? null : b.dataset.toggleCmt; state.cmtMirage = false; state.cmtMirageReward = false; renderApp(); });
  document.querySelectorAll('[id^="cmtMirage_"]').forEach(cb => cb.onchange = (e) => { state.cmtMirage = e.target.checked; if (!state.cmtMirage) state.cmtMirageReward = false; renderApp(); });
  document.querySelectorAll('[id^="cmtMirageRew_"]').forEach(cb => cb.onchange = (e) => { state.cmtMirageReward = e.target.checked; });
  document.querySelectorAll('[data-send-cmt]').forEach(b => b.onclick = async () => {
    const pid = b.dataset.sendCmt, inp = document.getElementById('cmtInp_' + pid);
    const val = inp?.value.trim(); if (!val) return;
    const p = state.posts.find(x => x.id === pid);
    if (p) {
      p.commentList = p.commentList || [];
      const isMir = Boolean(state.cmtMirage);
      if (isMir) { b.disabled = true; b.textContent = "PoW 11x..."; await mineProofOfWork("mirage_cmt:" + pid + ":" + val + ":" + Date.now(), 18); }
      let cWallets = {};
      if (isMir && state.cmtMirageReward) { const subAddr = await consumeAndBurnMirageSubaddress(); if (subAddr) cWallets = { XMR: subAddr }; }
      else if (!isMir) { cWallets = state.wallets || {}; }
      const origPid = p.repostOf || p.id;
      const cmtId = 'c_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6);
      let cmtSig = "", cmtEphJwk = null;
      if (isMir) {
        try {
          const eph = await signMirageEphemeral(state, cmtId, { postId: origPid, text: val });
          cmtSig = eph.sigHex; cmtEphJwk = eph.signPubJwk;
        } catch (_) {}
      }
      const cmtObj = { id: cmtId, ts: Date.now(), isMirage: isMir, author: isMir ? "Мираж" : (id.nickname + " " + id.tag), tag: isMir ? "#••••" : id.tag, time: 'now', text: val, wallets: cWallets, sigHex: cmtSig, signPubJwk: cmtEphJwk, likes: 0, reposts: 0, liked: false, reposted: false, replies: Array.of() };
      state.posts.forEach(x => { if (x.id === origPid || x.repostOf === origPid) { x.commentList = x.commentList || Array.of(); x.commentList.push(JSON.parse(JSON.stringify(cmtObj))); x.comments = (x.comments || 0) + 1; } });
      state.cmtMirage = false; state.cmtMirageReward = false;
      if (window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: 'cmtp_' + cmtObj.id, type: 'comment', fromTag: isMir ? '#\u2022\u2022\u2022\u2022' : state.identity.tag, fromName: isMir ? '\u041c\u0438\u0440\u0430\u0436' : state.identity.nickname, toTag: p.tag || '', postId: origPid, comment: cmtObj });
    }
    renderApp();
  });
  document.querySelectorAll('[data-open-sub]').forEach(el => el.onclick = () => {
    const opening = state.subReply !== el.dataset.openSub;
    state.subReply = opening ? el.dataset.openSub : null; state.subMention = el.dataset.mention || '';
    if (opening) { const [pid, idx] = splitTail1(el.dataset.openSub); const pObj = state.posts.find(x => x.id === pid), c = pObj?.commentList?.[Number(idx)]; const hasMir = Boolean(c && (state.mirageThreadKeys || []).some(k => k && (k.threadId === c.id || k.threadId === (pObj?.repostOf || pid)) && Date.now() < Number(k.expiresAt || 0))); state.subMirage = Boolean(state.cmtMirage || hasMir); }
    renderApp();
  });
  document.querySelectorAll('[id^="subMirage_"]').forEach(cb => cb.onchange = (e) => { state.subMirage = e.target.checked; });
  document.querySelectorAll('[data-send-sub]').forEach(b => b.onclick = async () => {
    const [pid, i] = splitTail1(b.dataset.sendSub), inp = document.getElementById('subInp_' + pid + '_' + i), val = inp?.value.trim(); if (!val) return;
    const pObj = state.posts.find(x => x.id === pid), origPid = pObj?.repostOf || pid, c = pObj?.commentList?.[Number(i)];
    if (c) {
      const isSubMir = Boolean(state.subMirage);
      if (isSubMir) { b.disabled = true; b.textContent = 'PoW 11x...'; await mineProofOfWork('mirage_sub:' + origPid + ':' + c.id + ':' + val + ':' + Date.now(), 18); }
      const repId = 'r_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6); let repSig = '', repEphJwk = null;
      if (isSubMir) { try { const eph = await signMirageEphemeral(state, repId, { postId: origPid, cmtId: c.id, repId, text: val }); repSig = eph.sigHex; repEphJwk = eph.signPubJwk; } catch (_) {} }
      const mentionStr = state.subMention || c.author || '', mentionTag = ((String(mentionStr).match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || '');
      const repObj = { id: repId, ts: Date.now(), isMirage: isSubMir, author: isSubMir ? '\u041c\u0438\u0440\u0430\u0436' : (id.nickname + ' ' + id.tag), tag: isSubMir ? '#\u2022\u2022\u2022\u2022' : id.tag, replyToUser: mentionStr, time: 'now', text: val, wallets: isSubMir ? {} : (state.wallets || {}), sigHex: repSig, signPubJwk: repEphJwk, likes: 0, reposts: 0, liked: false, reposted: false };
      state.posts.forEach(x => { if (x.id === origPid || x.repostOf === origPid) { const tc = (x.commentList || []).find(item => item.id === c.id) || x.commentList?.[Number(i)]; if (tc) { tc.replies = tc.replies || Array.of(); tc.replies.push(JSON.parse(JSON.stringify(repObj))); x.comments = calcCommentsCount(x); } } });
      const cTargetTag = mentionTag || (c.isMirage ? '' : (c.tag || ((String(c.author || '').match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || pObj?.tag || '')));
      if (window.__phxRelayBridge && state.identity?.tag && c.id) window.__phxRelayBridge.sendPacket({ id: 'subp_' + repObj.id, type: 'subcomment', fromTag: isSubMir ? '#\u2022\u2022\u2022\u2022' : state.identity.tag, fromName: isSubMir ? '\u041c\u0438\u0440\u0430\u0436' : state.identity.nickname, toTag: cTargetTag, postId: origPid, cmtId: c.id, reply: repObj });
    }
    state.subReply = null; state.subMirage = false; renderApp();
  });
  const extractTag = (str) => ((String(str || '').match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || '');
  const toggleCmtRepost = (item, uid, origPid, cmtId, repId = '') => {
    item.reposted = !item.reposted;
    item.reposts = Math.max(0, (item.reposts || 0) + (item.reposted ? 1 : -1));
    const rpId = 'rp_' + uid;
    const isMir = Boolean(item.isMirage || String(item.author || '').includes('#••••'));
    const cTag = isMir ? '#••••' : (item.tag || extractTag(item.author) || '#C0DE');
    const cName = isMir ? 'Мираж' : (String(item.author || '').replace(/#[0-9A-Fa-f]{4}/, '').trim() || String(item.author || ''));
    if (item.reposted) {
      if (!state.posts.some(x => x.id === rpId)) state.posts.unshift({ id: rpId, repostOfComment: cmtId || uid, isMirage: isMir, threadRole: '', threadPart: '', author: cName, tag: cTag, bg: '#334155', verified: !isMir && getTenureStats(state).verified, org: '', repostedBy: id.nickname + ' ' + id.tag, time: 'now', text: item.text, articleTitle: '', likes: item.likes || 0, reposts: item.reposts, comments: 0, views: 1, liked: false, reposted: true, bm: false, wallets: item.wallets || {} });
    } else { state.posts = state.posts.filter(x => x.id !== rpId); }
    if (window.__phxRelayBridge && state.identity?.tag && origPid && cmtId) window.__phxRelayBridge.sendPacket({ id: 'crp_' + uid + '_' + state.identity.tag + '_' + Date.now(), type: repId ? 'rep_repost' : 'cmt_repost', fromTag: state.identity.tag, fromName: state.identity.nickname, toTag: isMir ? '' : cTag, postId: origPid, cmtId, repId, reposted: item.reposted, authorName: cName, authorTag: cTag, isMirage: isMir, text: item.text || '', wallets: item.wallets || {} });
    renderApp();
  };
const splitTail1 = (v) => { const s = String(v || ""), k = s.lastIndexOf("_"); return k > 0 ? [s.slice(0, k), s.slice(k + 1)] : [s, "0"]; };
const splitTail2 = (v) => { const s = String(v || ""), k2 = s.lastIndexOf("_"), k1 = k2 > 0 ? s.lastIndexOf("_", k2 - 1) : -1; return (k1 > 0 && k2 > k1) ? [s.slice(0, k1), s.slice(k1 + 1, k2), s.slice(k2 + 1)] : [s, "0", "0"]; };
  document.querySelectorAll('[data-clike]').forEach(b => b.onclick = () => {
    const [pid, i] = splitTail1(b.dataset.clike), pObj = state.posts.find(x => x.id === pid), origPid = pObj?.repostOf || pid, c = pObj?.commentList?.[Number(i)];
    if (!c) return;
    const nl = !c.liked, ncnt = Math.max(0, (c.likes || 0) + (nl ? 1 : -1));
    state.posts.forEach(x => { if (x.id === origPid || x.repostOf === origPid) { const tc = x.commentList?.[Number(i)]; if (tc) { tc.liked = nl; tc.likes = ncnt; } } });
    const cTag = c.isMirage ? '' : (c.tag || extractTag(c.author));
    if (window.__phxRelayBridge && state.identity?.tag && c.id) window.__phxRelayBridge.sendPacket({ id: 'clk_' + c.id + '_' + state.identity.tag + '_' + Date.now(), type: 'cmt_like', fromTag: state.identity.tag, fromName: state.identity.nickname, toTag: cTag, postId: origPid, cmtId: c.id, liked: nl, snippet: c.text || '' });
    renderApp();
  });
  document.querySelectorAll('[data-crep]').forEach(b => b.onclick = () => {
    const [pid, i] = splitTail1(b.dataset.crep), pObj = state.posts.find(x => x.id === pid), origPid = pObj?.repostOf || pid, c = pObj?.commentList?.[Number(i)];
    if (!c) return;
    toggleCmtRepost(c, origPid + '_' + (c.id || i), origPid, c.id || String(i));
    state.posts.forEach(x => { if ((x.id === origPid || x.repostOf === origPid) && x !== pObj) { const tc = x.commentList?.[Number(i)]; if (tc) { tc.reposted = c.reposted; tc.reposts = c.reposts; } } });
  });
  document.querySelectorAll('[data-rlike]').forEach(b => b.onclick = () => {
    const [pid, i, ri] = splitTail2(b.dataset.rlike), pObj = state.posts.find(x => x.id === pid), origPid = pObj?.repostOf || pid, c = pObj?.commentList?.[Number(i)], r = c?.replies?.[Number(ri)];
    if (!r) return;
    const nl = !r.liked, ncnt = Math.max(0, (r.likes || 0) + (nl ? 1 : -1));
    state.posts.forEach(x => { if (x.id === origPid || x.repostOf === origPid) { const tr = x.commentList?.[Number(i)]?.replies?.[Number(ri)]; if (tr) { tr.liked = nl; tr.likes = ncnt; } } });
    if (window.__phxRelayBridge && state.identity?.tag && c?.id && r.id) window.__phxRelayBridge.sendPacket({ id: 'rlk_' + r.id + '_' + state.identity.tag + '_' + Date.now(), type: 'rep_like', fromTag: state.identity.tag, fromName: state.identity.nickname, toTag: extractTag(r.author), postId: origPid, cmtId: c.id, repId: r.id, liked: nl, snippet: r.text || '' });
    renderApp();
  });
  document.querySelectorAll('[data-rrep]').forEach(b => b.onclick = () => {
    const [pid, i, ri] = splitTail2(b.dataset.rrep), pObj = state.posts.find(x => x.id === pid), origPid = pObj?.repostOf || pid, c = pObj?.commentList?.[Number(i)], r = c?.replies?.[Number(ri)];
    if (!r) return;
    toggleCmtRepost(r, origPid + '_' + (c?.id || i) + '_' + (r.id || ri), origPid, c?.id || String(i), r.id || String(ri));
    state.posts.forEach(x => { if ((x.id === origPid || x.repostOf === origPid) && x !== pObj) { const tr = x.commentList?.[Number(i)]?.replies?.[Number(ri)]; if (tr) { tr.reposted = r.reposted; tr.reposts = r.reposts; } } });
  });
  document.querySelectorAll('[data-like]').forEach(b => b.onclick = () => { const p = state.posts.find(x=>x.id===b.dataset.like); if (!p) return; p.liked=!p.liked; p.likes=Math.max(0,(p.likes||0)+(p.liked?1:-1)); const oid=p.repostOf||p.id; if (window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: 'lk_'+oid+'_'+state.identity.tag+'_'+Date.now(), type: 'like', fromTag: state.identity.tag, fromName: state.identity.nickname, toTag: p.tag||'', postId: oid, liked: p.liked, snippet: p.text||'' }); renderApp(); });
  const togglePostRepost = (pid) => {
    const target = state.posts.find(x => x.id === pid); if (!target) return;
    const origId = target.repostOf || target.id, orig = state.posts.find(x => x.id === origId) || target;
    const myRpId = 'rp_post_' + orig.id, existingRp = state.posts.find(x => x.id === myRpId), already = Boolean(orig.reposted || existingRp);
    if (already) {
      orig.reposted = false; orig.reposts = Math.max(0, (orig.reposts || 1) - 1);
      if (String(target.id).startsWith("rp_") && !String(target.id).startsWith("rp_post_")) {
        const parts = String(target.id).slice(3).split("_"), srcPost = state.posts.find(x => x.id === parts[0]), cmt = srcPost?.commentList?.[Number(parts[1])];
        if (cmt) { if (parts.length >= 3 && cmt.replies?.[Number(parts[2])]) { const rep = cmt.replies[Number(parts[2])]; rep.reposted = false; rep.reposts = Math.max(0, (rep.reposts || 1) - 1); } else { cmt.reposted = false; cmt.reposts = Math.max(0, (cmt.reposts || 1) - 1); } }
        state.posts = state.posts.filter(x => x.id !== target.id);
      } else { state.posts = state.posts.filter(x => x.id !== myRpId && !(x.repostOf === orig.id && (x.repostedBy || '').includes(id.tag))); }
    } else {
      orig.reposted = true; orig.reposts = (orig.reposts || 0) + 1; const isMir = Boolean(orig.isMirage || orig.tag === '#••••');
      state.posts.unshift({ ...orig, id: myRpId, repostOf: orig.id, repostedBy: id.nickname + ' ' + id.tag, reposted: true, threadRole: '', isMirage: isMir });
    }
    if (window.__phxRelayBridge && state.identity?.tag && orig.id) window.__phxRelayBridge.sendPacket({ id: 'rpkt_'+orig.id+'_'+state.identity.tag+'_'+Date.now(), type: 'repost', fromTag: state.identity.tag, fromName: state.identity.nickname, toTag: orig.tag||'', postId: orig.id, reposted: !already, snippet: orig.text||'' });
    state.openPostMenu = null; renderApp();
  };
  document.querySelectorAll("[data-repost-menu]").forEach(b => b.onclick = (e) => { e.stopPropagation(); state.openRepostMenu = state.openRepostMenu === b.dataset.repostMenu ? null : b.dataset.repostMenu; state.openPostMenu = null; renderApp(); });
  document.querySelectorAll("[data-repost]").forEach(b => b.onclick = (e) => { e.stopPropagation(); state.openRepostMenu = null; togglePostRepost(b.dataset.repost); });
  document.querySelectorAll("[data-reward-quote]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const p = state.posts.find(x => String(x.id) === b.dataset.rewardQuote); if (p?.quotePost) openRewardModal(p.quotePost.author, p.quotePost.wallets); });
  document.querySelectorAll("[data-open-quote]").forEach(el => el.onclick = (e) => { e.stopPropagation(); const t = state.posts.find(x => String(x.id) === String(el.dataset.openQuote)); if (t) { state.openCmt = t.id; renderApp(); } });
  const openQuoteModal = (pid) => {
    const tgt = state.posts.find(x => String(x.id) === String(pid)); if (!tgt) return;
    const orig = tgt.repostOf ? (state.posts.find(x => x.id === tgt.repostOf) || tgt) : tgt;
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal"); if (!modal || !box) return;
    const isRu = state.lang === "ru", qMir = Boolean(orig.isMirage || orig.tag === "#\u2022\u2022\u2022\u2022");
    const closeFn = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    modal.onclick = (e) => { if (e.target === modal) closeFn(); }; box.style.maxWidth = "480px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><strong style="font-size:14.5px">${isRu ? "\u0426\u0438\u0442\u0438\u0440\u043e\u0432\u0430\u0442\u044c" : "Quote"}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">\u2715</span></div><textarea class="comp-area" id="quoteTxtIn" placeholder="${isRu ? "\u0414\u043e\u0431\u0430\u0432\u044c\u0442\u0435 \u043a\u043e\u043c\u043c\u0435\u043d\u0442\u0430\u0440\u0438\u0439..." : "Add a comment..."}" style="min-height:74px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);margin-bottom:10px"></textarea><div style="padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:var(--surface-2);margin-bottom:12px"><div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:4px"><strong>${qMir ? (isRu ? "\u041c\u0438\u0440\u0430\u0436" : "Mirage") : escHtml(orig.author || "")}</strong><span style="font-size:10.5px;color:var(--text-3)">${qMir ? "#\u2022\u2022\u2022\u2022" : escHtml(orig.tag || "")}</span></div><div style="font-size:12.5px;color:var(--text-2);max-height:90px;overflow:hidden;white-space:pre-wrap">${escHtml(String(orig.text || "").slice(0, 260))}</div></div><div style="display:flex;align-items:center;justify-content:space-between"><label class="round-opt" style="font-size:12px;color:var(--text-2)"><input type="checkbox" id="quoteMirageChk"/><span class="ios-check">${ICONS.check}</span><span>${isRu ? "\u041c\u0438\u0440\u0430\u0436 [PoW x11]" : "Mirage [PoW x11]"}</span></label><button class="btn-spark ready" id="quoteSendBtn" style="height:32px;padding:0 16px;font-size:12.5px">${isRu ? "\u041e\u043f\u0443\u0431\u043b\u0438\u043a\u043e\u0432\u0430\u0442\u044c" : "Post"}</button></div>`;
    document.getElementById("closeRew").onclick = closeFn; modal.classList.add("open");
    const qIn = document.getElementById("quoteTxtIn"), qBtn = document.getElementById("quoteSendBtn"), qChk = document.getElementById("quoteMirageChk");
    if (qIn) qIn.focus();
    qBtn.onclick = async () => {
      const txt = (qIn?.value || "").trim(); if (!txt) return;
      const isM = Boolean(qChk?.checked); qBtn.disabled = true;
      if (isM) { qBtn.textContent = "PoW 11x..."; await mineProofOfWork("mirage_quote:" + orig.id + ":" + txt + ":" + Date.now(), 18); }
      const newId = "p_" + Date.now() + "_" + Math.random().toString(16).slice(2, 6);
      let pSig = "", pEphJwk = null;
      if (isM) { try { const eph = await signMirageEphemeral(state, newId, { text: txt, quoteId: orig.id }); pSig = eph.sigHex; pEphJwk = eph.signPubJwk; } catch (_) {} }
      const quotePost = { id: orig.id, author: orig.author || "", tag: orig.tag || "", isMirage: qMir, verified: Boolean(orig.verified), articleTitle: orig.articleTitle || "", text: orig.text || "", wallets: orig.wallets || {} };
      const newPost = { id: newId, ts: Date.now(), isMirage: isM, author: isM ? "\u041c\u0438\u0440\u0430\u0436" : id.nickname, tag: isM ? "#\u2022\u2022\u2022\u2022" : id.tag, bg: isM ? "#1E293B" : (id.bg || "#EA3800"), avatar: isM ? "" : (id.avatar || ""), verified: !isM && getTenureStats(state).verified, org: isM ? "" : (id.org || ""), time: "now", text: txt, articleTitle: "", quotePost, likes: 0, reposts: 0, comments: 0, views: 1, liked: false, reposted: false, bm: false, wallets: isM ? {} : (state.wallets || {}), sigHex: pSig, signPubJwk: pEphJwk, commentList: [] };
      state.posts.unshift(newPost); orig.reposts = (orig.reposts || 0) + 1;
      if (window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: "post_" + newPost.id, type: "post", ts: newPost.ts, fromTag: isM ? "#\u2022\u2022\u2022\u2022" : state.identity.tag, fromName: isM ? "\u041c\u0438\u0440\u0430\u0436" : state.identity.nickname, post: newPost });
      saveLocalState(state); closeFn(); renderApp();
    };
  };
  document.querySelectorAll("[data-quote-post]").forEach(b => b.onclick = (e) => { e.stopPropagation(); state.openRepostMenu = null; renderApp(); openQuoteModal(b.dataset.quotePost); });
  document.querySelectorAll('[data-undo-repost]').forEach(b => b.onclick = () => togglePostRepost(b.dataset.undoRepost));

  document.querySelectorAll(".utc-tap").forEach(el => el.onclick = (e) => {
    e.stopPropagation();
    const u = el.dataset.utc;
    if (!u) return;
    if (!el.dataset.rel) el.dataset.rel = el.textContent;
    const showingUtc = el.dataset.showingUtc === "1";
    el.textContent = showingUtc ? el.dataset.rel : (el.dataset.rel.startsWith("•") ? "• " + u : u);
    el.dataset.showingUtc = showingUtc ? "0" : "1";
  });
  document.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { const p = state.posts.find(x=>x.id===b.dataset.bm); p.bm=!p.bm; renderApp(); });
  document.querySelectorAll('[data-read-n]').forEach(el => el.onclick = () => { const n = state.notifs.find(x=>String(x.id)===el.dataset.readN); if(n){ n.unread=false; renderApp(); } });
  document.querySelectorAll('[data-read-m]').forEach(el => el.onclick = () => { const m = state.msgs.find(x=>String(x.id)===el.dataset.readM); if(m){ m.unread=false; renderApp(); } });
  document.querySelectorAll("[data-reveal-media]").forEach(el => el.onclick = (e) => { e.stopPropagation(); state.revealedMedia = state.revealedMedia || {}; state.revealedMedia[el.dataset.revealMedia] = true; renderApp(); });
  state.completedMedia = state.completedMedia || {};
  const getMediaDoneKey = (box, pm) => `${box?.dataset?.p2pMediaBox || ""}:${pm?.mediaHash || ""}`;
  const isMediaDone = (box, pm) => Boolean(state.completedMedia?.[getMediaDoneKey(box, pm)]);
  const markMediaDone = (box, pm) => {
    const k = getMediaDoneKey(box, pm);
    if (!k || k === ":") return;
    state.completedMedia = state.completedMedia || {};
    state.completedMedia[k] = 1;
    const keys = Object.keys(state.completedMedia);
    if (keys.length > 500) { for (let i = 0; i < keys.length - 500; i++) delete state.completedMedia[keys[i]]; }
    saveLocalState(state);
  };
  const stopGifToPoster = (box, pm, done = false) => {
    if (done) { box.dataset.completed = "1"; markMediaDone(box, pm); }
    if (!box || box.dataset.playing !== "1") return;
    if (box._gifStopTimer) { clearTimeout(box._gifStopTimer); box._gifStopTimer = null; }
    box.dataset.playing = "0";
    box.style.cursor = "pointer";
    const szMb = pm.size ? `${(pm.size / (1024 * 1024)).toFixed(1)} MB` : "";
    box.innerHTML = `${pm.poster ? `<img data-poster-img="1" src="${pm.poster}" style="max-height:380px;width:100%;object-fit:cover;display:block;filter:brightness(0.9)"/>` : ""}<div data-p2p-overlay="${box.dataset.p2pMediaBox}" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(3,7,18,0.24)"><div style="width:44px;height:44px;border-radius:50%;background:rgba(15,23,42,0.82);border:1px solid rgba(255,255,255,0.22);display:flex;align-items:center;justify-content:center;color:#fff;font-size:16px">↻</div><span data-p2p-status="${box.dataset.p2pMediaBox}" style="font-size:11px;font-weight:600;color:#fff;background:rgba(3,7,18,0.72);padding:2px 8px;border-radius:999px">↻ GIF${szMb ? " • " + szMb : ""}</span></div>`;
  };
  const playP2pBox = async (box, autoMuted = false) => {
    if (!box || box.dataset.playing === "1") return;
    const pid = box.dataset.p2pMediaBox;
    const pObj = (state.posts || []).find(x => String(x.id) === String(pid));
    const pm = pObj?.p2pMedia;
    if (!pm?.mediaHash) return;
    window.__phxBlobUrlCache = window.__phxBlobUrlCache || {};
    const mountMedia = (blobUrl) => {
      if (!blobUrl) return;
      window.__phxBlobUrlCache[pm.mediaHash] = blobUrl;
      box.dataset.playing = "1";
      box.style.cursor = "default";
      const isVid = String(pm.mime || "").startsWith("video/");
      if (isVid) {
        box.innerHTML = `<video src="${blobUrl}" poster="${pm.poster || ""}" controls playsinline ${autoMuted ? "muted" : ""} autoplay style="max-height:380px;width:100%;display:block;background:#000"></video>`;
        const vEl = box.querySelector("video"); if (vEl) vEl.onended = () => { box.dataset.playing = "0"; box.dataset.completed = "1"; markMediaDone(box, pm); };
      } else {
        const animImg = document.createElement("img");
        animImg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity 0.14s ease;z-index:2";
        animImg.onload = () => {
          animImg.style.opacity = "1";
          const ov = box.querySelector("[data-p2p-overlay]");
          if (ov) ov.style.display = "none";
          if (box._gifStopTimer) clearTimeout(box._gifStopTimer);
          const rawLoop = Math.max(Number(pm.loopMs || 2500), 400);
          const loopCount = rawLoop < 1000 ? 3 : (rawLoop < 2500 ? 2 : 1);
          box._gifStopTimer = setTimeout(() => stopGifToPoster(box, pm, true), rawLoop * loopCount);
        };
        animImg.src = blobUrl;
        box.appendChild(animImg);
      }
    };
    const cached = window.__phxBlobUrlCache[pm.mediaHash] || await assembleMediaUrl(pm.mediaHash, pm.mime);
    if (cached) { mountMedia(cached); return; }
    const stEl = box.querySelector("[data-p2p-status]");
    if (stEl) stEl.textContent = state.lang === "ru" ? "P2P загрузка: 0%..." : "P2P loading: 0%...";
    if (window.__phxRelayBridge?.requestP2pMedia) {
      window.__phxRelayBridge.requestP2pMedia({ ...pm, authorTag: pObj.tag }, (pct, url) => {
        if (url) mountMedia(url);
        else if (stEl) stEl.textContent = (state.lang === "ru" ? "P2P загрузка: " : "P2P loading: ") + pct + "%";
      });
    }
  };
  document.querySelectorAll("[data-p2p-media-box]").forEach(box => {
    box.onclick = (e) => { e.stopPropagation(); if (box._focusTimer) { clearTimeout(box._focusTimer); box._focusTimer = null; } box.dataset.completed = "0"; const pObjC = (state.posts || []).find(x => String(x.id) === String(box.dataset.p2pMediaBox)); if (pObjC?.p2pMedia && state.completedMedia) { delete state.completedMedia[getMediaDoneKey(box, pObjC.p2pMedia)]; saveLocalState(state); } playP2pBox(box, false); };
  });
  const isMediaInStrictFocus = (box) => {
    if (document.visibilityState !== "visible") return false;
    const rect = box.getBoundingClientRect();
    if (rect.height <= 0 || rect.width <= 0) return false;
    const topBar = document.querySelector(".topbar");
    const botBar = window.innerWidth <= 900 ? document.querySelector(".side-menu") : null;
    const topBound = topBar ? topBar.getBoundingClientRect().bottom : 0;
    const botBound = botBar ? botBar.getBoundingClientRect().top : window.innerHeight;
    const feedCol = box.closest("section") || box.parentElement;
    const feedW = Math.max(1, feedCol ? feedCol.getBoundingClientRect().width : window.innerWidth);
    const feedH = Math.max(1, botBound - topBound);
    const feedArea = feedW * feedH;
    const boxArea = rect.width * rect.height;
    const fullyInside = rect.top >= (topBound - 2) && rect.bottom <= (botBound + 2);
    const covers32PctArea = (boxArea / feedArea) >= 0.22;
    return fullyInside && covers32PctArea;
  };
  const checkSmartMediaFocus = () => {
    document.querySelectorAll("[data-p2p-media-box]").forEach(box => {
      const pid = box.dataset.p2pMediaBox;
      const pObj = (state.posts || []).find(x => String(x.id) === String(pid));
      const pm = pObj?.p2pMedia;
      if (!pm) return;
      if (isMediaInStrictFocus(box)) {
        if (box.dataset.playing !== "1" && box.dataset.completed !== "1" && !isMediaDone(box, pm) && !box._focusTimer) {
          box._focusTimer = setTimeout(() => {
            box._focusTimer = null;
            if (isMediaInStrictFocus(box) && box.dataset.completed !== "1" && !isMediaDone(box, pm)) { playP2pBox(box, true); }
          }, 2000);
        }
      } else {
        if (box._focusTimer) { clearTimeout(box._focusTimer); box._focusTimer = null; }
        if (box.dataset.playing === "1") {
          const vid = box.querySelector("video");
          if (vid) { try { vid.pause(); } catch (_) {} box.dataset.playing = "0"; box.dataset.completed = "1"; markMediaDone(box, pm); }
          else { stopGifToPoster(box, pm); }
        }
      }
    });
  };
  if (window.__phxMediaFocusHandler) {
    window.removeEventListener("scroll", window.__phxMediaFocusHandler, true);
    window.removeEventListener("resize", window.__phxMediaFocusHandler);
  }
  window.__phxMediaFocusHandler = checkSmartMediaFocus;
  window.addEventListener("scroll", checkSmartMediaFocus, { passive: true, capture: true });
  window.addEventListener("resize", checkSmartMediaFocus, { passive: true });
  setTimeout(checkSmartMediaFocus, 250);
  document.querySelectorAll("[data-reward-post]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const p = state.posts.find(x => String(x.id) === b.dataset.rewardPost); if (p) openRewardModal(p.author, p.wallets); });
  document.querySelectorAll("[data-post-menu]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const pid = b.dataset.postMenu; state.openPostMenu = state.openPostMenu === pid ? null : pid; renderApp(); });
  document.querySelectorAll("[data-pin-post]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const p = state.posts.find(x => String(x.id) === b.dataset.pinPost); if (p) { const myT = String(state.identity?.tag || '').trim().toUpperCase(); const rpItem = p.repostOf ? p : state.posts.find(x => x.repostOf === p.id && String(x.repostedBy || '').toUpperCase().includes(myT)); const target = rpItem || p; const next = !target.pinned; state.posts.forEach(x => { const xTag = String(x.tag || '').trim().toUpperCase(); const isMineItem = (xTag === myT && !x.repostOf) || String(x.repostedBy || '').toUpperCase().includes(myT); if (isMineItem) x.pinned = false; }); target.pinned = next; if (rpItem) p.pinned = next; if (window.__phxRelayBridge && myT) { window.__phxRelayBridge.sendPacket({ id: "pin_" + Date.now(), type: "pin_post", fromTag: myT, postId: String(p.repostOf || p.id), pinned: next }); window.__phxRelayBridge.announceSelf(); } } state.openPostMenu = null; renderApp(); });
  const burnCommentByAuthor = (origPid, cmtId, repId = '') => {
    const key = repId || cmtId;
    state.burnedCommentIds = state.burnedCommentIds || Array.of();
    if (key && !state.burnedCommentIds.includes(key)) state.burnedCommentIds.push(key);
    state.posts = (state.posts || Array.of()).filter(x => !(x.repostOfComment === key && x.tag === state.identity?.tag));
    (state.posts || Array.of()).forEach(x => {
      if (x.repostOfComment === key) { x.burnedByAuthor = true; x.text = ''; }
      if (x.id === origPid || x.repostOf === origPid) {
        if (!repId && cmtId) {
          const before = (x.commentList || Array.of()).length;
          x.commentList = (x.commentList || Array.of()).filter(c => c.id !== cmtId);
          if (x.commentList.length !== before) x.comments = Math.max(0, (x.comments || 1) - 1);
        } else if (repId && cmtId) {
          const c = (x.commentList || Array.of()).find(item => item.id === cmtId);
          if (c) c.replies = (c.replies || Array.of()).filter(r => r.id !== repId);
        }
      }
    });
    if (window.__phxRelayBridge && state.identity?.tag && key) window.__phxRelayBridge.sendPacket({ id: 'cburn_' + key + '_' + Date.now(), type: 'comment_burn', fromTag: state.identity.tag, postId: origPid || '', cmtId: cmtId || '', repId: repId || '' });
  };
  document.querySelectorAll("[data-del-cmt]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const [pid, i] = splitTail1(b.dataset.delCmt), pObj = state.posts.find(x => x.id === pid), origPid = pObj?.repostOf || pid, c = pObj?.commentList?.[Number(i)]; if (c) burnCommentByAuthor(origPid, c.id || String(i), ''); renderApp(); });
  document.querySelectorAll("[data-del-rep]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const [pid, i, ri] = splitTail2(b.dataset.delRep), pObj = state.posts.find(x => x.id === pid), origPid = pObj?.repostOf || pid, c = pObj?.commentList?.[Number(i)], r = c?.replies?.[Number(ri)]; if (c && r) burnCommentByAuthor(origPid, c.id || String(i), r.id || String(ri)); renderApp(); });
  document.querySelectorAll("[data-del-post]").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    const pid = String(b.dataset.delPost || ''), target = state.posts.find(x => String(x.id) === pid);
    if (target?.repostOfComment) { burnCommentByAuthor('', target.repostOfComment, ''); state.openPostMenu = null; renderApp(); return; }
    const origId = target?.repostOf || pid;
    state.burnedPostIds = state.burnedPostIds || Array.of();
    if (!state.burnedPostIds.includes(origId)) state.burnedPostIds.push(origId);
    state.posts = state.posts.filter(x => String(x.id) !== origId && String(x.repostOf || '') !== origId);
    if (window.__phxRelayBridge && state.identity?.tag && origId) window.__phxRelayBridge.sendPacket({ id: 'burn_' + origId + '_' + Date.now(), type: 'post_burn', fromTag: state.identity.tag, postId: origId });
    state.openPostMenu = null; renderApp();
  });
  const openMuteModal = (author, tag, miragePostId = null) => {
    if (tag === "#••••" && miragePostId) { state.postStrikes = state.postStrikes || {}; state.postStrikes[miragePostId] = { category: "mute", ts: Date.now() }; renderApp(); return; }
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal"); if (!modal || !box) return;
    const isRu = state.lang === "ru"; state.mutedBook = state.mutedBook || {}; const cur = state.mutedBook[tag] || { reason: "" };
    const closeFn = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    modal.onclick = (e) => { if (e.target === modal) closeFn(); };
    box.style.maxWidth = "440px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${isRu ? "Мьют" : "Mute"}: ${escHtml(author)} ${escHtml(tag)}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <div style="font-size:12px;color:var(--text-2);margin-bottom:8px">${isRu ? "Автор и его публикации будут скрыты из вашей ленты на 30 дней." : "Author and all their posts will be hidden from your feed for 30 days."}</div>
      <input class="modal-input-clean" id="muteReasonIn" maxlength="160" value="${escHtml(cur.reason || "")}" placeholder="${isRu ? "Комментарий..." : "Note..."}" style="margin:0 0 10px;height:34px;-webkit-text-security:disc"/>
      <div style="display:flex;justify-content:flex-end;gap:12px"><span id="muteSaveBtn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:#818CF8">${isRu ? "Замьютить" : "Mute"}</span></div>`;
    document.getElementById("closeRew").onclick = closeFn;
    document.getElementById("muteSaveBtn").onclick = () => { const reason = document.getElementById("muteReasonIn").value.trim(), now = Date.now(); state.mutedBook[tag] = { author, tag, reason, mutedAt: now, expiresAt: now + 30 * 86400000 }; state.mutedTags = state.mutedTags || []; if (!state.mutedTags.includes(tag)) state.mutedTags.push(tag); closeFn(); renderApp(); };
    modal.classList.add("open");
  };
  const openAccountStrikeModal = (author, tag) => {
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal"); if (!modal || !box) return;
    const isRu = state.lang === "ru"; state.strikeBook = state.strikeBook || {}; const cur = state.strikeBook[tag] || { reason: "", shared: true };
    let busy = false;
    const closeFn = () => { if (!busy) { box.style.maxWidth = ""; modal.classList.remove("open"); } };
    modal.onclick = (e) => { if (e.target === modal) closeFn(); };
    box.style.maxWidth = "440px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${isRu ? "Страйк" : "Strike"}: ${escHtml(author)} ${escHtml(tag)}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <div style="font-size:12px;color:var(--text-2);margin-bottom:8px">${isRu ? "Запись сохраняется в ваш блэклист и служит сигналом для вашего круга доверия." : "Saved to your blacklist and shared as a trust-circle signal."}</div>
      <input class="modal-input-clean" id="strikeReasonIn" maxlength="160" value="${escHtml(cur.reason)}" placeholder="${isRu ? "Комментарий: за что выдан страйк..." : "Reason for strike..."}" style="margin:0 0 10px;height:34px;-webkit-text-security:disc"/>
      <div style="display:flex;justify-content:flex-end;gap:12px"><span id="strikeSaveBtn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--heart)">${isRu ? "Записать страйк" : "Issue Strike"}</span></div>`;
    document.getElementById("closeRew").onclick = closeFn;
    document.getElementById("strikeSaveBtn").onclick = async () => { if (busy) return; busy = true; const btn = document.getElementById("strikeSaveBtn"), reason = document.getElementById("strikeReasonIn").value.trim(); btn.style.opacity = "0.6"; btn.textContent = isRu ? "Вычисление..." : "Computing..."; await new Promise(r => setTimeout(r, 30)); const ts = Date.now(), pow = await mineProofOfWork((state.identity?.pubkeyHex || "") + ":strike-acct:" + tag + ":" + ts, 23); state.strikeBook[tag] = { author, tag, reason: reason || (isRu ? "Без комментария" : "No note"), shared: state.shareStrikeBook !== false, ts, pow }; state.followingList = (state.followingList || Array.of()).filter(x => String(typeof x === "string" ? x : x.tag).toUpperCase() !== String(tag).toUpperCase()); state.followersList = (state.followersList || Array.of()).filter(x => String(typeof x === "string" ? x : x.tag).toUpperCase() !== String(tag).toUpperCase()); if (window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: "unfol_" + tag + "_" + ts, type: "unfollow", fromTag: state.identity.tag, toTag: tag }); if (state.mutedBook) delete state.mutedBook[tag]; if (Array.isArray(state.mutedTags)) state.mutedTags = state.mutedTags.filter(t => t !== tag); busy = false; closeFn(); renderApp(); };
    modal.classList.add("open");
  };
  const profMore = document.getElementById("profMoreBtn"); if (profMore) profMore.onclick = (e) => { e.stopPropagation(); state.openProfMenu = !state.openProfMenu; renderApp(); };
  const profMute = document.getElementById("profMuteBtn"); if (profMute) profMute.onclick = (e) => { e.stopPropagation(); state.openProfMenu = false; const uTag = state.viewUserTag, uPost = state.posts.find(x => x.tag === uTag); openMuteModal(uPost?.author || uTag, uTag); };
  const profStrike = document.getElementById("profStrikeBtn"); if (profStrike) profStrike.onclick = (e) => { e.stopPropagation(); state.openProfMenu = false; const uTag = state.viewUserTag, uPost = state.posts.find(x => x.tag === uTag); openAccountStrikeModal(uPost?.author || uTag, uTag); };
  document.querySelectorAll("[data-mute-post]").forEach(b => b.onclick = (e) => { e.stopPropagation(); const p = state.posts.find(x => String(x.id) === b.dataset.mutePost); state.openPostMenu = null; if (p) openMuteModal(p.author, p.tag, p.id); });
  document.querySelectorAll("[data-strike-post]").forEach(b => b.onclick = (e) => {
    e.stopPropagation(); const p = state.posts.find(x => String(x.id) === b.dataset.strikePost); state.openPostMenu = null; if (!p) return;
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal"); if (!modal || !box) return;
    const isRu = state.lang === "ru", cats = isRu ? ["Призывы к насилию", "Терроризм", "Наркотики", "Порнография", "Фишинг", "Мошенничество", "Психология"] : ["Incitement to violence", "Terrorism", "Illegal drugs", "Pornography", "Phishing", "Fraud", "Psychology"];
    const closeFn = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    modal.onclick = (e) => { if (e.target === modal) closeFn(); };
    box.style.maxWidth = "440px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${isRu ? "Страйк на пост" : "Post Strike"}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <div style="font-size:12px;color:var(--text-2);margin-bottom:10px">${isRu ? "Выберите категорию угрозы. Пост будет скрыт и передан в фильтр доверия." : "Select threat category. The post will be hidden and passed to the trust filter."}</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">${cats.map((c, idx) => `<label class="round-opt"><input type="radio" name="postStrikeCat" value="${escHtml(c)}" ${idx === 0 ? "checked" : ""}/><span class="ios-check">${ICONS.check}</span><span>${escHtml(c)}</span></label>`).join("")}</div>
      <div style="display:flex;justify-content:flex-end;gap:12px"><span id="postStrikeSendBtn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--heart)">${isRu ? "Отправить сигнал" : "Submit signal"}</span></div>`;
    document.getElementById("closeRew").onclick = closeFn;
    document.getElementById("postStrikeSendBtn").onclick = async () => { const sel = box.querySelector("input[name=postStrikeCat]:checked")?.value || cats[0], ts = Date.now(), origId = p.repostOf || p.id, pow = await mineProofOfWork((state.identity?.pubkeyHex || "") + ":strike-post:" + origId + ":" + sel + ":" + ts, 5); state.postStrikes = state.postStrikes || {}; state.postStrikes[origId] = { category: sel, ts, pow }; state.postStrikes[p.id] = { category: sel, ts, pow }; if (window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: "pstrike_" + origId + "_" + ts, type: "post_strike", fromTag: state.identity.tag, postId: origId, targetTag: p.tag || "", category: sel, pow }); closeFn(); renderApp(); };
    modal.classList.add("open");
  });
  if (state.view === 'faq') bindFaqEvents(state, renderApp);
  if (state.scrollToPostId) {
    const targetPid = String(state.scrollToPostId);
    state.scrollToPostId = null;
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-toggle-cmt="${targetPid}"]`)?.closest('.card, .post-card, article') || document.querySelector(`[data-toggle-cmt="${targetPid}"]`)?.parentElement?.parentElement;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const prevShadow = el.style.boxShadow;
        el.style.transition = 'box-shadow 0.3s ease';
        el.style.boxShadow = '0 0 0 1.5px rgba(255, 122, 0, 0.55)';
        setTimeout(() => { el.style.boxShadow = prevShadow; }, 1600);
      }
    });
  }
  document.querySelectorAll("[data-share-post]").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    const p = state.posts.find(x => String(x.id) === b.dataset.sharePost);
    if (!p) return;
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal");
    if (!modal || !box) return;
    const shareUrl = location.origin + location.pathname + "#post=" + encodeURIComponent(p.id);
    box.style.maxWidth = "440px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${escHtml(p.author)} ${escHtml(p.tag)}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <div style="font-size:12px;color:var(--text-2);margin-bottom:10px">${escHtml(p.text.slice(0, 140))}${p.text.length > 140 ? "…" : ""}</div>
      <input class="modal-input-clean" id="shUrlIn" readonly value="${escHtml(shareUrl)}" style="margin:0 0 10px;height:32px;font-size:11.5px"/>
      <div style="display:flex;justify-content:flex-end"><span id="shCopyBtn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--amber)">Copy</span></div>`;
    document.getElementById("closeRew").onclick = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    const inp = document.getElementById("shUrlIn");
    inp.onclick = () => inp.select();
    document.getElementById("shCopyBtn").onclick = () => {
      inp.select();
      navigator.clipboard?.writeText(shareUrl);
      const btn = document.getElementById("shCopyBtn");
      if (btn) btn.textContent = "✓";
      setTimeout(() => { box.style.maxWidth = ""; modal.classList.remove("open"); }, 450);
    };
    modal.classList.add("open");
  });
  document.querySelectorAll("[data-ext-url]").forEach(el => el.onclick = async (e) => {
    e.stopPropagation();
    const rawHref = el.getAttribute("data-ext-url") || "";
    const info = inspectUrl(rawHref);
    if (!info) return;
    const isRu = state.lang === "ru";
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal");
    if (!modal || !box) { window.open(info.href, "_blank", "noopener,noreferrer"); return; }
    box.style.maxWidth = "420px";
    const warnStyle = info.warn
      ? "font-size:11.5px;color:var(--heart);background:rgba(234,56,0,0.08);border:1px solid rgba(234,56,0,0.28);border-radius:8px;padding:7px 9px;margin-bottom:10px;line-height:1.45"
      : "font-size:11.5px;color:var(--text-2);background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:7px 9px;margin-bottom:10px;line-height:1.45";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <strong style="font-size:14px">LinkGuard • ${escHtml(info.host)}</strong>
      <span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">&#10005;</span>
    </div>
    <input class="modal-input-clean" id="lgUrlIn" readonly value="${escHtml(info.href)}" style="margin:0 0 8px;height:32px;font-size:11.5px;font-family:monospace"/>
    <div id="lgAgeNote" style="font-size:11px;color:var(--text-3);margin-bottom:8px">${isRu ? "Проверка домена..." : "Checking domain..."}</div>
    <div style="${warnStyle}">${info.warn
      ? (isRu ? "Внимание: обнаружен небезопасный протокол HTTP, подмена символов в домене или исполняемый файл." : "Warning: insecure HTTP, homograph characters, or executable file detected.")
      : (isRu ? "Вы покидаете периметр Phoenix Network. Внешний сайт сможет увидеть ваш IP-адрес и User-Agent." : "You are leaving Phoenix Network. The external site will see your IP address and User-Agent.")}</div>
    <div style="display:flex;justify-content:flex-end;align-items:center;gap:16px;padding-top:6px">
      <span id="lgGoBtn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:${info.warn ? "var(--heart)" : "var(--amber)"}">${isRu ? "Открыть" : "Open"}</span>
    </div>`;
    modal.classList.add("open");
    const closeLg = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    document.getElementById("closeRew").onclick = closeLg;
    const urlIn = document.getElementById("lgUrlIn");
    if (urlIn) urlIn.onclick = () => urlIn.select();
    const cpBtn = document.getElementById("lgCopyBtn");
    if (cpBtn) cpBtn.onclick = () => { navigator.clipboard?.writeText(info.href); cpBtn.textContent = "\u2713"; setTimeout(() => { if (cpBtn) cpBtn.textContent = isRu ? "Копировать" : "Copy"; }, 900); };
    document.getElementById("lgGoBtn").onclick = () => { closeLg(); window.open(info.href, "_blank", "noopener,noreferrer"); };
    checkDomainAgeDays(info.host).then(days => {
      const elAge = document.getElementById("lgAgeNote");
      if (!elAge) return;
      if (typeof days === "number") elAge.textContent = isRu ? `Возраст домена: ${days} дн.` : `Domain age: ${days} days`;
      else elAge.textContent = isRu ? "Синтаксис URL проверен" : "URL syntax verified";
    });
  });
  const invBtn = document.getElementById("shareMyProfileBtn");
  if (invBtn) invBtn.onclick = () => {
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal");
    if (!modal || !box) return;
    const isRu = state.lang === "ru";
    const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ n: id.nickname, t: id.tag, p: id.pubkeyHex || "", j: id.signPubJwk || null, e: id.ecdhPubJwk || null, r: localStorage.getItem("phx_relay_url") || "" }))));
    const inviteUrl = location.origin + location.pathname + "#invite=" + payload;
    const qr = buildQrSvg(inviteUrl, 136);
    box.style.maxWidth = "420px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${isRu ? "Приглашение в 1-й круг" : "1st Circle Invite"} • ${escHtml(id.nickname)} ${escHtml(id.tag)}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      ${state.priv?.hideGlobal ? `<div style="font-size:11.5px;color:var(--heart);background:rgba(234,56,0,0.08);border:1px solid rgba(234,56,0,0.28);border-radius:8px;padding:6px 8px;margin-bottom:8px">${isRu ? "Профиль скрыт глобально — передавайте QR или ссылку только лично доверенному человеку." : "Profile is globally hidden—share this QR or link only directly with someone you trust."}</div>` : ""}
      <div style="display:flex;justify-content:center;padding:8px 0">${qr}</div>
      <div style="font-size:11.5px;color:var(--text-3);margin-bottom:8px;text-align:center">${isRu ? "Передайте QR или крипто-ссылку другу — при взаимной подписке вы попадёте в 1-й круг доверия без риска клонов." : "Share this QR or crypto-link with a friend—mutual follow connects your 1st trust circle with zero clone risk."}</div>
      <input class="modal-input-clean" id="invUrlIn" readonly value="${escHtml(inviteUrl)}" style="margin:0 0 10px;height:32px;font-size:11.5px"/>
      <div style="display:flex;justify-content:flex-end"><span id="invCopyBtn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--amber)">${isRu ? "Копировать" : "Copy"}</span></div>`;
    document.getElementById("closeRew").onclick = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    const inp = document.getElementById("invUrlIn");
    if (inp) inp.onclick = () => inp.select();
    const cBtn = document.getElementById("invCopyBtn");
    if (cBtn) cBtn.onclick = () => {
      if (inp) inp.select();
      navigator.clipboard?.writeText(inviteUrl);
      cBtn.textContent = "✓";
      setTimeout(() => { box.style.maxWidth = ""; modal.classList.remove("open"); }, 450);
    };
    modal.classList.add("open");
  };
  bindSettingsEvents(state, renderApp);
}

(async () => {
  try {
  const saved = await loadLocalState();
  if (saved) Object.assign(state, saved);
  mergeLegacyArticleThreads(state);
  if (state.identity && state.lastSignedAt && (Date.now() - Number(state.lastSignedAt)) >= 90 * 86400000) {
    state.identity = null; state.onboarded = false; state.showWelcome = true;
    localStorage.clear(); sessionStorage.clear();
  }
  state.draftText = ''; state.draftTitle = '';
  if (state.identity && state.identity.tag && !state.guestMode && state.identity.tag !== '#GUEST') {
    state.onboarded = true;
    state.showWelcome = false;
  } else {
    state.identity = null;
    state.onboarded = false;
    state.showWelcome = true;
    state.guestMode = false;
  }
  if (state.identity) {
    await ensureSignKey(state.identity);
  }
  try { if (sessionStorage.getItem("phx_tab_unlocked") === "1") window.__phxUnlocked = true; } catch (_) {}
  if (state.pinBox && state.pinEnabled !== false && !window.__phxUnlocked) {
    const ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:2000;background:rgba(3,7,18,0.96);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center";
    ov.innerHTML = `<div class="card" style="width:300px;padding:16px"><div style="font-size:14px;font-weight:600;margin-bottom:10px">Phoenix Locked • PIN</div><input class="modal-input-clean" id="bootPin" type="text" inputmode="numeric" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" maxlength="8" placeholder="PIN" style="margin:0 0 10px;height:34px;-webkit-text-security:disc"/><div style="display:flex;justify-content:flex-end"><span id="bootPinGo" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--amber)">→</span></div></div>`;
    document.body.appendChild(ov);
    const unlock = async () => {
      try {
        const res = await decryptWithPin(ov.querySelector("#bootPin").value.trim(), state.pinBox);
        if (res === state.identity.pubkeyHex) { window.__phxUnlocked = true; try { sessionStorage.setItem("phx_tab_unlocked", "1"); } catch (_) {} ov.remove(); renderApp(); }
      } catch {}
    };
    ov.querySelector("#bootPinGo").onclick = unlock;
    ov.querySelector("#bootPin").onkeydown = (e) => { if (e.key === "Enter") unlock(); };
    setTimeout(() => ov.querySelector("#bootPin").focus(), 20);
    return;
  }
  if (location.hash && location.hash.startsWith("#invite=")) {
    try {
      const raw = location.hash.slice(8);
      const data = JSON.parse(decodeURIComponent(escape(atob(raw))));
      if (data && data.t && data.n) {
        state.invitedPeers = state.invitedPeers || {};
        state.invitedPeers[data.t] = { nickname: String(data.n).slice(0, 24), tag: String(data.t), bg: "#EA3800", verified: false, pubkeyHex: data.p || "", signPubJwk: data.j || null, ecdhPubJwk: data.e || null }; if (data.e) { state.peerEcdhKeys = state.peerEcdhKeys || {}; state.peerEcdhKeys[data.t] = data.e; } if (data.r && /^wss?:\/\//i.test(data.r)) { localStorage.setItem("phx_relay_url", data.r); window.__phxRelayBridge?.setRelayUrl?.(data.r); };

        state.view = "profile";
        state.viewUserTag = String(data.t);
      }
      history.replaceState(null, "", location.pathname + location.search);
    } catch (_) {}
  }
  try {
    if (localStorage.getItem('phx_logged_out') === '1' || state.onboarded === false) {
      state.onboarded = false;
      state.showWelcome = true;
      state.guestMode = false;
    }
  } catch (_) {}
  if (!window.__phxPageShowGuard) {
    window.__phxPageShowGuard = true;
    const guardSession = () => {
      try {
        if (localStorage.getItem('phx_logged_out') === '1' && state.onboarded) {
          state.onboarded = false;
          state.showWelcome = true;
          state.guestMode = false;
          renderApp();
        }
      } catch (_) {}
    };
    window.addEventListener('pageshow', guardSession);
    window.addEventListener('popstate', guardSession);
  }
  initGlobalRtcSignaling(state, renderApp);
  initLocalRelayBridge(state, renderApp, saveLocalState);
  initNostrBridge(state, () => { if (state.tab === "settings") renderApp(); });
  renderApp();
  } catch (bootErr) {
    console.error("Boot fallback:", bootErr);
    try { renderApp(); } catch (e2) {
      const el = document.getElementById("app");
      if (el) el.innerHTML = `<div style="padding:20px;color:#f87171;font-family:monospace">BOOT_ERR: ${e2?.message || bootErr?.message}</div>`;
    }
  }
})();

window.__closeMenuBound = true; document.addEventListener("click", (e) => { if ((state.openPostMenu || state.openProfMenu) && !e.target.closest(".post-menu-wrap")) { state.openPostMenu = null; state.openProfMenu = false; renderApp(); } });





let __idleTimer = null;
function resetIdleLock() {
  if (__idleTimer) clearTimeout(__idleTimer);
  const mins = Number(state.sec?.autoLockMin || 0);
  if (mins > 0 && state.pinBox && state.pinEnabled !== false && window.__phxUnlocked) {
    __idleTimer = setTimeout(() => { window.__phxUnlocked = false; try { sessionStorage.removeItem("phx_tab_unlocked"); } catch (_) {} location.reload(); }, mins * 60000);
  }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && state.pinBox && state.pinEnabled !== false && window.__phxUnlocked) { window.__phxUnlocked = false; try { sessionStorage.removeItem("phx_tab_unlocked"); } catch (_) {} } else if (document.visibilityState === "visible" && state.pinBox && state.pinEnabled !== false && !window.__phxUnlocked) { location.reload(); } });
["mousemove", "keydown", "pointerdown", "scroll"].forEach(ev => document.addEventListener(ev, resetIdleLock, { passive: true }));
resetIdleLock();

if (!window.__phxTenureTimer) {
  window.__phxTenureTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && !state.isGuest && state.identity) {
      state.tenure = state.tenure || { activeMs: 0 };
      state.tenure.activeMs = (Number(state.tenure.activeMs) || 0) + 60000;
      if (typeof saveLocalState === 'function') saveLocalState(state);
    }
  }, 60000);
}

window.__phxPersistHide = true; document.addEventListener("visibilitychange", () => { if (document.hidden && state.identity && !state.guestMode) saveLocalState(state); });

if (!window.__phxTimeTicker) {
  window.__phxTimeTicker = setInterval(() => {
    if (document.visibilityState === 'visible' && !state.openPostMenu && !state.openProfMenu) {
      const ae = document.activeElement;
      const isTyping = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
      if (!isTyping) renderApp();
    }
  }, 60000);
}
if (!window.__phxIosBarFix && window.visualViewport) {
  window.__phxIosBarFix = true;
  const syncBottomBar = () => {
    const bar = document.querySelector('.side-menu');
    if (!bar || window.innerWidth > 900) return;
    const vv = window.visualViewport;
    const offsetBottom = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
    bar.style.bottom = offsetBottom + 'px';
  };
  window.visualViewport.addEventListener('resize', syncBottomBar, { passive: true });
  window.visualViewport.addEventListener('scroll', syncBottomBar, { passive: true });
  window.addEventListener('scroll', syncBottomBar, { passive: true });
}

initGestures(state, renderApp);
