import { playRetroChime, playIncomingSound } from "../core/sound.js?v=101";
import { isPeerConnected, isPeerConnecting, createP2POffer, acceptP2PCode, sendP2PPacket, closePeer } from "../core/p2pRtc.js?v=120";
import { escHtml } from "../core/sanitize.js";
import { getT, formatPostTime } from '../core/i18n.js?v=1220';

const DM_PACKS = {
  en: ['P2P • End-to-end encrypted','New message','Auto-delete','Off','1h','24h','7d','File','Back','Recipient #TAG or name','Download','Confirm P2P file download?'],
  ru: ['P2P • Сквозное шифрование E2EE','Новое сообщение','Автоудаление','Выкл','1 ч','24 ч','7 дн','Файл','Назад','Имя или #ТЕГ получателя','Скачать','Подтвердить загрузку P2P-файла?'],
  zh: ['P2P • 端到端加密 E2EE','新私信','自动销毁','关闭','1小时','24小时','7天','文件','返回','收件人昵称或 #标签','下载','确认下载此 P2P 文件？'],
  'zh-tw': ['P2P • 端對端加密 E2EE','新私訊','自動銷毀','關閉','1小時','24小時','7天','檔案','返回','收件人暱稱或 #標籤','下載','確認下載此 P2P 檔案？'],
  es: ['P2P • Cifrado de extremo a extremo','Nuevo mensaje','Autodestrucción','No','1 h','24 h','7 d','Archivo','Volver','Nombre o #TAG','Descargar','¿Confirmar descarga del archivo P2P?'],
  de: ['P2P • Ende-zu-Ende-verschlüsselt','Neue Nachricht','Selbstzerstörung','Aus','1 Std.','24 Std.','7 Tg.','Datei','Zurück','Name oder #TAG','Herunterladen','P2P-Datei-Download bestätigen?'],
  fr: ['P2P • Chiffrement de bout en bout','Nouveau message','Suppression auto','Non','1 h','24 h','7 j','Fichier','Retour','Nom ou #TAG','Télécharger','Confirmer le téléchargement P2P ?'],
  ar: ['P2P • تشفير تام بين الطرفين','رسالة جديدة','حذف تلقائي','إيقاف','1 س','24 س','7 ي','ملف','رجوع','الاسم أو #الوسم','تنزيل','تأكيد تنزيل ملف P2P؟'],
  ja: ['P2P • エンドツーエンド暗号化','新規メッセージ','自動削除','オフ','1時間','24時間','7日','ファイル','戻る','名前または #タグ','保存','P2Pファイルのダウンロードを確認しますか？'],
  ko: ['P2P • 종단간 암호화 E2EE','새 메시지','자동 삭제','끔','1시간','24시간','7일','파일','뒤로','이름 또는 #태그','다운로드','P2P 파일 다운로드를 확인하시겠습니까?']
};

function getDmT(code) {
  const a = DM_PACKS[code] || DM_PACKS.en;
  return { e2ee: a[0], newMsg: a[1], ttl: a[2], off: a[3], h1: a[4], h24: a[5], d7: a[6], file: a[7], back: a[8], toPh: a[9], dl: a[10], confirmDl: a[11] };
}

function fmtUtcStamp(ts) {
  const n = Number(ts);
  if (!n || Number.isNaN(n)) return '';
  const d = new Date(n);
  const p = (v) => String(v).padStart(2, '0');
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)} • ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
}

function fmtBytes(n) {
  if (!n) return '';
  if (n < 1024) return n + ' B';
  if (n < 1048576) return Math.round(n / 1024) + ' KB';
  return (n / 1048576).toFixed(1) + ' MB';
}

function isPeerInFirstCircle(state, rawTag) {
  const t = String(rawTag || '').trim().toUpperCase();
  if (!t || t === '#••••') return false;
  const fSet = new Set((state.followingList || Array.of()).map(x => String(typeof x === 'string' ? x : x?.tag || '').trim().toUpperCase()).filter(Boolean));
  const rSet = new Set((state.followersList || Array.of()).map(x => String(typeof x === 'string' ? x : x?.tag || '').trim().toUpperCase()).filter(Boolean));
  const invSet = new Set(Object.keys(state.invitedPeers || {}).map(k => String(k).trim().toUpperCase()));
  return (fSet.has(t) && rSet.has(t)) || invSet.has(t);
}

export function renderMessagesHTML(state, id) {
  const nowClean = Date.now();
  if (state.dmThreads) {
    for (const [k, arr] of Object.entries(state.dmThreads)) {
      if (Array.isArray(arr)) {
        state.dmThreads[k] = arr.filter(m => !(m && m.ttlMs && m.ts && (nowClean - Number(m.ts) >= Number(m.ttlMs))));
      }
    }
  }
  const t = getT(state.lang);
  const d = getDmT(state.lang);
  state.dmThreads = state.dmThreads || {};
  state.dmTtl = state.dmTtl || 'off';

  if (state.activeDmPeer) {
    const peer = state.activeDmPeer;
    const pT = (peer.match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || peer;
    const inC1 = isPeerInFirstCircle(state, pT);
    if (!inC1 && state.dmTransport === 'p2p') state.dmTransport = 'relay';
    const curMode = (inC1 && state.dmTransport === 'p2p') ? 'p2p' : 'relay';
    const liveP2p = inC1 && isPeerConnected(pT);
    const msgs = state.dmThreads[peer] || new Array();
    const ttlOpts = [['off', d.off], ['1h', d.h1], ['24h', d.h24], ['7d', d.d7]];
    return `<div class="card" style="padding:12px">
      <div style="display:flex;align-items:center;justify-content:flex-start;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--line);width:100%">
        <span id="dmBackBtn" class="status-edit-link" style="font-size:12.5px;flex-shrink:0;white-space:nowrap;margin:0">← ${d.back}</span>
        <strong id="dmOpenPeerProfile" class="dm-peer-tone" style="font-size:15px;font-weight:700;cursor:pointer;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;margin:0" title="${escHtml(peer)}">${escHtml(peer)}</strong>
        <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text-3);flex-shrink:0;white-space:nowrap;margin-left:auto">
          ${window.innerWidth > 560 ? `<span>${d.ttl}:</span>` : ''}
          ${ttlOpts.map(([k, lbl]) => `<span class="status-edit-link" data-dm-ttl="${k}" style="font-size:11px;color:${state.dmTtl===k?'var(--amber)':'var(--text-2)'};font-weight:${state.dmTtl===k?'600':'400'}">${lbl}</span>`).join('')}
          <span id="dmClearChat" class="status-edit-link" style="font-size:11px;color:var(--heart);margin-left:4px">${state.lang === 'ru' ? 'Очистить' : 'Clear'}</span>
        </div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 2px;border-bottom:1px solid rgba(255,255,255,0.04);margin-bottom:4px">
        <div style="display:flex;align-items:center;gap:8px;font-size:11px">
          <span class="status-edit-link" data-dm-mode="p2p" style="display:inline-flex;align-items:center;gap:5px;color:${liveP2p ? '#22c55e' : (curMode === 'p2p' ? '#f59e0b' : 'var(--text-3)')};font-weight:${curMode === 'p2p' ? '600' : '400'};opacity:${inC1 ? '1' : '0.45'};cursor:${inC1 ? 'pointer' : 'default'}"><span style="width:6px;height:6px;border-radius:50%;background:${liveP2p ? '#22c55e' : (curMode === 'p2p' ? '#f59e0b' : '#94a3b8')};display:inline-block"></span>${state.lang==='ru'?'P2P прямой':'P2P direct'}</span>
          ${(() => {
            purgeExpiredP2pOffers(state);
            const inc = pT && state.incomingP2pOffers?.[pT];
            if (liveP2p) return `<span class="status-edit-link" data-p2p-close="${escHtml(pT)}" title="${state.lang==="ru"?"Разорвать P2P":"Disconnect P2P"}" style="color:var(--text-2);font-size:11px;padding:0 5px;border:1px solid var(--line);border-radius:5px;line-height:1.4">✕</span>`;
            if (inc) return `<span style="display:inline-flex;align-items:center;gap:5px"><span class="status-edit-link" data-p2p-accept="${escHtml(pT)}" style="color:var(--text-2);padding:0 6px;border:1px solid var(--line);border-radius:5px;line-height:1.4">✓</span><span class="status-edit-link" data-p2p-reject="${escHtml(pT)}" style="color:var(--text-2);padding:0 6px;border:1px solid var(--line);border-radius:5px;line-height:1.4">✕</span></span>`;
            return "";
          })()}<span style="color:var(--text-3)">•</span>
          <span class="status-edit-link" data-dm-mode="relay" style="color:${curMode==='relay'?'var(--amber)':'var(--text-3)'};font-weight:${curMode==='relay'?'600':'400'}">${state.lang==='ru'?'E2EE через сеть':'E2EE via network'}</span>
        </div>
        ${(() => {
          purgeExpiredP2pOffers(state);
          const inc = pT && state.incomingP2pOffers?.[pT];
          return state.dmP2pNotice ? `<span style="font-size:10.5px;color:var(--text-3)">${escHtml(state.dmP2pNotice)}</span>` : `<span style="font-size:11px;color:var(--text-3)">${inC1 ? (state.lang==='ru'?'1-й круг':'1st circle') : (state.lang==='ru'?'Защита IP • E2EE':'IP shield • E2EE')}</span>`;
        })()}
      </div>
      <div id="dmChatScroll" style="display:flex;flex-direction:column;gap:8px;min-height:220px;max-height:380px;overflow-y:auto;padding:6px 2px">
        ${msgs.map((m, idx) => {
          const utcStr = fmtUtcStamp(m.ts || (typeof m.time === 'number' ? m.time : 0));
          const toneCls = m.mine ? '' : 'dm-peer-tone';
          const toneSt = m.mine ? 'color:var(--text);' : '';
          return `<div class="dm-msg-row" style="align-self:${m.mine ? 'flex-end' : 'flex-start'};max-width:80%;display:flex;flex-direction:${m.mine ? 'row-reverse' : 'row'};align-items:baseline;gap:8px;padding:4px 2px">
            <div style="text-align:${m.mine ? 'right' : 'left'}">
              ${m.deleted ? `<span style="font-size:13.5px;color:var(--text-3)">—</span>` : `${m.text ? `<div class="${toneCls}" style="font-size:13.5px;line-height:1.5;${toneSt}white-space:pre-wrap;word-break:break-word">${escHtml(m.text)}</div>` : ''}${m.file ? `<div style="margin-top:${m.text?'3px':'0'};font-size:12px;color:var(--text-3)">${(m.file.data && /^image\//i.test(m.file.type || "")) ? `<div style="margin-bottom:4px"><img src="${m.file.data}" data-preview-dm="${idx}" alt="${escHtml(m.file.name)}" style="max-width:220px;max-height:180px;border-radius:8px;display:block;cursor:pointer;object-fit:cover;border:1px solid var(--line)"/></div>` : ""}${(m.file.data && /^video\//i.test(m.file.type || "")) ? `<div style="margin-bottom:4px"><video src="${m.file.data}" controls playsinline preload="metadata" style="max-width:240px;max-height:180px;border-radius:8px;display:block;border:1px solid var(--line)"></video></div>` : ""}<span class="status-edit-link" data-dl-dm="${idx}" style="color:var(--text-3);font-weight:500">${escHtml(m.file.name)} (${fmtBytes(m.file.size)}) • ${d.dl}</span></div>` : (m.fileProgress && !m.mine ? `<div style="margin-top:3px;font-size:11.5px;color:var(--amber)">${escHtml(m.fileProgress.name)} (${fmtBytes(m.fileProgress.size)}) • ${state.lang==='ru'?'Приём':'Receiving'}: ${m.fileProgress.got}/${m.fileProgress.total} (${Math.round((m.fileProgress.got/m.fileProgress.total)*100)}%)</div>` : '')}${m.mine && m.fileProgress ? `<div style="font-size:10.5px;margin-top:2px;color:${m.fileProgress.failed?'var(--heart)':(m.fileProgress.acked?'#22c55e':'var(--amber)')}">${m.fileProgress.failed ? (state.lang==='ru'?'P2P канал прерван':'P2P channel interrupted') : (m.fileProgress.acked ? (m.fileProgress.p2p ? (state.lang==='ru'?'Передано напрямую P2P ✓':'Sent directly via P2P ✓') : (state.lang==='ru'?'Доставлено и удалено с сервера ✓':'Delivered & purged from relay ✓')) : (m.fileProgress.done ? (state.lang==='ru'?'В E2EE-кэше • ждёт получателя':'In E2EE cache • awaiting peer') : `${state.lang==='ru'?'Отправка':'Sending'}: ${m.fileProgress.sent}/${m.fileProgress.total} (${Math.round((m.fileProgress.sent/m.fileProgress.total)*100)}%)`))}</div>` : ''}`}
              ${(utcStr || m.queuedP2p) ? `<div style="font-size:10px;color:${m.queuedP2p?'var(--amber)':'var(--text-3)'};margin-top:2px;opacity:0.85">${m.queuedP2p ? (state.lang==='ru'?'[P2P очередь • ждёт входа] ':'[P2P queued] ') : ''}${utcStr}</div>` : ''}
            </div>
            ${!m.deleted ? `<span class="status-edit-link dm-del-x" data-del-dm="${idx}" style="font-size:12px;line-height:1;color:var(--text-3);flex-shrink:0" title="${state.lang === 'ru' ? 'Удалить у обоих' : 'Delete for both'}">×</span>` : ''}
          </div>`;
        }).join('')}
      </div>
      ${state.dmDraftFile ? `<div style="font-size:12px;color:var(--text-3);margin:6px 0">${d.file}: ${escHtml(state.dmDraftFile.name)} (${fmtBytes(state.dmDraftFile.size)}) <span id="dmClearFile" class="status-edit-link" style="margin-left:6px">✕</span></div>` : ''}
      <div style="display:flex;align-items:center;gap:12px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">
        <span id="dmThreadAttach" class="status-edit-link" style="font-size:12px;color:var(--text-2);white-space:nowrap">${d.file}</span>
        <input class="modal-input-clean" id="dmThreadInput" value="${escHtml(state.dmDraftText || '')}" placeholder="${t.replyPh}" style="margin:0;flex:1;height:32px"/>
        <span id="dmThreadSend" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--text-3);white-space:nowrap">${t.replyBtn}</span>
      </div>
    </div>`;
  }

  return `<div class="card" style="padding:12px 14px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between">
    <span id="dmNewBtn" class="status-edit-link" style="margin-left:0 !important;margin-right:auto;font-size:12.5px;font-weight:600;color:var(--text-2)">${state.lang === "ru" ? "Написать" : "Write"}</span>
    <div id="dmSoundToggle" role="switch" aria-checked="${state.dmSound !== false}" style="cursor:pointer;user-select:none;display:flex;align-items:center;gap:9px">
      <span style="font-size:12px;font-weight:500;color:${state.dmSound !== false ? "var(--text-2)" : "var(--text-3)"};transition:color .2s ease">${state.lang === "ru" ? "Звук" : "Sound"}</span>
      <div style="width:36px;height:20px;border-radius:999px;padding:2px;box-sizing:border-box;background:${state.dmSound !== false ? "linear-gradient(135deg, #FF511A 0%, #EA3800 100%)" : "rgba(255,255,255,0.08)"};border:1px solid ${state.dmSound !== false ? "rgba(255,107,61,0.55)" : "rgba(255,255,255,0.14)"};box-shadow:${state.dmSound !== false ? "0 0 12px rgba(234,56,0,0.34)" : "inset 0 1px 2px rgba(0,0,0,0.35)"};position:relative;transition:all .22s cubic-bezier(.22,1,.36,1)">
        <div style="width:14px;height:14px;border-radius:50%;background:${state.dmSound !== false ? "#FFFFFF" : "rgba(255,255,255,0.68)"};box-shadow:0 1px 3px rgba(0,0,0,0.45);position:absolute;top:2px;left:${state.dmSound !== false ? "18px" : "2px"};transition:all .22s cubic-bezier(.22,1,.36,1)"></div>
      </div>
    </div>
  </div>` + state.msgs.map(m => `<div class="card msg-card dm-msg-row ${m.unread?'unread':''}" data-open-dm="${m.id}">
    <div style="display:flex;align-items:center;justify-content:space-between">
      <div style="display:flex;align-items:center;gap:8px"><strong class="dm-peer-tone">${escHtml(m.from)}</strong>${(() => {
        purgeExpiredP2pOffers(state);
        const mTag = m.tag || (String(m.from || '').match(/#[0-9A-Fa-f]{4}/) || [])[0] || '';
        return (mTag && state.incomingP2pOffers?.[mTag]) ? `<span style="font-size:10.5px;font-weight:600;color:var(--text-3);background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);padding:1px 6px;border-radius:6px">${state.lang==='ru'?'Запрос P2P':'P2P request'}</span>` : (m.unread ? '<span class="unread-dot"></span>' : '');
      })()}</div>
      <div style="display:flex;align-items:center;gap:8px">
        <span class="post-time">${formatPostTime(m.time, state.lang)}</span>
        <span class="status-edit-link dm-del-x" data-del-thread="${m.id}" style="font-size:13px;line-height:1;color:var(--text-3)" title="${state.lang === 'ru' ? 'Удалить диалог' : 'Delete chat'}">×</span>
      </div>
    </div>
    <div style="font-size:13px;color:var(--text-2);margin-top:4px">${escHtml(m.text)}</div>
  </div>`).join('');
}

const P2P_REQ_TTL_MS = 100000;
function recordMissedP2pNotif(state, pT, fromName) {
  state.notifs = state.notifs || [];
  const key = 'p2p_miss_' + pT + '_' + Math.floor(Date.now() / P2P_REQ_TTL_MS);
  if (state.notifs.some(n => n.dedupKey === key)) return;
  state.notifs.unshift({
    id: Date.now() + Math.floor(Math.random() * 100), dedupKey: key, type: 'p2p_request',
    from: `${fromName || 'User'} ${pT}`.trim(), tag: pT,
    text: state.lang === 'ru' ? 'Был запрос на прямое P2P-соединение' : 'Sent a direct P2P connection request',
    time: 'now', unread: true
  });
}
function purgeExpiredP2pOffers(state) {
  if (!state.incomingP2pOffers) return false;
  let changed = false; const now = Date.now();
  for (const [tag, inc] of Object.entries(state.incomingP2pOffers)) {
    if (!inc || now - Number(inc.ts || 0) >= P2P_REQ_TTL_MS) {
      if (inc) recordMissedP2pNotif(state, tag, inc.fromName);
      delete state.incomingP2pOffers[tag]; changed = true;
    }
  }
  return changed;
}
function makeP2pHandlers(state, pT, peerLabel, renderApp) {
  const onIn = (m) => {
    if (!m) return;
    if (m.type === 'dm_fchunk' && window.__phxIngestDmChunk) { window.__phxIngestDmChunk({ ...m, fromTag: pT, fromName: peerLabel }, false); return; }
    if (m.type !== 'dm') return;
    state.dmThreads = state.dmThreads || {};
    const key = Object.keys(state.dmThreads).find(k => k.includes(pT)) || peerLabel;
    state.dmThreads[key] = state.dmThreads[key] || Array.of();
    if (!state.dmThreads[key].some(x => x.pktId === m.id)) {
      state.dmThreads[key].push({ pktId: m.id, mine: false, text: m.text || '', file: m.file || null, ts: m.ts || Date.now(), ttlMs: Number(m.ttlMs || 0), time: 'now' });
      state.msgs = (state.msgs || Array.of()).filter(x => !(x.tag === pT || (x.from || '').includes(pT)));
      state.msgs.unshift({ id: Date.now(), from: key, tag: pT, text: m.text || (m.file ? m.file.name : ''), time: 'now', unread: state.activeDmPeer !== key || state.view !== 'messages' });
      playIncomingSound(state);
      renderApp();
    }
  };
  const onSt = (open) => {
    if (open && state.dmThreads) {
      const key = Object.keys(state.dmThreads).find(k => k.includes(pT)) || peerLabel;
      (state.dmThreads[key] || Array.of()).forEach(msg => {
        if (msg.queuedP2p && sendP2PPacket(pT, { id: msg.pktId, type: 'dm', text: msg.text, file: msg.file, ts: msg.ts })) msg.queuedP2p = false;
      });
    }
    renderApp();
  };
  return { onIn, onSt };
}

async function triggerAutoP2P(state, pT, renderApp) {
  if (!pT || isPeerConnected(pT) || isPeerConnecting(pT)) return;
  if (state.sec?.p2pCircle1Only !== false && !isPeerInFirstCircle(state, pT)) return;
  if (!window.__phxRelayBridge || !state.identity?.tag) return;
  const { onIn, onSt } = makeP2pHandlers(state, pT, pT, renderApp);
  try {
    const offer = await createP2POffer(pT, onIn, onSt);
    if (offer) {
      window.__phxRelayBridge.sendPacket({ id: 'rtco_' + Date.now(), type: 'rtc_offer', fromTag: state.identity.tag, fromName: state.identity.nickname || '', toTag: pT, ts: Date.now(), code: offer }); setTimeout(() => { if (!isPeerConnected(pT)) { if ((state.activeDmPeer || '').includes(pT) && state.dmTransport === 'p2p') { state.dmTransport = 'relay'; state.dmP2pNotice = state.lang === 'ru' ? 'Время ожидания P2P истекло (100с)' : 'P2P request timed out (100s)'; } renderApp(); } }, P2P_REQ_TTL_MS);
    }
  } catch (_) {}
}

export function initGlobalRtcSignaling(state, renderApp) {
  window.__phxOnRtcSignal = async (pkt) => {
    const pT = pkt.fromTag, peerLabel = `${pkt.fromName || "User"} ${pT}`.trim();
    if (state.sec?.p2pCircle1Only !== false && !isPeerInFirstCircle(state, pT)) return;
    if (pkt.type === "rtc_reject") { try { closePeer(pT); } catch (_) {} if (state.incomingP2pOffers) delete state.incomingP2pOffers[pT]; if ((state.activeDmPeer || "").includes(pT)) { state.dmTransport = "relay"; state.dmP2pNotice = state.lang === "ru" ? "Собеседник отклонил P2P" : "Peer declined P2P"; } return renderApp(); }
    if (pkt.type === "rtc_offer") { const sentTs = Number(pkt.ts || Date.now()); if (Date.now() - sentTs >= P2P_REQ_TTL_MS) { recordMissedP2pNotif(state, pT, pkt.fromName); return renderApp(); } state.incomingP2pOffers = state.incomingP2pOffers || {}; state.incomingP2pOffers[pT] = { fromTag: pT, fromName: pkt.fromName || "", code: pkt.code, ts: sentTs }; state.msgs = state.msgs || []; if (!state.msgs.some(x => x.tag === pT || (x.from || "").includes(pT))) state.msgs.unshift({ id: Date.now(), from: peerLabel, tag: pT, text: state.lang === "ru" ? "Запрос на прямое P2P-соединение" : "Direct P2P connection request", time: "now", unread: true }); if ((state.activeDmPeer || "").includes(pT)) state.dmP2pNotice = ""; setTimeout(() => { if (purgeExpiredP2pOffers(state)) renderApp(); }, Math.max(1000, P2P_REQ_TTL_MS - (Date.now() - sentTs) + 200)); return renderApp(); }
    if (pkt.type === "rtc_answer") { const { onIn, onSt } = makeP2pHandlers(state, pT, peerLabel, renderApp); try { await acceptP2PCode(pT, pkt.code, onIn, onSt); } catch (_) {} }
  };
}

export function bindMessagesEvents(state, id, renderApp, openEditModal) {
  const sndEl = document.getElementById("dmSoundToggle");
  if (sndEl) sndEl.onclick = () => { state.dmSound = state.dmSound === false ? true : false; if (state.dmSound !== false) playRetroChime(); renderApp(); };
  initGlobalRtcSignaling(state, renderApp);
  const d = getDmT(state.lang);

  document.querySelectorAll('[data-del-thread]').forEach(el => el.onclick = (e) => {
    e.stopPropagation();
    const mid = el.dataset.delThread;
    const item = state.msgs.find(x => String(x.id) === String(mid));
    if (item && state.dmThreads) {
      delete state.dmThreads[item.from];
      const altKey = item.from.replace(/^.*?\s*/, '');
      delete state.dmThreads[altKey];
    }
    state.msgs = state.msgs.filter(x => String(x.id) !== String(mid));
    renderApp();
  });

  document.querySelectorAll('[data-open-dm]').forEach(el => el.onclick = () => {
    const m = state.msgs.find(x => String(x.id) === el.dataset.openDm);
    if (!m) return;
    m.unread = false;
    const peer = String(m.from || '').trim();
    const pTag = (peer.match(/#[0-9A-Fa-f]{4}/) || [])[0] || String(m.tag || '').trim();
    state.dmThreads = state.dmThreads || {};
    const altKey = pTag ? Object.keys(state.dmThreads).find(k => k !== peer && k.includes(pTag)) : '';
    if (altKey && !state.dmThreads[peer]) {
      state.dmThreads[peer] = state.dmThreads[altKey];
      delete state.dmThreads[altKey];
    }
    if (!state.dmThreads[peer]) state.dmThreads[peer] = m.text && m.text !== '—' ? [{ mine: false, text: m.text, time: m.time }] : [];
    state.activeDmPeer = peer;
    state.dmP2pNotice = '';
    if (pTag && isPeerInFirstCircle(state, pTag) && isPeerConnected(pTag)) { state.dmTransport = 'p2p'; } else { state.dmTransport = 'relay'; }
    renderApp();
  });

  const newBtn = document.getElementById('dmNewBtn');
  if (newBtn) newBtn.onclick = () => {
    const modal = document.getElementById('rewModal'), box = modal?.querySelector('.modal');
    if (!modal || !box) return;
    const isRu = state.lang === 'ru';
    const fMap = new Map();
    const rSet = new Set((state.followersList || Array.of()).map(x => String(typeof x === 'string' ? x : x?.tag || '').toUpperCase()));
    const invObj = state.invitedPeers || {};
    (state.followingList || Array.of()).forEach(u => {
      const tg = String(typeof u === 'string' ? u : u?.tag || '').toUpperCase();
      if (tg && (rSet.has(tg) || invObj[tg])) fMap.set(tg, { tag: tg, name: (typeof u === 'object' && u?.name) || state.peerProfiles?.[tg]?.nickname || tg });
    });
    Object.entries(invObj).forEach(([tg, info]) => {
      const k = String(tg || '').toUpperCase();
      if (k && !fMap.has(k)) fMap.set(k, { tag: k, name: info?.nickname || state.peerProfiles?.[k]?.nickname || k });
    });
    const contacts = Array.from(fMap.values());
    box.style.maxWidth = '380px';
    const renderRows = (qStr) => {
      const ql = String(qStr || '').trim().toLowerCase();
      const list = contacts.filter(c => !ql || c.name.toLowerCase().includes(ql) || c.tag.toLowerCase().includes(ql));
      if (!list.length) return `<div style="padding:14px 4px;font-size:12.5px;color:var(--text-3)">${isRu ? 'В 1-м круге пока нет взаимных контактов' : 'No 1st-circle contacts yet'}</div>`;
      return list.map(c => `<div class="post-head" data-pick-dm-peer="${escHtml(c.name + ' ' + c.tag)}" style="justify-content:space-between;padding:5px 2px;border-bottom:1px solid rgba(255,255,255,0.06);margin-bottom:0;cursor:pointer;min-height:30px">
        <div style="display:flex;align-items:center;gap:6px;min-width:0"><span style="font-size:13.5px;font-weight:500;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(c.name)}</span><span class="key-tag" style="font-size:11px">${escHtml(c.tag)}</span></div>
        <span class="circle-chip" style="font-size:10.5px;padding:1px 7px;border-color:rgba(245,158,11,0.38);color:var(--text-3);flex-shrink:0">${isRu ? '1-й круг' : '1st circle'}</span>
      </div>`).join('');
    };
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong style="font-size:14px">${isRu ? 'Написать' : 'Write'}</strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3)">✕</span></div>
      <input class="modal-input-clean" id="dmContactFilter" placeholder="${isRu ? 'Поиск по имени или #ТЕГУ...' : 'Filter by name or #TAG...'}" style="margin:0 0 8px;height:32px"/>
      <div id="dmContactRows" style="max-height:260px;overflow-y:auto">${renderRows('')}</div>`;
    document.getElementById('closeRew').onclick = () => { box.style.maxWidth = ''; modal.classList.remove('open'); };
    const bindPick = () => {
      box.querySelectorAll('[data-pick-dm-peer]').forEach(el => el.onclick = () => {
        const peer = el.dataset.pickDmPeer;
        const mT = (peer.match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || '';
        state.dmThreads = state.dmThreads || {};
        if (!state.dmThreads[peer]) state.dmThreads[peer] = new Array();
        state.activeDmPeer = peer;
        state.dmTransport = 'relay';
        box.style.maxWidth = ''; modal.classList.remove('open');
        renderApp();
      });
    };
    bindPick();
    const fltIn = document.getElementById('dmContactFilter');
    if (fltIn) fltIn.oninput = () => { const w = document.getElementById('dmContactRows'); if (w) { w.innerHTML = renderRows(fltIn.value); bindPick(); } };
    modal.classList.add('open');
  };

  const backBtn = document.getElementById('dmBackBtn');
  if (backBtn) backBtn.onclick = () => { state.activeDmPeer = null; state.dmDraftFile = null; state.dmP2pNotice = ''; renderApp(); };

  document.querySelectorAll('[data-dm-ttl]').forEach(b => b.onclick = () => { state.dmTtl = b.dataset.dmTtl; renderApp(); });
  document.querySelectorAll("[data-p2p-close]").forEach(b => b.onclick = () => {
  const pT = b.dataset.p2pClose; try { closePeer(pT); } catch (_) {}
  state.dmTransport = "relay"; state.dmP2pNotice = "";
  if (window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: "rtcx_" + Date.now(), type: "rtc_reject", fromTag: state.identity.tag, fromName: state.identity.nickname || "", toTag: pT });
  renderApp();
});
document.querySelectorAll("[data-p2p-accept]").forEach(b => b.onclick = async () => {
  const pT = b.dataset.p2pAccept, inc = state.incomingP2pOffers?.[pT]; if (!inc?.code) return;
  delete state.incomingP2pOffers[pT]; state.dmTransport = "p2p"; state.dmP2pNotice = "";
  const { onIn, onSt } = makeP2pHandlers(state, pT, `${inc.fromName || "User"} ${pT}`.trim(), renderApp);
  try { const ans = await acceptP2PCode(pT, inc.code, onIn, onSt); if (ans && window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: "rtca_" + Date.now(), type: "rtc_answer", fromTag: state.identity.tag, fromName: state.identity.nickname || "", toTag: pT, code: ans }); } catch (_) {}
  renderApp();
});
document.querySelectorAll("[data-p2p-reject]").forEach(b => b.onclick = () => {
  const pT = b.dataset.p2pReject; if (state.incomingP2pOffers) delete state.incomingP2pOffers[pT]; state.dmTransport = "relay"; state.dmP2pNotice = "";
  if (window.__phxRelayBridge && state.identity?.tag) window.__phxRelayBridge.sendPacket({ id: "rtcr_" + Date.now(), type: "rtc_reject", fromTag: state.identity.tag, fromName: state.identity.nickname || "", toTag: pT });
  renderApp();
});
document.querySelectorAll('[data-dm-mode]').forEach(b => b.onclick = () => {
    const nextMode = b.dataset.dmMode;
    const mT = (state.activeDmPeer?.match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || '';
    if (nextMode === 'p2p' && !isPeerInFirstCircle(state, mT)) {
      return;
    }
    state.dmP2pNotice = '';
    state.dmTransport = nextMode;
    if (nextMode === 'p2p' && mT) triggerAutoP2P(state, mT, renderApp);
    renderApp();
  });

  const attBtn = document.getElementById('dmThreadAttach');
  if (attBtn) attBtn.onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file';
    inp.onchange = () => {
      const f = inp.files && inp.files.item(0);
      if (!f) return;
      if (f.size > 50 * 1024 * 1024) { state.dmP2pNotice = state.lang === 'ru' ? 'Макс. размер файла — 50 МБ' : 'Max file size is 50 MB'; renderApp(); return; }
      state.dmP2pNotice = '';
      state.dmDraftFile = { name: f.name, size: f.size, type: f.type || 'application/octet-stream', data: URL.createObjectURL(f), rawFile: f };
      renderApp();
    };
    inp.click();
  };

  const clrF = document.getElementById('dmClearFile');
  if (clrF) clrF.onclick = () => { state.dmDraftFile = null; renderApp(); };

  document.querySelectorAll('[data-preview-dm]').forEach(el => el.onclick = () => {
      const m = (state.dmThreads[state.activeDmPeer] || new Array()).at(Number(el.dataset.previewDm));
      if (!m || !m.file || !m.file.data) return;
      const modal = document.getElementById('rewModal'), box = modal?.querySelector('.modal');
      if (!modal || !box) return;
      box.style.maxWidth = '680px';
      box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px"><strong style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(m.file.name)} <span style="color:var(--text-3);font-weight:400">(${fmtBytes(m.file.size)})</span></strong><span id="closeRew" class="status-edit-link" style="font-size:14px;color:var(--text-3);flex-shrink:0">\u2715</span></div><div style="text-align:center;margin-bottom:10px"><img src="${m.file.data}" style="max-width:100%;max-height:70vh;border-radius:8px;object-fit:contain"/></div><div style="display:flex;justify-content:flex-end"><span id="previewDlBtn" class="status-edit-link" style="font-size:12.5px;font-weight:600;color:var(--text-3)">${d.dl}</span></div>`;
      document.getElementById('closeRew').onclick = () => { box.style.maxWidth = ''; modal.classList.remove('open'); };
      document.getElementById('previewDlBtn').onclick = () => { const a = document.createElement('a'); a.href = m.file.data; a.download = m.file.name; a.click(); box.style.maxWidth = ''; modal.classList.remove('open'); };
      modal.classList.add('open');
    });
  document.querySelectorAll('[data-dl-dm]').forEach(el => el.onclick = () => {
    const m = (state.dmThreads[state.activeDmPeer] || new Array()).at(Number(el.dataset.dlDm));
    if (!m || !m.file || !m.file.data) return;
    const modal = document.getElementById('rewModal'), box = modal?.querySelector('.modal');
    if (!modal || !box) return;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><strong>${d.confirmDl}</strong><button class="pill-btn" id="closeRew">✕</button></div>
      <div style="font-size:13px;color:var(--text-2);margin-bottom:12px">${escHtml(m.file.name)} <span style="color:var(--text-3)">(${fmtBytes(m.file.size)})</span></div>
      <div style="display:flex;justify-content:flex-end"><span id="confirmDmDlBtn" class="status-edit-link" style="font-size:13px;font-weight:600;color:var(--text-3)">${d.dl}</span></div>`;
    document.getElementById('closeRew').onclick = () => modal.classList.remove('open');
    document.getElementById('confirmDmDlBtn').onclick = () => {
      const a = document.createElement('a');
      a.href = m.file.data;
      a.download = m.file.name;
      a.click();
      modal.classList.remove('open');
    };
    modal.classList.add('open');
  });

  const sendFn = () => {
    const inp = document.getElementById('dmThreadInput');
    const val = inp?.value.trim() || '';
    if (!val && !state.dmDraftFile) return;
    const fObj = state.dmDraftFile || null;
    const rawBlob = fObj?.rawFile || null;
    const cleanFileObj = fObj ? { name: fObj.name, size: fObj.size, type: fObj.type || 'application/octet-stream', data: fObj.data } : null;
    const peer = state.activeDmPeer;
    state.dmThreads[peer] = state.dmThreads[peer] || new Array();
    const ttlMap = { '1h': 3600000, '24h': 86400000, '7d': 604800000 };
    const ttlMs = ttlMap[state.dmTtl] || 0;
    const nowTs = Date.now(), pktId = "dm_" + nowTs + "_" + Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, "0")).join("");
    const activeMode = state.dmTransport || 'relay';
    const useP2pDirect = Boolean(activeMode === 'p2p' && isPeerInFirstCircle(state, (peer.match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || "") && isPeerConnected((peer.match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || ""));
    const CHUNK = useP2pDirect ? (32 * 1024) : (256 * 1024);
    const totalChunks = rawBlob ? Math.max(1, Math.ceil(rawBlob.size / CHUNK)) : 0;
    const msgEntry = { pktId, mine: true, text: val, file: cleanFileObj, fileProgress: rawBlob ? { sent: 0, total: totalChunks, done: false, acked: false, failed: false, p2p: useP2pDirect } : null, ts: nowTs, ttlMs, time: 'now' };
    state.dmThreads[peer].push(msgEntry);
    const summary = fObj ? (val ? val + ' [' + fObj.name + ']' : d.file + ': ' + fObj.name) : val;
    const pTagMatch = (peer.match(/#[0-9A-Fa-f]{4}/) || [])[0] || '';
    state.msgs = (state.msgs || []).filter(x => !(x.from === peer || (pTagMatch && String(x.from || '').includes(pTagMatch)) || (pTagMatch && x.tag === pTagMatch)));
    state.msgs.unshift({ id: nowTs, from: peer, tag: pTagMatch, text: summary, time: 'now', unread: false });
    const mTag = (peer.match(/#[0-9A-Fa-f]{4}/) || Array.of())[0] || "";
    if (!rawBlob) {
      if (activeMode === 'p2p' && isPeerInFirstCircle(state, mTag)) {
        const sentDirect = sendP2PPacket(mTag || peer, { id: pktId, type: 'dm', text: val, file: null, ts: nowTs, ttlMs });
        if (!sentDirect) { msgEntry.queuedP2p = true; triggerAutoP2P(state, mTag, renderApp); }
      } else if (mTag && window.__phxRelayBridge) {
        window.__phxRelayBridge.sendPacket({ id: pktId, type: "dm", ts: nowTs, ttlMs, fromTag: state.identity?.tag || "", fromName: state.identity?.nickname || "", toTag: mTag, text: summary });
      }
    } else if (mTag) {
      (async () => {
        for (let idx = 0; idx < totalChunks; idx++) {
          if (msgEntry.fileProgress?.aborted) break;
          const slice = rawBlob.slice(idx * CHUNK, (idx + 1) * CHUNK);
          const buf = await slice.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let bin = "";
          for (let j = 0; j < bytes.length; j += 8192) bin += String.fromCharCode(...bytes.subarray(j, j + 8192));
          const b64 = btoa(bin);
          const fileMeta = { fileId: pktId, name: cleanFileObj.name, mime: cleanFileObj.type, size: cleanFileObj.size, index: idx, total: totalChunks, b64, caption: val };
          if (useP2pDirect) { const okP2p = sendP2PPacket(mTag, { id: pktId + "_" + idx, type: "dm_fchunk", fileId: pktId, fileMeta, ts: nowTs, ttlMs }); if (!okP2p) { if (msgEntry.fileProgress) msgEntry.fileProgress.failed = true; renderApp(); break; } await new Promise(r => setTimeout(r, 20)); }
          else if (window.__phxRelayBridge) { await window.__phxRelayBridge.sendPacket({ id: pktId + "_" + idx, type: "dm_fchunk", fromTag: state.identity?.tag || "", fromName: state.identity?.nickname || "", toTag: mTag, fileId: pktId, fileMeta, ts: nowTs, ttlMs }); await new Promise(r => setTimeout(r, 35)); }
          if (msgEntry.fileProgress) { msgEntry.fileProgress.sent = idx + 1; if (idx + 1 >= totalChunks) { msgEntry.fileProgress.done = true; if (useP2pDirect) msgEntry.fileProgress.acked = true; } renderApp(); }
        }
      })();
    }
    state.dmDraftFile = null;
    state.dmDraftText = '';
    state._dmKeepFocus = true;
    renderApp();
  };

  const clrChat = document.getElementById('dmClearChat');
  if (clrChat) clrChat.onclick = () => {
    const peer = state.activeDmPeer;
    if (!peer) return;
    const mTag = (peer.match(/#[0-9A-Fa-f]{4}/) || [])[0] || '';
    state.dmThreads[peer] = [{ deleted: true, mine: true, text: '—', time: 'now' }];
    const ex = state.msgs.find(x => x.from === peer || (x.from || '').includes(peer));
    if (ex) { ex.text = '—'; ex.unread = false; }
    if (mTag && window.__phxRelayBridge) {
      window.__phxRelayBridge.sendPacket({ id: 'dmclr_' + Date.now(), type: 'dm_clear', fromTag: state.identity?.tag || '', toTag: mTag });
    }
    renderApp();
  };
  document.querySelectorAll('[data-del-dm]').forEach(el => el.onclick = () => {
    const peer = state.activeDmPeer;
    const idx = Number(el.dataset.delDm);
    if (!peer || !Array.isArray(state.dmThreads[peer]) || !state.dmThreads[peer][idx]) return;
    const mTag = (peer.match(/#[0-9A-Fa-f]{4}/) || [])[0] || '';
    const curMsg = state.dmThreads[peer][idx];
    const targetId = curMsg.pktId || '';
    if (curMsg.fileProgress) curMsg.fileProgress.aborted = true;
    if (curMsg.mine && targetId && (curMsg.file || curMsg.fileProgress) && window.__phxRelayBridge) {
      window.__phxRelayBridge.sendPacket({ id: "ack_" + targetId + "_" + Date.now(), type: "dm_file_ack", fromTag: state.identity?.tag || "", toTag: mTag, fileId: targetId });
    }
    state.dmThreads[peer][idx] = { ...curMsg, deleted: true, text: '—', file: null, fileProgress: null };
    const last = state.dmThreads[peer][state.dmThreads[peer].length - 1];
    const ex = state.msgs.find(x => x.from === peer || (x.from || '').includes(peer));
    if (ex) ex.text = last ? (last.deleted ? '—' : (last.text || (last.file ? last.file.name : ''))) : '—';
    if (mTag && targetId && window.__phxRelayBridge) {
      window.__phxRelayBridge.sendPacket({ id: 'dmdel_' + Date.now(), type: 'dm_delete', fromTag: state.identity?.tag || '', toTag: mTag, targetPktId: targetId });
    }
    renderApp();
  });

  const sBtn = document.getElementById('dmThreadSend');
  if (sBtn) sBtn.onclick = sendFn;
  const tInp = document.getElementById('dmThreadInput');
  if (tInp) {
    tInp.oninput = () => { state.dmDraftText = tInp.value; };
    tInp.onfocus = () => { state._dmFocus = true; };
    tInp.onblur = () => { state._dmFocus = false; };
    tInp.onkeydown = (e) => {
      if ((e.key === 'Enter' || e.code === 'Enter' || e.keyCode === 13) && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendFn();
      }
    };
    if (state._dmFocus) {
      const pos = tInp.value.length;
      tInp.focus();
      try { tInp.setSelectionRange(pos, pos); } catch (_) {}
    }
  }
  const pProfBtn = document.getElementById('dmOpenPeerProfile');
  if (pProfBtn) pProfBtn.onclick = () => {
    const peer = state.activeDmPeer || '';
    const m = peer.match(/#[0-9A-Za-zА-Яа-я]{4}|[a-z0-9.-]+\.[a-z]{2,}/i);
    const tg = m ? m[0] : '';
    if (!tg || tg === '#••••') return;
    state.prevView = 'messages';
    state.viewUserTag = (tg === state.identity?.tag) ? null : tg;
    state.view = 'profile';
    renderApp();
  };
  const sc = document.getElementById('dmChatScroll');
  if (sc) requestAnimationFrame(() => { sc.scrollTop = sc.scrollHeight; });
}
