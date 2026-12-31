export function initGestures(state, renderApp) {
  if (window.__phxGesturesInit) return;
  window.__phxGesturesInit = true;

  const TAB_ORDER = ["home", "messages", "notifications", "bookmarks", "profile"];

  function navigateBack() {
    const ov = document.getElementById("phxMediaOverlay");
    if (ov) { ov.remove(); return true; }

    const openModal = document.querySelector(".modal-backdrop.open");
    if (openModal) {
      openModal.classList.remove("open");
      const box = openModal.querySelector(".modal");
      if (box) box.style.maxWidth = "";
      return true;
    }

    if (state.view === "messages" && state.activeDmPeer) {
      state.activeDmPeer = "";
      renderApp();
      return true;
    }
    if (state.view === "post") {
      state.activePostId = null;
      state.view = "home";
      renderApp();
      return true;
    }
    if (state.view === "profile" && state.profileTag) {
      state.profileTag = "";
      state.view = "home";
      renderApp();
      return true;
    }
    if (state.view !== "home") {
      state.view = "home";
      renderApp();
      return true;
    }
    return false;
  }

  window.__phxNavigateBack = navigateBack;

  // 1. Touch-жесты: возврат от левого края, свайп вкладок на мобильных/планшетах и pull-to-refresh
  let sx = 0, sy = 0, st = 0, fromEdge = false, atTop = false, ignoreTouch = false;
  let ptrPill = null;

  function showPtr(dy) {
    if (!ptrPill) {
      ptrPill = document.createElement("div");
      ptrPill.style.cssText = "position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:9999;padding:5px 14px;border-radius:999px;background:var(--surface-2);border:1px solid var(--line);color:var(--amber);font-size:11.5px;font-weight:600;box-shadow:0 6px 20px rgba(0,0,0,.35);pointer-events:none;transition:opacity .15s";
      document.body.appendChild(ptrPill);
    }
    ptrPill.textContent = dy > 95
      ? (state.lang === "ru" ? "Отпустите для обновления ↻" : "Release to refresh ↻")
      : (state.lang === "ru" ? "Потяните вниз..." : "Pull to refresh...");
    ptrPill.style.opacity = "1";
  }

  function hidePtr() {
    if (ptrPill) { ptrPill.style.opacity = "0"; }
  }

  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { ignoreTouch = true; return; }
    const target = e.target;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.closest("video, .no-swipe"))) {
      ignoreTouch = true;
      return;
    }
    ignoreTouch = false;
    const t = e.touches[0];
    sx = t.clientX;
    sy = t.clientY;
    st = Date.now();
    fromEdge = sx <= 48;
    atTop = (window.scrollY || document.documentElement.scrollTop || 0) <= 2;
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    if (ignoreTouch || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (atTop && dy > 28 && Math.abs(dx) < 35 && state.view === "home") {
      showPtr(dy);
    } else if (ptrPill && ptrPill.style.opacity === "1") {
      hidePtr();
    }
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    hidePtr();
    if (ignoreTouch || !e.changedTouches.length) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const dt = Date.now() - st;

    // Pull-to-refresh вверху ленты
    if (atTop && dy > 95 && absX < 45 && state.view === "home") {
      if (window.__phxRelayBridge && typeof window.__phxRelayBridge.syncNow === "function") {
        window.__phxRelayBridge.syncNow();
      }
      renderApp();
      return;
    }

    if (dt > 650 || absX < 68 || absY > absX * 0.58) return;

    // Возврат назад свайпом от левого края (смартфоны и планшеты)
    if (fromEdge && dx > 68) {
      navigateBack();
      return;
    }

    // Переключение основных вкладок свайпом на смартфонах/планшетах (< 900px)
    if (window.innerWidth <= 900 && !document.querySelector(".modal-backdrop.open") && !document.getElementById("phxMediaOverlay")) {
      if (state.view === "messages" && state.activeDmPeer && dx > 85) {
        navigateBack();
        return;
      }
      if ((state.view === "post" || (state.view === "profile" && state.profileTag)) && dx > 85) {
        navigateBack();
        return;
      }
      const curIdx = TAB_ORDER.indexOf(state.view);
      if (curIdx !== -1 && !(state.view === "profile" && state.profileTag)) {
        const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
        if (nextIdx >= 0 && nextIdx < TAB_ORDER.length) {
          state.profileTag = "";
          state.activeDmPeer = "";
          state.view = TAB_ORDER[nextIdx];
          renderApp();
        }
      }
    }
  }, { passive: true });

  // 2. Трекпад Linux / macOS: горизонтальный жест двумя пальцами влево для возврата назад
  let wheelAcc = 0, wheelTimer = null, lastWheelBack = 0;
  window.addEventListener("wheel", (e) => {
    const target = e.target;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
    if (Math.abs(e.deltaX) > 18 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.6) {
      wheelAcc += e.deltaX;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { wheelAcc = 0; }, 140);
      if (wheelAcc < -130 && Date.now() - lastWheelBack > 450) {
        wheelAcc = 0;
        if (navigateBack()) lastWheelBack = Date.now();
      }
    }
  }, { passive: true });
}
