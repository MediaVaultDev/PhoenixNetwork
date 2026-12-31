import { getT } from "../core/i18n.js?v=1220";

const MEDIA_PACKS = {
  en: ["Media library is empty", "Add file", "Remove"],
  ru: ["В медиатеке пока пусто", "Добавить файл", "Убрать"],
  zh: ["媒体库为空", "添加文件", "移除"],
  "zh-tw": ["媒體庫為空", "新增檔案", "移除"],
  es: ["La mediateca está vacía", "Añadir archivo", "Quitar"],
  de: ["Mediathek ist leer", "Datei hinzufügen", "Entfernen"],
  fr: ["La médiathèque est vide", "Ajouter un fichier", "Retirer"],
  ar: ["مكتبة الوسائط فارغة", "إضافة ملف", "إزالة"],
  ja: ["メディアライブラリは空です", "ファイルを追加", "削除"],
  ko: ["미디어 라이브러리가 비어 있습니다", "파일 추가", "제거"]
};

function getMediaT(code) {
  const a = MEDIA_PACKS[code] || MEDIA_PACKS.en;
  return { empty: a[0], add: a[1], del: a[2] };
}

export function renderMediaHTML(state) {
  const t = getT(state.lang);
  const m = getMediaT(state.lang);
  const tab = state.mediaTab || "photo";
  const all = (state.userMedia || []).map(it => typeof it === "string" ? { src: it, type: "photo" } : it);
  const list = all.filter(x => x.type === tab);

  const header = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
    <div class="tabs" style="margin:0;border-bottom:none">
      <button class="tab ${tab === "photo" ? "active" : ""}" data-mtab="photo">${t.photo}</button>
      <button class="tab ${tab === "video" ? "active" : ""}" data-mtab="video">${t.video}</button>
    </div>
    <span id="mediaAddBtn" class="status-edit-link" style="font-size:12px;color:var(--amber)">+ ${m.add}</span>
  </div>`;

  if (!list.length) {
    return `<div class="card" style="padding:12px 14px">${header}<div style="padding:36px 0;text-align:center;font-size:13px;color:var(--text-3)">${m.empty}</div></div>`;
  }

  const grid = `<div class="media-grid">${list.map((it, i) => `<div class="media-cell" data-view-media="${i}" style="position:relative;padding:0;overflow:hidden;border-radius:6px">
    ${it.type === "video" ? `<video src="${it.src}" style="width:100%;height:100%;object-fit:cover;display:block"></video>` : `<img src="${it.src}" style="width:100%;height:100%;object-fit:cover;display:block"/>`}
    <span data-del-media="${i}" class="status-edit-link" style="position:absolute;top:5px;right:7px;font-size:12px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.85)" title="${m.del}">✕</span>
  </div>`).join("")}</div>`;
  return `<div class="card" style="padding:12px 14px">${header}${grid}</div>`;
}

export function bindMediaEvents(state, renderApp) {
  const addBtn = document.getElementById("mediaAddBtn");
  if (addBtn) addBtn.onclick = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*,video/*";
    inp.onchange = () => {
      const f = inp.files && inp.files.item(0);
      if (!f) return;
      const isVid = f.type.startsWith("video/");
      const r = new FileReader();
      r.onload = () => {
        state.userMedia = state.userMedia || [];
        if (isVid) {
          state.userMedia.unshift({ src: r.result, type: "video" });
          state.mediaTab = "video";
          renderApp();
          return;
        }
        if (f.type === "image/gif") { state.userMedia.unshift({ src: r.result, type: "photo" }); state.mediaTab = "photo"; renderApp(); return; }
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas");
          c.width = img.width; c.height = img.height;
          c.getContext("2d").drawImage(img, 0, 0);
          state.userMedia.unshift({ src: c.toDataURL("image/jpeg", 0.9), type: "photo" });
          state.mediaTab = "photo";
          renderApp();
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    };
    inp.click();
  };

  document.querySelectorAll("[data-del-media]").forEach(el => el.onclick = (e) => {
    e.stopPropagation();
    const tab = state.mediaTab || "photo";
    const all = (state.userMedia || []).map(it => typeof it === "string" ? { src: it, type: "photo" } : it);
    const target = all.filter(x => x.type === tab)[Number(el.dataset.delMedia)];
    if (!target) return;
    state.userMedia = all.filter(x => x !== target);
    renderApp();
  });

  document.querySelectorAll("[data-view-media]").forEach(el => el.onclick = () => {
    const tab = state.mediaTab || "photo";
    const all = (state.userMedia || []).map(it => typeof it === "string" ? { src: it, type: "photo" } : it);
    const item = all.filter(x => x.type === tab)[Number(el.dataset.viewMedia)];
    if (!item) return;
    const ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:1000;background:rgba(3,7,18,0.65);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:24px";
    ov.innerHTML = item.type === "video"
      ? `<video src="${item.src}" controls autoplay style="max-width:90vw;max-height:85vh;border-radius:8px;box-shadow:0 20px 50px rgba(0,0,0,0.65)"></video>`
      : `<img src="${item.src}" style="max-width:90vw;max-height:85vh;border-radius:8px;box-shadow:0 20px 50px rgba(0,0,0,0.65)"/>`;
    ov.onclick = (ev) => { if (ev.target === ov) ov.remove(); };
    document.body.appendChild(ov);
  });
}
