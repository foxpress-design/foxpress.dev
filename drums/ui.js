// Shared by index.html and advanced.html: small helpers, the slider/knob controls, and the throttled sender.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Skins: one look for every page, picked on the home screen and remembered on this device. Each is a block of rules at the end of ui.css.
// Both pages set data-skin in their <head> (from ?skin= or the stored choice) so the first paint is already right; this checks and keeps it.
const SKINS = { default: "Default", synth: "Synth panel", rack: "Modular rack", padd: "PADD" };
function setSkin(name) {
  const skin = Object.hasOwn(SKINS, name) ? name : "default";
  document.documentElement.dataset.skin = skin;
  try { localStorage.skin = skin; } catch { /* storage is off (private browsing): the skin lasts until the page closes */ }
  // The browser's toolbar and the iPhone app's strip behind the clock take the page background's colour.
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
}
setSkin(document.documentElement.dataset.skin);
// Big type: everything 1.4 times larger (text, emoji, controls), for eyes that need it. Works with every skin, remembered on this device,
// and ?big=1 or ?big=0 in the address sets it. The rules are at the very end of ui.css.
function setBig(on) {
  document.documentElement.toggleAttribute("data-big", on);
  try { localStorage.big = on ? "1" : "0"; } catch { /* storage is off: it lasts until the page closes */ }
}
setBig(document.documentElement.hasAttribute("data-big"));
// Vertical sliders: a light's colour, brightness and white sliders stand upright (up means more). Home tiles still dim sideways.
// Page-only, so it works in a browser too; remembered on this device, and ?vertical=1 or ?vertical=0 sets it. The rules are at the very end of ui.css.
function setVertical(on) {
  document.documentElement.toggleAttribute("data-vertical", on);
  try { localStorage.vertical = on ? "1" : "0"; } catch { /* storage is off: it lasts until the page closes */ }
}
setVertical(document.documentElement.hasAttribute("data-vertical"));

const native = { postMessage: async () => ({}) };   // set inside the iPhone app, where Swift answers instead of a server
// Haptics, in the iPhone app only: a browser has no Taptic Engine, so there the call does nothing. The app knows seven kinds and ignores any other:
// touch (soft: a finger lands on a tile, slider or ring), tap (medium: a switch or button), press (heavy: Party, a pattern), tick (crisp: a detent while
// dragging, a bulb picked), edge (double heavy: a drag reached an end), success (a light confirmed the change), error (a change was not confirmed).
// A tick within 25 ms of any other haptic is dropped, so a fast drag cannot queue calls.
let hapticAt = 0;
const hapticsOn = () => { try { return localStorage.haptics !== "0"; } catch { return true; } };   // this phone's choice (Settings); on unless switched off
const beatOn = () => { try { return localStorage.beat === "1"; } catch { return false; } };   // the tap with each pattern step on a light's page: off unless switched on (Settings)
function setBeat(on) { try { localStorage.beat = on ? "1" : "0"; } catch { /* storage is off: nothing to keep */ } }
function setHaptics(on) { try { localStorage.haptics = on ? "1" : "0"; } catch { /* storage is off: nothing to keep */ } }
// Choices kept on this phone: the shortcuts (an ordered list of ids, and the ids switched off) and the navigation pad. Storage can be unavailable (private
// browsing, a preview), so every read and write is guarded and a missing or damaged value reads as "not set".
// Eight of these are kept per home (a second home has its own shortcuts, TV apps and so on): homeKey leaves the first home's names as they were.
let HOME = "home";   // the current home's id, set from /homes before the first paint (app only; a browser is always "home")
const HOME_KEYS = ["shortcuts", "shortcutsHidden", "shortcutRows", "tvApps", "tvInputs", "tvInputOrder", "tvInputList", "floorOrder"];
const homeKey = k => HOME !== "home" && HOME_KEYS.includes(k) ? k + "@" + HOME : k;
const storedList = key => { try { const v = JSON.parse(localStorage.getItem(homeKey(key))); return Array.isArray(v) ? v : null; } catch { return null; } };
const storeList = (key, list) => { try { localStorage.setItem(homeKey(key), JSON.stringify(list)); } catch { /* storage is off: the choice lasts until the page closes */ } };
const storedMap = key => { try { const v = JSON.parse(localStorage.getItem(homeKey(key))); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; } };
const storeMap = (key, map) => { try { localStorage.setItem(homeKey(key), JSON.stringify(map)); } catch { /* storage is off */ } };
const NAVPADS = { combined: "Combined", dpad: "D-pad", touchpad: "Touchpad" };
const navPad = () => { try { const v = new URLSearchParams(location.search).get("navpad") ?? localStorage.getItem("navPad"); return Object.hasOwn(NAVPADS, v) ? v : "combined"; } catch { return "combined"; } };   // ?navpad= is for previews
const setNavPad = v => { try { localStorage.setItem("navPad", v); } catch { /* storage is off */ } };
const TVKEYBOARDS = { ios: "iPhone keyboard", inapp: "In-app keys" };   // Settings, Remote, TV keyboard: how Type on TV takes its letters
const tvKeyboard = () => { try { const v = new URLSearchParams(location.search).get("tvkeyboard") ?? localStorage.getItem("tvKeyboard"); return Object.hasOwn(TVKEYBOARDS, v) ? v : "ios"; } catch { return "ios"; } };   // ?tvkeyboard= is for previews
const setTvKeyboard = v => { try { localStorage.setItem("tvKeyboard", v); } catch { /* storage is off */ } };
const kidOn = () => { try { return localStorage.getItem("kidMode") === "1"; } catch { return false; } };   // Kid mode (Settings): this phone is kept in the app by Guided Access; off unless switched on
const setKid = on => { document.documentElement.toggleAttribute("data-kid", on); try { localStorage.setItem("kidMode", on ? "1" : "0"); } catch { /* storage is off: it lasts until the page closes */ } };
const NOWPLAYING = { dock: "Above tab bar", inline: "Under House card" };   // where the now-playing card sits (index.html); ?nowplaying= is for previews
const nowPlacing = () => { try { const v = new URLSearchParams(location.search).get("nowplaying") ?? localStorage.getItem("nowPlaying"); return Object.hasOwn(NOWPLAYING, v) ? v : "dock"; } catch { return "dock"; } };
const setNowPlacing = v => { try { localStorage.setItem("nowPlaying", v); } catch { /* storage is off */ } };
function haptic(kind) {
  if (!native || !hapticsOn() || kind === "tick" && performance.now() - hapticAt < 25) return;
  hapticAt = performance.now();
  native.postMessage({ path: "/haptic", body: { kind } }).catch(() => {});
}
// Diagnostics: one line from the page into the app's own log file, which reads "PAGE <text>" (see CLAUDE.md for how to fetch it). Nothing happens in a browser.
const pageLog = text => { if (native) native.postMessage({ path: "/log", body: { text: String(text) } }).catch(() => {}); };
// Draw on the TV (index.html, #egg): where the finger is on the pad (fractions 0 to 1) is a colour. Across is the hue (0 to 360, full saturation), up is brighter (10 to 100:
// never below 10, a bulb shows the wrong colour under about 12 percent). makeThrottle(minMs, now) answers "may this call go?": true at most once in minMs, and the function given, if any, runs only then.
const padColour = (x, y) => ({ hue: Math.min(360, Math.max(0, x * 360)), bri: Math.min(100, Math.max(10, 10 + (1 - y) * 90)) });
function makeThrottle(minMs, now = () => performance.now()) {
  let last = -Infinity;
  return fn => { if (now() - last < minMs) return false; last = now(); fn?.(); return true; };
}
// Every button and drop-down taps, unless a more particular handler has just fired its own (those run first: they sit lower in the page).
document.addEventListener("click", e => { if (e.target.closest("button, a.btn") && performance.now() - hapticAt > 30) haptic("tap"); });
document.addEventListener("change", e => { if (e.target.matches("select")) haptic("tap"); });
async function api(path, body) {
  if (native) { const j = await native.postMessage({ path, body: body ?? null }); if (j?.error) throw Object.assign(new Error(j.error), j); return j; }
  const r = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined).catch(e => { showMaintenance(); throw e; });   // only "cannot reach the server" lands here, not an HTTP error
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "Request failed"), j);   // the reply's other fields (canForce) ride along on the error
  return j;
}

// When the server cannot be reached (restarting, or this device is off the network) cover the page with a note, and reload as soon as it answers.
// maintenance.gif is optional (the owner can drop one in the repo folder); asking for it now keeps it in memory, so it can still show with the server down.
const maintGif = new Image();
const MAINT = ["Someone is poking the wiring. Back in a moment.", "The lights are having a little lie down.", "Hold that thought. The server is putting its trousers back on.", "Upgrades in progress. Sparks are normal. Probably.", "Claude is under the bonnet with a spanner."];
let probing = false;
async function showMaintenance() {
  if (native) return;
  if ($("maint") || probing) return;
  // A rejected fetch is not always "server down": iOS cancels pending requests when the Home Screen app resumes, and a navigation aborts them.
  // Ask the server once more, and cover the page only if that fails too.
  probing = true;
  const up = await fetch("/api/devices", { cache: "no-store" }).then(() => true, () => false);
  probing = false;
  if (up || $("maint")) return;
  const art = maintGif.complete && maintGif.naturalWidth > 0 ? `<img src="/maintenance.gif" alt="">` : `<div class="scene" aria-hidden="true"><span class="bulb">&#128161;</span><span class="spanner">&#128295;</span></div>`;
  document.body.insertAdjacentHTML("beforeend", `<div id="maint" role="status">${art}<p>${MAINT[Math.floor(Math.random() * MAINT.length)]}</p><small>Checking again every 2 seconds.</small></div>`);
  setInterval(() => fetch("/api/devices", { cache: "no-store" }).then(() => location.reload(), () => {}), 2000);
}

// One numeric control: a knob (kind "hue", "big hue" or "plain") or a slider (kind "" or a slider class).
function ctl(name, [lo, hi, def, step = 1, unit = ""], attrs, kind = "") {
  const isKnob = /hue|plain/.test(kind) && !/slider/.test(kind);
  const input = `<input type="range" ${attrs} ${isKnob ? "" : `class="${kind}"`} min="${lo}" max="${hi}" step="${step}" value="${def}" data-unit="${unit}" aria-label="${esc(name)}">`;
  return isKnob
    ? `<div class="ctl k"><div class="knob ${kind}"><i></i>${input}</div><span>${esc(name)}</span><output></output></div>`
    : `<label><span>${esc(name)}<output></output></span>${input}</label>`;
}
// Keep the readout, slider fill and knob pointer in step with the input's value.
function sync(inp) {
  const lo = +inp.min, hi = +inp.max, frac = (inp.value - lo) / (hi - lo);
  inp.closest(".ctl, label")?.querySelector("output")?.replaceChildren(inp.value + (inp.dataset.unit || ""));
  inp.style.setProperty("--fill", frac * 100 + "%");
  inp.closest(".knob")?.style.setProperty("--a", frac * 360 + "deg");
}
const syncAll = (root = document) => root.querySelectorAll("input[type=range]").forEach(sync);
// A slider or knob the user moves: a tick for each twentieth of its range it enters, a firmer one at either end. Only input events call this, and
// setting .value from the page (fillControls) fires none, so a screen filling in never ticks.
const lastStep = new WeakMap();
function detent(inp) {
  const lo = +inp.min, hi = +inp.max, at = inp.value <= lo ? "lo" : inp.value >= hi ? "hi" : Math.round((inp.value - lo) / (hi - lo) * 20);
  if (lastStep.get(inp) === at) return;
  lastStep.set(inp, at);
  haptic(at === "lo" || at === "hi" ? "edge" : "tick");
}
document.addEventListener("input", e => { if (e.target.type === "range") { sync(e.target); detent(e.target); } });

// Knob dragging: the angle from the knob's centre (0 at the top, clockwise) picks the value. A ring's hole holds something of its own to tap, so a press there is not a turn.
let turning = null;
function turn(e) {
  const r = turning.getBoundingClientRect(), inp = turning.querySelector("input");
  const ang = (Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180 / Math.PI + 360) % 360;
  const lo = +inp.min, hi = +inp.max, step = +inp.step || 1;
  inp.value = Math.round((lo + ang / 360 * (hi - lo)) / step) * step;
  inp.dispatchEvent(new Event("input", { bubbles: true })); // same event a slider fires while dragging
}
document.addEventListener("pointerdown", e => { const k = e.target.closest(".knob"); if (k && !e.target.closest(".hole")) { turning = k; k.setPointerCapture(e.pointerId); k.querySelector("input").focus(); turn(e); } });
document.addEventListener("pointermove", e => turning && turn(e));
const release = () => { if (turning) { turning.querySelector("input").dispatchEvent(new Event("change", { bubbles: true })); turning = null; } };
document.addEventListener("pointerup", release);
document.addEventListener("pointercancel", release);   // a cancelled touch (iOS takes it for a scroll or a call) must let go too

// Light changes go through here: newest values win, one request at a time, about 4 a second.
// Faster than that queues up behind the bulbs' slow Wi-Fi and the light trails further behind the finger.
const outbox = new Map();
let pumping = false;
function liveSend(light, change) {
  const prev = { ...outbox.get(light) };
  // A newer fan flag clears a waiting off, as the app's Change.merged does: Fan off, then Oscillate within a quarter second is "on and oscillating".
  if (prev.on === false && !("on" in change) && ("osc" in change || "auto" in change || "night" in change)) delete prev.on;
  outbox.set(light, { ...prev, ...change, light });
  if (!pumping) pump();
}
async function pump() {
  pumping = true;
  while (outbox.size) {
    const [light, body] = outbox.entries().next().value;
    outbox.delete(light);
    const ok = await api("/api", body).then(() => true, () => false);
    window.afterSend?.(light, ok, body);   // the page that showed the change says how it went (index.html)
    await sleep(250);
  }
  pumping = false;
}

// TV input events (touchpad moves, scrolls, clicks, keys, typed text): not state, so no optimistic patch, no pending, no Sent/Confirmed marks, no haptic per move.
// One request in flight per TV (several in flight can reorder on the way); while one is out, waiting moves are summed (so are scrolls), consecutive typed pieces are joined
// (200 characters at most) and consecutive deletes added (100 at most), and keys, clicks and enters queue in order. A move or scroll never jumps over a key or click,
// and typed text never jumps over a delete. text, delete and enter wait for the TV: their answer's ime ({ ok } or { error }) goes to the callback given with each piece
// (once per piece, also when pieces were joined, as cb(ime, body): body is the joined body that was sent, one object shared by the group, so a page can apply an answer once);
// a failed send says so there and is never retried. cancelInput drops the waiting typed events of a TV (their callbacks never fire); a Roku's page uses it after a failure so the rest is not typed on a wrong base.
const TOUCH_GAIN = 1.6, SCROLL_GAIN = 0.5;   // finger px to TV px for the cursor, and for a scroll; tuned on the phone
const inputQ = new Map();                    // TV id -> the events waiting to go
function sendInput(id, body, cb) {
  const q = inputQ.get(id) ?? inputQ.set(id, { busy: false, items: [] }).get(id), last = q.items.at(-1);
  const k = "move" in body ? "move" : "scroll" in body ? "scroll" : null;
  const n = "text" in body ? "text" : "delete" in body ? "delete" : null, cap = n === "text" ? 200 : 100;
  const len = x => n === "text" ? x.length : x;
  if (k && last && k in last) last[k] = [last[k][0] + body[k][0], last[k][1] + body[k][1]];
  else if (n && last && n in last && len(last[n]) + len(body[n]) <= cap) { last[n] += body[n]; if (cb) (last.cbs ??= []).push(cb); }
  else q.items.push({ ...body, light: id, ...(cb ? { cbs: [cb] } : {}) });
  if (q.busy) return;
  q.busy = true;
  (async () => {
    while (q.items.length) {
      const { cbs = [], light, ...b } = q.items.shift();
      let ime = null;
      try { ime = (await api("/api", { ...b, light })).ime ?? { error: "Not sent. Is the TV on?", done: 0 }; } catch (e) { ime = { error: e.message || "Not sent", done: 0 }; }
      cbs.forEach(f => f(ime, b));
    }
    q.busy = false;
  })();
}

const cancelInput = id => { const q = inputQ.get(id); if (q) q.items = q.items.filter(i => !("text" in i || "delete" in i || "enter" in i)); };

// A light's state as a CSS colour, for swatches and the fixture preview.
// A TV or fan (state has vol or speed) has no colour: a neutral one, --device in ui.css.
// A state with neither hue nor temp (a Home Assistant plug, or a light that only dims) has no colour either: the same neutral.
const colourOf = s => !s.on ? "var(--light-off)" : "vol" in s || "speed" in s || !("hue" in s || "temp" in s) ? "var(--device, #8aa4b8)" : s.temp ? `hsl(${30 + (s.temp - 2000) / 45}, 100%, ${70 + (s.temp - 2000) / 180}%)` : `hsl(${s.hue ?? 0}, ${s.sat ?? 100}%, 55%)`;
// What a request to `target` does to a device, or null for nothing (the same rule as reaches() in server.mjs and Registry.swift). A light takes the
// body as it is. A TV or fan takes only its own keys when asked by its own id, and through anything else (the house, a floor, a room, a group) only an off.
const isLight = d => !OWN[d.kind];
// The TV is an LG or a Roku. A Roku has no absolute volume (stepVol: three keys, no maxVolume), no pointer and no CC.
const isTV = d => d.kind === "lgtv" || d.kind === "roku";
const stepVol = d => !!d && isTV(d) && d.maxVolume == null;
// Home Assistant (app only): what a device can do. No caps means a full light (every device from before HA). A switch (an HA entity that is not a light, a plug)
// is reached only by its own id and only with on: not even an off through the house, a floor, a room or a group (it may be a heater or a fridge). It stays isLight
// for the pages (a TV or fan is not, and goes to Remotes); isLamp is what the House, floors and rooms count.
const isSwitch = d => d.kind === "ha" && !String(d.entityId || "").startsWith("light.");
const capsOf = d => d.caps ?? ["onoff", "bri", "colour", "white"];
const isLamp = d => isLight(d) && !isSwitch(d);
const onOffOnly = d => isSwitch(d) || stepVol(d) || !capsOf(d).includes("bri");   // no dimming: the tile shows On and Off, and a slide on it does nothing
// key, move, scroll, click, text, delete and enter are the TV's input events (sendInput), not state: they take the same own-id rule.
const OWN = { lgtv: ["on", "bri", "mute", "input", "key", "move", "scroll", "click", "text", "delete", "enter"], dyson: ["on", "bri", "osc", "auto", "night"], roku: ["on", "input", "key", "text", "delete", "enter"] };
function reaches(d, target, body) {
  if (isSwitch(d)) return target === d.id && "on" in body ? { on: body.on } : null;
  if (isLight(d)) return body;
  if (target !== d.id) return !target.startsWith("room:") && body.on === false ? { on: false } : null;   // a room never reaches a TV or fan (its switch is for its lights); a floor and the house still switch them off
  const own = OWN[d.kind].filter(k => k in body);
  return own.length ? Object.fromEntries(own.map(k => [k, body[k]])) : null;
}
const REACH = { "out of range": "Out of range", unknown: "Checking...", error: "Not responding" };
// Why the Bluetooth lights cannot be reached, when the backend says so: the overview's optional "bluetooth" is "off" or "denied" ("ok", or
// missing, says nothing, and then a light is described by its reach alone). A Bluetooth light says why, and that beats its last reach, which
// can be old: the radio can go off after the last send. The backends do not send it yet (0.14.0), so until they do nothing here shows.
const BT = { off: "Bluetooth is off", denied: "Bluetooth is not allowed" };
const btWhy = bluetooth => Object.hasOwn(BT, bluetooth) ? BT[bluetooth] : undefined;
const reachText = (light, bluetooth) => (light.kind === "ble" && btWhy(bluetooth)) || REACH[light.state.reach];

// Quiet floors: before a manual change or a pattern start that reaches lights on a quiet floor, ask once. "names" are the quiet floors the
// change reaches (the pages work them out; House never reaches any). OK allows changes for ten minutes, Cancel refuses for three seconds
// (a slider drag fires many events). Kept in page memory only.
let quietOkUntil = 0, quietNoUntil = 0;
// The quiet name of a room: its floor when that floor is quiet, the room itself when it has no floor and some floor is quiet, else null. The server and the phone use the same rule.
const quietName = (data, room) => { const f = data.floors[room]; return f === undefined ? (data.quiet.length ? room : null) : data.quiet.includes(f) ? f : null; };
function askQuiet(names) {
  if (!names.length || Date.now() < quietOkUntil) return true;
  if (Date.now() < quietNoUntil) return false;
  pageLog("quiet question asked: " + names[0]);
  if (confirm(`${names[0]} is quiet. Change it anyway?`)) { quietOkUntil = Date.now() + 600000; return true; }
  quietNoUntil = Date.now() + 3000;
  return false;
}

// Line icons for the Remotes tab, drawn like the tab bar's (24 x 24, 2 px round strokes in currentColor, so skins and states colour them). A button that
// uses one keeps its word in aria-label and title.
const ICON = {
  tv: "M3 5h18v12H3zM8 21h8M12 17v4",
  fan: "M12 12c-2-4-2-8 1-9 3 1 2 5-1 9zM12 12c4-2 8-2 9 1-1 3-5 2-9-1zM12 12c2 4 2 8-1 9-3-1-2-5 1-9zM12 12c-4 2-8 2-9-1 1-3 5-2 9 1z",
  up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6", left: "M15 6l-6 6 6 6", right: "M9 6l6 6-6 6",
  back: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  home: "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6",
  cc: "M5.5 4.5h13A3.5 3.5 0 0 1 22 8v8a3.5 3.5 0 0 1-3.5 3.5h-13A3.5 3.5 0 0 1 2 16V8a3.5 3.5 0 0 1 3.5-3.5zM10.9 9.9a3 3 0 1 0 0 4.2M17.9 9.9a3 3 0 1 0 0 4.2",   // closed captions: a rounded screen with two C shapes
  rewind: "M11 6l-6 6 6 6M19 6l-6 6 6 6", fastforward: "M13 6l6 6-6 6M5 6l6 6-6 6",
  play: "M7 4v16l13-8z", pause: "M7 4h3v16H7zM14 4h3v16h-3z",
  point: "M5 3l14 7-6 2-2 6z",
  arrowleft: "M19 12H5M11 6l-6 6 6 6", replay: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5", options: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9", playpause: "M4 5v14l8-7zM15 5v14M20 5v14",
  plus: "M12 5v14M5 12h14", minus: "M5 12h14",
  pen: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  keyboard: "M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10",
  mute: "M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11",
  muted: "M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6",
  osc: "M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4",
  auto: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 16L12 8l3.5 8M9.8 13.5h4.4",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  heart: "M12 20.5S3.5 15 3.5 8.9A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.5 1.7C20.5 15 12 20.5 12 20.5z",   // the Spotify like; filled by CSS while aria-pressed is true
  night: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
};
const icon = name => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="${ICON[name]}"/></svg>`;

// Marks for the TV's apps, one colour (currentColor). Brand marks are filled paths from Simple Icons (https://simpleicons.org, CC0), 24 x 24, kept as the artwork's own path data (Disney+ and Prime Video are from Streamline, below);
// the brands' trademarks belong to their owners (a private app). Monograms and generic icons are drawn here in the line icons' style (stroke 2, round caps).
// An app with none (a future catalog entry) shows its text label. Keys are webOS app ids.
const APP_LOGO = {
  "spotify-beehive": "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z",
  "netflix": "m5.398 0 8.348 23.602c2.346.059 4.856.398 4.856.398L10.113 0H5.398zm8.489 0v9.172l4.715 13.33V0h-4.715zM5.398 1.5V24c1.873-.225 2.81-.312 4.715-.398V14.83L5.398 1.5z",
  "youtube.leanback.v4": "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  "com.apple.appletv": "M20.57 17.735h-1.815l-3.34-9.203h1.633l2.02 5.987c.075.231.273.9.586 2.012l.297-.997.33-1.006 2.094-6.004H24zm-5.344-.066a5.76 5.76 0 0 1-1.55.207c-1.23 0-1.84-.693-1.84-2.087V9.646h-1.063V8.532h1.121V7.081l1.476-.602v2.062h1.707v1.113H13.38v5.805c0 .446.074.75.214.932.14.182.396.264.75.264.207 0 .495-.041.883-.115zm-7.29-5.343c.017 1.764 1.55 2.358 1.567 2.366-.017.042-.248.842-.808 1.658-.487.71-.99 1.418-1.79 1.435-.783.016-1.03-.462-1.93-.462-.89 0-1.17.445-1.913.478-.758.025-1.344-.775-1.838-1.484-.998-1.451-1.765-4.098-.734-5.88.51-.89 1.426-1.451 2.416-1.46.75-.016 1.468.512 1.93.512.461 0 1.327-.627 2.234-.536.38.016 1.452.157 2.136 1.154-.058.033-1.278.743-1.27 2.219M6.468 7.988c.404-.495.685-1.18.61-1.864-.585.025-1.294.388-1.723.883-.38.437-.71 1.138-.619 1.806.652.05 1.328-.338 1.732-.825Z",
  // Disney+ and Prime Video: Logos free icons by Streamline (https://streamlinehq.com), CC BY 4.0, single paths in a 24 box that does not fill it: vb is the tight box, h the height in a button (default 22), eo is fill-rule evenodd
  "com.disney.disneyplus-prod": { d: "M2.86 7.842A.75.75 0 0 1 2.5 9.25c-.377 0-.833-.037-1.191-.253a1.14 1.14 0 0 1-.492-.585a1.26 1.26 0 0 1-.027-.74c.16-.647.727-.98 1.206-1.15c.508-.178 1.142-.257 1.82-.266c1.365-.018 3.094.247 4.794.78c1.7.532 3.427 1.35 4.758 2.476c1.336 1.13 2.321 2.618 2.382 4.464c.027.836-.172 1.566-.575 2.169c-.4.598-.968 1.025-1.606 1.317c-1.256.577-2.87.675-4.396.505a13 13 0 0 1-.935-.138l.01.106a.75.75 0 0 1-1.495.13q-.028-.316-.05-.613a10.5 10.5 0 0 1-1.803-.738c-.59-.314-1.12-.69-1.507-1.126s-.677-.99-.642-1.63c.03-.539.412-.881.7-1.07c.31-.202.702-.353 1.108-.47c.607-.176 1.343-.301 2.108-.377q.027-.534.06-1.123l.024-.458a.75.75 0 0 1 1.498.08l-.024.449l-.052.969c.821-.01 1.633.036 2.32.15c.437.073.856.18 1.205.335c.322.143.727.392.912.836c.129.31.182.635.12.957a1.4 1.4 0 0 1-.429.762c-.363.34-.845.466-1.148.51a.75.75 0 0 1-.212-1.485c.071-.01.15-.03.218-.056a.5.5 0 0 0 .09-.044l-.008-.025a1 1 0 0 0-.154-.085a3.6 3.6 0 0 0-.842-.225c-.601-.1-1.352-.143-2.136-.129c-.027.92-.027 1.798.023 2.82c.395.085.8.152 1.207.197c1.392.155 2.696.04 3.605-.377q.665-.308.984-.787c.21-.314.34-.726.322-1.287c-.042-1.292-.725-2.415-1.85-3.368c-1.132-.957-2.66-1.695-4.238-2.19c-1.576-.494-3.146-.726-4.327-.71a5.7 5.7 0 0 0-.974.085Zm3.746 5.714c-.02.745-.022 1.475.006 2.281a8 8 0 0 1-1.007-.447c-.495-.264-.861-.54-1.09-.797c-.164-.185-.233-.331-.256-.44l.011-.008c.132-.086.363-.188.705-.287c.45-.13 1.015-.232 1.631-.302m-2.413.65l.007-.008zm15.06 2.226c.058-.63.086-1.173.082-1.682H17.5v-1.5h1.72a19 19 0 0 0-.445-2.059l1.45-.382c.245.93.413 1.698.51 2.441H23v1.5h-2.165c.004.554-.026 1.143-.088 1.818z", vb: "0.55 6.05 22.65 12.9", h: 22, eo: 1 },
  "amazon": { d: "M11.5 1.5a1 1 0 1 1-2 0a1 1 0 0 1 2 0m10.803 1.254c.41.16.947.545.947 1.246c0 .703-.315 1.232-.817 1.55c-.448.283-.981.361-1.408.375a5 5 0 0 1-.511-.01c.144.211.321.32.542.337c.371.028.601-.06.725-.129a.7.7 0 0 0 .129-.09l.015-.015l-.004.006l-.006.006l-.003.005l-.002.002l-.001.002s-.001.001.591.461l.592.46l-.002.003l-.002.003l-.006.007l-.013.016a1.4 1.4 0 0 1-.152.156a2.2 2.2 0 0 1-.41.29c-.364.202-.883.363-1.563.313c-.786-.059-1.355-.503-1.703-1.038A3.2 3.2 0 0 1 18.75 5c0-.708.274-1.28.704-1.686c.413-.39.937-.598 1.423-.679c.48-.08.996-.048 1.426.12ZM20.48 4.408c.16.016.33.023.495.018c.323-.01.54-.07.655-.143a.21.21 0 0 0 .105-.14a1.3 1.3 0 0 0-.612-.028c-.264.044-.49.15-.64.29zM8.5 9.5a1 1 0 1 1-2 0a1 1 0 0 1 2 0m2.5 3.25c-.31 0-.75.335-.75 1s.44 1 .75 1s.75-.335.75-1s-.44-1-.75-1m0-1.5c.269 0 .52.05.75.138V9.5h1.5v6.75h-1.5v-.138c-.23.089-.481.138-.75.138c-1.347 0-2.25-1.232-2.25-2.5s.903-2.5 2.25-2.5m9.25 2.5c0-.665.44-1 .75-1s.75.335.75 1s-.44 1-.75 1s-.75-.335-.75-1m.75-2.5c-1.347 0-2.25 1.232-2.25 2.5s.903 2.5 2.25 2.5s2.25-1.232 2.25-2.5s-.903-2.5-2.25-2.5m-20.185.555l2 4.5h1.37l2-4.5l-1.37-.61L3.5 14.153l-1.315-2.958zM6.75 16.25V11.5h1.5v4.75zm11.5-3.593c0-.7-.537-1.087-.947-1.246c-.43-.167-.945-.2-1.426-.119c-.486.081-1.01.288-1.423.679c-.43.406-.704.978-.704 1.686c0 .563.152 1.19.49 1.71c.35.535.918.98 1.704 1.038c.68.05 1.2-.111 1.563-.313a2.2 2.2 0 0 0 .525-.404l.037-.042l.013-.016l.006-.007l.002-.003l.002-.002l-.592-.461c-.592-.46-.591-.462-.591-.462v-.001l.003-.003l.003-.004l.006-.006l.004-.006l-.015.015a.7.7 0 0 1-.129.09c-.123.068-.354.156-.725.129c-.23-.017-.41-.134-.558-.36a1 1 0 0 1-.076-.133c.324-.005.68-.024 1.008-.076c.365-.058.792-.169 1.144-.412c.391-.27.676-.697.676-1.271m-2.055.202a5 5 0 0 1-.49.048q.184-.096.418-.135a1.5 1.5 0 0 1 .457-.008a2 2 0 0 1-.385.095M12 21c-4.016 0-7.829-1.697-9.737-2.547C1.513 18.12 1.057 17.916 1 18c-.202.296 4.36 4.5 11 4.5c5.5 0 9.596-2.404 9-3c-.26-.26-1.15-.008-2.444.36C16.884 20.334 14.536 21 12 21m10.944-3.125c.732.733-.895 4.063-1.417 3.863c-.262-.1-.067-.684.143-1.311c.214-.64.443-1.326.215-1.586c-.24-.273-1.014-.203-1.7-.14c-.603.055-1.137.103-1.181-.093c-.136-.61 3.208-1.465 3.94-.733M9.75 3v4.5h1.5V3zm-3.5 1.5V2.75h1.5v.073c.407-.074.843-.073 1.189-.073H9v1.5c-.543 0-.903.008-1.138.087a.3.3 0 0 0-.097.045a.3.3 0 0 0-.015.118v3h-1.5zm1.518-.124s0 .002-.003.004zm-.005.008l-.001.001v-.001ZM3.5 4.25c-.31 0-.75.335-.75 1s.44 1 .75 1s.75-.335.75-1s-.44-1-.75-1M2.25 3.165A2.06 2.06 0 0 1 3.5 2.75c1.347 0 2.25 1.232 2.25 2.5s-.903 2.5-2.25 2.5a2.06 2.06 0 0 1-1.25-.415V9H.75V2.75h1.5zm9.5-.415V7.5h1.5V4.437l.01-.004c.223-.101.488-.183.74-.183a.7.7 0 0 1 .25.038V7.5h1.5V4.438l.01-.005a1.9 1.9 0 0 1 .74-.183a.7.7 0 0 1 .25.038V7.5h1.5V4a.75.75 0 0 0-.093-.365a1.6 1.6 0 0 0-.377-.462c-.288-.24-.71-.423-1.28-.423c-.547 0-1.033.168-1.36.317h-.002c-.279-.185-.655-.317-1.138-.317c-.269 0-.523.04-.75.1v-.1z", vb: "0.55 0.3 22.9 22.4", h: 28, eo: 1 },
  "com.pplus.webapp.prod-intl": "M16.347 21.373c.057-.084.151-.314-.025-.74l-.53-1.428c-.073-.182.084-.293.19-.173 0 0 1.004 1.157 1.264 1.64l.495.822c.425.028 1.6.06 2.732.06a3.26 3.26 0 0 1-.316-.364c-1.93-2.392-3.154-3.724-3.166-3.737-.391-.426-.572-.508-.87-.643a4.82 4.82 0 0 1-.138-.065v.364c0 .047-.057.073-.086.022l-2.846-5.001a1.598 1.598 0 0 0-.508-.587l-.277-.194-1.354 3.123c.212 0 .354.216.27.409l-1.25 2.893h1.147c.443 0 .883.087 1.294.255l.302.125s-.913 1.878-.913 2.867c0 .181.028.362.075.534h2.104l-.096-.595s1.266.294 2.502.413M12 2.437c-6.627 0-12 5.373-12 12 0 2.669.873 5.133 2.346 7.126.503-.218.783-.542.983-.791l2.234-2.858a.467.467 0 0 1 .179-.138l.336-.146 3.674-4.659.534-.417 1.094-1.524a.482.482 0 0 1 .101-.102l.478-.347a.34.34 0 0 1 .398-.004l.578.407c.308.216.557.504.726.84l2.322 4.077c.051.09.09.129.182.174.454.227.732.268 1.33.913.277.304 1.495 1.666 3.203 3.784.236.318.538.588.963.783A11.948 11.948 0 0 0 24 14.437c0-6.627-5.373-12-12-12M3.236 15.1l-.778-.253-.48.662v-.818l-.778-.253.778-.253v-.818l.48.662.778-.253-.48.662Zm-.185 2.676-.252.778-.253-.778h-.818l.661-.481-.253-.777.663.48.66-.48-.252.777.662.481Zm.156-6.195.253.778-.661-.48-.663.48.253-.778-.66-.48h.817l.253-.778.252.777h.818Zm1.314-1.76L4.04 9.16l-.778.253.48-.661-.48-.663.778.254.48-.662v.818l.778.253-.777.252Zm2.045-2.862-.253.777-.252-.777h-.818l.662-.48-.253-.778.661.48.661-.48-.252.777.662.48Zm2.577-1.313-.48.661V5.49l-.779-.254.778-.253v-.817l.48.66.78-.253-.481.663.48.66zm3.265-.75.253.778-.661-.48-.662.48.252-.777-.66-.481h.818L12 3.637l.252.778h.818zm2.93.595v.816l-.481-.661-.777.252.48-.662-.48-.662.777.253.48-.66v.817l.779.252zm5.426 8.285.778.253.48-.662v.818l.778.253-.778.253v.818l-.48-.662-.778.253.48-.662zm-3.077-6.04-.253-.777h-.818l.662-.48-.253-.778.662.48.662-.48-.254.778.662.48h-.818zm1.792 2.086v-.818l-.777-.252.777-.253V7.68l.481.662.777-.254-.48.663.48.66-.777-.252zm1.469 1.278.253-.777.254.777h.816l-.66.481.252.778-.662-.48-.661.48.253-.778-.662-.48zm.506 6.676-.253.778-.253-.778h-.817l.662-.481-.253-.777.66.48.663-.48-.253.777.661.481zm-12.08-.615.76-1.588c.024-.048-.032-.108-.067-.067l-.664.668c-.313.329-.847 1.25-.95 1.421l-.808 1.335a.109.109 0 0 1 .1.162l-.739 1.238c-.18.309.145.523.189.452 1.157-1.868 1.832-1.719 1.832-1.719l.387-.897c.022-.047-.001-.1-.05-.12-.12-.05-.316-.27.01-.885z",
};
const APP_LINE = {   // line marks: "mono" are drawn monograms, "generic" are plain icons
  "com.plutotv.app": ["mono", "M8 21V3h5.500a5 5 0 0 1 0 10H8"],
  "com.tubitv.ott.tubi": ["mono", "M10 3v13a3 3 0 0 0 3 3h2M6 8.500h10"],   // a "t": the real Tubi mark is a very wide wordmark, a few pixels tall at button size
  "com.bell.fibetv.production": ["mono", "M8 3v18h5a4.5 4.5 0 0 0 0-9M8 12h4.500a4.5 4.5 0 0 0 0-9H8"],
  "com.webos.app.browser": ["generic", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3.5 3.5 3.5 14.5 0 18M12 3c-3.5 3.5-3.5 14.5 0 18"],
  "com.webos.app.photovideo": ["generic", "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M8.5 9h.01"],
  "com.webos.app.music": ["generic", "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"],
  "com.webos.app.discovery": ["generic", "M5 8h14l1 13H4zM8 8a4 4 0 0 1 8 0"],
  "com.webos.app.homeconnect": ["generic", "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"],
  "com.twin.app.gamingportal": ["generic", "M7 8h10a4 4 0 0 1 4 4v1a3 3 0 0 1-5 2l-1-1H9l-1 1a3 3 0 0 1-5-2v-1a4 4 0 0 1 4-4zM8 10.500v3M6.5 12h3M16 11.500h.01M18 13.500h.01"],
  "epoxyaisports": ["generic", "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 21h8"],
  "com.webos.app.sportsteamsettings": ["generic", "M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"],
  "lgchannels.ca": ["generic", "M12 12v9M8 21h8M7.5 8a6 6 0 0 0 0 8M16.5 8a6 6 0 0 1 0 8M4.5 5a10 10 0 0 0 0 14M19.5 5a10 10 0 0 1 0 14"],
  "com.corusent.lg.globaltv": ["generic", ICON.tv],
  "cineplexstore201": ["generic", "M4 4h16v16H4zM8 4v16M16 4v16M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4"],
};
for (const [id, like] of [["ca.bell.fibe", "com.bell.fibetv.production"], ["com.webos.app.gameportal", "com.twin.app.gamingportal"], ["com.webos.app.sportsplaybook", "epoxyaisports"], ["com.cineplex.store", "cineplexstore201"], ["com.webos.app.sportsalert", "com.webos.app.sportsteamsettings"]]) APP_LINE[id] = APP_LINE[like];   // the ids the TV reports for the same apps
// A Roku's own ids for the same apps (Netflix 12, Prime Video 13, YouTube 837, Disney+ 291097, Apple TV 551012, Spotify 22297, Paramount+ 229863, Tubi 41468, STACKTV 259870).
for (const [id, like] of [["12", "netflix"], ["13", "amazon"], ["837", "youtube.leanback.v4"], ["291097", "com.disney.disneyplus-prod"], ["551012", "com.apple.appletv"], ["22297", "spotify-beehive"], ["229863", "com.pplus.webapp.prod-intl"]]) APP_LOGO[id] = APP_LOGO[like];
for (const [id, like] of [["41468", "com.tubitv.ott.tubi"], ["259870", "com.corusent.lg.globaltv"]]) APP_LINE[id] = APP_LINE[like];
// The mark for a TV app as inline SVG (size is CSS: .logo svg and .mark), or null. aria-hidden: the button or row carries the name.
const appMarkKind = id => APP_LOGO[id] ? "brand" : APP_LINE[id]?.[0] ?? null;
const appMark = id => {
  const kind = appMarkKind(id);
  if (!kind) return null;
  const L = typeof APP_LOGO[id] === "string" ? { d: APP_LOGO[id] } : APP_LOGO[id];   // a path in the 24 box, or { d, vb, h, eo }
  return kind === "brand" ? `<svg class="brand" aria-hidden="true" viewBox="${L.vb ?? "0 0 24 24"}" fill="currentColor"${L.eo ? ` fill-rule="evenodd"` : ""}${L.h ? ` style="--lh:${L.h}px"` : ""}><path d="${L.d}"/></svg>`
    : `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${APP_LINE[id][1]}"/></svg>`;
};
// Marks for the TV's inputs, chosen on Settings, TV inputs. Simple Icons (CC0); Material Design Icons by Pictogrammers (Apache 2.0); Lucide (ISC); the rest drawn here in Lucide's style. Brand marks are solid, line marks are stroke 2 with round caps. The brands' trademarks belong to their owners (a private app).
const SWITCH = "<path d=\"M10.04 20.4H7.12c-.93 0-1.82-.4-2.48-1.04C4 18.7 3.6 17.81 3.6 16.88V7.12c0-.93.4-1.82 1.04-2.48C5.3 4 6.19 3.62 7.12 3.62h2.92zM7.12 2A5.12 5.12 0 0 0 2 7.12v9.76C2 19.71 4.29 22 7.12 22h4.53V2zM5.11 8c0 1.04.84 1.88 1.89 1.88c1.03 0 1.87-.84 1.87-1.88S8.03 6.12 7 6.12c-1.05 0-1.89.84-1.89 1.88m12.5 3c1.11 0 2.01.89 2.01 2c0 1.12-.9 2-2.01 2s-2.03-.88-2.03-2c0-1.11.92-2 2.03-2m-.73 11A5.12 5.12 0 0 0 22 16.88V7.12C22 4.29 19.71 2 16.88 2h-3.23v20z\"/>";
const INPUT_ICON = {
  console: { name: "Game console", kind: "line", inner: "<path d=\"M6 11h4M8 9v4m7-1h.01M18 10h.01m-.69-5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5\"/>" },
  switch: { name: "Nintendo Switch", kind: "brand", inner: SWITCH },
  switch2: { name: "Nintendo Switch 2", kind: "brand", inner: `<g transform="translate(.5 .5) scale(.72)">${SWITCH}</g><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M16.500 16.500a2.700 2.700 0 0 1 5.200.8c0 1.600-1.400 2.600-5.200 5.200h5.600"/>` },
  playstation: { name: "PlayStation", kind: "brand", inner: "<path d=\"M8.984 2.596v17.547l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.18.76.814.76 1.505v5.875c2.441 1.193 4.362-.002 4.362-3.152 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.39-1.502zm4.656 16.241l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.5V14.98l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.04 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.86zM1.807 18.6c-1.9-.545-2.214-1.668-1.352-2.32.801-.586 2.16-1.052 2.16-1.052l5.615-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12L8.247 17v2.074c-.12.03-.256.044-.39.073-1.939.331-3.996.196-6.038-.479z\"/>" },
  xbox: { name: "Xbox", kind: "brand", inner: "<path d=\"M6.43 3.72c.07-.06.14-.12.19-.16C8.18 2.55 10 2 12 2c1.88 0 3.64.5 5.14 1.42c.11.08.4.27.56.46C16.25 2.28 12 5.7 12 5.7c-1.5-1.13-2.83-1.9-3.84-2.2c-.85-.21-1.43 0-1.7.2m12.88 1.51c-.05-.05-.1-.1-.14-.15c-.36-.4-.82-.5-1.2-.47c-.39.12-2.1.73-4.2 2.72c0 0 2.37 2.3 3.82 4.65s2.31 4.2 1.78 6.77C21 16.95 22 14.59 22 12c0-2.62-1-5-2.66-6.79m-3.61 7.75c-.65-.72-1.6-1.75-2.87-3.01c-.27-.27-.56-.55-.86-.85c0 0-.47.46-1.07 1.07c-.77.77-1.76 1.78-2.32 2.37c-.98 1.05-3.8 4.35-3.96 6.2c0 0-.65-1.46.75-4.85c.9-2.21 3.6-5.53 4.75-6.61c0 0-1.03-1.14-2.33-1.93l-.05-.03c-.63-.37-1.31-.66-1.97-.7c-.67.05-1.09.54-1.09.54A9.95 9.95 0 0 0 2 12a10 10 0 0 0 10 10c2.93 0 5.57-1.26 7.4-3.27c0 0-.21-1.33-1.56-3.23c-.31-.43-1.47-1.81-2.11-2.54\"/>" },
  steam: { name: "Steam", kind: "brand", inner: "<path d=\"M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z\"/>" },
  computer: { name: "Computer", kind: "line", inner: "<path d=\"M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2zm2.054 10.987H3.946\"/>" },
  firestick: { name: "Fire Stick", kind: "line", inner: "<rect x=\"8\" y=\"7\" width=\"14\" height=\"10\" rx=\"3\"/><path d=\"M8 10H3v4h5M15 12h.01\"/>" },
  roku: { name: "Roku", kind: "line", inner: "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><path d=\"M9 17V8h4a2.200 2.200 0 0 1 0 4.500H9M13 12.500l2.500 4.500\"/>" },
  chromecast: { name: "Chromecast", kind: "brand", inner: "<path d=\"M0 18.546v3.272h3.273A3.27 3.27 0 0 0 0 18.545m0-4.364v2.182a5.456 5.456 0 0 1 5.455 5.454h2.181A7.63 7.63 0 0 0 0 14.182m0-4.364V12c5.422 0 9.818 4.396 9.818 9.818H12c0-6.633-5.378-12-12-12m21.818-7.636H2.182C.982 2.182 0 3.164 0 4.364v3.272h2.182V4.364h19.636v15.272h-7.636v2.182h7.636c1.2 0 2.182-.982 2.182-2.182V4.364c0-1.2-.982-2.182-2.182-2.182\"/>" },
  googletv: { name: "Google TV", kind: "brand", inner: "<path d=\"M3.11 3.245A3.117 3.117 0 0 0 0 6.355V13.7a1.87 1.87 0 0 0 1.878 1.878h2.588V5.124c0-.73.313-1.399.814-1.879zm3.944 0a1.87 1.87 0 0 0-1.879 1.879V7.71h16.947v.021c.73 0 1.398.313 1.878.814v-2.19a3.117 3.117 0 0 0-3.11-3.11zm12.48 5.176v10.455c0 .73-.313 1.399-.814 1.879h2.17a3.117 3.117 0 0 0 3.11-3.11V10.3a1.87 1.87 0 0 0-1.878-1.878zM0 15.475v2.17a3.117 3.117 0 0 0 3.11 3.11h13.836a1.87 1.87 0 0 0 1.878-1.879V16.29H1.878c-.73 0-1.398-.314-1.878-.814\"/>" },
  appletv: { name: "Apple TV", kind: "brand", inner: `<path d="${APP_LOGO["com.apple.appletv"]}"/>` },
  cable: { name: "Cable box", kind: "line", inner: "<rect x=\"2\" y=\"7\" width=\"20\" height=\"10\" rx=\"2\"/><path d=\"M6 17v2M18 17v2M6 12h.01M10 12h8\"/>" },
  disc: { name: "Disc player", kind: "line", inner: "<circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>" },
  soundbar: { name: "Soundbar", kind: "line", inner: "<rect x=\"2\" y=\"8\" width=\"20\" height=\"8\" rx=\"3\"/><path d=\"M7 12h.01M12 12h.01M17 12h.01\"/>" },
  camera: { name: "Camera", kind: "line", inner: "<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\"/><circle cx=\"12\" cy=\"13\" r=\"3\"/>" },
  antenna: { name: "Antenna", kind: "line", inner: "<path d=\"M2 12L7 2m0 10l5-10m0 10l5-10m0 10l5-10M4.5 7h15M12 16v6\"/>" },
  tv: { name: "TV", kind: "line", inner: "<path d=\"m17 2l-5 5l-5-5\"/><rect width=\"20\" height=\"15\" x=\"2\" y=\"7\" rx=\"2\"/>" },
  projector: { name: "Projector", kind: "line", inner: "<path d=\"M5 7L3 5m6 1V3m4 4l2-2\"/><circle cx=\"9\" cy=\"13\" r=\"3\"/><path d=\"M11.83 12H20a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h2.17M16 16h2\"/>" },
  joystick: { name: "Controller", kind: "line", inner: "<path d=\"M21 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM6 15v-2m6 2V9\"/><circle cx=\"12\" cy=\"6\" r=\"3\"/>" },
  storage: { name: "Storage", kind: "line", inner: "<path d=\"M10 16h.01m-7.798-4.423a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11zm19.734.436H2.054M6 16h.01\"/>" },
};
const INPUT_NONE = '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 18v2M16 18v2M7 12h4"/>';   // the picker's button before an icon is chosen: a plain socket
// The mark for an input icon as inline SVG (size is CSS), or null when the id is unknown. Pass null for the neutral one.
const inputMark = id => {
  const m = id === null ? { kind: "line", inner: INPUT_NONE } : Object.hasOwn(INPUT_ICON, id) ? INPUT_ICON[id] : null;
  if (!m) return null;
  return m.kind === "brand" ? `<svg class="brand" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${m.inner}</svg>`
    : `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${m.inner}</svg>`;
};
