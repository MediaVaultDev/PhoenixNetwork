import { formatPostTime } from "../core/i18n.js?v=1220";
import { ICONS } from "./icons.js";
import { escHtml } from "../core/sanitize.js";

export function renderNotificationsHTML(state) {
  const isRu = state.lang === "ru";
  const tab = state.notifTab || "important";
  const now = Date.now();
  if (state.mutedBook) {
    for (const [k, v] of Object.entries(state.mutedBook)) {
      if (v && v.expiresAt && now >= v.expiresAt) {
        delete state.mutedBook[k];
        if (Array.isArray(state.mutedTags)) state.mutedTags = state.mutedTags.filter(t => t !== k);
      }
    }
  }
  const strikeMap = state.strikeBook || {};
  const muteMap = state.mutedBook || {};
  const entries = [
    ...Object.values(strikeMap).map(x => ({ ...x, kind: "strike" })),
    ...Object.values(muteMap).filter(x => !strikeMap[x.tag]).map(x => ({ ...x, kind: "mute" }))
  ].sort((a, b) => (b.ts || b.mutedAt || 0) - (a.ts || a.mutedAt || 0));
  const shareAll = state.shareStrikeBook !== false;

  const notifsOn = !state.notifsMuted;
  const rightAction = tab === "blacklist" ? `
    <div id="shareBlacklistToggle" role="switch" aria-checked="${shareAll}" style="cursor:default;user-select:none;display:flex;align-items:center;gap:9px;padding-bottom:8px">
      <span style="font-size:12px;font-weight:500;color:${shareAll ? "var(--text-2)" : "var(--text-3)"};transition:color .2s ease">${isRu ? "Доступно 1-му кругу" : "1st circle access"}</span>
      <div style="width:36px;height:20px;border-radius:999px;padding:2px;box-sizing:border-box;background:${shareAll ? "linear-gradient(135deg, #FF511A 0%, #EA3800 100%)" : "rgba(255,255,255,0.08)"};border:1px solid ${shareAll ? "rgba(255,107,61,0.55)" : "rgba(255,255,255,0.14)"};box-shadow:${shareAll ? "0 0 12px rgba(234,56,0,0.34)" : "inset 0 1px 2px rgba(0,0,0,0.35)"};position:relative;transition:all .22s cubic-bezier(.22,1,.36,1)">
        <div style="width:14px;height:14px;border-radius:50%;background:${shareAll ? "#FFFFFF" : "rgba(255,255,255,0.68)"};box-shadow:0 1px 3px rgba(0,0,0,0.45);position:absolute;top:2px;left:${shareAll ? "18px" : "2px"};transition:all .22s cubic-bezier(.22,1,.36,1)"></div>
      </div>
    </div>` : `
    <div style="display:flex;align-items:center;gap:14px;padding-bottom:8px">
      ${(state.notifs || []).length ? `<span id="clearAllNotifsBtn" class="status-edit-link" style="font-size:12px;color:var(--heart)">${isRu ? "Очистить все" : "Clear all"}</span>` : ""}
      <div id="toggleNotifsMute" role="switch" aria-checked="${notifsOn}" style="cursor:pointer;user-select:none;display:flex;align-items:center;gap:9px">
      <span style="font-size:12px;font-weight:500;color:${notifsOn ? "var(--text-2)" : "var(--text-3)"};transition:color .2s ease">${isRu ? "Уведомления" : "Notifications"}</span>
      <div style="width:36px;height:20px;border-radius:999px;padding:2px;box-sizing:border-box;background:${notifsOn ? "linear-gradient(135deg, #FF511A 0%, #EA3800 100%)" : "rgba(255,255,255,0.08)"};border:1px solid ${notifsOn ? "rgba(255,107,61,0.55)" : "rgba(255,255,255,0.14)"};box-shadow:${notifsOn ? "0 0 12px rgba(234,56,0,0.34)" : "inset 0 1px 2px rgba(0,0,0,0.35)"};position:relative;transition:all .22s cubic-bezier(.22,1,.36,1)">
        <div style="width:14px;height:14px;border-radius:50%;background:${notifsOn ? "#FFFFFF" : "rgba(255,255,255,0.68)"};box-shadow:0 1px 3px rgba(0,0,0,0.45);position:absolute;top:2px;left:${notifsOn ? "18px" : "2px"};transition:all .22s cubic-bezier(.22,1,.36,1)"></div>
      </div>
      </div>
    </div>`;
  const headerHtml = `<div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line);margin-bottom:14px">
    <div style="display:flex;gap:18px">
      <span data-ntab="important" style="cursor:pointer;user-select:none;font-size:13.5px;font-weight:600;padding:4px 2px 10px;margin-bottom:-1px;border-bottom:2px solid ${tab === "important" ? "var(--amber)" : "transparent"};color:${tab === "important" ? "var(--text)" : "var(--text-3)"}">${isRu ? "Важное" : "Important"}</span>
      <span data-ntab="blacklist" style="cursor:pointer;user-select:none;font-size:13.5px;font-weight:600;padding:4px 2px 10px;margin-bottom:-1px;border-bottom:2px solid ${tab === "blacklist" ? "var(--amber)" : "transparent"};color:${tab === "blacklist" ? "var(--text)" : "var(--text-3)"}">${isRu ? "Блэклист" : "Blacklist"}${entries.length ? ` [${entries.length}]` : ""}</span>
    </div>
    ${rightAction}
  </div>`;
  let bodyHtml = "";
  if (tab === "blacklist") {
    bodyHtml = entries.length ? entries.map((item, idx) => {
      const isMute = item.kind === "mute";
      const badge = isMute
        ? `<span style="display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(99,102,241,0.15);color:#818CF8;margin-left:6px">${isRu ? "Мьют" : "Mute"}</span>`
        : `<span style="display:inline-flex;align-items:center;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(239,68,68,0.14);color:var(--heart);margin-left:6px">${isRu ? "Страйк" : "Strike"}</span>`;
      return `<div style="padding:10px 2px;${idx < entries.length - 1 ? "border-bottom:1px solid var(--line);" : ""}display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
        <div style="min-width:0"><div style="font-size:13.5px;font-weight:600;display:flex;align-items:center;flex-wrap:wrap"><span>${escHtml(item.author || "Unknown")}</span> <span style="color:var(--text-3);font-weight:500;margin-left:4px">${escHtml(item.tag || "")}</span>${badge}</div>${item.reason ? `<div style="font-size:12.5px;color:var(--text-2);margin-top:3px;line-height:1.45">${escHtml(item.reason)}</div>` : ""}</div>
        <span class="status-edit-link" data-unblacklist="${escHtml(item.tag)}" style="font-size:12px;color:var(--text-3);flex-shrink:0">${isMute ? (isRu ? "Снять мьют" : "Unmute") : (isRu ? "Снять страйк" : "Remove")}</span>
      </div>`;
    }).join("") : `<div style="padding:18px 4px;font-size:13px;color:var(--text-3);text-align:center">${isRu ? "В вашем блэклисте пока пусто." : "Your blacklist book is empty."}</div>`;
  } else {
    const NT = {
      ru: { replyCmt: "ответила под вашим комментарием:", replyMir: "ответил в вашу анонимную ветку:", likedArt: "оценила вашу статью", likedPost: "оценил(а) ваш пост", likedCmt: "оценил(а) ваш комментарий", reposted: "сделал репост вашей записи", rewarded: "отправил награду", mirage: "Мираж #••••", anon: "Анонимный отправитель", artObj: "вашу статью", postObj: "ваш пост", cmtObj: "ваш комментарий", andMore: "и ещё {n} оценили", replyBtn: "Ответить", modalTitle: "Ответ", modalPh: "Написать ответ...", sendBtn: "Отправить", sendingBtn: "Отправка...", empty: "Новых важных уведомлений нет." },
      en: { replyCmt: "replied to your comment:", replyMir: "replied in your anonymous thread:", likedArt: "liked your article", likedPost: "liked your post", likedCmt: "liked your comment", reposted: "reposted your post", rewarded: "sent a reward", mirage: "Mirage #••••", anon: "Anonymous sender", artObj: "your article", postObj: "your post", cmtObj: "your comment", andMore: "and {n} others liked", replyBtn: "Reply", modalTitle: "Reply", modalPh: "Write a reply...", sendBtn: "Send", sendingBtn: "Sending...", empty: "No new important notifications." },
      uk: { replyCmt: "відповіла під вашим коментарем:", replyMir: "відповів у вашу анонімну гілку:", likedArt: "оцінила вашу статтю", likedPost: "оцінив ваш допис", likedCmt: "оцінив ваш коментар", reposted: "зробив репост вашого допису", rewarded: "надіслав винагороду", mirage: "Міраж #••••", anon: "Анонімний відправник", artObj: "вашу статтю", postObj: "ваш допис", cmtObj: "ваш коментар", andMore: "і ще {n} оцінили", replyBtn: "Відповісти", modalTitle: "Відповідь", modalPh: "Написати відповідь...", sendBtn: "Надіслати", sendingBtn: "Надсилання...", empty: "Нових важливих сповіщень немає." },
      de: { replyCmt: "antwortete auf deinen Kommentar:", replyMir: "antwortete in deinem anonymen Thread:", likedArt: "gefällt dein Artikel", likedPost: "gefällt dein Beitrag", likedCmt: "gefällt dein Kommentar", reposted: "hat deinen Beitrag geteilt", rewarded: "hat eine Belohnung gesendet", mirage: "Mirage #••••", anon: "Anonymer Absender", artObj: "deinen Artikel", postObj: "deinen Beitrag", cmtObj: "deinen Kommentar", andMore: "und {n} weitere gefällt", replyBtn: "Antworten", modalTitle: "Antwort", modalPh: "Antwort schreiben...", sendBtn: "Senden", sendingBtn: "Senden...", empty: "Keine neuen wichtigen Benachrichtigungen." },
      fr: { replyCmt: "a répondu à votre commentaire :", replyMir: "a répondu dans votre fil anonyme :", likedArt: "a aimé votre article", likedPost: "a aimé votre publication", likedCmt: "a aimé votre commentaire", reposted: "a repartagé votre publication", rewarded: "a envoyé une récompense", mirage: "Mirage #••••", anon: "Expéditeur anonyme", artObj: "votre article", postObj: "votre publication", cmtObj: "votre commentaire", andMore: "et {n} autres ont aimé", replyBtn: "Répondre", modalTitle: "Répondre", modalPh: "Écrire une réponse...", sendBtn: "Envoyer", sendingBtn: "Envoi...", empty: "Aucune nouvelle notification importante." },
      es: { replyCmt: "respondió a tu comentario:", replyMir: "respondió en tu hilo anónimo:", likedArt: "le gustó tu artículo", likedPost: "le gustó tu publicación", likedCmt: "le gustó tu comentario", reposted: "compartió tu publicación", rewarded: "envió una recompensa", mirage: "Mirage #••••", anon: "Remitente anónimo", artObj: "tu artículo", postObj: "tu publicación", cmtObj: "tu comentario", andMore: "y a {n} más les gustó", replyBtn: "Responder", modalTitle: "Responder", modalPh: "Escribe una respuesta...", sendBtn: "Enviar", sendingBtn: "Enviando...", empty: "No hay notificaciones importantes nuevas." }
    };
    const trN = NT[state.lang] || (isRu ? NT.ru : NT.en);
    const fmtActor = (n) => n.actorRole === "mirage" ? trN.mirage : (n.actorRole === "anon" ? trN.anon : (n.from || ""));
    const fmtAction = (n) => (n.actionKey && trN[n.actionKey]) ? trN[n.actionKey] + (n.amount ? " " + n.amount : "") : (n.text || "");
    const rawItems = (state.notifs && state.notifs.length) ? state.notifs : (state.notifications || []);
    const likeGroups = {};
    rawItems.forEach(n => { const k = n.type || (n.replyText ? "reply" : "like"); if (k === "like" && n.postId) { const gk = String(n.postId) + ":" + (n.targetKind || "post"); (likeGroups[gk] = likeGroups[gk] || []).push(n); } });
    const renderedGroups = new Set(), items = [];
    rawItems.forEach(n => {
      const k = n.type || (n.replyText ? "reply" : "like");
      if (k === "like" && n.postId) {
        const gk = String(n.postId) + ":" + (n.targetKind || "post"), grp = likeGroups[gk] || [];
        if (grp.length > 3) {
          if (renderedGroups.has(gk)) return;
          renderedGroups.add(gk);
          const first = grp[0], rest = grp.length - 1, objKey = first.targetKind === "article" ? "artObj" : (first.targetKind === "comment" ? "cmtObj" : "postObj");
          const label = trN[objKey] || first.targetLabel || "", snippet = first.targetSnippet ? ` «${first.targetSnippet}»` : "";
          items.push({ id: "grp_" + gk, type: "like_group", postId: first.postId, fromDisplay: fmtActor(first), textDisplay: `${trN.andMore.replace("{n}", rest)} ${label}${snippet}`, likeCount: grp.length, time: first.time || "" });
          return;
        }
      }
      items.push({ ...n, fromDisplay: fmtActor(n), textDisplay: fmtAction(n) });
    });
    bodyHtml = items.length ? items.map((n, idx) => {
      const nid = String(n.id ?? idx), kind = n.type || (n.replyText ? "reply" : "like");
      const validPid = n.postId && /^[a-zA-Z0-9_-]+$/.test(String(n.postId)) ? String(n.postId) : "";
      const clickable = Boolean(validPid && (kind === "reply" || kind === "comment" || kind === "repost" || kind === "like" || kind === "like_group"));
      const grayHeart = kind === "like_group" ? `<span style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--text-3);background:rgba(255,255,255,0.04);border:1px solid var(--line);padding:1px 7px;border-radius:999px"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="opacity:.65"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>${n.likeCount}</span>` : "";
      const timeTxt = formatPostTime(n.time, state.lang);
      const needsReply = Boolean(n.unread && (kind === "reply" || kind === "comment"));
      const hlStyle = needsReply ? "background:rgba(234,56,0,0.08);border-left:2px solid var(--amber);padding-left:8px;" : "";
      return `<div class="dm-msg-row" ${clickable ? `data-open-notif-post="${validPid}" data-notif-id="${escHtml(nid)}" data-notif-mir="${n.isMirageThread ? "1" : "0"}"` : ""} style="padding:10px 6px;${hlStyle}${idx < items.length - 1 ? "border-bottom:1px solid var(--line);" : ""}cursor:${clickable ? "pointer" : "default"};border-radius:6px"><div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px"><div style="min-width:0;flex:1"><div style="font-size:13px;line-height:1.4"><strong style="font-weight:600">${escHtml(n.fromDisplay || "")}</strong> <span style="color:var(--text-2)">${escHtml(n.textDisplay || "")}</span></div>${n.replyText ? `<div style="font-size:12.5px;color:var(--text);margin-top:4px;padding-left:8px;border-left:2px solid var(--amber);line-height:1.45">${escHtml(n.replyText)}</div>` : ""}</div><div style="display:flex;align-items:center;gap:8px;flex-shrink:0">${grayHeart}<span style="font-size:11.5px;color:var(--text-3);white-space:nowrap">${escHtml(timeTxt)}</span><span class="status-edit-link dm-del-x" data-del-notif="${escHtml(nid)}" style="font-size:13px;line-height:1;color:var(--text-3)" title="${isRu ? "Удалить" : "Delete"}">×</span></div></div>${kind === "reply" ? `<div style="display:flex;justify-content:flex-end;margin-top:6px"><span class="status-edit-link" data-open-nreply-modal="${nid}" style="font-size:12px;font-weight:600;color:var(--amber)">${trN.replyBtn}</span></div>` : ""}</div>`;
    }).join("") : `<div style="padding:18px 4px;font-size:13px;color:var(--text-3);text-align:center">${trN.empty}</div>`;
  }
  return `<div class="card" style="padding:14px 16px">${headerHtml}${bodyHtml}</div>`;
}
export function bindNotificationEvents(state, renderApp, onQuickReply) {
  const isRu = state.lang === "ru";
  document.querySelectorAll("[data-ntab]").forEach(btn => btn.onclick = () => { state.notifTab = btn.dataset.ntab; renderApp(); });
  const clrNotifs = document.getElementById("clearAllNotifsBtn");
  if (clrNotifs) clrNotifs.onclick = () => {
    state.dismissedNotifPkts = state.dismissedNotifPkts || Array.of();
    (state.notifs || Array.of()).forEach(x => { if (x && x.pktId && !state.dismissedNotifPkts.includes(x.pktId)) state.dismissedNotifPkts.push(x.pktId); });
    if (state.dismissedNotifPkts.length > 2500) state.dismissedNotifPkts.splice(0, state.dismissedNotifPkts.length - 2500);
    state.notifs = [];
    renderApp();
  };
  document.querySelectorAll("[data-del-notif]").forEach(el => el.onclick = (e) => {
    e.stopPropagation();
    const target = el.dataset.delNotif;
    state.dismissedNotifPkts = state.dismissedNotifPkts || Array.of();
    (state.notifs || []).forEach((x, i) => { if (String(x.id ?? i) === target && x.pktId && !state.dismissedNotifPkts.includes(x.pktId)) state.dismissedNotifPkts.push(x.pktId); });
    state.notifs = (state.notifs || []).filter((x, i) => String(x.id ?? i) !== target);
    renderApp();
  });
  const muteNotif = document.getElementById("toggleNotifsMute"); if (muteNotif) muteNotif.onclick = () => { state.notifsMuted = !state.notifsMuted; renderApp(); };
  const tog = document.getElementById("shareBlacklistToggle"); if (tog) tog.onclick = () => { const next = state.shareStrikeBook === false; state.shareStrikeBook = next; Object.values(state.strikeBook || {}).forEach(x => { x.shared = next; }); renderApp(); };
  document.querySelectorAll("[data-unblacklist]").forEach(el => el.onclick = () => { const tag = el.dataset.unblacklist; if (tag) { if (state.strikeBook) delete state.strikeBook[tag]; if (state.mutedBook) delete state.mutedBook[tag]; if (Array.isArray(state.mutedTags)) state.mutedTags = state.mutedTags.filter(t => t !== tag); } renderApp(); });
  document.querySelectorAll("[data-open-nreply-modal]").forEach(btn => btn.onclick = (e) => {
    e.stopPropagation();
    const nid = btn.dataset.openNreplyModal, n = (state.notifs || []).find(x => String(x.id) === String(nid)), modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal");
    if (!n || !modal || !box) return;
    const defaultMir = Boolean(n.isMirageThread), authorLbl = n.actorRole === "mirage" ? (isRu ? "Мираж #••••" : "Mirage #••••") : (n.from || "");
    const closeFn = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    modal.onclick = (e2) => { if (e2.target === modal) closeFn(); };
    box.style.maxWidth = "460px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${isRu ? "Ответ" : "Reply"} → ${escHtml(authorLbl)}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>${n.replyText ? `<div style="font-size:12px;color:var(--text-2);margin-bottom:10px;padding:6px 9px;border-left:2px solid var(--amber);background:rgba(255,255,255,0.02);border-radius:0 6px 6px 0">${escHtml(n.replyText)}</div>` : ""}<textarea class="comp-area" id="modalNReplyIn" rows="3" placeholder="${isRu ? "Написать ответ..." : "Write a reply..."}" style="min-height:74px;margin-bottom:10px"></textarea><div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><label class="round-opt" style="font-size:12px"><input type="checkbox" id="modalNReplyMir" ${defaultMir ? "checked" : ""}/><span class="ios-check">${ICONS.check}</span><span>Мираж [PoW x11]</span></label><span id="modalNReplySend" class="status-edit-link" style="font-size:13px;font-weight:600;color:var(--amber)">${isRu ? "Отправить" : "Send"}</span></div>`;
    document.getElementById("closeRew").onclick = closeFn;
    const inp = document.getElementById("modalNReplyIn"), sendBtn = document.getElementById("modalNReplySend");
    if (inp) { inp.focus(); inp.onkeydown = (ev) => { if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") sendBtn.click(); }; }
    sendBtn.onclick = async () => { const val = (inp?.value || "").trim(); if (!val || !onQuickReply) return; sendBtn.style.opacity = "0.6"; sendBtn.textContent = isRu ? "Отправка..." : "Sending..."; await onQuickReply(nid, val, Boolean(document.getElementById("modalNReplyMir")?.checked)); closeFn(); };
    modal.classList.add("open");
  });
  document.querySelectorAll("[data-open-notif-post]").forEach(row => row.onclick = () => { const pid = row.dataset.openNotifPost, nid = row.dataset.notifId; if (!pid) return; if (nid) (state.notifs || []).forEach(x => { if (String(x.id) === String(nid)) x.unread = false; }); state.focusPostId = null; state.scrollToPostId = pid; state.openCmt = pid; state.cmtMirage = row.dataset.notifMir === "1"; state.view = "home"; renderApp(); });
}
export { bindNotificationEvents as bindNotificationsEvents };
