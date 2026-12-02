// Web edition shim: loaded after ui.js and before drums.js. Gives drums.js the little host it expects from index.html.
// Everything here is best effort: a failure must never stop the drum machine.
(() => {
  // ui.js is built with a truthy `native` (drums.js returns at once without it), so its bridge calls land here instead.
  window.api = async path => path === "/drums/tv" ? { connected: false, showing: false } : { ok: true };
  const BUZZ = { tick: 8, touch: 10, tap: 20, press: 35, edge: [25, 40, 25], success: 15, error: [30, 50, 30] };
  window.haptic = kind => { try { if (navigator.vibrate && hapticsOn() && BUZZ[kind]) navigator.vibrate(BUZZ[kind]); } catch { /* no vibration */ } };
  window.pageLog = () => {};

  // The page host: drums.js puts its page after #detail and asks for route(), EXTRA and TAB_OF.
  document.body.insertAdjacentHTML("afterbegin", '<main id="detail" hidden></main>');
  window.EXTRA = {};
  window.TAB_OF = {};
  window.route = () => { const m = $("drums"); if (m) { m.hidden = false; window.EXTRA.drums?.(); } };

  // Screen Wake Lock while the beat plays: drums.js tells the app so through /drums/awake {on}, and every 5 s while playing.
  let lock = null, want = false;
  const hold = async () => { if (!want || lock || !navigator.wakeLock) return; try { lock = await navigator.wakeLock.request("screen"); lock.addEventListener?.("release", () => { lock = null; }); } catch { lock = null; } };
  const awakeApi = window.api;
  window.api = async (path, body) => {
    if (path === "/drums/awake") { want = !!body?.on; if (want) hold(); else if (lock) { try { lock.release(); } catch { /* gone */ } lock = null; } }
    return awakeApi(path, body);
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) hold(); });

  // An "unlock the sound" card when the browser has put the audio context to sleep (after the page was in the background, say).
  const E = () => window.DRUMS?.engine;
  function unlock() {
    let box = document.getElementById("audio-unlock");
    const c = E()?.ctx;
    if (!c || c.state === "running" || !E().playing) { box?.remove(); return; }
    if (box) return;
    document.body.insertAdjacentHTML("beforeend", '<div id="audio-unlock" role="dialog" aria-label="Start the sound"><button id="audio-unlock-go">Start sound</button></div>');
    const go = document.getElementById("audio-unlock-go"); go.onclick = () => { try { c.resume(); } catch { /* ignore */ } document.getElementById("audio-unlock")?.remove(); }; go.focus();
  }
  setInterval(unlock, 1000);

  // A TV remote: arrows move the focus to the nearest control in that direction, OK (Enter) is a click on a button. A slider keeps left and right for itself.
  const FOCUSABLE = 'button:not([disabled]), select, input:not([disabled]), a[href]';
  addEventListener("keydown", e => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!dir) return;
    const cur = document.activeElement;
    if (cur && (cur.matches("input[type=range]") && dir[0] || cur.matches("select"))) return;   // the slider or list uses this key itself
    const all = [...document.querySelectorAll(FOCUSABLE)].filter(n => n.offsetParent && !n.closest("[hidden]"));
    if (!cur || cur === document.body || !all.includes(cur)) { (all[0])?.focus(); e.preventDefault(); return; }
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bestScore = Infinity;
    for (const n of all) {
      if (n === cur) continue;
      const b = n.getBoundingClientRect(), dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy;
      const along = dx * dir[0] + dy * dir[1], across = Math.abs(dir[0] ? dy : dx);
      if (along <= 1) continue;
      const score = along + across * 2.5;
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: "nearest" }); e.preventDefault(); }
  });

  // Show the page once drums.js has registered itself.
  document.addEventListener("DOMContentLoaded", () => { route(); document.getElementById("drums-play")?.focus({ preventScroll: true }); });

  // Offline copy, on https or localhost only; any failure is ignored.
  try { if (navigator.serviceWorker && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch { /* no service worker */ }
})();
