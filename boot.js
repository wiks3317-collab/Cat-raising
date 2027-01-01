// 啟動：splash、SW、重新整理按鈕
const splash = document.getElementById("splash");
if (matchMedia("(prefers-reduced-motion: reduce)").matches) splash.remove();
else setTimeout(() => { splash.classList.add("done"); setTimeout(() => splash.remove(), 350); }, 1150);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").then(reg => {
    reg.update();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update(); });
  }).catch(() => {});
}
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
if (standalone) {
  const btn = document.getElementById("reloadBtn");
  btn.hidden = false;
  btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 3v5h-5"/></svg>';
  btn.addEventListener("click", () => location.reload());
}
import("./app.js?v=10");
