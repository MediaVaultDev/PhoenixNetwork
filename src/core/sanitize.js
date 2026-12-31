const MAP = { 38: "&amp;", 60: "&lt;", 62: "&gt;", 34: "&quot;", 39: "&#39;" };
export function escHtml(str) {
  return String(str ?? "").replace(/[&<>"\x27]/g, (c) => MAP[c.charCodeAt(0)]);
}
export function safeUrl(url) {
  const s = String(url ?? "").trim();
  return /^(https?:|monero:|dash:|zcash:|blob:|data:image\/|data:video\/)/i.test(s) ? s : "";
}
