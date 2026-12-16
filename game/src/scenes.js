"use strict";
/* The Glasshouse After the Storm — scene painting.
   One shared painter per room; the right-hand picture is the same scene
   with exactly ten registered variants switched on (side === 1), so the
   two panels can never drift apart anywhere else. Canvas 960x540. */

const LEVELS = [
  { name: "THE WET GARDEN", subtitle: "A QUIET MORNING AFTER THE STORM", difficulty: "BEGINNER",
    diffs: [
      { id: "flower",   x: 140, y: 340, r: 34, label: "the red flower turned gold" },
      { id: "can",      x: 360, y: 448, r: 38, label: "the watering can grew a longer spout" },
      { id: "bird",     x: 625, y: 168, r: 36, label: "the little bird hopped over" },
      { id: "lemon",    x: 848, y: 232, r: 34, label: "a lemon went missing" },
      { id: "pot",      x: 480, y: 452, r: 36, label: "the flower pot gained stripes" },
      { id: "glove",    x: 580, y: 468, r: 34, label: "the garden glove vanished" },
      { id: "vine",     x: 58,  y: 205, r: 36, label: "the vine bloomed" },
      { id: "pane",     x: 440, y: 150, r: 36, label: "a crack crossed the glass pane" },
      { id: "stool",    x: 225, y: 468, r: 36, label: "the stool gained a crossbar" },
      { id: "tulip",    x: 775, y: 312, r: 32, label: "a yellow tulip appeared" },
    ] },
  { name: "THE SECRET CONSERVATORY", subtitle: "WHERE RARE THINGS TAKE ROOT", difficulty: "ADVANCED",
    diffs: [
      { id: "fern",     x: 145, y: 355, r: 38, label: "a pink bloom opened in the fern" },
      { id: "pitcher",  x: 340, y: 345, r: 36, label: "the pitcher plant opened wider" },
      { id: "bottle",   x: 530, y: 432, r: 32, label: "the glass vial changed colour" },
      { id: "hanging",  x: 740, y: 205, r: 38, label: "the hanging planter is gone" },
      { id: "snail",    x: 843, y: 456, r: 34, label: "the snail crept along" },
      { id: "notebook", x: 640, y: 465, r: 36, label: "the notebook gained a red ribbon" },
      { id: "bloom",    x: 220, y: 410, r: 34, label: "the rare bloom changed colour" },
      { id: "cabinet",  x: 475, y: 260, r: 38, label: "a jar in the cabinet turned amber" },
      { id: "berries",  x: 900, y: 255, r: 36, label: "berries appeared on the vine" },
      { id: "lamp",     x: 575, y: 185, r: 36, label: "the little lamp lit up" },
    ] },
  { name: "THE ROOFTOP AT DUSK", subtitle: "THE LAST LIGHT BEFORE NIGHTFALL", difficulty: "EXPERT",
    diffs: [
      { id: "fox",      x: 175, y: 440, r: 40, label: "the fox padded closer" },
      { id: "lamp",     x: 405, y: 188, r: 34, label: "the hanging light turned rose" },
      { id: "umbrella", x: 85,  y: 362, r: 38, label: "the umbrella gained a stripe" },
      { id: "flower",   x: 305, y: 400, r: 34, label: "the dusk flower lost a petal" },
      { id: "pane",     x: 705, y: 122, r: 36, label: "a roof pane was boarded" },
      { id: "book",     x: 585, y: 408, r: 34, label: "a book appeared on the table" },
      { id: "star",     x: 835, y: 105, r: 30, label: "the first evening star came out" },
      { id: "pot",      x: 865, y: 432, r: 36, label: "the ceramic pot changed colour" },
      { id: "window",   x: 605, y: 188, r: 34, label: "a glowing window went dark" },
      { id: "tool",     x: 755, y: 472, r: 34, label: "the garden tool gained a gold band" },
    ] },
];

/* ---------- small drawing helpers ---------- */
function circ(c, x, y, r, fill, stroke, w) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w || 2; c.stroke(); }
}
function ell(c, x, y, rx, ry, fill, stroke, w) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w || 2; c.stroke(); }
}
function rect(c, x, y, w, h, fill, stroke, lw) {
  if (fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.strokeRect(x, y, w, h); }
}
function line(c, x1, y1, x2, y2, stroke, w) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = stroke; c.lineWidth = w || 2; c.lineCap = "round"; c.stroke();
}
function poly(c, pts, fill, stroke, w) {
  c.beginPath();
  pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w || 2; c.stroke(); }
}
function leaf(c, x, y, s, color, angle) {
  c.save(); c.translate(x, y); c.rotate(angle || 0);
  c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(s * .8, -s * .85, s * 1.5, 0);
  c.quadraticCurveTo(s * .7, s * .8, 0, 0);
  c.fillStyle = color; c.fill();
  line(c, 0, 0, s * 1.32, 0, "rgba(255,255,255,.35)", 1);
  c.restore();
}
function flower(c, x, y, r, color, petals, center) {
  petals = petals || 6;
  for (let i = 0; i < petals; i++) {
    const a = i * Math.PI * 2 / petals - Math.PI / 2;
    circ(c, x + Math.cos(a) * r * .58, y + Math.sin(a) * r * .58, r * .44, color);
  }
  circ(c, x, y, r * .3, center || "#eac66b");
}
function pot(c, x, y, w, h, color, stripes) {
  poly(c, [[x - w / 2, y], [x + w / 2, y], [x + w * .37, y + h], [x - w * .37, y + h]], color, "#453e32", 2);
  rect(c, x - w * .56, y - 6, w * 1.12, 9, color, "#594a37", 1);
  if (stripes) { line(c, x - w * .42, y + h * .38, x + w * .42, y + h * .38, "#f5eedc", 4);
                 line(c, x - w * .4, y + h * .62, x + w * .4, y + h * .62, "#e9b95b", 4); }
}
function plantInPot(c, x, y, color, potColor, scale) {
  const s = scale || 1;
  for (let i = 0; i < 7; i++) {
    const a = -1.35 + i * .45;
    leaf(c, x + Math.cos(a) * 8 * s, y - 18 * s + Math.sin(a) * 12 * s, 26 * s, color, a);
  }
  pot(c, x, y + 14 * s, 56 * s, 42 * s, potColor);
}
function rainGlass(c, n) {
  for (let i = 0; i < n; i++) {
    const x = (i * 137 + 33) % 960, y = (i * 71 + 23) % 330;
    line(c, x, y, x - 5, y + 17, "rgba(232,245,232,.5)", 1.2);
    circ(c, x - 5, y + 19, 2, "rgba(232,245,232,.65)");
  }
}
function arch(c, base, peak, color, w) {
  c.beginPath(); c.moveTo(-10, base);
  c.quadraticCurveTo(480, peak - (base - peak), 970, base);
  c.strokeStyle = color; c.lineWidth = w || 9; c.stroke();
  for (let i = 1; i < 8; i++) {
    const x = i * 120, t = x / 960;
    const y = (1 - t) * (1 - t) * base + 2 * (1 - t) * t * (peak - (base - peak)) + t * t * base;
    line(c, x, base, x, y + 4, color, 3);
  }
}
function shelf(c, x, y, w) {
  rect(c, x, y, w, 10, "#7d5e3e", "#5d4630", 1);
  line(c, x + 8, y + 10, x + 8, y + 34, "#70523a", 6);
  line(c, x + w - 8, y + 10, x + w - 8, y + 34, "#70523a", 6);
}

/* ---------- shared props ---------- */
function drawBird(c, x, y) {
  ell(c, x, y, 16, 11, "#bf8051");
  circ(c, x + 11, y - 10, 9, "#cf9060");
  poly(c, [[x + 19, y - 11], [x + 31, y - 7], [x + 19, y - 4]], "#e5b45e");
  circ(c, x + 13, y - 12, 2, "#202a24");
  poly(c, [[x - 13, y - 2], [x - 25, y - 17], [x - 7, y - 10]], "#8f563a");
  ell(c, x - 2, y + 1, 9, 6, "#a96f42");
  line(c, x - 2, y + 11, x - 2, y + 17, "#6b4a2f", 2);
  line(c, x + 5, y + 11, x + 5, y + 17, "#6b4a2f", 2);
}
function drawCan(c, x, y, longSpout) {
  rect(c, x - 30, y - 14, 54, 36, "#a66d40", "#63472f", 2);
  ell(c, x - 3, y - 14, 26, 9, "#d1a064", "#63472f", 2);
  c.beginPath(); c.arc(x - 3, y - 16, 13, Math.PI, Math.PI * 2);
  c.strokeStyle = "#d6b37c"; c.lineWidth = 5; c.stroke();
  if (longSpout) { line(c, x + 24, y - 4, x + 62, y - 30, "#d1a064", 9); circ(c, x + 64, y - 32, 7, "#d1a064", "#63472f", 2); }
  else { line(c, x + 24, y - 4, x + 48, y - 14, "#d1a064", 9); circ(c, x + 50, y - 15, 6, "#d1a064", "#63472f", 2); }
  line(c, x - 30, y - 6, x - 44, y + 6, "#8a5a34", 6);
}
function drawStool(c, x, y, crossbar) {
  rect(c, x - 38, y - 26, 76, 13, "#a9794e", "#674c36", 2);
  line(c, x - 28, y - 13, x - 35, y + 32, "#75533a", 7);
  line(c, x + 28, y - 13, x + 35, y + 32, "#75533a", 7);
  if (crossbar) line(c, x - 31, y + 12, x + 31, y + 12, "#c99a63", 6);
}
function drawFern(c, x, y, s) {
  for (let i = 0; i < 9; i++) {
    const a = -1.25 + i * .31;
    const ex = x + Math.cos(a) * 78 * s, ey = y - (55 + Math.sin(i * 1.7) * 18) * s;
    line(c, x, y, ex, ey, "#6c9b5a", 3);
    for (let j = 1; j <= 5; j++) {
      const t = j / 6;
      leaf(c, x + (ex - x) * t, y + (ey - y) * t, 13 * s, j % 2 ? "#75a66a" : "#4e8355", a + 1.2);
    }
  }
}
function drawBottle(c, x, y, color) {
  rect(c, x - 13, y - 24, 26, 38, color, "#dce5c9", 2);
  rect(c, x - 8, y - 38, 16, 14, "#a98c60", "#e0c99a", 1);
  ell(c, x, y + 12, 12, 4, "rgba(255,255,255,.45)");
  line(c, x - 7, y - 18, x - 7, y + 8, "rgba(255,255,255,.55)", 3);
}
function drawLamp(c, x, y, color, lit) {
  line(c, x, y - 78, x, y - 14, "#413b37", 3);
  if (lit) circ(c, x, y - 20, 34, "rgba(246,211,139,.28)");
  poly(c, [[x - 22, y - 12], [x - 13, y - 40], [x + 13, y - 40], [x + 22, y - 12]], "#6b503b", "#d0ae72", 2);
  circ(c, x, y - 20, 10, color);
}
function drawFox(c, x, y) {
  c.save(); c.strokeStyle = "#e9d5b9"; c.lineWidth = 11; c.lineCap = "round";
  c.beginPath(); c.moveTo(x - 26, y); c.quadraticCurveTo(x - 56, y - 26, x - 40, y - 44); c.stroke();
  c.strokeStyle = "#c77848"; c.lineWidth = 13;
  c.beginPath(); c.moveTo(x - 26, y); c.quadraticCurveTo(x - 48, y - 18, x - 40, y - 34); c.stroke(); c.restore();
  ell(c, x, y, 33, 20, "#c77848");
  line(c, x - 18, y + 16, x - 18, y + 32, "#a55f36", 7);
  line(c, x + 16, y + 16, x + 16, y + 32, "#a55f36", 7);
  circ(c, x + 20, y - 18, 18, "#d58b54");
  poly(c, [[x + 5, y - 27], [x, y - 52], [x + 19, y - 35]], "#c77848");
  poly(c, [[x + 27, y - 28], [x + 43, y - 49], [x + 42, y - 22]], "#c77848");
  ell(c, x + 24, y - 9, 11, 7, "#f4e3c8");
  circ(c, x + 27, y - 20, 2.4, "#242b2a");
  circ(c, x + 34, y - 11, 2.6, "#242b2a");
}

function hangingBasket(c, x, y, color) {
  line(c, x, y - 86, x, y - 16, "rgba(90,80,60,.8)", 2.5);
  pot(c, x, y, 54, 36, "#8a5a40");
  for (let i = 0; i < 7; i++) leaf(c, x + Math.cos(i * 1.4) * 24, y - 14 + Math.sin(i * 2.2) * 9, 19, i % 2 ? "#63955a" : "#4e8355", i * .9);
  flower(c, x - 14, y - 24, 10, color, 6);
  flower(c, x + 16, y - 18, 9, color, 6);
  for (let i = 0; i < 3; i++) leaf(c, x - 22 + i * 22, y + 30 + (i % 2) * 14, 14, "#598a57", 1.2 + i * .3);
}
function bigLeaves(c, x, y, flip, color) {
  for (let i = 0; i < 5; i++)
    leaf(c, x, y, 52 - i * 6, i % 2 ? color : "#3f7050", flip * (-.4 - i * .38) + (flip > 0 ? 0 : Math.PI));
}
function flowerCluster(c, x, y, colors) {
  for (let i = 0; i < 6; i++) {
    const fx = x + (i % 3 - 1) * 30, fy = y + Math.floor(i / 3) * 24;
    line(c, fx, fy + 26, fx, fy + 8, "#4e7a45", 3.5);
    flower(c, fx, fy, 13, colors[i % colors.length], 6);
  }
}

/* ---------- room 1: the wet garden ---------- */
function sceneWetGarden(c, side) {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, "#b5d9d0"); g.addColorStop(.52, "#8caa8f"); g.addColorStop(1, "#536c53");
  rect(c, 0, 0, 960, 540, g);
  poly(c, [[0, 305], [120, 266], [215, 292], [340, 248], [480, 286], [620, 248], [760, 282], [960, 252], [960, 395], [0, 395]], "#667f75");
  for (let i = 0; i < 6; i++) {
    rect(c, i * 180 + 22, 302 + Math.sin(i * 2) * 14, 64, 62, "#526e66");
    for (let j = 0; j < 3; j++) rect(c, i * 180 + 34 + j * 17, 318, 8, 13, "#e3e0ae");
  }
  arch(c, 372, 78, "rgba(215,225,210,.9)", 9);
  /* the cracked pane (diff) */
  rect(c, 412, 114, 56, 72, "rgba(190,220,205,.5)", "#d6e1c9", 3);
  line(c, 440, 114, 440, 186, "#d6e1c9", 2); line(c, 412, 150, 468, 150, "#d6e1c9", 2);
  if (side) { line(c, 418, 182, 462, 120, "#f2f7e8", 3); line(c, 440, 150, 458, 168, "#f2f7e8", 2); }
  rect(c, 0, 368, 960, 172, "#87947a");
  for (let y = 392; y < 540; y += 42) for (let x = (y % 84 ? 0 : 60); x < 960; x += 120)
    rect(c, x, y, 118, 40, (x + y) % 3 ? "#9b9b7d" : "#8b9075", "#697961", 1);
  ell(c, 420, 472, 140, 15, "rgba(215,228,212,.45)");
  ell(c, 815, 508, 95, 12, "rgba(217,231,212,.45)");
  ell(c, 150, 512, 80, 11, "rgba(215,228,212,.4)");
  /* vine up the left wall (diff: bloom) */
  c.strokeStyle = "#467449"; c.lineWidth = 5;
  c.beginPath(); c.moveTo(42, 400); c.bezierCurveTo(10, 320, 88, 270, 52, 168); c.stroke();
  for (let i = 0; i < 7; i++) leaf(c, 48 + Math.sin(i * 2.1) * 20, 380 - i * 32, 17, i % 2 ? "#4e8650" : "#63955a", i * .8);
  if (side) flower(c, 58, 205, 15, "#e58bb1", 6, "#f5eedc");
  /* shelves of seedlings */
  shelf(c, 96, 392, 300); shelf(c, 560, 392, 250);
  plantInPot(c, 150, 352, "#668f4e", "#a66c52", .8);
  plantInPot(c, 300, 352, "#598a57", "#9b694d", .8);
  plantInPot(c, 640, 352, "#71935d", "#96614c", .8);
  /* the big flower (diff: colour) and friends */
  line(c, 140, 392, 140, 356, "#4e7a45", 5);
  flower(c, 140, 340, 21, side ? "#e6b34e" : "#c75050", 6);
  line(c, 245, 392, 245, 362, "#4e7a45", 4); flower(c, 245, 348, 16, "#6686c3", 6);
  line(c, 305, 392, 305, 356, "#4e7a45", 4); flower(c, 305, 342, 16, "#9b70aa", 7);
  /* tulip bed; one extra tulip on the right (diff) */
  for (let i = 0; i < 4; i++) {
    const x = 688 + i * 34;
    line(c, x, 392, x, 352, "#4e7a45", 4);
    poly(c, [[x - 9, 352], [x - 9, 332], [x - 3, 340], [x, 330], [x + 3, 340], [x + 9, 332], [x + 9, 352]], ["#d96a6a", "#e58bb1", "#9b70aa", "#d96a6a"][i]);
  }
  if (side) { line(c, 775, 392, 775, 330, "#4e7a45", 4);
    poly(c, [[766, 330], [766, 308], [772, 317], [775, 306], [778, 317], [784, 308], [784, 330]], "#e9c45a"); }
  /* lemon tree (diff: one lemon missing) */
  line(c, 830, 398, 836, 292, "#745039", 15);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    leaf(c, 832 + Math.cos(a) * 52, 248 + Math.sin(a) * 46, 27, ["#527d48", "#668c4d", "#789950", "#426c45"][i % 4], a);
  }
  [[798, 222], [848, 232], [872, 268], [812, 278], [856, 198]].forEach((p, i) => {
    if (side && i === 1) return;
    circ(c, p[0], p[1], 9, "#e7c65e", "#b99a3e", 1.5);
  });
  pot(c, 832, 396, 96, 58, "#a35d43", true);
  /* bird (diff: hopped along the hanging basket) */
  drawBird(c, side ? 652 : 600, side ? 158 : 178);
  /* foreground props */
  drawStool(c, 225, 468, side);
  drawCan(c, 352, 448, side);
  plantInPot(c, 480, 414, "#608b51", "#9a634c", 1.05);
  if (side) { line(c, 452, 452, 508, 452, "#f5eedc", 4); line(c, 456, 466, 504, 466, "#e9b95b", 4); }
  if (!side) { /* garden glove (diff: vanished) */
    ell(c, 580, 470, 19, 11, "#c9b458");
    for (let i = 0; i < 4; i++) line(c, 568 + i * 8, 463, 565 + i * 8, 447, "#c9b458", 5);
    rect(c, 594, 462, 12, 15, "#a98f3e");
  }
  /* rain bucket + tools */
  poly(c, [[648, 452], [700, 452], [692, 502], [656, 502]], "#5f7d86", "#40565e", 2);
  ell(c, 674, 452, 26, 6, "#bcd6d4");
  line(c, 905, 505, 918, 438, "#a98a5c", 7);
  poly(c, [[906, 438], [932, 438], [926, 414], [912, 414]], "#8fa3a8", "#5d6e73", 2);
  plantInPot(c, 88, 468, "#668f4e", "#a66c52", .95);
  hangingBasket(c, 215, 215, "#e58bb1");
  hangingBasket(c, 625, 195, "#d96a6a");
  hangingBasket(c, 905, 250, "#9b70aa");
  bigLeaves(c, 6, 545, 1, "#527d48");
  bigLeaves(c, 954, 545, -1, "#527d48");
  flowerCluster(c, 540, 330, ["#e58bb1", "#6686c3", "#e9bd52"]);
  flowerCluster(c, 120, 300, ["#d96a6a", "#f5eedc", "#9b70aa"]);
  rainGlass(c, 22);
}

/* ---------- room 2: the secret conservatory ---------- */
function sceneConservatory(c, side) {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, "#526f68"); g.addColorStop(.6, "#344d40"); g.addColorStop(1, "#273b31");
  rect(c, 0, 0, 960, 540, g);
  arch(c, 415, 40, "rgba(155,183,160,.85)", 11);
  line(c, 0, 165, 960, 165, "rgba(114,142,125,.8)", 3);
  line(c, 0, 285, 960, 285, "rgba(114,142,125,.8)", 3);
  rect(c, 0, 442, 960, 98, "#574637");
  for (let x = 0; x < 960; x += 90) line(c, x, 442, x, 540, "#8a7252", 1);
  shelf(c, 40, 442, 880);
  /* specimen cabinet (diff: amber jar) */
  rect(c, 432, 212, 86, 96, "#76543c", "#d0ad76", 3);
  for (let i = 0; i < 3; i++) {
    rect(c, 441 + i * 26, 224, 20, 72, "rgba(163,181,160,.85)", "#d0ad76", 2);
    circ(c, 451 + i * 26, 262, 7, i === 1 && side ? "#e09543" : "#7d9b76");
    line(c, 451 + i * 26, 269, 451 + i * 26, 288, "#5d7a52", 3);
  }
  /* hanging planter (diff: gone) */
  line(c, 740, 92, 740, 182, "#a5a68c", 3);
  if (!side) {
    pot(c, 740, 196, 52, 40, "#a66c52");
    for (let i = 0; i < 6; i++) leaf(c, 740 + Math.cos(i) * 20, 182 + Math.sin(i * 2) * 8, 16, "#63955a", i);
    flower(c, 740, 172, 12, "#d99a83", 6);
  } else circ(c, 740, 186, 5, null, "#a5a68c", 3);
  /* little lamp (diff: lit) */
  drawLamp(c, 575, 205, side ? "#f6d38b" : "#8d9296", side);
  /* giant fern (diff: pink bloom) */
  drawFern(c, 140, 442, 1.5);
  if (side) flower(c, 145, 355, 16, "#e58bb1", 6, "#f5eedc");
  pot(c, 140, 442, 74, 52, "#8a5a40", true);
  /* pitcher plants (diff: mouth opens) */
  pot(c, 340, 408, 64, 50, "#965f49", true);
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * 17;
    line(c, 340 + dx, 408, 340 + dx * 1.7, 352, "#62935c", 4);
    ell(c, 340 + dx * 1.7, 342, side && i === 2 ? 13 : 8, side && i === 2 ? 22 : 17, "#b95e60", "#e4a26e", 2);
    ell(c, 340 + dx * 1.7, 328, side && i === 2 ? 10 : 6, 4, "#7c3f42");
  }
  /* rare bloom (diff: colour) */
  line(c, 220, 442, 220, 424, "#4e7a45", 5);
  flower(c, 220, 410, 19, side ? "#df9867" : "#a66db0", 7);
  plantInPot(c, 220, 420, "#5d8a54", "#9c5e48", .8);
  /* vial shelf (diff: one vial colour) */
  shelf(c, 470, 448, 150);
  drawBottle(c, 492, 436, "#91b8ac");
  drawBottle(c, 530, 432, side ? "#c77d6c" : "#b4d5b7");
  drawBottle(c, 568, 436, "#d3b17a");
  drawBottle(c, 600, 438, "#a8c3d8");
  /* notebook (diff: red ribbon) */
  rect(c, 602, 440, 76, 52, "#8f7954", "#e4cf9a", 2);
  for (let i = 0; i < 4; i++) line(c, 613, 453 + i * 9, 667, 453 + i * 9, "#e5d8ad", 1);
  leaf(c, 628, 466, 13, "#5d8a54", -.5);
  if (side) { rect(c, 652, 440, 9, 58, "#c75050"); poly(c, [[652, 498], [656.5, 490], [661, 498]], "#c75050"); }
  /* trailing vine (diff: berries) */
  c.strokeStyle = "#467449"; c.lineWidth = 5;
  c.beginPath(); c.moveTo(912, 442); c.bezierCurveTo(872, 360, 946, 300, 902, 168); c.stroke();
  for (let i = 0; i < 8; i++) leaf(c, 904 + Math.sin(i * 1.9) * 22, 420 - i * 34, 17, i % 2 ? "#4e8650" : "#63955a", i * .7);
  if (side) [[886, 238], [902, 252], [918, 240], [900, 270]].forEach(p => circ(c, p[0], p[1], 6, "#d96a6a", "#9c4040", 1));
  /* snail (diff: crept) + friends */
  const sx = side ? 862 : 824, sy = side ? 452 : 460;
  ell(c, sx, sy, 17, 8, "#a7b57c");
  circ(c, sx - 3, sy - 10, 11, "#bb9a66", "#7a634a", 2);
  c.beginPath(); c.arc(sx - 3, sy - 10, 6, 0, Math.PI * 2); c.strokeStyle = "#735b45"; c.lineWidth = 2; c.stroke();
  line(c, sx + 11, sy - 4, sx + 17, sy - 16, "#9ba96e", 2);
  circ(c, sx + 17, sy - 17, 2.2, "#222b22");
  plantInPot(c, 700, 420, "#71935d", "#96614c", .9);
  plantInPot(c, 70, 470, "#4e8355", "#8a5a40", .85);
  drawFern(c, 420, 442, .8); pot(c, 420, 442, 56, 42, "#7d5a44");
  drawBottle(c, 272, 438, "#b4d5b7"); drawBottle(c, 300, 440, "#d3b17a");
  hangingBasket(c, 180, 190, "#a66db0");
  hangingBasket(c, 845, 175, "#df9867");
  shelf(c, 60, 300, 190);
  drawBottle(c, 95, 288, "#91b8ac"); drawBottle(c, 135, 286, "#d3b17a"); drawBottle(c, 175, 288, "#a8c3d8");
  plantInPot(c, 222, 262, "#63955a", "#8a5a40", .65);
  shelf(c, 640, 320, 200);
  plantInPot(c, 682, 284, "#71935d", "#96614c", .7);
  drawBottle(c, 745, 308, "#b4d5b7"); drawBottle(c, 785, 310, "#c7a3c9");
  bigLeaves(c, 4, 545, 1, "#3d6946");
  bigLeaves(c, 956, 545, -1, "#3d6946");
  flowerCluster(c, 360, 250, ["#a66db0", "#e58bb1", "#df9867"]);
  for (let i = 0; i < 7; i++) circ(c, 90 + i * 135, 120 + (i % 3) * 26, 3, "rgba(246,211,139,.75)");
  rainGlass(c, 16);
}

/* ---------- room 3: the rooftop at dusk ---------- */
function sceneRooftop(c, side) {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, "#df9274"); g.addColorStop(.38, "#a96770"); g.addColorStop(.7, "#484d69"); g.addColorStop(1, "#242f48");
  rect(c, 0, 0, 960, 540, g);
  circ(c, 700, 168, 92, "rgba(244,193,139,.18)");
  circ(c, 700, 168, 70, "#f6bd83");
  [[60, 60], [180, 42], [330, 74], [520, 48], [905, 58], [640, 36]].forEach(p => circ(c, p[0], p[1], 2, "#ffe8b8"));
  if (side) { /* first star (diff) */
    c.save(); c.translate(835, 105); c.fillStyle = "#ffe5a3";
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 15;
      i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill(); c.restore();
    circ(c, 835, 105, 24, "rgba(255,229,163,.22)");
  }
  const heights = [110, 165, 125, 205, 145, 180, 112, 190, 130, 215, 140, 175];
  heights.forEach((h, i) => {
    const x = i * 82 - 15;
    rect(c, x, 368 - h, 68, h, "#30394f");
    for (let y = 386 - h; y < 356; y += 28) for (let xx = x + 12; xx < x + 58; xx += 21)
      rect(c, xx, y, 8, 12, (i + y) % 3 ? "#f6c47b" : "#536278");
  });
  poly(c, [[0, 398], [150, 300], [470, 268], [710, 326], [960, 262], [960, 540], [0, 540]], "#394d4c");
  arch(c, 402, 108, "rgba(182,195,170,.9)", 8);
  /* roof pane (diff: boarded) */
  rect(c, 677, 88, 56, 68, "rgba(246,189,131,.35)", "#b6c3aa", 3);
  line(c, 705, 88, 705, 156, "#b6c3aa", 2);
  if (side) { rect(c, 677, 104, 56, 13, "#8a6a48", "#5d4630", 1); rect(c, 677, 128, 56, 13, "#96754f", "#5d4630", 1); }
  /* glowing window (diff: dark) */
  rect(c, 578, 152, 54, 72, side ? "#3a4358" : "#f6c47b", "#b6c3aa", 3);
  line(c, 605, 152, 605, 224, "#b6c3aa", 2); line(c, 578, 188, 632, 188, "#b6c3aa", 2);
  if (!side) circ(c, 605, 188, 44, "rgba(246,196,123,.22)");
  rect(c, 0, 468, 960, 72, "#42404a");
  for (let x = 0; x < 960; x += 100) line(c, x, 468, x + 50, 540, "#76685a", 1);
  /* string lights */
  c.beginPath(); c.moveTo(20, 250); c.quadraticCurveTo(480, 330, 940, 238);
  c.strokeStyle = "rgba(40,36,40,.8)"; c.lineWidth = 2; c.stroke();
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, x = 20 + 920 * t, y = (1 - t) * (1 - t) * 250 + 2 * (1 - t) * t * 330 + t * t * 238;
    line(c, x, y, x, y + 9, "#2c2830", 2);
    circ(c, x, y + 15, 6, ["#f6d38b", "#e58bb1", "#9fd4c0"][i % 3]);
    circ(c, x, y + 15, 12, "rgba(246,211,139,.18)");
  }
  /* umbrella (diff: stripe) */
  line(c, 85, 362, 85, 462, "#594b3e", 5);
  c.beginPath(); c.moveTo(38, 366); c.quadraticCurveTo(85, 300, 132, 366);
  c.quadraticCurveTo(108, 352, 85, 366); c.quadraticCurveTo(62, 352, 38, 366); c.closePath();
  c.fillStyle = "#a75e54"; c.fill(); c.strokeStyle = "#e1b57a"; c.lineWidth = 2; c.stroke();
  if (side) { c.beginPath(); c.moveTo(85, 316); c.quadraticCurveTo(96, 340, 97, 360);
    c.strokeStyle = "#f2d29b"; c.lineWidth = 7; c.stroke(); }
  /* hanging lamp (diff: rose) */
  drawLamp(c, 405, 212, side ? "#e58bb1" : "#f6d38b", true);
  /* fox (diff: padded closer) */
  drawFox(c, side ? 192 : 158, 440);
  /* dusk flower (diff: petal count) */
  line(c, 305, 442, 305, 416, "#4e7a45", 5);
  flower(c, 305, 400, 19, "#bd708d", side ? 5 : 6, "#f6d38b");
  plantInPot(c, 305, 424, "#71935d", "#9d7055", .85);
  /* table + book (diff) */
  rect(c, 482, 428, 150, 12, "#946743", "#563c2e", 2);
  line(c, 498, 440, 490, 502, "#694a32", 8);
  line(c, 616, 440, 624, 502, "#694a32", 8);
  plantInPot(c, 522, 392, "#648e61", "#96614c", .7);
  drawBottle(c, 552, 414, "#a8c3d8");
  if (side) { rect(c, 572, 398, 30, 30, "#7a4a63", "#e4cf9a", 2);
    line(c, 587, 398, 587, 428, "#e4cf9a", 2); flower(c, 587, 413, 6, "#e9b95b", 5); }
  /* garden tool (diff: gold band) */
  line(c, 755, 434, 755, 510, "#a98a5c", 7);
  line(c, 740, 434, 770, 434, "#b5a47b", 6);
  line(c, 744, 434, 744, 448, "#b5a47b", 4); line(c, 766, 434, 766, 448, "#b5a47b", 4);
  if (side) rect(c, 748, 464, 14, 12, "#e9b95b", "#a47739", 1);
  /* ceramic pot (diff: colour) */
  plantInPot(c, 865, 398, "#648e61", side ? "#698b82" : "#a65d4e", 1.0);
  flower(c, 865, 362, 12, "#d4a16c", 6);
  plantInPot(c, 420, 452, "#5d8a54", "#8a5a40", .8);
  drawCan(c, 668, 486, false);
  hangingBasket(c, 250, 300, "#e58bb1");
  hangingBasket(c, 905, 315, "#d96a6a");
  bigLeaves(c, 4, 545, 1, "#35543f");
  bigLeaves(c, 956, 545, -1, "#35543f");
  flowerCluster(c, 470, 345, ["#e58bb1", "#d96a6a", "#e9bd52"]);
  drawLamp(c, 330, 500, "#f6d38b", true);
  drawLamp(c, 700, 505, "#f6d38b", true);
  rainGlass(c, 12);
}

const SCENE_PAINTERS = [sceneWetGarden, sceneConservatory, sceneRooftop];
function paintScene(ctx, level, side) {
  ctx.clearRect(0, 0, 960, 540);
  SCENE_PAINTERS[level](ctx, side);
}
