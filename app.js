"use strict";
/* AirControl AI — Hand Gesture Laptop Control
   Real-time MediaPipe Hands (21 landmarks/hand) in the browser.
   Elastic-strings concept inspired by Harsha238/neural-cradle (open source, educational). */

const $ = (id) => document.getElementById(id);
const stage = $("stage"), video = $("video"), canvas = $("overlay");
const ctx = canvas.getContext("2d");
const statusEl = $("status"), centerMsg = $("centerMsg");

const TIPS = [4, 8, 12, 16, 20];
const BONES = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]
];
const MODE_HELP = {
  strings: "🧵 Raise BOTH hands — glowing elastic strings stretch between your fingertips. Touch fingertips for a spark burst.",
  mouse: "🖱️ Point with your index finger to move the cursor. Pinch thumb + index to click. Index + middle up = scroll mode.",
  slides: "📊 Open palm and swipe left / right in the air to change slides.",
  volume: "🔊 Pinch thumb + index: fingers close = volume down, spread apart = volume up.",
  draw: "✍️ Point with your index finger to draw neon. Show an open palm to erase."
};
const MODE_LABEL = { strings:"Strings", mouse:"Mouse", slides:"Slides", volume:"Volume", draw:"Drawing" };
const SLIDES = [
  { k:"AIRCONTROL AI", t:"Swipe to present", b:"Move your open hand left or right in the air to change slides. No clicker. No touch." },
  { k:"THE PROBLEM", t:"Keyboards slow us down", b:"Presenters, surgeons, chefs and factory workers all need hands-free control." },
  { k:"THE TECH", t:"21 landmarks, real time", b:"Google MediaPipe Hands tracks every finger joint from a normal webcam — fully in the browser." },
  { k:"THE MODES", t:"One hand, five controllers", b:"Elastic strings, virtual mouse, presentation swipes, volume pinch and air drawing." },
  { k:"THANK YOU", t:"Built by Pakki V.K Nandan", b:"AI/ML Engineer — GenAI · RAG · Computer Vision · MLOps. Swipe back to replay the deck." }
];

let mode = "strings";
let hands = [];              // [{lm:[{x,y,z} x21]}] normalized, unmirrored
let running = false, demoMode = false, demoTimer = null;
let frameCount = 0, fpsShownAt = performance.now(), fps = 0;
let drawColor = "#00c2ff", strokes = [], currentStroke = null;
let slideIndex = 0, lastSwipeAt = 0, wristTrail = [];
let wasPinching = false, clickCount = 0, volume = 50;
let particles = [], touchCooldown = {};
let t = 0;

/* ---------- geometry helpers ---------- */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function toScreen(p) { // mirror x for natural selfie view
  return { x: (1 - p.x) * canvas.width, y: p.y * canvas.height };
}
function fingerExtended(lm, tip, pip) { return lm[tip].y < lm[pip].y - 0.02; }
function pinchDistance(lm) { return dist(lm[4], lm[8]); }

function recognizeGesture(lm) {
  const index = fingerExtended(lm, 8, 6);
  const middle = fingerExtended(lm, 12, 10);
  const ring = fingerExtended(lm, 16, 14);
  const pinky = fingerExtended(lm, 20, 18);
  const thumbUp = lm[4].y < lm[3].y - 0.03 && lm[4].y < lm[0].y - 0.12;
  if (pinchDistance(lm) < 0.045 && !middle && !ring) return "🤏 Pinch";
  if (index && middle && ring && pinky) return "✋ Open Palm";
  if (!index && !middle && !ring && !pinky && thumbUp) return "👍 Thumbs Up";
  if (!index && !middle && !ring && !pinky) return "✊ Fist";
  if (index && middle && !ring && !pinky) return "✌️ Peace";
  if (index && !middle && !ring && !pinky) return "☝️ Pointing";
  return "🖐️ Hand";
}

/* ---------- canvas sizing ---------- */
function resize() {
  const r = stage.getBoundingClientRect();
  canvas.width = Math.round(r.width);
  canvas.height = Math.round(r.height);
}
window.addEventListener("resize", resize);

/* ---------- drawing primitives ---------- */
function drawSkeleton(pts) {
  ctx.save();
  ctx.strokeStyle = "rgba(0,194,255,0.75)";
  ctx.lineWidth = 2;
  ctx.shadowBlur = 10; ctx.shadowColor = "#00c2ff";
  BONES.forEach(([a, b]) => {
    ctx.beginPath(); ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); ctx.stroke();
  });
  pts.forEach((p, i) => {
    const isTip = TIPS.includes(i);
    ctx.beginPath();
    ctx.fillStyle = isTip ? "#ffb800" : "#00c2ff";
    ctx.shadowBlur = isTip ? 22 : 12;
    ctx.shadowColor = ctx.fillStyle;
    ctx.arc(p.x, p.y, isTip ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function quadPoint(p0, p1, p2, tt) {
  const u = 1 - tt;
  return { x: u*u*p0.x + 2*u*tt*p1.x + tt*tt*p2.x,
           y: u*u*p0.y + 2*u*tt*p1.y + tt*tt*p2.y };
}
function lerpColor(c1, c2, f) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * f);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * f);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * f);
  return `rgb(${r},${g},${bl})`;
}

function drawStrings(left, right) {
  const pairs = [[4,4],[8,8],[12,12],[16,16],[20,20],[4,20],[20,4]];
  const maxD = Math.max(canvas.width, canvas.height) * 0.8;
  pairs.forEach(([li, ri], idx) => {
    const p1 = left[li], p2 = right[ri];
    const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    const tension = clamp((d - 50) / (maxD - 50), 0, 1);
    const slack = 1 - tension;
    const col = tension < 0.5
      ? lerpColor("#00c2ff", "#652bff", tension * 2)
      : lerpColor("#652bff", "#ffb800", (tension - 0.5) * 2);
    const mid = { x: (p1.x + p2.x) / 2,
                  y: (p1.y + p2.y) / 2 + slack * 70 + Math.sin(t * 0.07 + idx * 1.7) * slack * 9 };
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 7 - tension * 5.5;
    ctx.shadowBlur = 14 + tension * 22;
    ctx.shadowColor = col;
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y);
    ctx.quadraticCurveTo(mid.x, mid.y, p2.x, p2.y); ctx.stroke();
    const spark = quadPoint(p1, mid, p2, (t * 0.012 + idx * 0.21) % 1);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(spark.x, spark.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const key = li + "_" + ri;
    if (d < 30 && !touchCooldown[key]) {
      touchCooldown[key] = true;
      for (let i = 0; i < 36; i++) particles.push({
        x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2,
        vx: (Math.random() - 0.5) * 9, vy: (Math.random() - 0.5) * 9,
        life: 55, size: 2 + Math.random() * 3.5 });
    }
    if (d > 55) touchCooldown[key] = false;
  });
}

function drawParticles() {
  particles = particles.filter((p) => p.life > 0);
  particles.forEach((p) => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life--;
    ctx.save();
    ctx.globalAlpha = clamp(p.life / 55, 0, 1);
    ctx.fillStyle = "#ffffff"; ctx.shadowBlur = 18; ctx.shadowColor = "#00c2ff";
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
}

function drawStrokes() {
  const all = currentStroke ? strokes.concat([currentStroke]) : strokes;
  all.forEach((s) => {
    if (s.points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = s.color; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.shadowBlur = 16; ctx.shadowColor = s.color;
    ctx.beginPath(); ctx.moveTo(s.points[0].x, s.points[0].y);
    s.points.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.stroke(); ctx.restore();
  });
}

/* ---------- mode logic (per frame, first hand drives control) ---------- */
function applyMouse(lm, pts) {
  const cursor = $("cursor");
  const tip = pts[8];
  cursor.classList.remove("hidden");
  cursor.style.left = tip.x + "px";
  cursor.style.top = tip.y + "px";
  const pinching = pinchDistance(lm) < 0.045;
  cursor.classList.toggle("clicking", pinching);
  if (pinching && !wasPinching) {
    clickCount++;
    const r = document.createElement("div");
    r.className = "ripple";
    r.style.left = tip.x + "px"; r.style.top = tip.y + "px";
    stage.appendChild(r);
    setTimeout(() => r.remove(), 600);
    statusEl.textContent = `🖱️ Click #${clickCount} registered at fingertip.`;
  }
  wasPinching = pinching;
  const twoFinger = fingerExtended(lm, 8, 6) && fingerExtended(lm, 12, 10) &&
                    !fingerExtended(lm, 16, 14);
  $("scrollHint").classList.toggle("hidden", !twoFinger);
}

function applySlides(lm) {
  const now = performance.now();
  wristTrail.push({ x: 1 - lm[0].x, at: now }); // mirrored x
  wristTrail = wristTrail.filter((w) => now - w.at < 450);
  if (wristTrail.length < 4 || now - lastSwipeAt < 900) return;
  const dx = wristTrail[wristTrail.length - 1].x - wristTrail[0].x;
  if (Math.abs(dx) > 0.22) {
    lastSwipeAt = now;
    changeSlide(dx < 0 ? 1 : -1); // swipe left = next
    wristTrail = [];
  }
}
function changeSlide(dir) {
  slideIndex = clamp(slideIndex + dir, 0, SLIDES.length - 1);
  const deck = $("slideDeck");
  deck.classList.add(dir > 0 ? "swipe-left" : "swipe-right");
  setTimeout(() => {
    const s = SLIDES[slideIndex];
    $("slideKicker").textContent = s.k;
    $("slideTitle").textContent = s.t;
    $("slideBody").textContent = s.b;
    $("slideCount").textContent = `${slideIndex + 1} / ${SLIDES.length}`;
    deck.classList.remove("swipe-left", "swipe-right");
  }, 180);
  statusEl.textContent = `📊 Slide ${slideIndex + 1} of ${SLIDES.length}`;
}

function applyVolume(lm) {
  const d = pinchDistance(lm);                    // ~0.02 closed → ~0.28 spread
  volume = Math.round(clamp((d - 0.02) / 0.26, 0, 1) * 100);
  $("volumeFill").style.width = volume + "%";
  $("volumeValue").textContent = volume + "%";
  $("volumeIcon").textContent = volume === 0 ? "🔇" : volume < 45 ? "🔉" : "🔊";
}

function applyDraw(lm, pts, gesture) {
  if (gesture === "✋ Open Palm") { strokes = []; currentStroke = null; return; }
  if (gesture === "☝️ Pointing" || gesture === "🤏 Pinch") {
    if (!currentStroke) currentStroke = { color: drawColor, points: [] };
    currentStroke.points.push({ x: pts[8].x, y: pts[8].y });
  } else if (currentStroke) {
    if (currentStroke.points.length > 1) strokes.push(currentStroke);
    currentStroke = null;
  }
}

/* ---------- main render loop ---------- */
function render() {
  requestAnimationFrame(render);
  t++;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  frameCount++;
  const now = performance.now();
  if (now - fpsShownAt >= 500) {
    fps = Math.round(frameCount * 1000 / (now - fpsShownAt));
    frameCount = 0; fpsShownAt = now;
    $("hudFps").textContent = running || demoMode ? fps : 0;
  }
  $("hudHands").textContent = hands.length;
  $("hudMode").textContent = MODE_LABEL[mode];

  if (!hands.length) {
    $("hudGesture").textContent = "—";
    if (mode === "draw") drawStrokes();
    drawParticles();
    return;
  }

  const screenHands = hands.map((h) => h.lm.map(toScreen));
  screenHands.sort((a, b) => a[0].x - b[0].x);
  const gesture = recognizeGesture(hands[0].lm);
  $("hudGesture").textContent = gesture;

  if (mode === "draw") drawStrokes();
  if (mode === "strings" && screenHands.length > 1) drawStrings(screenHands[0], screenHands[1]);
  screenHands.forEach(drawSkeleton);
  drawParticles();

  if (mode === "mouse") applyMouse(hands[0].lm, hands[0].lm.map(toScreen));
  if (mode === "slides") applySlides(hands[0].lm);
  if (mode === "volume") applyVolume(hands[0].lm);
  if (mode === "draw") applyDraw(hands[0].lm, hands[0].lm.map(toScreen), gesture);
}

/* ---------- demo mode: synthetic animated hands (clearly labelled) ---------- */
function syntheticHand(cx, cy, spread, curl) {
  // Build a plausible 21-landmark hand around a moving centre.
  const lm = [];
  const fingerBase = [[-0.05,0.02],[-0.035,-0.09],[0,-0.105],[0.035,-0.09],[0.065,-0.065]];
  lm[0] = { x: cx, y: cy + 0.14, z: 0 }; // wrist
  for (let f = 0; f < 5; f++) {
    const start = 1 + f * 4;
    const bx = cx + fingerBase[f][0] * spread, by = cy + fingerBase[f][1];
    for (let j = 0; j < 4; j++) {
      const bend = curl * j * 0.018;
      lm[start + j] = { x: bx + (f - 2) * j * 0.006 * spread,
                        y: by - j * 0.038 + bend, z: 0 };
    }
  }
  return { lm };
}
function startDemo() {
  stopDemo();
  demoMode = true;
  $("demoTag").classList.remove("hidden");
  centerMsg.classList.add("hidden");
  statusEl.textContent = "▶ Demo Mode: synthetic hands (no camera). Start Camera for real tracking.";
  let phase = 0;
  demoTimer = setInterval(() => {
    phase += 0.045;
    const sway = Math.sin(phase) * 0.13;
    const curl = (Math.sin(phase * 0.7) + 1) / 2;
    hands = [
      syntheticHand(0.68 + sway, 0.52, 1, curl),        // appears left after mirror
      syntheticHand(0.32 - sway, 0.52, -1, 1 - curl)    // appears right after mirror
    ];
  }, 33);
}
function stopDemo() {
  if (demoTimer) clearInterval(demoTimer);
  demoTimer = null; demoMode = false;
  $("demoTag").classList.add("hidden");
}

/* ---------- camera + MediaPipe ---------- */
async function startCamera() {
  stopDemo();
  if (typeof Hands === "undefined" || typeof Camera === "undefined") {
    statusEl.textContent = "⚠️ MediaPipe failed to load — check internet and reload.";
    return;
  }
  statusEl.textContent = "📷 Starting camera… allow permission if asked.";
  const model = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
  });
  model.setOptions({ maxNumHands: 2, modelComplexity: 1,
                     minDetectionConfidence: 0.6, minTrackingConfidence: 0.6 });
  model.onResults((results) => {
    hands = (results.multiHandLandmarks || []).map((lm) => ({ lm }));
    if (hands.length) centerMsg.classList.add("hidden");
  });
  try {
    const cam = new Camera(video, {
      onFrame: async () => { await model.send({ image: video }); },
      width: 960, height: 600
    });
    await cam.start();
    running = true;
    centerMsg.innerHTML = "Raise your hand 🤚";
    statusEl.textContent = "✅ Camera live — real hand tracking running. Try every mode tab!";
  } catch (err) {
    console.error(err);
    statusEl.textContent = "⚠️ Camera blocked. Allow camera permission (HTTPS/localhost needed), or use Demo Mode.";
    centerMsg.innerHTML = "Camera access denied — allow it and press Start Camera again, or try Demo Mode ▶";
  }
}

/* ---------- UI wiring ---------- */
function setMode(next) {
  mode = next;
  document.querySelectorAll("#modeTabs .tab").forEach((b) =>
    b.classList.toggle("active", b.dataset.mode === next));
  $("modeHelp").textContent = MODE_HELP[next];
  $("slideDeck").classList.toggle("hidden", next !== "slides");
  $("volumePanel").classList.toggle("hidden", next !== "volume");
  $("drawTools").classList.toggle("hidden", next !== "draw");
  if (next !== "mouse") { $("cursor").classList.add("hidden"); $("scrollHint").classList.add("hidden"); }
  wristTrail = []; wasPinching = false;
}
document.querySelectorAll("#modeTabs .tab").forEach((b) =>
  b.addEventListener("click", () => setMode(b.dataset.mode)));
document.querySelectorAll(".swatch").forEach((s) =>
  s.addEventListener("click", () => {
    drawColor = s.dataset.color;
    document.querySelectorAll(".swatch").forEach((x) => x.classList.toggle("active", x === s));
  }));
$("clearDraw").addEventListener("click", () => { strokes = []; currentStroke = null; });
$("startBtn").addEventListener("click", startCamera);
$("demoBtn").addEventListener("click", startDemo);

resize();
setMode("strings");
render();
