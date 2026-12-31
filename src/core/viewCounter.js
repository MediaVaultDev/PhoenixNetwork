const timers = new Map();
let observer = null;
export function setupAdaptiveViewCounter(state, onCounted) {
  if (window.__phoenixGuestMode) return;
  if (observer) { observer.disconnect(); observer = null; }
  timers.forEach((t) => clearTimeout(t));
  timers.clear();
  if (state.stealthMode) return;
  state.viewedPosts = state.viewedPosts || {};
  observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const pid = entry.target.dataset.postCard;
      if (!pid || state.viewedPosts[pid]) return;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.6 && document.visibilityState === "visible") {
        if (!timers.has(pid)) {
          const post = (state.posts || new Array()).find((p) => String(p.id) === String(pid));
          const myT = String(state.identity?.tag || '').trim().toUpperCase();
          if (!post || (myT && String(post.tag || '').trim().toUpperCase() === myT)) return;
          const isArticle = Boolean(post.articleTitle) || (post.text || "").length >= 500;
          const tid = setTimeout(() => {
            timers.delete(pid);
            if (document.visibilityState !== "visible" || state.stealthMode || state.viewedPosts[pid]) return;
            state.viewedPosts[pid] = Date.now();
            post.views = (post.views || 0) + 1;
            onCounted && onCounted(pid, post.views);
          }, isArticle ? 60000 : 10000);
          timers.set(pid, tid);
        }
      } else if (timers.has(pid)) {
        clearTimeout(timers.get(pid));
        timers.delete(pid);
      }
    });
  }, { threshold: 0.6 });
  document.querySelectorAll("[data-post-card]").forEach((el) => observer.observe(el));
}
