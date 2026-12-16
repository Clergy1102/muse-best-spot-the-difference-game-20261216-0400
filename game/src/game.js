"use strict";
/* The Glasshouse After the Storm — game flow.
   Three rooms, ten differences each, 180 seconds a room.
   Click either picture; hints glow on both; keyboard crosshair on the
   right picture. Screenshot states: ?shot=play|level2|level3|win|fail */

const $ = id => document.getElementById(id);
const leftCanvas = $("left"), rightCanvas = $("right");
const ctxL = leftCanvas.getContext("2d"), ctxR = rightCanvas.getContext("2d");
const LEVEL_TIME = 180;

const state = {
  level: 0, time: LEVEL_TIME, score: 0, totalScore: 0, combo: 0,
  found: new Set(), hints: 2, usedHints: 0,
  unlocked: 1, best: [0, 0, 0], completed: [false, false, false],
  running: false, paused: false, finished: false, sound: true, shot: false,
  hintId: null, hintUntil: 0, effects: [], errors: [], lastError: 0,
  cursor: { x: 480, y: 270, active: false },
};

/* ---------- sound: small synthesized chimes, no audio files ---------- */
let audioCtx = null;
function tone(freq, dur, type, vol, delay) {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = type || "sine"; osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol || .045, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + dur);
  } catch (e) { /* sound is decoration, never break the game */ }
}
const sfx = {
  find() { tone(660, .12); tone(880, .18, "sine", .045, .09); tone(1174, .22, "triangle", .04, .17); },
  error() { tone(155, .16, "triangle", .035); },
  hint() { tone(520, .16); tone(780, .2, "sine", .045, .13); },
  click() { tone(380, .07, "sine", .025); },
  warn() { tone(600, .2, "triangle", .04); },
  win() { [523, 659, 784, 1046].forEach((n, i) => tone(n, .42, "sine", .055, i * .14)); },
  lose() { tone(170, .5, "sawtooth", .03); },
};

/* ---------- rendering: scene + markers + effects + crosshair ---------- */
function drawMarkers(c, now) {
  const diffs = LEVELS[state.level].diffs;
  for (const id of state.found) {
    const d = diffs.find(x => x.id === id);
    if (!d) continue;
    circ(c, d.x, d.y, d.r * .86, "rgba(182,217,165,.16)", "#e9d38a", 3.5);
    circ(c, d.x, d.y, d.r * .86 + 5, null, "rgba(23,61,50,.55)", 2);
    line(c, d.x - 8, d.y, d.x - 2, d.y + 7, "#ffe9ad", 4);
    line(c, d.x - 2, d.y + 7, d.x + 10, d.y - 8, "#ffe9ad", 4);
  }
  for (const e of state.effects) {
    const age = now - e.time; if (age > 850) continue;
    const t = age / 850;
    c.save(); c.globalAlpha = 1 - t;
    circ(c, e.x, e.y, e.r * (.7 + t * 1.6), null, "#f6d77b", 3);
    c.restore();
  }
  if (state.hintId && now < state.hintUntil) {
    const d = diffs.find(x => x.id === state.hintId);
    if (d) {
      const pulse = 1 + Math.sin(now / 110) * .16;
      c.save(); c.shadowColor = "#f4c95c"; c.shadowBlur = 18;
      circ(c, d.x, d.y, d.r * pulse, null, "#ffdf73", 4.5);
      c.restore();
    }
  }
  for (const e of state.errors) {
    const age = now - e.time; if (age > 550) continue;
    c.save(); c.globalAlpha = 1 - age / 550;
    circ(c, e.x, e.y, 17 + age * .03, null, "#f16c5d", 4);
    line(c, e.x - 8, e.y - 8, e.x + 8, e.y + 8, "#f16c5d", 3.5);
    line(c, e.x + 8, e.y - 8, e.x - 8, e.y + 8, "#f16c5d", 3.5);
    c.restore();
  }
}
function drawCursor(c) {
  if (!state.cursor.active) return;
  const { x, y } = state.cursor;
  c.save(); c.shadowColor = "#ffdf78"; c.shadowBlur = 10;
  line(c, x - 16, y, x + 16, y, "#ffe39a", 2.5);
  line(c, x, y - 16, x, y + 16, "#ffe39a", 2.5);
  circ(c, x, y, 7, null, "#ffe39a", 2.5);
  c.restore();
}
function render(now) {
  now = now || performance.now();
  paintScene(ctxL, state.level, 0); drawMarkers(ctxL, now);
  paintScene(ctxR, state.level, 1); drawMarkers(ctxR, now); drawCursor(ctxR);
}

/* ---------- HUD ---------- */
function formatTime(t) {
  t = Math.max(0, Math.ceil(t));
  return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
}
function updateUI() {
  const l = LEVELS[state.level];
  $("levelName").textContent = l.name;
  $("levelSubtitle").textContent = "LEVEL 0" + (state.level + 1) + " · " + l.subtitle;
  $("headerLevel").textContent = "LEVEL 0" + (state.level + 1) + " · " + l.name;
  $("found").textContent = String(state.found.size).padStart(2, "0") + " / 10";
  $("remaining").textContent = String(10 - state.found.size).padStart(2, "0");
  $("score").textContent = String(state.score).padStart(4, "0");
  $("combo").textContent = "×" + Math.max(1, state.combo);
  $("hintCount").textContent = state.hints + " LEFT";
  $("hintBtn").disabled = state.hints <= 0 || state.finished || state.paused || !state.running;
  $("pauseBtn").innerHTML = state.paused ? "▶ RESUME" : "❚❚ PAUSE";
  $("progressFill").style.width = ((state.level + 1) / 3 * 100) + "%";
  $("progressText").textContent = "0" + (state.level + 1) + " / 03";
  $("timer").textContent = formatTime(state.time);
  $("timer").classList.toggle("danger", state.time <= 30 && state.running);
  $("timer").classList.toggle("gold", state.time > 30);
  $("soundBtn").innerHTML = state.sound ? "♫ SOUND ON" : "♫ SOUND OFF";
}
let toastTimer = 0;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1100);
}
const show = id => $(id).classList.add("show");
const hide = id => $(id).classList.remove("show");

/* ---------- finding differences ---------- */
function attempt(x, y) {
  if (!state.running || state.paused || state.finished) return;
  const now = performance.now();
  const hit = LEVELS[state.level].diffs.find(d =>
    !state.found.has(d.id) && Math.hypot(x - d.x, y - d.y) <= d.r * 1.25);
  if (hit) {
    state.found.add(hit.id);
    state.combo += 1;
    state.score += 100 + Math.max(0, state.combo - 1) * 15;
    state.effects.push({ x: hit.x, y: hit.y, r: hit.r, time: now });
    if (state.hintId === hit.id) state.hintId = null;
    sfx.find();
    toast(state.combo >= 3 ? "BEAUTIFUL! COMBO ×" + state.combo : "WELL SPOTTED — " + hit.label.toUpperCase());
    render(now); updateUI();
    if (state.found.size === 10) completeLevel();
  } else {
    if (now - state.lastError < 450) return;
    state.lastError = now;
    state.score = Math.max(0, state.score - 10);
    state.combo = 0;
    state.errors.push({ x, y, time: now });
    sfx.error();
    render(now); updateUI();
  }
}
function canvasPoint(canvas, event) {
  const r = canvas.getBoundingClientRect();
  return { x: (event.clientX - r.left) / r.width * 960, y: (event.clientY - r.top) / r.height * 540 };
}
[leftCanvas, rightCanvas].forEach(canvas => {
  canvas.addEventListener("click", e => {
    const p = canvasPoint(canvas, e);
    state.cursor.active = false;
    attempt(p.x, p.y);
  });
  canvas.addEventListener("contextmenu", e => e.preventDefault());
});
document.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
  if ($("startOverlay").classList.contains("show") ||
      $("resultOverlay").classList.contains("show") ||
      $("selectOverlay").classList.contains("show")) return;
  if (key === "p" || key === "escape") { togglePause(); return; }
  if (key === "h") { useHint(); return; }
  if (!state.running || state.paused) return;
  const step = e.shiftKey ? 34 : 13;
  if (key === "arrowup" || key === "w") moveCursor(0, -step);
  if (key === "arrowdown" || key === "s") moveCursor(0, step);
  if (key === "arrowleft" || key === "a") moveCursor(-step, 0);
  if (key === "arrowright" || key === "d") moveCursor(step, 0);
  if (key === " " || key === "enter") attempt(state.cursor.x, state.cursor.y);
});
function moveCursor(dx, dy) {
  state.cursor.active = true;
  state.cursor.x = Math.max(14, Math.min(946, state.cursor.x + dx));
  state.cursor.y = Math.max(14, Math.min(526, state.cursor.y + dy));
  render();
}
function useHint() {
  if (!state.running || state.paused || state.finished || state.hints <= 0) return;
  const left = LEVELS[state.level].diffs.filter(d => !state.found.has(d.id));
  if (!left.length) return;
  const target = left[Math.floor(Math.random() * left.length)];
  state.hints -= 1; state.usedHints += 1;
  state.score = Math.max(0, state.score - 25);
  state.combo = 0;
  state.hintId = target.id;
  state.hintUntil = performance.now() + 2200;
  sfx.hint(); toast("A SECRET IS GLOWING…");
  updateUI(); render();
}

/* ---------- level flow ---------- */
function startLevel(index) {
  if (index < 0 || index > 2 || index >= state.unlocked) return;
  state.level = index;
  state.time = LEVEL_TIME; state.score = 0; state.combo = 0;
  state.found = new Set(); state.hints = 2; state.usedHints = 0;
  state.running = true; state.paused = false; state.finished = false;
  state.hintId = null; state.effects = []; state.errors = [];
  state.cursor = { x: 480, y: 270, active: false };
  ["startOverlay", "pauseOverlay", "selectOverlay", "resultOverlay"].forEach(hide);
  render(); updateUI(); sfx.click();
}
function restartLevel() {
  if (state.found.size && !confirm("Restart this room? Your current progress will be lost.")) return;
  startLevel(state.level);
}
function rating(score) {
  return score >= 1200 ? "★★★★★" : score >= 950 ? "★★★★☆" : score >= 700 ? "★★★☆☆" : "★★☆☆☆";
}
function completeLevel() {
  state.running = false; state.finished = true;
  state.completed[state.level] = true;
  state.best[state.level] = Math.max(state.best[state.level], state.score);
  state.totalScore += state.score;
  state.unlocked = Math.max(state.unlocked, Math.min(3, state.level + 2));
  sfx.win();
  const last = state.level === 2;
  $("resultContent").innerHTML =
    '<div class="modal-eyebrow">A NEW CHAPTER BLOOMS</div>' +
    "<h2>" + (last ? "THE GREENHOUSE<br>IS RESTORED!" : "LEVEL COMPLETE!") + "</h2>" +
    "<p>" + (last
      ? "Thirty secrets have been brought back into the light.<br>The glasshouse is whole again."
      : "Every hidden detail has been discovered.<br>The garden reveals another secret.") + "</p>" +
    '<div class="result-grid">' +
    '<div class="result-cell"><span>DIFFERENCES FOUND</span><strong>' + (last ? "30 / 30" : state.found.size + " / 10") + "</strong></div>" +
    '<div class="result-cell"><span>LEVEL SCORE</span><strong>' + state.score + "</strong></div>" +
    '<div class="result-cell"><span>TOTAL SCORE</span><strong>' + state.totalScore + "</strong></div>" +
    '<div class="result-cell"><span>TIME REMAINING</span><strong>' + formatTime(state.time) + "</strong></div>" +
    '<div class="result-cell"><span>HINTS USED</span><strong>' + state.usedHints + " / 2</strong></div>" +
    '<div class="result-cell"><span>YOUR RATING</span><strong style="font-size:20px">' + rating(state.score) + "</strong></div>" +
    "</div>" +
    '<div style="color:#e9b95b;font:11px Arial,sans-serif;letter-spacing:2px;margin-top:20px">✦ ' +
    (last ? "30 DIFFERENCES FOUND" : "ROOM RESTORED") + " ✦</div>" +
    '<div class="modal-buttons">' +
    (last
      ? '<button class="btn primary" id="resultReplay">PLAY AGAIN</button>'
      : '<button class="btn primary" id="resultNext">NEXT ROOM →</button>') +
    '<button class="btn" id="resultSelect">LEVEL SELECT</button></div>';
  show("resultOverlay");
  if (last) $("resultReplay").onclick = () => {
    state.totalScore = 0; state.unlocked = 1;
    state.completed = [false, false, false]; state.best = [0, 0, 0];
    startLevel(0);
  };
  else $("resultNext").onclick = () => startLevel(state.level + 1);
  $("resultSelect").onclick = () => { hide("resultOverlay"); openLevelSelect(); };
  updateUI();
}
function endGame() {
  state.running = false; state.finished = true; state.paused = false;
  sfx.lose();
  $("resultContent").innerHTML =
    '<div class="modal-eyebrow">THE STORM HAS PASSED</div><h2>TIME\'S UP!</h2>' +
    "<p>The garden still holds a few secrets.<br>Take another breath and try again.</p>" +
    '<div class="result-grid">' +
    '<div class="result-cell"><span>FOUND</span><strong>' + state.found.size + " / 10</strong></div>" +
    '<div class="result-cell"><span>REMAINING</span><strong>' + (10 - state.found.size) + "</strong></div>" +
    '<div class="result-cell"><span>YOUR SCORE</span><strong>' + state.score + "</strong></div>" +
    '<div class="result-cell"><span>BEST IN ROOM</span><strong>' + state.best[state.level] + "</strong></div></div>" +
    '<div class="modal-buttons"><button class="btn primary" id="retryBtn">↻ RETRY</button>' +
    '<button class="btn" id="failedSelect">LEVEL SELECT</button></div>';
  show("resultOverlay");
  $("retryBtn").onclick = () => startLevel(state.level);
  $("failedSelect").onclick = () => { hide("resultOverlay"); openLevelSelect(); };
  updateUI();
}
function togglePause() {
  if (!state.running || state.finished) return;
  state.paused = !state.paused;
  if (state.paused) show("pauseOverlay"); else hide("pauseOverlay");
  updateUI(); render();
}
function openLevelSelect() {
  if (state.running) state.paused = true;
  const cards = $("levelCards");
  cards.innerHTML = "";
  LEVELS.forEach((l, i) => {
    const open = i < state.unlocked;
    const card = document.createElement("button");
    card.className = "level-card" + (open ? "" : " locked");
    card.innerHTML = "<strong>0" + (i + 1) + "</strong><span>" + l.name + "</span><em>" +
      (open ? (state.completed[i] ? "✓ COMPLETE" : l.difficulty) : "🔒 LOCKED") +
      "</em><em>BEST " + state.best[i] + "</em>";
    if (open) card.onclick = () => startLevel(i);
    cards.appendChild(card);
  });
  show("selectOverlay");
}

/* ---------- wiring ---------- */
$("startBtn").onclick = () => startLevel(0);
$("startSelectBtn").onclick = () => { hide("startOverlay"); openLevelSelect(); };
$("pauseBtn").onclick = togglePause;
$("resumeBtn").onclick = togglePause;
$("pauseRestartBtn").onclick = restartLevel;
$("pauseSelectBtn").onclick = () => { hide("pauseOverlay"); openLevelSelect(); };
$("restartBtn").onclick = restartLevel;
$("selectBtn").onclick = openLevelSelect;
$("closeSelectBtn").onclick = () => {
  hide("selectOverlay");
  if (state.running) { state.paused = false; updateUI(); render(); }
  else show("startOverlay");
};
$("hintBtn").onclick = useHint;
$("soundBtn").onclick = () => { state.sound = !state.sound; if (state.sound) sfx.click(); updateUI(); };
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.running && !state.paused && !state.shot) togglePause();
});

/* ---------- main loop: clock, warning, effect expiry ---------- */
let lastFrame = 0, warned = false;
function loop(now) {
  requestAnimationFrame(loop);
  if (!lastFrame) lastFrame = now;
  const dt = Math.min((now - lastFrame) / 1000, .1);
  lastFrame = now;
  if (state.running && !state.paused && !state.finished && !state.shot) {
    state.time -= dt;
    if (state.time <= 30 && !warned) { warned = true; sfx.warn(); toast("30 SECONDS LEFT!"); }
    if (state.time <= 0) { state.time = 0; updateUI(); endGame(); return; }
    updateUI();
  }
  if (state.effects.length || state.errors.length || (state.hintId && now < state.hintUntil)) {
    state.effects = state.effects.filter(e => now - e.time < 850);
    state.errors = state.errors.filter(e => now - e.time < 550);
    render(now);
  }
}

/* ---------- screenshot states (real game states, frozen clock) ---------- */
function applyShot(shot) {
  state.shot = true;
  hide("startOverlay");
  if (shot === "play" || shot === "level2" || shot === "level3") {
    state.level = shot === "play" ? 0 : shot === "level2" ? 1 : 2;
    state.unlocked = 3;
    state.running = true; state.finished = false;
    const picks = shot === "play" ? ["flower", "bird", "stool"]
      : shot === "level2" ? ["fern", "bottle", "hanging", "bloom"]
      : ["fox", "lamp", "umbrella", "flower", "pot"];
    state.found = new Set(picks);
    state.combo = picks.length;
    state.score = picks.length * 115;
    state.time = shot === "level3" ? 42 : shot === "level2" ? 96 : 137;
    if (shot === "level3") {
      state.hintId = "star"; state.hintUntil = performance.now() + 60000;
      state.hints = 1; state.usedHints = 1;
      state.cursor = { x: 700, y: 300, active: true };
    }
  } else if (shot === "win" || shot === "fail") {
    state.level = 2; state.unlocked = 3;
    state.found = new Set(LEVELS[2].diffs.map(d => d.id));
    state.score = 1280; state.totalScore = 2130; state.time = 51;
    state.usedHints = 1; state.hints = 1;
    if (shot === "win") { state.running = true; completeLevel(); }
    else { state.found = new Set(["fox", "lamp", "pot"]); state.score = 330; state.time = 0; endGame(); }
  }
  render(); updateUI();
}

render(); updateUI();
requestAnimationFrame(loop);
const shot = new URLSearchParams(location.search).get("shot") || "";
if (shot) applyShot(shot);
