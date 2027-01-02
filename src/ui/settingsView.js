import { deriveNostrFromWords } from "../core/crypto.js?v=3830";
import { verifyReleaseBundle } from "../core/releaseVerify.js";
import { getTransitCacheStats, clearTransitCache } from "../core/p2pMediaStore.js";
import { normalizeAnchorUrl, buildProofArtifact, initDomainWaveState, recordCircuitAttemptFail, getCircuitRemainingMin } from "../core/anchorVerify.js?v=100";
import { encryptWithPin, decryptWithPin } from "../core/crypto.js";
import { escHtml } from '../core/sanitize.js';
import { LANGS, getT } from '../core/i18n.js?v=1220';

export function ensureDefaults(state) {
  if (!state.lang) state.lang = 'en';
  if (!state.theme) state.theme = 'dark';
  if (!state.priv) state.priv = { encFollowing: true, hideInFollowers: true, hideBelowTrust2: false, hideGlobal: false };
  if (!state.dmPolicy) state.dmPolicy = 'following';
  if (!state.sec) state.sec = { clickToLoadMedia: true, stripMetaAlways: true, autoLockMin: 15, p2pCircle1Only: true }; if (state.sec.p2pCircle1Only === undefined) state.sec.p2pCircle1Only = true;
  const lm = LANGS.find(l => l[0] === state.lang) || LANGS[0];
  document.documentElement.lang = lm[0];
  document.documentElement.dir = lm[2];
  document.documentElement.dataset.theme = state.theme;
  return { lm, tr: getT(state.lang) };
}

export function renderSettingsHTML(state, id, ICONS) {
  const { lm, tr } = ensureDefaults(state);
  return `<div class="card">
    <div style="font-weight:600;font-size:15px;margin-bottom:12px">${tr.nav.settings}</div>
    <div class="stat-row" style="align-items:center"><span>${tr.langLabel}</span><button class="pill-btn" id="openLangModal">${lm[1]}</button></div>
    <div class="stat-row" style="align-items:center"><span>${tr.themeLabel} • ${state.theme === 'light' ? tr.light : tr.dark}</span><button class="theme-switch" id="themeSwitch" type="button"><span class="theme-knob"></span></button></div>
    <div style="margin:12px 0;padding:12px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)">
      <div style="font-size:13px;font-weight:600;margin-bottom:8px">${tr.secVis}</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <label class="round-opt"><input type="checkbox" data-priv="encFollowing" ${state.priv.encFollowing?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optEnc}</span></label>
        <label class="round-opt"><input type="checkbox" data-priv="hideInFollowers" ${state.priv.hideInFollowers?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optHideFol}</span></label>
        <label class="round-opt"><input type="checkbox" data-priv="hideBelowTrust2" ${state.priv.hideBelowTrust2?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optHideT2}</span></label>
        <label class="round-opt"><input type="checkbox" data-priv="hideGlobal" ${state.priv.hideGlobal?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optHideGlob}</span></label>
      </div>
    </div>
    <div style="margin:12px 0;padding-bottom:12px;border-bottom:1px solid var(--line)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:13px;font-weight:600">${state.lang === "ru" ? "Верификация внешних площадок" : "External Platform Verification"}</span>
        <span style="font-size:11px;color:var(--text-3)">${(state.verifiedAnchors || []).length} / 7</span>
      </div>
      <div style="font-size:11.5px;line-height:1.45;color:var(--heart);background:rgba(234,56,0,0.08);border:1px solid rgba(234,56,0,0.28);border-radius:8px;padding:7px 9px;margin-bottom:8px">
        ${state.lang === "ru" ? "Внимание: привязка сайта или канала публично и необратимо связывает ваш #ТЕГ с владельцем ресурса. Для анонимности используйте отдельный профиль или режим «Мираж»." : "Warning: linking a website or channel publicly and irreversibly associates your #TAG with that resource owner. Use a separate profile or Mirage mode for anonymity."}
      </div>
      ${(state.verifiedAnchors || []).map((a, idx) => {
        const remMin = getCircuitRemainingMin(a.circuit);
        const remTxt = remMin > 0 ? '<div style="font-size:11px;color:var(--amber);margin-top:3px">' + (state.lang === "ru" ? 'Следующий запрос возможен через ' + remMin + ' мин' : 'Next request available in ' + remMin + ' min') + '</div>' : '';
        const copyBtn = a.proof ? '<span data-copy-anchor="' + idx + '" class="status-edit-link" style="font-size:11px;color:var(--amber)">' + (state.lang === "ru" ? 'Метка' : 'Proof') + '</span>' : '';
        return '<div style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.04)"><div class="stat-row" style="align-items:center;padding:0;font-size:12px"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>' + escHtml(a.label) + '</strong>: <span style="color:var(--text-2)">' + escHtml(a.url) + '</span></span><div style="display:flex;align-items:center;gap:10px;flex-shrink:0">' + copyBtn + '<span data-del-anchor="' + idx + '" class="status-edit-link" style="font-size:11px;color:var(--heart)">' + (state.lang === "ru" ? 'Отозвать' : 'Revoke') + '</span></div></div>' + remTxt + '</div>';
      }).join("")}
      ${(() => {
        const isRu = state.lang === "ru";
        const allTypes = [["domain", isRu ? "Свой домен" : "Custom domain"],["telegram","Telegram"],["youtube","YouTube"],["x","X"],["tiktok","TikTok"],["github","GitHub"],["substack","Substack"]];
        const used = new Set((state.verifiedAnchors || []).map(x => x.type));
        const avail = allTypes.filter(([k]) => !used.has(k));
        if (!avail.length) return "";
        const curType = avail.some(([k]) => k === state.anchorDraftType) ? state.anchorDraftType : avail[0][0];
        const curLabel = (avail.find(([k]) => k === curType) || avail[0])[1];
        const curFreq = state.anchorSocialFreq ?? 0;
        const freqOpts = [[0, isRu ? "Выкл" : "Off"], [30, isRu ? "30 дн" : "30d"], [60, isRu ? "60 дн" : "60d"], [90, isRu ? "90 дн" : "90d"]];
        const globalRem = getCircuitRemainingMin(state.anchorGlobalCircuit);
        const menuHtml = state.anchorDropOpen ? '<div style="position:absolute;top:38px;left:0;right:0;z-index:50;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:4px;box-shadow:0 10px 26px rgba(0,0,0,0.45);display:flex;flex-direction:column;gap:2px">' + avail.map(([k, l]) => '<button type="button" data-pick-atype="' + k + '" style="background:' + (k === curType ? 'rgba(234,88,12,0.14)' : 'transparent') + ';color:' + (k === curType ? 'var(--amber)' : 'var(--text)') + ';border:none;border-radius:6px;padding:6px 8px;font-size:12px;text-align:left;cursor:pointer;font-weight:' + (k === curType ? '600' : '400') + '">' + escHtml(l) + '</button>').join("") + '</div>' : '';
        const proofHtml = state.anchorPreviewProof ? '<div style="margin-top:8px;padding:7px 9px;border-radius:8px;background:var(--surface-2);border:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px"><code style="font-size:11.5px;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escHtml(state.anchorPreviewProof) + '</code><span id="copyAnchorProofBtn" class="status-edit-link" style="font-size:11.5px;font-weight:600;color:var(--amber);flex-shrink:0">' + (isRu ? 'Копировать' : 'Copy') + '</span></div>' : '';
        const hasAny = (state.verifiedAnchors || []).length > 0;
        const effFreq = hasAny ? curFreq : 0;
        const freqHtml = '<div class="stat-row" style="align-items:center;margin-top:8px;padding:0"><span style="font-size:12px;color:var(--text-2)">' + (isRu ? 'Автопроверка метки' : 'Auto-recheck tag') + '</span><div style="display:flex;gap:4px">' + freqOpts.map(([dVal, dLbl]) => { const dis = !hasAny && dVal !== 0; return '<button type="button" class="pill-btn ' + (effFreq === dVal ? 'active' : '') + '"' + (dis ? ' disabled style="opacity:0.4;cursor:not-allowed"' : ' data-afreq="' + dVal + '"') + '>' + dLbl + '</button>'; }).join("") + '</div></div>';
        const remHtml = globalRem > 0 ? '<div style="font-size:11.5px;color:var(--amber);margin-top:6px">' + (isRu ? 'Следующий запрос возможен через ' + globalRem + ' мин' : 'Next request available in ' + globalRem + ' min') + '</div>' : '';
        return '<div style="display:flex;gap:6px;margin-top:8px;align-items:stretch"><div style="position:relative;width:38%;flex-shrink:0"><button type="button" id="anchorDropBtn" class="modal-input-clean" style="margin:0;width:100%;height:34px;font-size:12px;padding:0 10px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;text-align:left"><span>' + escHtml(curLabel) + '</span><span style="font-size:10px;color:var(--text-3);transition:transform .18s ease;transform:' + (state.anchorDropOpen ? 'rotate(180deg)' : 'rotate(0deg)') + '">▾</span></button>' + menuHtml + '</div><input class="modal-input-clean" id="anchorUrlIn" value="' + escHtml(state.anchorDraftUrl || "") + '" placeholder="' + (curType === "domain" ? "example.com" : (isRu ? "Ссылка на канал или профиль..." : "Channel or profile URL...")) + '" style="margin:0;height:34px;font-size:12px;flex:1"/></div>' + proofHtml + freqHtml + remHtml + '<div style="display:flex;justify-content:flex-end;margin-top:8px"><button type="button" class="pill-btn" id="addAnchorBtn">' + (isRu ? "Подтвердить площадку" : "Verify platform") + '</button></div>';
      })()}
    </div>
    <div style="margin:12px 0;padding-bottom:12px;border-bottom:1px solid var(--line)">
      <div style="font-size:13px;font-weight:600;margin-bottom:8px">${tr.secDm}</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <label class="round-opt"><input type="checkbox" data-dm="all" ${state.dmPolicy==='all'?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optDmAll}</span></label>
        <label class="round-opt"><input type="checkbox" data-dm="following" ${state.dmPolicy==='following'?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optDmFol}</span></label>
        <label class="round-opt"><input type="checkbox" data-dm="trust2" ${state.dmPolicy==='trust2'?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optDmT2}</span></label>
      </div>
    </div>
    <div style="margin:12px 0;padding-bottom:12px;border-bottom:1px solid var(--line)">
      <div style="font-size:13px;font-weight:600;margin-bottom:8px">${tr.secTrack}</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <label class="round-opt"><input type="checkbox" id="secMediaClick" ${state.sec.clickToLoadMedia?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optMediaClick}</span></label>
        <label class="round-opt"><input type="checkbox" id="secStripMeta" ${state.sec.stripMetaAlways?'checked':''}/><span class="ios-check">${ICONS.check}</span><span style="font-size:13px">${tr.optStripAll}</span></label>
      </div>
    </div>
    <div style="margin:12px 0;padding-bottom:12px;border-bottom:1px solid var(--line)">
      <div style="font-size:13px;font-weight:600;margin-bottom:8px">${tr.secWal}</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <input class="modal-input-clean" id="wXMR" placeholder="Monero [XMR] 4..." value="${escHtml(state.wallets?.XMR || "")}" style="margin:0;height:34px;font-size:12px"/>
        <input class="modal-input-clean" id="wDASH" placeholder="Dash [DASH] X..." value="${escHtml(state.wallets?.DASH || "")}" style="margin:0;height:34px;font-size:12px"/>
        <input class="modal-input-clean" id="wZEC" placeholder="Zcash [ZEC] u1... / zs1..." value="${escHtml(state.wallets?.ZEC || "")}" style="margin:0;height:34px;font-size:12px"/>
      </div>
      <div style="display:flex;justify-content:flex-end;margin-top:8px">
        ${state.walletLockUntil && state.walletLockUntil > Date.now() ? `<span style="font-size:11.5px;color:var(--amber);margin-right:auto">${state.lang === "ru" ? `Таймлок 12 ч: активация через ${Math.max(1, Math.ceil((state.walletLockUntil - Date.now()) / 3600000))} ч.` : `12h timelock: active in ${Math.max(1, Math.ceil((state.walletLockUntil - Date.now()) / 3600000))}h.`}</span>` : ""}<button type="button" class="pill-btn" id="saveWallets">${tr.saveWal}</button>
      </div>
    </div>
    <div style="margin:12px 0;padding-bottom:12px;border-bottom:1px solid var(--line)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
        <span style="font-size:13px;font-weight:600">${state.lang === "ru" ? "Режим «Мираж»" : "Mirage Mode"}</span>
        <span style="font-size:11.5px;color:var(--text-3)">${state.lang === "ru" ? `Доступно: ${(state.mirageSubaddresses || []).length}` : `Available: ${(state.mirageSubaddresses || []).length}`}</span>
      </div>
      <div class="stat-row" style="align-items:center;margin-bottom:8px">
        <span style="font-size:12.5px;color:var(--text-2)">${state.lang === "ru" ? "TTL ключей" : "Key TTL"}</span>
        <div style="display:flex;gap:4px">
          ${[["0", state.lang === "ru" ? "Сразу" : "Instant"], ["24h", "24h"], ["7d", "7d"], ["30d", "30d"]].map(([v, lbl]) => `<button type="button" class="pill-btn ${(state.mirageKeyTtl || "7d") === v ? "active" : ""}" data-mttl="${v}">${lbl}</button>`).join("")}
        </div>
      </div>
      <textarea class="modal-input-clean" id="miragePoolIn" rows="2" placeholder="${state.lang === "ru" ? "Субадреса Monero на 8... [95 символов, с новой строки]" : "Monero 8... subaddresses [95 chars, one per line]"}" style="min-height:52px;font-size:12px;margin:0 0 8px;resize:none"></textarea>
      <div id="miragePoolMsg" style="display:none;font-size:11.5px;color:var(--heart);margin-bottom:6px"></div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        ${(() => { const hasPool = (state.mirageSubaddresses || []).length > 0; return `<button type="button" class="pill-btn" id="burnMirageSubs" ${hasPool ? "" : "disabled"} style="${hasPool ? "border-color:var(--heart);color:var(--heart)" : "opacity:0.45;cursor:not-allowed"}">${state.lang === "ru" ? "Сжечь пул" : "Burn pool"}</button>`; })()}
        <button type="button" class="pill-btn" id="addMirageSubs">${state.lang === "ru" ? "Добавить" : "Add"}</button>
      </div>
    </div>
            <div style="margin:12px 0;padding-bottom:12px;border-bottom:1px solid var(--line)">${(() => {
  const ru = state.lang === "ru", on = Boolean(state.nostrBridgeEnabled);
  const tr = (Array.isArray(state.nostrActiveTriple) && state.nostrActiveTriple.length === 3) ? state.nostrActiveTriple : [];
  const sm = state.nostrStatus || {}, oc = tr.filter(u => sm[u] === "open").length, ps = state.nostrPoolSize || 13;
  const fd = Array.isArray(state.nostrFeed) ? state.nostrFeed.slice(0, 6) : [];
  const swBg = on ? "linear-gradient(135deg,#FF511A 0%,#EA3800 100%)" : "rgba(255,255,255,0.08)";
  const swBd = on ? "rgba(255,107,61,0.55)" : "rgba(255,255,255,0.14)";
  const hasKey = Boolean(window.__phxNostrPrivHex); const npubBox = (state.identity?.nostrNpub && hasKey) ? `<div style="padding:6px 9px;border-radius:8px;background:var(--surface-2);border:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px"><code style="font-size:11px;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(state.identity.nostrNpub)}</code><span id="copyNostrNpubBtn" class="status-edit-link" style="font-size:11px;font-weight:600;color:var(--amber);flex-shrink:0">${ru ? "Копировать" : "Copy"}</span></div>` : `<div style="display:flex;gap:6px;margin-bottom:8px"><input class="modal-input-clean" id="nostrSeedIn" type="password" placeholder="${ru ? "12 слов для генерации npub1..." : "12 words to derive npub1..."}" style="margin:0;height:32px;font-size:12px;flex:1"/><button type="button" class="pill-btn" id="deriveNostrBtn">${ru ? "Показать npub" : "Show npub"}</button></div>`;
  const rttM = state.nostrRtt || {}; const rows = tr.map(u => { const st = sm[u] || "idle", ms = rttM[u], col = st === "open" ? "#22c55e" : "var(--amber)", lbl = st === "open" ? (ms ? `open • ${ms}ms` : "open") : st; return `<div style="display:flex;align-items:center;justify-content:space-between;color:var(--text-2)"><span>${escHtml(u)}</span><span style="color:${col};font-weight:600">${lbl}</span></div>`; }).join("");
  const feedHtml = fd.length ? `<div style="max-height:170px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;padding-top:4px;border-top:1px solid var(--line)">` + fd.map(it => `<div style="padding:6px 8px;border-radius:6px;background:var(--bg);border:1px solid var(--line);font-size:11.5px"><div style="display:flex;justify-content:space-between;color:var(--text-3);font-size:10px;margin-bottom:2px"><span>${escHtml(String(it.pubkey || "").slice(0, 12))}...</span><span>${escHtml(String(it.relay || "").replace("wss://", ""))}</span></div><div style="color:var(--text);word-break:break-word">${escHtml(String(it.content || "").slice(0, 180))}</div></div>`).join("") + `</div>` : `<div style="font-size:11px;color:var(--text-3)">${ru ? "Ожидание событий kind: 1 из выбранных 3 релеев..." : "Awaiting kind: 1 events from active 3 relays..."}</div>`;
  const activePanel = on ? `<div style="padding:8px 10px;border-radius:8px;background:var(--surface-2);border:1px solid var(--line);margin-bottom:8px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px"><span style="font-size:11.5px;font-weight:600;color:var(--text-2)">${ru ? "Текущая связка [3 из " + ps + "]" : "Active triple [3 of " + ps + "]"}</span><div style="display:flex;align-items:center;gap:8px"><div style="display:flex;align-items:center;gap:8px"><span style="font-size:10.5px;color:var(--text-3)">${ru ? "Скоростная волна • RTT" : "Speed-Wave • Live RTT"}</span><button type="button" class="pill-btn" id="syncNostrProfBtn" style="height:22px;padding:0 8px;font-size:10.5px">${ru ? "Визитка [kind: 0]" : "Sync Card [kind: 0]"}</button></div></div></div><div style="display:flex;flex-direction:column;gap:3px;font-size:11px;font-family:monospace">${rows}</div></div><div style="display:flex;gap:6px;margin-bottom:8px"><input class="modal-input-clean" id="nostrNoteIn" placeholder="${ru ? "Тестовый пост в Nostr [kind: 1]..." : "Test note to Nostr [kind: 1]..."}" style="margin:0;height:32px;font-size:12px;flex:1"/><button type="button" class="pill-btn" id="sendNostrNoteBtn">${ru ? "Отправить" : "Publish"}</button></div><div id="nostrPubMsg" style="display:none;font-size:11px;color:var(--amber);margin-bottom:6px"></div>${feedHtml}` : "";
  return `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><div><div style="font-size:13px;font-weight:600">Nostr Bridge [secp256k1 • ${ru ? "Тест" : "Test"}]</div><div style="font-size:11px;color:var(--text-3)">${on ? (ru ? "Активно: " + oc + "/3 из " + ps + " релеев" : "Active: " + oc + "/3 of " + ps + " relays") : (ru ? "Пул: " + ps + " релеев • Мост выключен" : "Pool: " + ps + " relays • Bridge OFF")}</div></div><div id="toggleNostrSwitch" role="switch" aria-checked="${on}" style="width:36px;height:20px;border-radius:999px;padding:2px;box-sizing:border-box;cursor:pointer;background:${swBg};border:1px solid ${swBd};position:relative;transition:all .2s ease"><div style="width:14px;height:14px;border-radius:50%;background:${on ? "#FFFFFF" : "rgba(255,255,255,0.68)"};position:absolute;top:2px;left:${on ? "18px" : "2px"};transition:all .2s ease"></div></div></div>${npubBox}${activePanel}`;
})()}</div>
    <div class="stat-row" style="align-items:center;margin-bottom:12px"><span>${state.guestMode ? (state.lang === "ru" ? "Гостевой режим [Live]" : "Guest Mode [Live]") : (state.lang === "ru" ? "Сессия ключа" : "Key Session")}</span><span id="logoutSessionBtn" class="status-edit-link" style="font-size:12px;color:var(--amber)">${state.guestMode ? (state.lang === "ru" ? "Создать / Войти по ключу" : "Create / Sign in with key") : (state.lang === "ru" ? "Выйти на этом устройстве" : "Log out on this device")}</span></div>
    ${(() => { const hp = Boolean(state.pinBox), on = hp && state.pinEnabled !== false, ru = state.lang === "ru"; return `<div class="stat-row" style="align-items:center;margin-bottom:12px"><div id="togglePinSwitch" role="switch" aria-checked="${on}" style="display:flex;align-items:center;gap:10px;user-select:none;${hp?"cursor:pointer":"opacity:0.42;cursor:not-allowed;pointer-events:none"}"><div style="width:36px;height:20px;border-radius:999px;padding:2px;box-sizing:border-box;background:${on?"linear-gradient(135deg,#FF511A 0%,#EA3800 100%)":"rgba(255,255,255,0.08)"};border:1px solid ${on?"rgba(255,107,61,0.55)":"rgba(255,255,255,0.14)"};box-shadow:${on?"0 0 12px rgba(234,56,0,0.34)":"inset 0 1px 2px rgba(0,0,0,0.35)"};position:relative;transition:all .22s cubic-bezier(.22,1,.36,1)"><div style="width:14px;height:14px;border-radius:50%;background:${on?"#FFFFFF":"rgba(255,255,255,0.68)"};box-shadow:0 1px 3px rgba(0,0,0,0.45);position:absolute;top:2px;left:${on?"18px":"2px"};transition:all .22s cubic-bezier(.22,1,.36,1)"></div></div><span>PIN</span></div><span id="setPinBtn" class="status-edit-link" style="font-size:12px;color:var(--amber)">${hp?(ru?"Изменить / Сбросить PIN":"Change / Reset PIN"):(ru?"Установить PIN":"Set PIN")}</span></div>`; })()}
    <div class="stat-row" style="align-items:center;margin-bottom:12px"><span>${state.lang === "ru" ? "PIN сжигания аккаунта" : "Account Burn PIN"}</span><span id="setBurnPinBtn" class="status-edit-link" style="font-size:12px;color:var(--heart)">${state.burnPinBox ? (state.lang === "ru" ? "Изменить / Сбросить" : "Change / Reset") : (state.lang === "ru" ? "Установить PIN сжигания" : "Set Burn PIN")}</span></div>
    <div class="stat-row" style="align-items:center;margin-bottom:12px"><span>${tr.autoLock}</span><div style="display:flex;gap:4px">${[0,5,15,30].map(m=>`<button class="pill-btn ${state.sec.autoLockMin===m?'active':''}" data-autolock="${m}">${m===0?tr.off:m+tr.min}</button>`).join('')}</div></div>
    <div class="stat-row" style="align-items:center;margin-bottom:12px"><span title="${state.lang === "ru" ? "Временные чужие чанки ленты (ваши публикации и Медиатека не затрагиваются)" : "Temporary network relay chunks (your posts and Media library stay intact)"}">${state.lang === "ru" ? "Транзитный кэш сети" : "Network transit cache"} <span id="transitCacheSize" style="font-size:12px;color:var(--text-3)">(0.0 МБ)</span></span><button type="button" class="pill-btn" id="clearTransitCacheBtn">${state.lang === "ru" ? "Очистить кэш" : "Clear cache"}</button></div>
    <div class="stat-row" style="align-items:center;margin-bottom:12px"><span>${state.lang === "ru" ? "Резервная копия [.phx]" : "Encrypted Backup [.phx]"}</span><div style="display:flex;gap:6px"><button type="button" class="pill-btn" id="exportPhxBtn">${state.lang === "ru" ? "Экспорт" : "Export"}</button><button type="button" class="pill-btn" id="importPhxBtn">${state.lang === "ru" ? "Импорт" : "Import"}</button><input type="file" id="importPhxFile" accept=".phx" style="display:none"/></div></div>
    <div class="stat-row" style="align-items:center;margin-bottom:8px"><span>${state.lang === "ru" ? "Автономный клиент [.html]" : "Standalone Client [.html]"}</span><div style="display:flex;gap:6px"><button type="button" class="pill-btn" id="verifyStandaloneBtn">${state.lang === "ru" ? "Проверить SHA-256" : "Verify SHA-256"}</button><button type="button" class="pill-btn" id="downloadStandaloneBtn">${state.lang === "ru" ? "Скачать" : "Download"}</button></div></div>
    <div id="standaloneVerifyOut" style="display:none;font-size:11px;color:var(--text-3);word-break:break-all;margin-bottom:10px;padding:6px 8px;background:var(--surface-2);border-radius:6px;border:1px solid var(--line)"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:10px;border-top:1px solid var(--line)">
      <span style="font-size:12px;color:var(--text-3)">${tr.burnHint}</span>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
        <button class="pill-btn" id="burnSessionBtn" style="border-color:var(--heart);color:var(--heart)">${tr.burn}</button>
        <button class="pill-btn" id="burnAccountBtn" style="border-color:var(--heart);color:var(--heart)">${state.lang === "ru" ? "Сжечь аккаунт" : "Burn account"}</button>
      </div>
    </div>
  </div>`;
}

export function bindSettingsEvents(state, renderApp) {
  const tN = document.getElementById("toggleNostrSwitch"); if (tN) tN.onclick = () => { state.nostrBridgeEnabled = !state.nostrBridgeEnabled; window.__phxNostrBridge?.connectTriple?.(); renderApp(); };
  const rN = document.getElementById("rotateNostrBtn"); if (rN) rN.onclick = () => { window.__phxNostrBridge?.rotateTriple?.(); };
  const spN = document.getElementById("syncNostrProfBtn"); if (spN) spN.onclick = async () => { const msg = document.getElementById("nostrPubMsg"); spN.disabled = true; try { const r = await window.__phxNostrBridge.publishProfile(); if (msg) { msg.style.display = "block"; msg.textContent = (state.lang === "ru" ? "Визитка профиля [kind: 0] отправлена в " : "Profile card [kind: 0] synced to ") + r.sent + "/3 relays"; } } catch (e) { if (msg) { msg.style.display = "block"; msg.textContent = state.lang === "ru" ? "Сначала введите 12 слов выше" : "Enter 12 words above first"; } } spN.disabled = false; };
  const sN = document.getElementById("sendNostrNoteBtn"); if (sN) sN.onclick = async () => { const inp = document.getElementById("nostrNoteIn"), msg = document.getElementById("nostrPubMsg"), txt = (inp?.value || "").trim(); if (!txt) return; sN.disabled = true; try { const res = await window.__phxNostrBridge.publishNote(txt); if (inp) inp.value = ""; if (msg) { msg.style.display = "block"; msg.textContent = (state.lang === "ru" ? "Подписано Schnorr BIP-340 и отправлено в " : "Signed Schnorr BIP-340 & sent to ") + res.sent + "/3 relays"; } } catch (e) { if (msg) { msg.style.display = "block"; msg.textContent = state.lang === "ru" ? "Сначала введите 12 слов выше" : "Enter 12 words above first"; } } sN.disabled = false; };
  const cN = document.getElementById("copyNostrNpubBtn"); if (cN) cN.onclick = () => { if (state.identity?.nostrNpub) navigator.clipboard?.writeText(state.identity.nostrNpub); cN.textContent = state.lang === "ru" ? "Скопировано" : "Copied"; setTimeout(() => renderApp(), 700); };
  const dN = document.getElementById("deriveNostrBtn"); if (dN) dN.onclick = async () => { const w = (document.getElementById("nostrSeedIn")?.value || "").trim(); if (!w) return; const res = await deriveNostrFromWords(w); state.identity = state.identity || {}; state.identity.nostrNpub = res.npub; state.identity.nostrPubHex = res.pubHex; renderApp(); };
  const tcSize = document.getElementById("transitCacheSize");
  if (tcSize) getTransitCacheStats().then(s => { const el = document.getElementById("transitCacheSize"); if (el) el.textContent = `(${(s.bytes / 1048576).toFixed(1)} ${state.lang === "ru" ? "МБ" : "MB"})`; });
  const clrTc = document.getElementById("clearTransitCacheBtn");
  if (clrTc) clrTc.onclick = async () => { await clearTransitCache(); const el = document.getElementById("transitCacheSize"); if (el) el.textContent = `(0.0 ${state.lang === "ru" ? "МБ" : "MB"})`; };
  const openLang = document.getElementById('openLangModal');
  if (openLang) openLang.onclick = () => {
    const modal = document.getElementById('rewModal'), box = modal?.querySelector('.modal');
    if (!modal || !box) return;
    const drawLangs = (f = '') => {
      const q = f.trim().toLowerCase();
      const list = LANGS.filter(([c, n]) => !q || n.toLowerCase().includes(q) || c.includes(q));
      return `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><strong style="font-size:15px">Language [40]</strong><button class="pill-btn" id="closeLangModal">✕</button></div>
        <input class="field-input" id="langSearch" placeholder="Search..." value="${f}" style="margin-bottom:10px"/>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:280px;overflow-y:auto">
          ${list.map(([c, n]) => `<button class="pill-btn ${state.lang===c?'active':''}" data-pick-lang="${c}" style="justify-content:space-between;display:flex;align-items:center"><span>${n}</span><span style="font-size:10px;opacity:0.65">${c.toUpperCase()}</span></button>`).join('')}
        </div>`;
    };
    box.innerHTML = drawLangs(); modal.classList.add('open');
    const bindL = () => {
      const cl = document.getElementById('closeLangModal'); if (cl) cl.onclick = () => { modal.classList.remove('open'); renderApp(); };
      box.querySelectorAll('[data-pick-lang]').forEach(b => b.onclick = () => { state.lang = b.dataset.pickLang; modal.classList.remove('open'); renderApp(); });
      const inp = document.getElementById('langSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); inp.oninput = () => { box.innerHTML = drawLangs(inp.value); bindL(); }; }
    };
    bindL();
  };
  const tSw = document.getElementById('themeSwitch'); if (tSw) tSw.onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; renderApp(); };
  document.querySelectorAll('[data-priv]').forEach(cb => cb.onchange = () => {
    const k = cb.dataset.priv, v = cb.checked; state.priv[k] = v;
    if (k === 'hideGlobal' && v) { state.priv.encFollowing = true; state.priv.hideInFollowers = true; state.priv.hideBelowTrust2 = true; }
    else if (k !== 'hideGlobal' && !v) { state.priv.hideGlobal = false; }
    renderApp();
  });
  document.querySelectorAll('[data-dm]').forEach(cb => cb.onchange = () => { state.dmPolicy = cb.dataset.dm; renderApp(); });
  const sMedia = document.getElementById('secMediaClick'); if (sMedia) sMedia.onchange = (e) => { state.sec.clickToLoadMedia = e.target.checked; };
  const sMeta = document.getElementById('secStripMeta'); if (sMeta) sMeta.onchange = (e) => { state.sec.stripMetaAlways = e.target.checked; };
  const dropBtn = document.getElementById("anchorDropBtn");
  if (dropBtn) dropBtn.onclick = (e) => { e.stopPropagation(); state.anchorDropOpen = !state.anchorDropOpen; renderApp(); };
  document.querySelectorAll("[data-pick-atype]").forEach(b => b.onclick = async () => {
    state.anchorDraftType = b.dataset.pickAtype; state.anchorDropOpen = false;
    const clean = normalizeAnchorUrl(state.anchorDraftType, state.anchorDraftUrl || "");
    state.anchorPreviewProof = clean ? await buildProofArtifact(state.anchorDraftType, state.identity, clean) : "";
    renderApp();
  });
  document.querySelectorAll("[data-afreq]").forEach(b => b.onclick = () => { state.anchorSocialFreq = Number(b.dataset.afreq); renderApp(); });
  const urlIn = document.getElementById("anchorUrlIn");
  if (urlIn) urlIn.oninput = async () => {
    state.anchorDraftUrl = urlIn.value; const t = state.anchorDraftType || "domain";
    const clean = normalizeAnchorUrl(t, urlIn.value);
    state.anchorPreviewProof = clean ? await buildProofArtifact(t, state.identity, clean) : "";
    const codeEl = document.getElementById("copyAnchorProofBtn")?.previousElementSibling;
    if (codeEl && state.anchorPreviewProof) codeEl.textContent = state.anchorPreviewProof;
    else if (!codeEl && state.anchorPreviewProof) renderApp();
  };
  const cpProof = document.getElementById("copyAnchorProofBtn");
  if (cpProof) cpProof.onclick = () => {
    if (state.anchorPreviewProof) navigator.clipboard?.writeText(state.anchorPreviewProof);
    cpProof.textContent = state.lang === "ru" ? "Скопировано" : "Copied";
    setTimeout(() => renderApp(), 700);
  };
  document.querySelectorAll("[data-copy-anchor]").forEach(b => b.onclick = () => {
    const item = (state.verifiedAnchors || [])[Number(b.dataset.copyAnchor)];
    if (item?.proof) navigator.clipboard?.writeText(item.proof);
    b.textContent = state.lang === "ru" ? "Скопировано" : "Copied";
    setTimeout(() => renderApp(), 700);
  });
  const addAnc = document.getElementById("addAnchorBtn");
  if (addAnc) addAnc.onclick = async () => {
    if (getCircuitRemainingMin(state.anchorGlobalCircuit) > 0) { renderApp(); return; }
    const type = state.anchorDraftType || "domain", isRu = state.lang === "ru";
    const names = { domain: isRu ? "Свой домен" : "Custom domain", telegram: "Telegram", youtube: "YouTube", x: "X", tiktok: "TikTok", github: "GitHub", substack: "Substack" };
    const clean = normalizeAnchorUrl(type, state.anchorDraftUrl || document.getElementById("anchorUrlIn")?.value || "");
    if (!clean) { state.anchorGlobalCircuit = recordCircuitAttemptFail(state.anchorGlobalCircuit, type === "domain"); renderApp(); return; }
    const proof = await buildProofArtifact(type, state.identity, clean);
    state.verifiedAnchors = Array.isArray(state.verifiedAnchors) ? state.verifiedAnchors : [];
    if (state.verifiedAnchors.some(x => x.type === type)) return;
    state.verifiedAnchors.push({ type, label: names[type] || type, url: clean, proof, verifiedAt: Date.now(), recheckDays: type === "domain" ? null : (state.anchorSocialFreq ?? 0), wave: type === "domain" ? initDomainWaveState() : null, circuit: { failCount: 0, lockUntilMs: 0, pendingRetryAfterLock: false } });
    state.anchorDraftUrl = ""; state.anchorPreviewProof = ""; state.anchorDropOpen = false;
    state.anchorGlobalCircuit = { failCount: 0, lockUntilMs: 0, pendingRetryAfterLock: false };
    if (state.identity) { state.identity.verifiedExternal = true; if (type === "domain" || !state.identity.proofDomain) state.identity.proofDomain = clean.replace(/^https?:\/\//, "").split("/")[0]; }
    renderApp();
  };
  document.querySelectorAll("[data-del-anchor]").forEach(b => b.onclick = () => {
    const idx = Number(b.dataset.delAnchor);
    if (Array.isArray(state.verifiedAnchors)) state.verifiedAnchors.splice(idx, 1);
    if (!state.verifiedAnchors?.length && state.identity) { state.identity.verifiedExternal = false; state.identity.proofDomain = ""; }
    renderApp();
  });
  const saveW = document.getElementById('saveWallets'); if (saveW) saveW.onclick = () => {
    const prev = state.wallets || {}, next = { XMR: document.getElementById('wXMR').value.trim(), DASH: document.getElementById('wDASH').value.trim(), ZEC: document.getElementById('wZEC').value.trim() };
    if (["XMR", "DASH", "ZEC"].some(k => prev[k] && next[k] && prev[k] !== next[k])) state.walletLockUntil = Date.now() + 12 * 3600000;
    state.wallets = next; renderApp();
  };
  const addM = document.getElementById("addMirageSubs");
  if (addM) addM.onclick = async () => {
    const raw = (document.getElementById("miragePoolIn")?.value || "").split(/\s+/).map(x => x.trim()).filter(Boolean);
    const msg = document.getElementById("miragePoolMsg");
    if (!raw.length) return;
    state.mirageSubaddresses = Array.isArray(state.mirageSubaddresses) ? state.mirageSubaddresses : [];
    state.burnedMirageHashes = Array.isArray(state.burnedMirageHashes) ? state.burnedMirageHashes : [];
    const mainXmr = (state.wallets?.XMR || "").trim();
    let added = 0, rejected = 0;
    for (const addr of raw) {
      const isSub = /^8[1-9A-HJ-NP-Za-km-z]{94}$/.test(addr);
      if (!isSub || addr === mainXmr || state.mirageSubaddresses.includes(addr)) { rejected++; continue; }
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(addr));
      const h = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
      if (state.burnedMirageHashes.includes(h)) { rejected++; continue; }
      state.mirageSubaddresses.push(addr);
      added++;
    }
    if (added > 0) { renderApp(); return; }
    if (msg) {
      msg.style.display = "block";
      msg.textContent = state.lang === "ru"
        ? `Отклонено [${rejected}]: принимаются только новые субадреса Monero на 8... [95 символов], не совпадающие с основным кошельком и ранее сожжёнными.`
        : `Rejected [${rejected}]: only unused Monero 8... subaddresses [95 chars] distinct from your main wallet are accepted.`;
    }
  };
  document.querySelectorAll("[data-mttl]").forEach(b => b.onclick = () => { state.mirageKeyTtl = b.dataset.mttl; renderApp(); });
  const burnM = document.getElementById("burnMirageSubs");
  if (burnM) burnM.onclick = () => {
    if (Array.isArray(state.mirageSubaddresses)) {
      for (let i = 0; i < state.mirageSubaddresses.length; i++) state.mirageSubaddresses[i] = "0".repeat(95);
      state.mirageSubaddresses.length = 0;
    }
    renderApp();
  };
  const outBtn = document.getElementById("logoutSessionBtn"); if (outBtn) outBtn.onclick = async () => { try { localStorage.setItem("phx_logged_out", "1"); } catch (_) {} state.onboarded = false; state.showWelcome = true; state.guestMode = false; state.view = "home"; try { const { saveLocalState } = await import("../core/storage.js?v=250"); await saveLocalState(state); } catch (_) {} try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {} renderApp(); };
  const askCurPin = (ttl, cb) => { const m = document.getElementById("rewModal"), bx = m?.querySelector(".modal"), ru = state.lang === "ru"; if (!m || !bx) return; bx.style.maxWidth = "380px"; bx.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${ttl}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div><input class="modal-input-clean" id="curPinIn" type="text" inputmode="numeric" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" maxlength="8" placeholder="${ru?"Текущий PIN":"Current PIN"}" style="margin:0 0 8px;height:34px;-webkit-text-security:disc"/><div id="curPinErr" style="display:none;font-size:11.5px;color:var(--heart);margin-bottom:8px"></div><div style="display:flex;justify-content:flex-end"><span id="curPinGo" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--amber)">OK</span></div>`; const cl = () => { bx.style.maxWidth = ""; m.classList.remove("open"); }; document.getElementById("closeRew").onclick = cl; const vf = async () => { try { if (await decryptWithPin(document.getElementById("curPinIn").value.trim(), state.pinBox) === state.identity.pubkeyHex) { cl(); cb(); return; } } catch (_) {} const e = document.getElementById("curPinErr"); if (e) { e.textContent = ru ? "Неверный PIN" : "Invalid PIN"; e.style.display = "block"; } }; document.getElementById("curPinGo").onclick = vf; document.getElementById("curPinIn").onkeydown = (ev) => { if (ev.key === "Enter") vf(); }; m.classList.add("open"); setTimeout(() => document.getElementById("curPinIn")?.focus(), 20); };
  const pSw = document.getElementById("togglePinSwitch");
  if (pSw) pSw.onclick = () => { if (!state.pinBox) return; if (state.pinEnabled !== false) askCurPin(state.lang === "ru" ? "Отключить PIN" : "Disable PIN", () => { state.pinEnabled = false; try { sessionStorage.removeItem("phx_tab_unlocked"); } catch (_) {} renderApp(); }); else { state.pinEnabled = true; window.__phxUnlocked = true; try { sessionStorage.setItem("phx_tab_unlocked", "1"); } catch (_) {} renderApp(); } };
  const pBtn = document.getElementById("setPinBtn");
  if (pBtn) pBtn.onclick = () => { const m = document.getElementById("rewModal"), bx = m?.querySelector(".modal"), ru = state.lang === "ru", hp = Boolean(state.pinBox); if (!m || !bx) return; bx.style.maxWidth = "380px"; bx.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${hp?(ru?"Изменить / Сбросить PIN":"Change / Reset PIN"):(ru?"Установить PIN":"Set PIN")}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div><input class="modal-input-clean" id="pinIn" type="text" inputmode="numeric" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" maxlength="8" placeholder="${ru?"Новый PIN [4–8 цифр]":"New PIN [4–8 digits]"}" style="margin:0 0 8px;height:34px;-webkit-text-security:disc"/><div id="pinErr" style="display:none;font-size:11.5px;color:var(--heart);margin-bottom:8px"></div><div style="display:flex;justify-content:space-between;align-items:center">${hp?`<span id="rstPinBtn" class="status-edit-link" style="font-size:12px;color:var(--heart)">${ru?"Сбросить PIN":"Reset PIN"}</span>`:"<span></span>"}<span id="pinGo" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--amber)">OK</span></div>`; const cl = () => { bx.style.maxWidth = ""; m.classList.remove("open"); }; document.getElementById("closeRew").onclick = cl; const rb = document.getElementById("rstPinBtn"); if (rb) rb.onclick = () => askCurPin(ru ? "Сбросить PIN" : "Reset PIN", () => { state.pinBox = null; state.pinEnabled = false; window.__phxUnlocked = false; try { sessionStorage.removeItem("phx_tab_unlocked"); } catch (_) {} renderApp(); }); document.getElementById("pinGo").onclick = async () => { const p = document.getElementById("pinIn").value.trim(); if (!/^[0-9]{4,8}$/.test(p)) { const e = document.getElementById("pinErr"); if (e) { e.textContent = ru ? "Введите от 4 до 8 цифр" : "Enter 4 to 8 digits"; e.style.display = "block"; } return; } if (state.burnPinBox) { try { if (await decryptWithPin(p, state.burnPinBox) === "burn:" + state.identity.pubkeyHex) { const e = document.getElementById("pinErr"); if (e) { e.textContent = ru ? "Нельзя использовать PIN сжигания" : "Cannot match Burn PIN"; e.style.display = "block"; } return; } } catch (_) {} } state.pinBox = await encryptWithPin(p, state.identity.pubkeyHex); state.pinEnabled = true; window.__phxUnlocked = true; try { sessionStorage.setItem("phx_tab_unlocked", "1"); } catch (_) {} cl(); renderApp(); }; m.classList.add("open"); setTimeout(() => document.getElementById("pinIn")?.focus(), 20); };
  document.querySelectorAll('[data-autolock]').forEach(b => b.onclick = () => { state.sec.autoLockMin = Number(b.dataset.autolock); renderApp(); });

  const openSetBurnPin = () => {
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal");
    if (!modal || !box) return;
    const isRu = state.lang === "ru";
    box.style.maxWidth = "380px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px;color:var(--heart)">${isRu ? "PIN сжигания аккаунта" : "Account Burn PIN"}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <div style="font-size:12px;color:var(--text-2);margin-bottom:8px">${isRu ? "Задайте отдельный код 4–8 цифр, отличный от PIN блокировки." : "Set a separate 4–8 digit code distinct from lock PIN."}</div>
      <input class="modal-input-clean" id="burnPinIn" type="text" inputmode="numeric" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" maxlength="8" placeholder="${isRu ? "4–8 цифр" : "4–8 digits"}" style="margin:0 0 8px;height:34px;-webkit-text-security:disc"/>
      <div id="burnPinErr" style="display:none;font-size:11.5px;color:var(--heart);margin-bottom:8px"></div>
      <div style="display:flex;justify-content:flex-end"><span id="burnPinGo" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--heart)">OK</span></div>`;
    document.getElementById("closeRew").onclick = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    document.getElementById("burnPinGo").onclick = async () => {
      const p = document.getElementById("burnPinIn").value.trim();
      document.getElementById("burnPinIn").value = "";
      if (!p) { state.burnPinBox = null; box.style.maxWidth = ""; modal.classList.remove("open"); renderApp(); return; }
      if (!/^[0-9]{4,8}$/.test(p)) return;
      if (state.pinBox) {
        try {
          const same = await decryptWithPin(p, state.pinBox);
          if (same === state.identity.pubkeyHex) { const e = document.getElementById("burnPinErr"); if (e) { e.textContent = isRu ? "PIN сжигания должен отличаться от PIN блокировки" : "Must differ from Lock PIN"; e.style.display = "block"; } return; }
        } catch (_) {}
      }
      state.burnPinBox = await encryptWithPin(p, "burn:" + state.identity.pubkeyHex);
      box.style.maxWidth = ""; modal.classList.remove("open"); renderApp();
    };
    modal.classList.add("open");
  };
  const sbBtn = document.getElementById("setBurnPinBtn"); if (sbBtn) sbBtn.onclick = openSetBurnPin;
  const baBtn = document.getElementById("burnAccountBtn"); if (baBtn) baBtn.onclick = () => {
    if (!state.burnPinBox) { openSetBurnPin(); return; }
    const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal");
    if (!modal || !box) return;
    const isRu = state.lang === "ru";
    box.style.maxWidth = "390px";
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px;color:var(--heart)">${isRu ? "Сжечь аккаунт навсегда" : "Burn Account"}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <div style="font-size:12px;color:var(--text-2);margin-bottom:10px;line-height:1.45">${isRu ? "В сеть уйдёт подписанный сигнал уничтожения профиля, а все ключи и переписки сотрутся с устройства." : "A signed burn signal will be broadcast and local keys wiped."}</div>
      <input class="modal-input-clean" id="confirmBurnPinIn" type="text" inputmode="numeric" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore="true" maxlength="8" placeholder="${isRu ? "Введите PIN сжигания аккаунта" : "Enter Burn PIN"}" style="margin:0 0 8px;height:34px;-webkit-text-security:disc"/>
      <div id="confirmBurnErr" style="display:none;font-size:11.5px;color:var(--heart);margin-bottom:8px"></div>
      <div style="display:flex;justify-content:flex-end"><button type="button" class="pill-btn" id="doBurnAccountBtn" style="border-color:var(--heart);color:var(--heart)">${isRu ? "Подтвердить" : "Confirm"}</button></div>`;
    document.getElementById("closeRew").onclick = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
    document.getElementById("doBurnAccountBtn").onclick = async () => {
      const p = document.getElementById("confirmBurnPinIn").value.trim();
      try { if ((await decryptWithPin(p, state.burnPinBox)) !== "burn:" + state.identity.pubkeyHex) throw new Error(); } catch (_) { const e = document.getElementById("confirmBurnErr"); if (e) { e.textContent = isRu ? "Неверный PIN сжигания" : "Invalid Burn PIN"; e.style.display = "block"; } return; }
      if (window.__phxRelayBridge && state.identity?.tag) await window.__phxRelayBridge.sendPacket({ id: "accburn_" + state.identity.tag + "_" + Date.now(), type: "account_burn", fromTag: state.identity.tag, pubkeyHex: state.identity.pubkeyHex });
      await new Promise(r => setTimeout(r, 250));
      document.getElementById("burnSessionBtn")?.click();
    };
    modal.classList.add("open");
  };

  const burnBtn = document.getElementById('burnSessionBtn'); if (burnBtn) burnBtn.onclick = async () => {
    try {
      state.identity = null; state.onboarded = false; state.showWelcome = true;
      localStorage.clear(); sessionStorage.clear();
      if (window.indexedDB) { try { indexedDB.deleteDatabase("phx_p2p_media_v1"); } catch (_) {}
        if (indexedDB.databases) {
          const dbs = await indexedDB.databases();
          for (const db of dbs) if (db.name) indexedDB.deleteDatabase(db.name);
        }
        indexedDB.deleteDatabase('PhoenixDB');
        indexedDB.deleteDatabase('phoenix_db');
      }
    } catch (_) {}
    setTimeout(() => location.reload(), 550);
  };

  const getAutoPhxSecret = () => "phx-v3-auto:" + String(state.identity?.pubkeyHex || state.identity?.tag || "") + ":" + String(state.identity?.ecdhPubJwk?.x || "");

  const dlSaBtn = document.getElementById("downloadStandaloneBtn");
    const vfSaBtn = document.getElementById("verifyStandaloneBtn");
    const saOut = document.getElementById("standaloneVerifyOut");
    const runVerifyStandalone = async (alsoDownload) => {
      const isRu = state.lang === "ru";
      if (saOut) { saOut.style.display = "block"; saOut.style.color = "var(--text-3)"; saOut.textContent = isRu ? "Проверка целостности..." : "Verifying integrity..."; }
      try {
        const [mRes, fRes] = await Promise.all([fetch("./release-manifest.json?t=" + Date.now()), fetch("./phoenix-standalone.html?t=" + Date.now())]);
        if (!mRes.ok || !fRes.ok) throw new Error("fetch_failed");
        const manifest = await mRes.json();
        const buf = new Uint8Array(await fRes.arrayBuffer());
        const res = await verifyReleaseBundle(manifest, buf);
        if (!res.ok) { if (saOut) { saOut.style.color = "var(--heart)"; saOut.textContent = (isRu ? "ОШИБКА ПОДЛИННОСТИ: " : "INTEGRITY ERROR: ") + res.reason; } return; }
        if (saOut) { saOut.style.color = "#34D399"; saOut.textContent = (res.signed ? (isRu ? "Подпись релиза OK" : "Release signature OK") : (isRu ? "Контрольный SHA-256 OK" : "Checksum SHA-256 OK")) + ` [v${res.version}]: ${res.sha256}`; }
        if (alsoDownload) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "text/html;charset=utf-8" })); a.download = `phoenix-standalone-${res.version}.html`; document.body.appendChild(a); a.click(); setTimeout(() => { try { URL.revokeObjectURL(a.href); a.remove(); } catch (_) {} }, 1500); }
      } catch (_) { if (saOut) { saOut.style.color = "var(--heart)"; saOut.textContent = isRu ? "Не удалось загрузить манифест релиза" : "Failed to load release manifest"; } }
    };
    if (vfSaBtn) vfSaBtn.onclick = () => runVerifyStandalone(false);
    if (dlSaBtn) dlSaBtn.onclick = () => runVerifyStandalone(true);
    const expBtn = document.getElementById("exportPhxBtn");
  if (expBtn) expBtn.onclick = async () => {
    const isRu = state.lang === "ru", prevLbl = expBtn.textContent;
    expBtn.disabled = true; expBtn.textContent = isRu ? "Шифрование..." : "Encrypting...";
    try {
      const myT = String(state.identity?.tag || "").toUpperCase();
      const myPosts = (state.posts || Array.of()).filter(p => String(p.tag || "").toUpperCase() === myT || p.bm);
      const payload = JSON.stringify({ v: 3, ownerTag: myT, exportedAt: Date.now(), priv: state.priv || {}, dmPolicy: state.dmPolicy || "following", sec: state.sec || {}, avatarData: state.avatarData || "", coverData: state.coverData || "", status: state.status || "", followingList: state.followingList || Array.of(), followersList: state.followersList || Array.of(), invitedPeers: state.invitedPeers || {}, peerEcdhKeys: state.peerEcdhKeys || {}, peerProfiles: state.peerProfiles || {}, userMedia: state.userMedia || Array.of(), myPosts, mutedBook: state.mutedBook || {}, strikeBook: state.strikeBook || {}, postStrikes: state.postStrikes || {}, blacklist: state.blacklist || Array.of(), wallets: state.wallets || {}, verifiedAnchors: state.verifiedAnchors || Array.of(), burnedMirageHashes: state.burnedMirageHashes || Array.of(), mirageSubaddresses: state.mirageSubaddresses || Array.of(), dmThreads: state.dmThreads || {}, msgs: state.msgs || Array.of() });
      const enc = await encryptWithPin(getAutoPhxSecret(), payload);
      const fname = `phoenix-${myT.replace("#", "") || "backup"}-${new Date().toISOString().slice(0, 10)}.phx`;
      const rawJson = JSON.stringify({ app: "phoenix-network", v: 3, ownerTag: myT, enc });
      try {
        const shFile = new File([rawJson], fname, { type: "text/plain" });
        if (navigator.canShare && navigator.canShare({ files: [shFile] })) { await navigator.share({ files: [shFile], title: fname }); return; }
      } catch (err) { if (err && err.name === "AbortError") return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([rawJson], { type: "text/plain;charset=utf-8" }));
      a.download = fname; document.body.appendChild(a); a.click();
      setTimeout(() => { try { URL.revokeObjectURL(a.href); a.remove(); } catch (_) {} }, 1500);
    } finally { expBtn.disabled = false; expBtn.textContent = prevLbl; }
  };

  const impBtn = document.getElementById("importPhxBtn"), impFile = document.getElementById("importPhxFile");
  if (impBtn && impFile) {
    impBtn.onclick = () => { impFile.value = ""; impFile.click(); };
    impFile.onchange = async () => {
      const f = impFile.files?.[0]; if (!f) return;
      const rawTxt = await f.text();
      let pkg = null;
      try { pkg = JSON.parse(rawTxt); } catch (_) { return; }
      if (!pkg || !pkg.enc) return;
      const applyData = (data) => {
        const myT = String(state.identity?.tag || "").toUpperCase();
        if (data.ownerTag && myT && String(data.ownerTag).toUpperCase() !== myT) return false;
        if (data.priv) state.priv = data.priv;
        if (data.dmPolicy) state.dmPolicy = data.dmPolicy;
        if (data.sec) state.sec = { ...(state.sec || {}), ...data.sec };
        if (data.avatarData) state.avatarData = data.avatarData;
        if (data.coverData) state.coverData = data.coverData;
        if (typeof data.status === "string") state.status = data.status;
        if (Array.isArray(data.followingList)) state.followingList = data.followingList;
        if (Array.isArray(data.followersList)) state.followersList = data.followersList;
        if (data.invitedPeers) state.invitedPeers = { ...(state.invitedPeers || {}), ...data.invitedPeers };
        if (data.peerEcdhKeys) state.peerEcdhKeys = { ...(state.peerEcdhKeys || {}), ...data.peerEcdhKeys };
        if (data.peerProfiles) state.peerProfiles = { ...(state.peerProfiles || {}), ...data.peerProfiles };
        if (Array.isArray(data.userMedia)) state.userMedia = data.userMedia;
        if (data.mutedBook) state.mutedBook = { ...(state.mutedBook || {}), ...data.mutedBook };
        if (data.strikeBook) state.strikeBook = { ...(state.strikeBook || {}), ...data.strikeBook };
        if (data.postStrikes) state.postStrikes = { ...(state.postStrikes || {}), ...data.postStrikes };
        if (Array.isArray(data.blacklist)) state.blacklist = Array.from(new Set([...(state.blacklist || Array.of()), ...data.blacklist]));
        if (data.wallets) state.wallets = { ...(state.wallets || {}), ...data.wallets };
        if (Array.isArray(data.verifiedAnchors)) state.verifiedAnchors = data.verifiedAnchors;
        if (Array.isArray(data.burnedMirageHashes)) state.burnedMirageHashes = Array.from(new Set([...(state.burnedMirageHashes || Array.of()), ...data.burnedMirageHashes]));
        if (Array.isArray(data.mirageSubaddresses)) state.mirageSubaddresses = Array.from(new Set([...(state.mirageSubaddresses || Array.of()), ...data.mirageSubaddresses]));
        if (Array.isArray(data.myPosts)) { const sp = new Set((state.posts || Array.of()).map(x => x.id)); data.myPosts.forEach(x => { if (x && x.id && !sp.has(x.id)) { state.posts.unshift(x); sp.add(x.id); } }); }
        if (data.dmThreads && Object.keys(data.dmThreads).length) state.dmThreads = Object.assign({}, data.dmThreads, state.dmThreads || {});
        if (Array.isArray(data.msgs) && data.msgs.length) { const sm = new Set((state.msgs || Array.of()).map(x => x.id)); data.msgs.forEach(x => { if (!sm.has(x.id)) state.msgs.push(x); }); }
        if (window.__phxRelayBridge?.syncSub) window.__phxRelayBridge.syncSub(true);
        renderApp();
        return true;
      };
      if (pkg.v === 3) {
        try {
          const dec = await decryptWithPin(getAutoPhxSecret(), pkg.enc);
          if (dec && applyData(JSON.parse(dec))) return;
        } catch (_) {}
      }
      const modal = document.getElementById("rewModal"), box = modal?.querySelector(".modal");
      if (!modal || !box) return;
      const isRu = state.lang === "ru";
      box.style.maxWidth = "380px";
      box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${isRu ? "Импорт слепка [.phx]" : "Import Snapshot [.phx]"}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
        <div id="phxImpHint" style="font-size:12px;color:var(--text-3);margin-bottom:8px">${isRu ? "Введите пароль от слепка или войдите под тем же ключом из 12 слов." : "Enter snapshot passphrase or sign in with the same 12-word key."}</div>
        <input class="modal-input-clean" id="phxImpPass" type="password" placeholder="${isRu ? "Пароль от слепка..." : "Snapshot passphrase..."}" style="margin:0 0 10px;height:34px;-webkit-text-security:disc"/>
        <div style="display:flex;justify-content:flex-end"><button type="button" class="pill-btn" id="phxDoImp">${isRu ? "Восстановить" : "Restore"}</button></div>`;
      document.getElementById("closeRew").onclick = () => { box.style.maxWidth = ""; modal.classList.remove("open"); };
      document.getElementById("phxDoImp").onclick = async () => {
        const pass = (document.getElementById("phxImpPass")?.value || "").trim();
        if (!pass) return;
        try {
          const dec = await decryptWithPin(pass, pkg.enc);
          if (dec && applyData(JSON.parse(dec))) { box.style.maxWidth = ""; modal.classList.remove("open"); }
        } catch (_) {
          const h = document.getElementById("phxImpHint");
          if (h) { h.style.color = "var(--heart)"; h.textContent = isRu ? "Неверный пароль или ключ аккаунта не совпадает." : "Invalid passphrase or mismatched account key."; }
        }
      };
      modal.classList.add("open");
    };
  }
}
