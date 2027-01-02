import { escHtml } from "./sanitize.js";
const CHK = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

export function ensurePollDraft(state) {
  if (!state.draftPoll || !Array.isArray(state.draftPoll.options)) state.draftPoll = { options: ["", ""], anonymous: true, durationSec: 0 };
  return state.draftPoll;
}

function miniOpt(checked, label, attrs) {
  return `<label class="round-opt" style="font-size:11px;gap:5px;cursor:pointer;white-space:nowrap"><input type="checkbox" ${checked ? "checked" : ""} ${attrs}/><span class="ios-check" style="width:14px;height:14px">${CHK}</span><span style="color:${checked ? "var(--text)" : "var(--text-3)"}">${label}</span></label>`;
}

export function renderPollComposerHTML(state) {
  if (!state.composePoll) return "";
  const dp = ensurePollDraft(state), isRu = state.lang === "ru";
  const rows = dp.options.map((opt, idx) => {
    const val = String(opt || ""), filled = val.trim().length > 0;
    const dotBg = filled ? "#7CC0FF" : "#56A8F5", dotSh = filled ? "0 0 10px rgba(86,168,245,0.75)" : "0 0 6px rgba(86,168,245,0.42)";
    const del = idx >= 2 ? "<button type=\"button\" data-poll-del=\"" + idx + "\" style=\"background:none;border:none;color:var(--text-3);cursor:pointer;font-size:13px;padding:2px 6px;opacity:.75\">✕</button>" : "";
    const beamPx = filled ? Math.max(64, val.length * 8 + 14) + "px" : "0px";
    return "<div style=\"display:flex;align-items:center;gap:11px;margin-bottom:6px;padding-left:6px\"><span style=\"width:7px;height:7px;border-radius:50%;background:" + dotBg + ";box-shadow:" + dotSh + ";flex-shrink:0;transition:all .22s\"></span><div style=\"position:relative;flex:1;display:flex;align-items:center;padding:3px 2px 5px;cursor:text\"><input type=\"text\" data-poll-opt=\"" + idx + "\" value=\"" + escHtml(val) + "\" maxlength=\"80\" style=\"width:100%;background:transparent;border:none;padding:2px 0;color:var(--text);font-size:13.5px;outline:none\"/><span class=\"poll-beam\" style=\"position:absolute;left:0;bottom:0;height:1.5px;width:" + beamPx + ";max-width:100%;border-radius:2px;background:linear-gradient(90deg, #56A8F5 0%, rgba(124,192,255,0.45) 70%, transparent 100%);box-shadow:0 1px 8px rgba(86,168,245,0.45);pointer-events:none;transition:width .18s ease-out\"></span></div>" + del + "</div>";
  }).join("");
  const add = dp.options.length < 5 ? "<div style=\"margin:3px 0 8px;padding-left:24px\"><span id=\"pollAddOptBtn\" class=\"status-edit-link\" style=\"margin-left:0!important;font-size:11.5px;font-weight:500;color:#FF8A5B\">+ " + (isRu ? "Добавить вариант" : "Add option") + "</span></div>" : "";
  const durs = [{ sec: 0, label: isRu ? "Бессрочный" : "Unlimited" }, { sec: 86400, label: isRu ? "24 ч" : "24h" }, { sec: 604800, label: isRu ? "7 дн" : "7d" }];
  return "<div style=\"margin:4px 0 8px;padding-top:6px;border-top:1px solid var(--line)\">" + rows + add + "<div style=\"display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.04)\"><div style=\"display:inline-flex;align-items:center;gap:9px\">" + miniOpt(dp.anonymous, isRu ? "Анонимный" : "Anonymous", "data-poll-anon=\"1\"") + miniOpt(!dp.anonymous, isRu ? "Публичный" : "Public", "data-poll-anon=\"0\"") + "</div><div style=\"display:inline-flex;align-items:center;gap:8px\">" + durs.map(d => miniOpt(Number(dp.durationSec || 0) === d.sec, d.label, "data-poll-dur=\"" + d.sec + "\"")).join("") + "</div></div></div>";
}

export function getStoredPollVotes() { try { return JSON.parse(localStorage.getItem("phx_my_poll_votes") || "{}"); } catch { return {}; } }
export function saveStoredPollVotes(map) { try { localStorage.setItem("phx_my_poll_votes", JSON.stringify(map || {})); } catch {} }
function getDevicePollSalt() {
  try {
    let s = localStorage.getItem("phx_poll_salt");
    if (!s) { const b = new Uint8Array(32); crypto.getRandomValues(b); s = Array.from(b).map(x => x.toString(16).padStart(2, "0")).join(""); localStorage.setItem("phx_poll_salt", s); }
    return s;
  } catch { return "ephemeral_salt"; }
}
export async function computePollCommitment(poll) {
  const norm = JSON.stringify({ o: (poll.options || []).map(String), a: Boolean(poll.anonymous), e: Number(poll.endsAt || 0) });
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("phx_poll_v1:" + norm));
  return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
export function isVoterHiddenInPoll(state, post) {
  const priv = state.priv || {};
  if (priv.hideGlobal) return true;
  if (priv.hideBelowTrust2) {
    const authorTag = String(post?.tag || "");
    const myTag = String(state.identity?.tag || "");
    const iFollow = Array.isArray(state.following) && state.following.some(x => (typeof x === "string" ? x : x?.tag) === authorTag);
    if (authorTag && authorTag !== myTag && !iFollow) return true;
  }
  return false;
}
export async function buildPollPayload(state, baseId) {
  if (!state.composePoll) return null;
  const dp = ensurePollDraft(state);
  const vals = Array.from(document.querySelectorAll("[data-poll-opt]")).map(el => el.value);
  const opts = (vals.length ? vals : dp.options).map(s => String(s || "").trim()).filter(Boolean).slice(0, 5);
  if (opts.length < 2) return null;
  const dur = Number(dp.durationSec || 0), endsAt = dur > 0 ? (baseId + dur * 1000) : 0;
  const payload = { options: opts, anonymous: Boolean(dp.anonymous), durationSec: dur, endsAt, votes: [] };
  payload.commitment = await computePollCommitment(payload);
  return payload;
}
export async function computePollNullifier(state, pollId, commitment) {
  const sec = JSON.stringify(state.identity?.signPrivJwk || state.identity?.tag || "anon") + ":" + getDevicePollSalt();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sec + ":poll:" + pollId + ":" + (commitment || "")));
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
}
export function ingestPollVote(state, pkt) {
  if (!pkt || pkt.type !== "poll_vote" || !pkt.postId || typeof pkt.optIdx !== "number" || !pkt.nullifier) return false;
  let changed = false;
  (state.posts || []).forEach(p => {
    if ((p.id === pkt.postId || p.repostOf === pkt.postId) && p.poll && Array.isArray(p.poll.options)) {
      if (p.poll.endsAt > 0 && Number(pkt.ts || Date.now()) > p.poll.endsAt) return;
      if (pkt.optIdx < 0 || pkt.optIdx >= p.poll.options.length) return;
      if (p.poll.commitment && pkt.commitment && p.poll.commitment !== pkt.commitment) return;
      p.poll.votes = Array.isArray(p.poll.votes) ? p.poll.votes : [];
      if (!p.poll.votes.some(v => v.nullifier === pkt.nullifier)) {
        const hideIdentity = Boolean(p.poll.anonymous || pkt.hiddenVoter);
        p.poll.votes.push({ nullifier: pkt.nullifier, optIdx: pkt.optIdx, hiddenVoter: Boolean(pkt.hiddenVoter), tag: hideIdentity ? "" : String(pkt.fromTag || ""), name: hideIdentity ? "" : String(pkt.fromName || ""), ts: Number(pkt.ts || Date.now()) });
        changed = true;
      }
    }
  });
  return changed;
}

function fmtLeft(ms, isRu) {
  if (ms <= 0) return isRu ? "Завершён" : "Ended";
  const hrs = Math.floor(ms / 3600000), mins = Math.max(1, Math.floor((ms % 3600000) / 60000));
  if (hrs >= 24) return isRu ? `~${Math.ceil(hrs / 24)} дн.` : `~${Math.ceil(hrs / 24)}d`;
  return hrs > 0 ? (isRu ? `${hrs} ч ${mins} м` : `${hrs}h ${mins}m`) : (isRu ? `${mins} мин` : `${mins}m`);
}

export function renderPostPollHTML(p, state) {
  if (!p?.poll || !Array.isArray(p.poll.options) || p.poll.options.length < 2) return "";
  const isRu = state.lang === "ru", poll = p.poll, votes = Array.isArray(poll.votes) ? poll.votes : [], total = votes.length;
  const endsAt = Number(poll.endsAt || 0), isEnded = endsAt > 0 && Date.now() >= endsAt;
  if (!state.myPollVotes) state.myPollVotes = getStoredPollVotes();
  const myChoice = state.myPollVotes[p.id], hasVoted = typeof myChoice === "number";
  const showRes = isEnded || (endsAt === 0 && hasVoted);
  const counts = poll.options.map((_, i) => votes.filter(v => v.optIdx === i).length);
  const rows = poll.options.map((opt, idx) => {
    const cnt = counts[idx], pct = total > 0 ? Math.round((cnt / total) * 100) : 0, ch = myChoice === idx;
    if (!showRes) {
      const dot = ch ? "#7CC0FF" : "#56A8F5", tag = (hasVoted && ch) ? "<span style=\"font-size:11px;color:#7CC0FF\">" + (isRu ? "Выбрано" : "Voted") + "</span>" : "";
      return "<button type=\"button\" class=\"poll-vote-btn\" data-vote-post=\"" + p.id + "\" data-vote-opt=\"" + idx + "\" " + (hasVoted ? "disabled" : "") + " style=\"width:100%;text-align:left;padding:6px 4px;margin-bottom:4px;border:none;background:transparent;color:" + (ch ? "#7CC0FF" : "var(--text)") + ";font-size:13.5px;cursor:" + (hasVoted ? "default" : "pointer") + ";display:flex;align-items:center;justify-content:space-between;gap:8px;transition:color .15s\"><span style=\"display:inline-flex;align-items:center;gap:10px\"><span style=\"width:7px;height:7px;border-radius:50%;background:" + dot + ";box-shadow:0 0 7px rgba(86,168,245,0.5);flex-shrink:0\"></span><span>" + escHtml(opt) + "</span></span>" + tag + "</button>";
    }
    const dot = ch ? "#7CC0FF" : "rgba(86,168,245,0.42)", txtClr = ch ? "#7CC0FF" : "var(--text)", pctClr = ch ? "#7CC0FF" : "var(--text-2)";
    const optVotes = votes.filter(v => v.optIdx === idx); const hidCnt = optVotes.filter(v => v.hiddenVoter && !v.tag).length; const visList = optVotes.filter(v => v.tag).slice(0, 4).map(v => escHtml(v.name || "") + " " + escHtml(v.tag)); if (hidCnt > 0) visList.push(isRu ? ("+ " + hidCnt + " скрытый") : ("+ " + hidCnt + " hidden")); const vtr = !poll.anonymous ? visList.join(", ") : "";
    const vRow = vtr ? "<div style=\"position:relative;margin-top:3px;padding-left:26px;font-size:10.5px;color:var(--text-3)\">" + vtr + "</div>" : "";
    return "<div style=\"position:relative;padding:6px 6px 6px 11px;margin-bottom:5px\"><div style=\"position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13.5px\"><span style=\"display:inline-flex;align-items:center;gap:10px;font-weight:" + (ch ? "600" : "400") + ";color:" + txtClr + "\"><span style=\"width:7px;height:7px;border-radius:50%;background:" + dot + ";box-shadow:" + (ch ? "0 0 8px rgba(86,168,245,0.75)" : "none") + ";flex-shrink:0\"></span><span>" + escHtml(opt) + "</span></span><span style=\"font-size:12px;font-weight:600;color:" + pctClr + ";white-space:nowrap\">" + pct + "% <span style=\"font-weight:400;color:var(--text-3)\">(" + cnt + ")</span></span></div>" + vRow + "</div>";
  }).join("");
  const tLbl = poll.anonymous ? (isRu ? "Анонимный" : "Anonymous") : (isRu ? "Публичный" : "Public");
  const dLbl = endsAt === 0 ? (isRu ? "Бессрочный" : "Unlimited") : fmtLeft(endsAt - Date.now(), isRu);
  const hLbl = (endsAt > 0 && !isEnded && hasVoted) ? (isRu ? " · итоги после завершения" : " · results after end") : "";
  return "<div style=\"margin:8px 0 10px\">" + rows + "<div style=\"display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--text-3);padding:4px 2px 0\"><span>" + tLbl + " · " + dLbl + hLbl + "</span><span>" + (isRu ? "Голосов:" : "Votes:") + " " + total + "</span></div></div>";
}

export function renderPollComposerBarHTML(state, t, ICONS) {
  const pollHtml = renderPollComposerHTML(state);
  const shredder = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 7V3h12v4\"/><rect x=\"3\" y=\"7\" width=\"18\" height=\"7\" rx=\"2\"/><path d=\"M7 14v6\"/><path d=\"M10.5 14v5\"/><path d=\"M14 14v6\"/><path d=\"M17.5 14v4\"/></svg>";
  const media = "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"3\"/><circle cx=\"8.5\" cy=\"8.5\" r=\"1.5\"/><polyline points=\"21 15 16 10 5 21\"/></svg>";
  const artBox = state.composePoll ? "" : "<label class=\"round-opt\"><input type=\"checkbox\" id=\"optArt\" " + (state.isArticle ? "checked" : "") + "/><span class=\"ios-check\">" + ICONS.check + "</span><span>" + t.article + "</span></label>";
  const mirBox = "<label class=\"round-opt\"><input type=\"checkbox\" id=\"optMirage\" " + (state.composeMirage ? "checked" : "") + "/><span class=\"ios-check\">" + ICONS.check + "</span><span>" + (state.lang === "ru" ? "Мираж [PoW x11]" : "Mirage [PoW x11]") + "</span></label>";
  const pollBox = "<label class=\"round-opt\"><input type=\"checkbox\" id=\"optPoll\" " + (state.composePoll ? "checked" : "") + "/><span class=\"ios-check\">" + ICONS.check + "</span><span>" + (state.lang === "ru" ? "Опрос" : "Poll") + "</span></label>";
  const nEn = state.nostrBridgeEnabled && !state.composeMirage;
  const nBox = "<label class=\"round-opt\" style=\"opacity:" + (nEn ? "1" : "0.48") + "\"><input type=\"checkbox\" id=\"optNostr\" " + (nEn && state.composeNostr !== false ? "checked" : "") + " " + (nEn ? "" : "disabled") + "/><span class=\"ios-check\">" + ICONS.check + "</span><span>" + (state.lang === "ru" ? "В Nostr" : "To Nostr") + "</span></label>";
  const metaClr = state.stripMeta ? "#FF8A5B" : "var(--text-3)";
  const metaGlw = state.stripMeta ? "drop-shadow(0 0 6px rgba(255,138,91,0.65))" : "none";
  const metaIcon = "<label title=\"" + escHtml(t.stripMeta) + "\" style=\"display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;cursor:pointer;color:" + metaClr + ";filter:" + metaGlw + ";transition:all .16s\"><input type=\"checkbox\" id=\"optMeta\" " + (state.stripMeta ? "checked" : "") + " style=\"display:none\"/>" + shredder + "</label>";
  const medIcon = "<button type=\"button\" id=\"pickPostMedia\" title=\"" + escHtml(t.nav.media) + "\" style=\"display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:none;background:transparent;cursor:pointer;color:var(--text-2);padding:0\">" + media + "</button>";
  return pollHtml + "<div class=\"comp-foot\" style=\"align-items:center;padding-top:6px;gap:10px\"><div class=\"comp-opts\" style=\"display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px\">" + artBox + pollBox + mirBox + nBox + "</div><div style=\"display:flex;align-items:center;gap:6px;margin-left:auto\">" + metaIcon + medIcon;
}
export function bindPollEvents(state, renderApp, syncDraft) {
  const optPoll = document.getElementById("optPoll");
  if (optPoll) optPoll.onchange = (e) => { syncDraft(); state.composePoll = e.target.checked; if (state.composePoll) ensurePollDraft(state); renderApp(); };
  document.querySelectorAll("[data-poll-opt]").forEach(el => {
    const wrap = el.parentElement, dot = wrap ? wrap.previousElementSibling : null, beam = wrap ? wrap.querySelector(".poll-beam") : null;
    const calcW = (v, active) => { const len = v.trim().length; if (len > 0) return Math.max(64, v.length * 8 + 14) + "px"; return active ? "64px" : "0px"; };
    if (wrap) {
      wrap.onclick = (ev) => { if (ev.target !== el) el.focus(); };
      wrap.onmouseenter = () => { if (document.activeElement !== el) { if (beam) beam.style.width = calcW(el.value, true); if (dot) { dot.style.background = "#7CC0FF"; dot.style.boxShadow = "0 0 10px rgba(86,168,245,0.75)"; } } };
      wrap.onmouseleave = () => { if (document.activeElement !== el) { const f = el.value.trim().length > 0; if (beam) beam.style.width = calcW(el.value, false); if (dot) { dot.style.background = f ? "#7CC0FF" : "#56A8F5"; dot.style.boxShadow = f ? "0 0 10px rgba(86,168,245,0.75)" : "0 0 6px rgba(86,168,245,0.42)"; } } };
    }
    el.oninput = () => { const dp = ensurePollDraft(state); dp.options[Number(el.dataset.pollOpt)] = el.value; if (beam) beam.style.width = calcW(el.value, true); };
    el.onfocus = () => { if (beam) beam.style.width = calcW(el.value, true); if (dot) { dot.style.background = "#7CC0FF"; dot.style.transform = "scale(1.25)"; dot.style.boxShadow = "0 0 12px rgba(86,168,245,0.95)"; } };
    el.onblur = () => { const f = el.value.trim().length > 0; if (beam) beam.style.width = calcW(el.value, false); if (dot) { dot.style.transform = "scale(1)"; dot.style.background = f ? "#7CC0FF" : "#56A8F5"; dot.style.boxShadow = f ? "0 0 10px rgba(86,168,245,0.75)" : "0 0 6px rgba(86,168,245,0.42)"; } };
  });
  const addOpt = document.getElementById("pollAddOptBtn");
  if (addOpt) addOpt.onclick = () => { syncDraft(); const dp = ensurePollDraft(state); if (dp.options.length < 5) { dp.options.push(""); renderApp(); } };
  document.querySelectorAll("[data-poll-del]").forEach(el => { el.onclick = () => { syncDraft(); const dp = ensurePollDraft(state); if (dp.options.length > 2) { dp.options.splice(Number(el.dataset.pollDel), 1); renderApp(); } }; });
  document.querySelectorAll("[data-poll-anon]").forEach(el => { el.onchange = () => { syncDraft(); const dp = ensurePollDraft(state); dp.anonymous = el.dataset.pollAnon === "1"; renderApp(); }; });
  document.querySelectorAll("[data-poll-dur]").forEach(el => { el.onchange = () => { syncDraft(); const dp = ensurePollDraft(state); dp.durationSec = Number(el.dataset.pollDur || 0); renderApp(); }; });
  document.querySelectorAll("[data-vote-post]").forEach(btn => {
    btn.onmouseenter = () => { if (!btn.disabled) btn.style.color = "#7CC0FF"; };
    btn.onmouseleave = () => { if (!btn.disabled) btn.style.color = "var(--text)"; };
    btn.onclick = async () => {
      const postId = btn.dataset.votePost, optIdx = Number(btn.dataset.voteOpt);
      state.myPollVotes = Object.assign(getStoredPollVotes(), state.myPollVotes || {});
      if (typeof state.myPollVotes[postId] === "number") return;
      const post = (state.posts || []).find(x => x.id === postId || x.repostOf === postId);
      if (!post?.poll) return;
      if (post.poll.endsAt > 0 && Date.now() >= post.poll.endsAt) return;
      const hideMe = Boolean(post.poll.anonymous || isVoterHiddenInPoll(state, post));
      const nullifier = await computePollNullifier(state, post.id, post.poll.commitment);
      const pkt = { id: "pv_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), type: "poll_vote", postId: post.id, optIdx, nullifier, commitment: post.poll.commitment || "", hiddenVoter: !post.poll.anonymous && hideMe, fromTag: hideMe ? "" : (state.identity?.tag || ""), fromName: hideMe ? "" : (state.identity?.nickname || ""), ts: Date.now() };
      state.myPollVotes[post.id] = optIdx; state.myPollVotes[postId] = optIdx;
      saveStoredPollVotes(state.myPollVotes);
      ingestPollVote(state, pkt);
      if (window.__phxRelayBridge) window.__phxRelayBridge.sendPacket(pkt);
      renderApp();
    };
  });
}
