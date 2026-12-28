/* advmap.js v3 — CANVAS-рендер карты приключений «точь в точь» в духе HoMM3.
   Камерный вьюпорт (карта больше экрана, камера следует за героем), канвас-спрайты
   вместо эмодзи: замки с флагами фракций, шахты с ресурсом и охраной, герой со
   знамёнами и походкой, монстры (силуэты по тиру, цвет из WILD_MONSTERS), объекты,
   памятники. Рельеф HoMM3: скальные кромки между высотами, берега с пеной, мягкие
   переходы биомов, дороги-соединения, русла рек. Анимация: волны, лава, знамёна,
   ходьба героя. Миникарта в углу. Туман войны: неоткрыто — чёрное.
   Зависит от: adventure.js (advTownAt, advPassable, ADV_OBJECTS), data.js
   (wildMonsterById, worldLocById), logic.js (factionById). Загружается ПОСЛЕ adventure.js. */
"use strict";

/* ================= ДЕТЕРМИНИРОВАННЫЙ ШУМ ================= */
function advN2(x, y, seed, k) {
  let h = (Math.imul(x + 1013, 374761393) ^ Math.imul(y + 2029, 668265263) ^
    Math.imul((seed | 0) + 1, 974711) ^ Math.imul((k | 0) + 7, 69069)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ================= МЕСТНОСТЬ: ВЫСОТЫ ДЛЯ СКАЛ ================= */
/* water/river=0, sand/swamp=1, plains/forest/road=2, hills=3, snow/mountain/volcano=4 */
function advHeight3(t) {
  if (t === "water" || t === "river") return 0;
  if (t === "sand" || t === "swamp") return 1;
  if (t === "plains" || t === "forest" || t === "road") return 2;
  if (t === "hills") return 3;
  return 4;
}
const ADV_BASE3 = {
  water: "#2c6cb0", river: "#3a85c8", sand: "#d8c690", plains: "#4d7f42",
  forest: "#3e6a37", hills: "#6f7d49", swamp: "#4c5e3c", snow: "#dfe8f0",
  mountain: "#7a7568", volcano: "#3a2f2d", road: "#8a6f4d",
};
function shade3(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

/* ================= КЭШ СПРАЙТОВ ================= */
const _sprCache3 = new Map();
function spr3(key, w, h, drawFn) {
  const W = Math.max(2, Math.ceil(w)), H = Math.max(2, Math.ceil(h));
  let c = _sprCache3.get(key);
  if (c && c.width === W && c.height === H) return c;
  c = document.createElement("canvas");
  c.width = W; c.height = H;
  drawFn(c.getContext("2d"), W, H);
  _sprCache3.set(key, c);
  return c;
}

/* ================= СПРАЙТ: ЗАМОК (ГОРОД) ================= */
function castleSpr3(ts, fc, level) {
  const W = ts * 2.2, H = ts * 2.5;
  return spr3("castle_" + fc + "_" + level + "_" + (ts | 0), W, H, (g) => {
    const cx = W / 2, groundY = H - ts * 0.08;
    g.fillStyle = "rgba(0,0,0,.35)";
    g.beginPath(); g.ellipse(cx, groundY, W * 0.46, ts * 0.16, 0, 0, Math.PI * 2); g.fill();
    const stone = g.createLinearGradient(0, H * 0.3, 0, groundY);
    stone.addColorStop(0, "#a89f92"); stone.addColorStop(1, "#6d675e");
    // стены крепости
    const wallW = W * 0.66, wallH = H * 0.40, wx = cx - wallW / 2, wy = groundY - wallH;
    g.fillStyle = stone; g.fillRect(wx, wy, wallW, wallH);
    g.strokeStyle = "rgba(0,0,0,.18)"; g.lineWidth = 1;
    for (let yy = wy + ts * 0.14; yy < groundY; yy += ts * 0.14) { g.beginPath(); g.moveTo(wx, yy); g.lineTo(wx + wallW, yy); g.stroke(); }
    g.fillStyle = "#8d8578";
    for (let i = 0; i < 6; i++) g.fillRect(wx + (i / 6) * wallW + wallW / 14, wy - ts * 0.1, wallW / 9, ts * 0.12);
    // ворота
    g.fillStyle = "#241c12";
    g.beginPath();
    g.moveTo(cx - ts * 0.16, groundY); g.lineTo(cx - ts * 0.16, groundY - ts * 0.3);
    g.quadraticCurveTo(cx, groundY - ts * 0.52, cx + ts * 0.16, groundY - ts * 0.3);
    g.lineTo(cx + ts * 0.16, groundY); g.closePath(); g.fill();
    g.strokeStyle = "#4a3c28"; g.lineWidth = 1;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(cx + i * ts * 0.08, groundY); g.lineTo(cx + i * ts * 0.08, groundY - ts * 0.36); g.stroke(); }
    // боковые башни с коническими крышами фракции
    const tower = (tx, tw, th) => {
      const ty = groundY - th;
      g.fillStyle = stone; g.fillRect(tx - tw / 2, ty, tw, th);
      g.strokeStyle = "rgba(0,0,0,.2)";
      for (let yy = ty + ts * 0.16; yy < groundY; yy += ts * 0.16) { g.beginPath(); g.moveTo(tx - tw / 2, yy); g.lineTo(tx + tw / 2, yy); g.stroke(); }
      g.fillStyle = "#8d8578";
      for (let i = 0; i < 3; i++) g.fillRect(tx - tw / 2 + (i / 3) * tw + tw / 12, ty - ts * 0.08, tw / 5, ts * 0.1);
      g.fillStyle = shade3(fc, 0.85);
      g.beginPath(); g.moveTo(tx - tw * 0.62, ty - ts * 0.06); g.lineTo(tx, ty - ts * 0.44); g.lineTo(tx + tw * 0.62, ty - ts * 0.06); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.15)";
      g.beginPath(); g.moveTo(tx - tw * 0.62, ty - ts * 0.06); g.lineTo(tx, ty - ts * 0.44); g.lineTo(tx, ty - ts * 0.06); g.closePath(); g.fill();
      g.fillStyle = "#1c1610"; g.fillRect(tx - ts * 0.03, ty + th * 0.3, ts * 0.06, ts * 0.12);
    };
    tower(wx + ts * 0.1, ts * 0.22, wallH + ts * 0.34);
    tower(wx + wallW - ts * 0.1, ts * 0.22, wallH + ts * 0.34);
    // донжон
    const kw = W * 0.24, kh = H * (level >= 3 ? 0.60 : level === 2 ? 0.52 : 0.45);
    const kx = cx - kw / 2, ky = groundY - kh - wallH * 0.4;
    g.fillStyle = stone; g.fillRect(kx, ky, kw, kh + wallH * 0.4);
    g.strokeStyle = "rgba(0,0,0,.2)";
    for (let yy = ky + ts * 0.15; yy < groundY; yy += ts * 0.15) { g.beginPath(); g.moveTo(kx, yy); g.lineTo(kx + kw, yy); g.stroke(); }
    g.fillStyle = "#8d8578";
    for (let i = 0; i < 3; i++) g.fillRect(kx + (i / 3) * kw + kw / 10, ky - ts * 0.09, kw / 5, ts * 0.11);
    if (level >= 2) {
      g.fillStyle = shade3(fc, 0.9);
      g.beginPath(); g.moveTo(kx - ts * 0.02, ky); g.lineTo(kx + ts * 0.07, ky - ts * 0.32); g.lineTo(kx + ts * 0.16, ky); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(kx + kw - ts * 0.16, ky); g.lineTo(kx + kw - ts * 0.07, ky - ts * 0.32); g.lineTo(kx + kw + ts * 0.02, ky); g.closePath(); g.fill();
    }
    if (level >= 3) { g.strokeStyle = "#e8c84a"; g.lineWidth = Math.max(1, ts * 0.03); g.strokeRect(kx + 1, ky + 1, kw - 2, kh); }
    g.fillStyle = "#1c1610";
    g.beginPath(); g.moveTo(cx - ts * 0.05, ky + kh * 0.45); g.lineTo(cx - ts * 0.05, ky + kh * 0.25);
    g.quadraticCurveTo(cx, ky + kh * 0.1, cx + ts * 0.05, ky + kh * 0.25); g.lineTo(cx + ts * 0.05, ky + kh * 0.45); g.closePath(); g.fill();
    // флагшток + знамя фракции
    const fpX = cx, fpTop = ky - ts * 0.52;
    g.strokeStyle = "#3a2f22"; g.lineWidth = Math.max(1, ts * 0.035);
    g.beginPath(); g.moveTo(fpX, ky); g.lineTo(fpX, fpTop); g.stroke();
    g.fillStyle = fc;
    g.beginPath(); g.moveTo(fpX, fpTop); g.lineTo(fpX + ts * 0.3, fpTop + ts * 0.07); g.lineTo(fpX, fpTop + ts * 0.16); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,.25)";
    g.beginPath(); g.moveTo(fpX, fpTop); g.lineTo(fpX + ts * 0.3, fpTop + ts * 0.07); g.lineTo(fpX + ts * 0.15, fpTop + ts * 0.1); g.closePath(); g.fill();
    if (level >= 2) {
      g.fillStyle = fc;
      g.fillRect(wx + wallW * 0.16, wy + ts * 0.06, ts * 0.1, ts * 0.16);
      g.fillRect(wx + wallW * 0.74, wy + ts * 0.06, ts * 0.1, ts * 0.16);
    }
  });
}

/* ================= СПРАЙТ: ШАХТА ================= */
function mineSpr3(ts, kind, owned, fc) {
  const W = ts * 1.5, H = ts * 1.5;
  return spr3("mine_" + kind + "_" + (owned ? fc : "n") + "_" + (ts | 0), W, H, (g) => {
    const cx = W / 2, gy = H - ts * 0.1;
    g.fillStyle = "rgba(0,0,0,.3)";
    g.beginPath(); g.ellipse(cx, gy, W * 0.4, ts * 0.12, 0, 0, Math.PI * 2); g.fill();
    const rock = g.createLinearGradient(0, gy - ts, 0, gy);
    rock.addColorStop(0, "#8a8074"); rock.addColorStop(1, "#57503f");
    g.fillStyle = rock;
    g.beginPath();
    g.moveTo(cx - ts * 0.55, gy);
    g.quadraticCurveTo(cx - ts * 0.5, gy - ts * 0.75, cx - ts * 0.1, gy - ts * 0.85);
    g.quadraticCurveTo(cx + ts * 0.3, gy - ts * 0.9, cx + ts * 0.55, gy);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx - ts * 0.3, gy - ts * 0.5); g.lineTo(cx - ts * 0.18, gy - ts * 0.3); g.stroke();
    g.beginPath(); g.moveTo(cx + ts * 0.25, gy - ts * 0.6); g.lineTo(cx + ts * 0.16, gy - ts * 0.38); g.stroke();
    // тёмный вход с деревянной крепью
    g.fillStyle = "#16100a";
    g.beginPath();
    g.moveTo(cx - ts * 0.22, gy); g.lineTo(cx - ts * 0.22, gy - ts * 0.34);
    g.quadraticCurveTo(cx, gy - ts * 0.56, cx + ts * 0.22, gy - ts * 0.34);
    g.lineTo(cx + ts * 0.22, gy); g.closePath(); g.fill();
    g.fillStyle = "#6d4f2f";
    g.fillRect(cx - ts * 0.28, gy - ts * 0.42, ts * 0.07, ts * 0.42);
    g.fillRect(cx + ts * 0.21, gy - ts * 0.42, ts * 0.07, ts * 0.42);
    g.fillRect(cx - ts * 0.3, gy - ts * 0.48, ts * 0.6, ts * 0.07);
    // ресурс перед входом
    if (kind === "gold") {
      g.fillStyle = "#e8c84a";
      for (const [dx, dy, r] of [[-0.12, 0.0, 0.07], [0.02, -0.03, 0.08], [0.14, 0.02, 0.06], [0.05, 0.05, 0.06]]) {
        g.beginPath(); g.arc(cx + dx * ts, gy + dy * ts, r * ts, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "#fff3b0";
      g.beginPath(); g.arc(cx + ts * 0.02, gy - ts * 0.06, ts * 0.025, 0, Math.PI * 2); g.fill();
    } else if (kind === "wood") {
      for (let i = 0; i < 3; i++) {
        const lx = cx - ts * 0.16 + i * ts * 0.14, ly = gy - ts * 0.04 - (i % 2) * ts * 0.09;
        g.fillStyle = "#7a5a36"; g.beginPath(); g.arc(lx, ly, ts * 0.07, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#a8845a"; g.beginPath(); g.arc(lx, ly, ts * 0.035, 0, Math.PI * 2); g.fill();
      }
    } else if (kind === "food") {
      g.fillStyle = "#65a30d";
      for (const [dx, dy, r] of [[-0.1, 0, 0.06], [0.04, -0.03, 0.07], [0.13, 0.02, 0.05]]) {
        g.beginPath(); g.arc(cx + dx * ts, gy + dy * ts, r * ts, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "#dc2626";
      g.beginPath(); g.arc(cx + ts * 0.02, gy - ts * 0.02, ts * 0.025, 0, Math.PI * 2); g.fill();
    } else { // stone / iron
      g.fillStyle = kind === "iron" ? "#6d7686" : "#8d94a0";
      for (const [dx, dy, r] of [[-0.1, 0, 0.07], [0.06, -0.03, 0.08], [0.02, 0.06, 0.05]]) {
        g.beginPath();
        g.moveTo(cx + dx * ts, gy + dy * ts - r * ts);
        g.lineTo(cx + dx * ts + r * ts, gy + dy * ts + r * ts * 0.6);
        g.lineTo(cx + dx * ts - r * ts, gy + dy * ts + r * ts * 0.6);
        g.closePath(); g.fill();
      }
      if (kind === "iron") {
        g.fillStyle = "#7dd3fc";
        g.beginPath(); g.arc(cx + ts * 0.05, gy - ts * 0.02, ts * 0.02, 0, Math.PI * 2); g.fill();
      }
    }
    // флаг владельца
    if (owned) {
      g.strokeStyle = "#3a2f22"; g.lineWidth = Math.max(1, ts * 0.03);
      g.beginPath(); g.moveTo(cx + ts * 0.44, gy); g.lineTo(cx + ts * 0.44, gy - ts * 0.72); g.stroke();
      g.fillStyle = fc;
      g.beginPath(); g.moveTo(cx + ts * 0.44, gy - ts * 0.72); g.lineTo(cx + ts * 0.64, gy - ts * 0.64); g.lineTo(cx + ts * 0.44, gy - ts * 0.54); g.closePath(); g.fill();
    }
  });
}

/* ================= СПРАЙТ: ОБЪЕКТЫ ================= */
function objectSpr3(ts, type, fresh) {
  return spr3("obj_" + type + "_" + (fresh ? 1 : 0) + "_" + (ts | 0), ts * 1.4, ts * 1.5, (g, W, H) => {
    const cx = W / 2, gy = H - ts * 0.12;
    g.fillStyle = "rgba(0,0,0,.3)";
    g.beginPath(); g.ellipse(cx, gy, ts * 0.42, ts * 0.1, 0, 0, Math.PI * 2); g.fill();
    const glow = (color, r) => {
      const gr = g.createRadialGradient(cx, gy - ts * 0.3, 0, cx, gy - ts * 0.3, r);
      gr.addColorStop(0, color); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(cx, gy - ts * 0.3, r, 0, Math.PI * 2); g.fill();
    };
    if (type === "pandora") {
      if (fresh) glow("rgba(250,204,21,.5)", ts * 0.7);
      g.fillStyle = "#6d4a2a"; g.fillRect(cx - ts * 0.3, gy - ts * 0.34, ts * 0.6, ts * 0.34);
      g.fillStyle = "#8a5f38"; g.fillRect(cx - ts * 0.34, gy - ts * 0.5, ts * 0.68, ts * 0.18);
      g.fillStyle = "#e8c84a";
      g.fillRect(cx - ts * 0.3, gy - ts * 0.36, ts * 0.6, ts * 0.05);
      g.fillRect(cx - ts * 0.05, gy - ts * 0.5, ts * 0.1, ts * 0.3);
      if (fresh) {
        g.strokeStyle = "rgba(250,204,21,.8)"; g.lineWidth = 1.5;
        for (let i = 0; i < 5; i++) {
          const ang = -Math.PI / 2 + (i - 2) * 0.35;
          g.beginPath();
          g.moveTo(cx + Math.cos(ang) * ts * 0.2, gy - ts * 0.55 + Math.sin(ang) * ts * 0.1);
          g.lineTo(cx + Math.cos(ang) * ts * 0.42, gy - ts * 0.62 + Math.sin(ang) * ts * 0.2);
          g.stroke();
        }
      }
    } else if (type === "camp") {
      g.fillStyle = "#7a6242";
      g.beginPath(); g.moveTo(cx - ts * 0.4, gy); g.lineTo(cx, gy - ts * 0.55); g.lineTo(cx + ts * 0.4, gy); g.closePath(); g.fill();
      g.fillStyle = "#4a3a26";
      g.beginPath(); g.moveTo(cx - ts * 0.12, gy); g.lineTo(cx, gy - ts * 0.3); g.lineTo(cx + ts * 0.12, gy); g.closePath(); g.fill();
      g.strokeStyle = "#5d4a30"; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cx - ts * 0.4, gy); g.lineTo(cx, gy - ts * 0.62); g.lineTo(cx + ts * 0.4, gy); g.stroke();
      g.fillStyle = "#ff8a3c";
      g.beginPath();
      g.moveTo(cx + ts * 0.28, gy - ts * 0.02);
      g.quadraticCurveTo(cx + ts * 0.34, gy - ts * 0.16, cx + ts * 0.32, gy - ts * 0.2);
      g.quadraticCurveTo(cx + ts * 0.42, gy - ts * 0.1, cx + ts * 0.42, gy - ts * 0.02);
      g.closePath(); g.fill();
      g.fillStyle = "#6d4a2a"; g.fillRect(cx + ts * 0.24, gy - ts * 0.03, ts * 0.22, ts * 0.04);
    } else if (type === "seer") {
      g.fillStyle = "#5d4a30"; g.fillRect(cx - ts * 0.3, gy - ts * 0.36, ts * 0.6, ts * 0.36);
      g.fillStyle = "#7a6242";
      g.beginPath(); g.moveTo(cx - ts * 0.38, gy - ts * 0.36); g.lineTo(cx, gy - ts * 0.66); g.lineTo(cx + ts * 0.38, gy - ts * 0.36); g.closePath(); g.fill();
      g.fillStyle = "#241c12"; g.fillRect(cx - ts * 0.08, gy - ts * 0.24, ts * 0.16, ts * 0.24);
      if (fresh) {
        glow("rgba(167,139,250,.55)", ts * 0.5);
        g.fillStyle = "#c4b5fd"; g.beginPath(); g.arc(cx, gy - ts * 0.52, ts * 0.07, 0, Math.PI * 2); g.fill();
      }
    } else if (type === "scholar") {
      g.fillStyle = "#6d4a2a"; g.fillRect(cx - ts * 0.05, gy - ts * 0.3, ts * 0.1, ts * 0.3);
      g.fillStyle = "#8a5f38"; g.fillRect(cx - ts * 0.24, gy - ts * 0.42, ts * 0.48, ts * 0.14);
      g.fillStyle = "#f5efdc";
      g.beginPath(); g.moveTo(cx - ts * 0.2, gy - ts * 0.42); g.lineTo(cx, gy - ts * 0.5); g.lineTo(cx + ts * 0.2, gy - ts * 0.42); g.lineTo(cx, gy - ts * 0.36); g.closePath(); g.fill();
      if (fresh) glow("rgba(96,165,250,.5)", ts * 0.55);
    } else if (type === "treasure") {
      g.fillStyle = "#6d4a2a"; g.fillRect(cx - ts * 0.28, gy - ts * 0.28, ts * 0.56, ts * 0.28);
      g.fillStyle = "#8a5f38";
      g.beginPath(); g.moveTo(cx - ts * 0.3, gy - ts * 0.28); g.quadraticCurveTo(cx, gy - ts * 0.52, cx + ts * 0.3, gy - ts * 0.28); g.closePath(); g.fill();
      g.fillStyle = "#e8c84a"; g.fillRect(cx - ts * 0.28, gy - ts * 0.3, ts * 0.56, ts * 0.05);
      g.fillStyle = "#f5d76e";
      for (const [dx, r] of [[-0.1, 0.05], [0.04, 0.06], [0.14, 0.04]]) { g.beginPath(); g.arc(cx + dx * ts, gy - ts * 0.34, r * ts, 0, Math.PI * 2); g.fill(); }
      if (fresh) { g.fillStyle = "#fff8d0"; g.beginPath(); g.arc(cx + ts * 0.04, gy - ts * 0.38, ts * 0.025, 0, Math.PI * 2); g.fill(); }
    } else if (type === "well") {
      g.fillStyle = "#8d8578"; g.fillRect(cx - ts * 0.24, gy - ts * 0.22, ts * 0.48, ts * 0.22);
      g.fillStyle = "#6d675e"; g.beginPath(); g.ellipse(cx, gy - ts * 0.22, ts * 0.24, ts * 0.07, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#241c12"; g.beginPath(); g.ellipse(cx, gy - ts * 0.22, ts * 0.16, ts * 0.045, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#6d4a2a";
      g.fillRect(cx - ts * 0.22, gy - ts * 0.56, ts * 0.05, ts * 0.36);
      g.fillRect(cx + ts * 0.17, gy - ts * 0.56, ts * 0.05, ts * 0.36);
      g.fillStyle = "#8a5f38";
      g.beginPath(); g.moveTo(cx - ts * 0.3, gy - ts * 0.54); g.lineTo(cx, gy - ts * 0.72); g.lineTo(cx + ts * 0.3, gy - ts * 0.54); g.closePath(); g.fill();
    } else if (type === "altar") {
      g.fillStyle = "#7a7568";
      g.beginPath(); g.moveTo(cx - ts * 0.26, gy); g.lineTo(cx - ts * 0.18, gy - ts * 0.3); g.lineTo(cx + ts * 0.18, gy - ts * 0.3); g.lineTo(cx + ts * 0.26, gy); g.closePath(); g.fill();
      g.fillStyle = "#9a948a"; g.fillRect(cx - ts * 0.24, gy - ts * 0.36, ts * 0.48, ts * 0.08);
      if (fresh) {
        glow("rgba(103,232,249,.55)", ts * 0.6);
        g.fillStyle = "#a5f3fc";
        g.beginPath(); g.moveTo(cx, gy - ts * 0.62); g.lineTo(cx + ts * 0.08, gy - ts * 0.5); g.lineTo(cx, gy - ts * 0.38); g.lineTo(cx - ts * 0.08, gy - ts * 0.5); g.closePath(); g.fill();
      }
    }
  });
}

/* ================= СПРАЙТ: ПАМЯТНИК ================= */
function monumentSpr3(ts, tier) {
  return spr3("mon3_" + tier + "_" + (ts | 0), ts * 1.3, ts * 1.65, (g, W, H) => {
    const cx = W / 2, gy = H - ts * 0.1;
    const col = tier >= 7 ? "#e8c84a" : tier >= 5 ? "#a78bfa" : "#9a948a";
    g.fillStyle = "rgba(0,0,0,.3)";
    g.beginPath(); g.ellipse(cx, gy, ts * 0.4, ts * 0.1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#6d675e";
    g.beginPath(); g.moveTo(cx - ts * 0.34, gy); g.lineTo(cx - ts * 0.26, gy - ts * 0.24); g.lineTo(cx + ts * 0.26, gy - ts * 0.24); g.lineTo(cx + ts * 0.34, gy); g.closePath(); g.fill();
    g.fillStyle = "#8d8578"; g.fillRect(cx - ts * 0.28, gy - ts * 0.3, ts * 0.56, ts * 0.08);
    const ob = g.createLinearGradient(cx - ts * 0.1, 0, cx + ts * 0.1, 0);
    ob.addColorStop(0, "#9a948a"); ob.addColorStop(1, "#5d584e");
    g.fillStyle = ob;
    g.beginPath(); g.moveTo(cx - ts * 0.14, gy - ts * 0.3); g.lineTo(cx - ts * 0.08, gy - ts * 0.95); g.lineTo(cx + ts * 0.08, gy - ts * 0.95); g.lineTo(cx + ts * 0.14, gy - ts * 0.3); g.closePath(); g.fill();
    g.fillStyle = col;
    g.beginPath(); g.moveTo(cx - ts * 0.08, gy - ts * 0.95); g.lineTo(cx, gy - ts * 1.12); g.lineTo(cx + ts * 0.08, gy - ts * 0.95); g.closePath(); g.fill();
    g.strokeStyle = col; g.lineWidth = Math.max(1, ts * 0.025); g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(cx - ts * 0.05, gy - ts * 0.5); g.lineTo(cx + ts * 0.05, gy - ts * 0.5); g.stroke();
    g.beginPath(); g.moveTo(cx - ts * 0.05, gy - ts * 0.65); g.lineTo(cx + ts * 0.05, gy - ts * 0.65); g.stroke();
    g.beginPath(); g.moveTo(cx, gy - ts * 0.42); g.lineTo(cx, gy - ts * 0.75); g.stroke();
    g.globalAlpha = 1;
    const gr = g.createRadialGradient(cx, gy - ts * 0.7, 0, cx, gy - ts * 0.7, ts * 0.5);
    gr.addColorStop(0, tier >= 7 ? "rgba(232,200,74,.4)" : "rgba(167,139,250,.3)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(cx, gy - ts * 0.7, ts * 0.5, 0, Math.PI * 2); g.fill();
  });
}

/* ================= СПРАЙТ: БРОДЯЩИЙ МОНСТР ================= */
/* Силуэт по тиру: 1-2 зверь, 3-4 гуманоид, 5-6 демон, 7+ дракон. Цвет из WILD_MONSTERS. */
function monsterShape3(tier) {
  if (tier <= 2) return "beast";
  if (tier <= 4) return "humanoid";
  if (tier <= 6) return "demon";
  return "dragon";
}
function monsterSpr3(ts, mon, count) {
  const tier = (mon && mon.tier) || 1;
  const shape = monsterShape3(tier);
  const col = (mon && mon.color) || "#8d5a5a";
  const colD = shade3(col, 0.6);
  const eye = "#ffe873";
  return spr3("mob3_" + (mon ? mon.id : "?") + "_" + (ts | 0), ts * 1.3, ts * 1.4, (g, W, H) => {
    const cx = W / 2, gy = H - ts * 0.14;
    g.fillStyle = "rgba(0,0,0,.32)";
    g.beginPath(); g.ellipse(cx, gy, ts * 0.34, ts * 0.09, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = col; g.strokeStyle = colD; g.lineWidth = Math.max(1, ts * 0.03);
    if (shape === "beast") {
      g.beginPath(); g.ellipse(cx, gy - ts * 0.24, ts * 0.28, ts * 0.16, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx + ts * 0.25, gy - ts * 0.38, ts * 0.12, ts * 0.1, -0.3, 0, Math.PI * 2); g.fill();
      g.fillRect(cx - ts * 0.2, gy - ts * 0.14, ts * 0.07, ts * 0.14);
      g.fillRect(cx - ts * 0.03, gy - ts * 0.14, ts * 0.07, ts * 0.14);
      g.fillRect(cx + ts * 0.12, gy - ts * 0.14, ts * 0.07, ts * 0.14);
      g.beginPath(); g.moveTo(cx - ts * 0.26, gy - ts * 0.26); g.quadraticCurveTo(cx - ts * 0.44, gy - ts * 0.4, cx - ts * 0.38, gy - ts * 0.5); g.stroke();
      g.fillStyle = colD;
      g.beginPath(); g.moveTo(cx + ts * 0.21, gy - ts * 0.45); g.lineTo(cx + ts * 0.17, gy - ts * 0.56); g.lineTo(cx + ts * 0.27, gy - ts * 0.47); g.closePath(); g.fill();
      g.fillStyle = eye; g.beginPath(); g.arc(cx + ts * 0.29, gy - ts * 0.4, ts * 0.026, 0, Math.PI * 2); g.fill();
    } else if (shape === "humanoid") {
      g.beginPath(); g.ellipse(cx, gy - ts * 0.34, ts * 0.15, ts * 0.19, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx, gy - ts * 0.58, ts * 0.115, 0, Math.PI * 2); g.fill();
      g.fillRect(cx - ts * 0.23, gy - ts * 0.44, ts * 0.08, ts * 0.22);
      g.fillRect(cx + ts * 0.15, gy - ts * 0.44, ts * 0.08, ts * 0.22);
      g.fillRect(cx - ts * 0.11, gy - ts * 0.16, ts * 0.09, ts * 0.16);
      g.fillRect(cx + ts * 0.02, gy - ts * 0.16, ts * 0.09, ts * 0.16);
      g.strokeStyle = "#5d4a30"; g.lineWidth = Math.max(1.5, ts * 0.04);
      g.beginPath(); g.moveTo(cx + ts * 0.24, gy - ts * 0.48); g.lineTo(cx + ts * 0.3, gy - ts * 0.12); g.stroke();
      g.fillStyle = eye;
      g.beginPath(); g.arc(cx - ts * 0.045, gy - ts * 0.6, ts * 0.024, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx + ts * 0.045, gy - ts * 0.6, ts * 0.024, 0, Math.PI * 2); g.fill();
    } else if (shape === "demon") {
      g.beginPath(); g.ellipse(cx, gy - ts * 0.36, ts * 0.17, ts * 0.21, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx, gy - ts * 0.62, ts * 0.125, 0, Math.PI * 2); g.fill();
      g.fillStyle = colD;
      g.beginPath(); g.moveTo(cx - ts * 0.13, gy - ts * 0.5); g.quadraticCurveTo(cx - ts * 0.5, gy - ts * 0.74, cx - ts * 0.44, gy - ts * 0.4); g.quadraticCurveTo(cx - ts * 0.28, gy - ts * 0.44, cx - ts * 0.13, gy - ts * 0.36); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx + ts * 0.13, gy - ts * 0.5); g.quadraticCurveTo(cx + ts * 0.5, gy - ts * 0.74, cx + ts * 0.44, gy - ts * 0.4); g.quadraticCurveTo(cx + ts * 0.28, gy - ts * 0.44, cx + ts * 0.13, gy - ts * 0.36); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx - ts * 0.08, gy - ts * 0.7); g.lineTo(cx - ts * 0.14, gy - ts * 0.86); g.lineTo(cx - ts * 0.02, gy - ts * 0.74); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx + ts * 0.08, gy - ts * 0.7); g.lineTo(cx + ts * 0.14, gy - ts * 0.86); g.lineTo(cx + ts * 0.02, gy - ts * 0.74); g.closePath(); g.fill();
      g.fillStyle = col;
      g.fillRect(cx - ts * 0.12, gy - ts * 0.16, ts * 0.1, ts * 0.16);
      g.fillRect(cx + ts * 0.02, gy - ts * 0.16, ts * 0.1, ts * 0.16);
      g.fillStyle = eye;
      g.beginPath(); g.arc(cx - ts * 0.05, gy - ts * 0.64, ts * 0.028, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx + ts * 0.05, gy - ts * 0.64, ts * 0.028, 0, Math.PI * 2); g.fill();
    } else { // dragon
      g.beginPath(); g.ellipse(cx, gy - ts * 0.3, ts * 0.25, ts * 0.17, 0, 0, Math.PI * 2); g.fill();
      g.beginPath();
      g.moveTo(cx + ts * 0.13, gy - ts * 0.36);
      g.quadraticCurveTo(cx + ts * 0.33, gy - ts * 0.5, cx + ts * 0.29, gy - ts * 0.62);
      g.lineTo(cx + ts * 0.42, gy - ts * 0.66); g.lineTo(cx + ts * 0.29, gy - ts * 0.72);
      g.quadraticCurveTo(cx + ts * 0.19, gy - ts * 0.56, cx + ts * 0.05, gy - ts * 0.44);
      g.closePath(); g.fill();
      g.fillStyle = colD;
      g.beginPath(); g.moveTo(cx - ts * 0.05, gy - ts * 0.42); g.quadraticCurveTo(cx - ts * 0.52, gy - ts * 0.82, cx - ts * 0.52, gy - ts * 0.44); g.quadraticCurveTo(cx - ts * 0.3, gy - ts * 0.46, cx - ts * 0.05, gy - ts * 0.3); g.closePath(); g.fill();
      g.strokeStyle = col; g.lineWidth = ts * 0.07;
      g.beginPath(); g.moveTo(cx - ts * 0.21, gy - ts * 0.26); g.quadraticCurveTo(cx - ts * 0.48, gy - ts * 0.2, cx - ts * 0.5, gy - ts * 0.06); g.stroke();
      g.fillStyle = col;
      g.fillRect(cx - ts * 0.13, gy - ts * 0.16, ts * 0.09, ts * 0.16);
      g.fillRect(cx + ts * 0.05, gy - ts * 0.16, ts * 0.09, ts * 0.16);
      g.fillStyle = eye; g.beginPath(); g.arc(cx + ts * 0.33, gy - ts * 0.66, ts * 0.026, 0, Math.PI * 2); g.fill();
    }
    // значок количества
    if (count > 1) {
      g.fillStyle = "rgba(10,8,20,.85)";
      g.beginPath(); g.arc(W - ts * 0.22, H - ts * 0.2, ts * 0.17, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = 1; g.stroke();
      g.fillStyle = "#fff";
      g.font = "700 " + Math.max(8, ts * 0.22) + "px system-ui,sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(count), W - ts * 0.22, H - ts * 0.18);
    }
  });
}

/* ================= СПРАЙТ: ГЕРОЙ (динамика: анимация) ================= */
function drawHero3(g, ts, fc, t, moving, dirX) {
  const W = ts * 1.4, H = ts * 1.7;
  const cx = W / 2, gy = H - ts * 0.06;
  const bob = moving ? Math.abs(Math.sin(t * 0.012)) * ts * 0.05 : 0;
  const legSwing = moving ? Math.sin(t * 0.012) * ts * 0.07 : 0;
  g.save();
  g.translate(cx, gy - bob);
  if (dirX < 0) g.scale(-1, 1);
  g.fillStyle = "rgba(0,0,0,.35)";
  g.beginPath(); g.ellipse(0, bob + ts * 0.02, ts * 0.3, ts * 0.08, 0, 0, Math.PI * 2); g.fill();
  // плащ
  const wave = Math.sin(t * 0.006) * ts * 0.05;
  g.fillStyle = shade3(fc, 0.8);
  g.beginPath();
  g.moveTo(-ts * 0.02, -ts * 0.78);
  g.quadraticCurveTo(-ts * 0.3 - wave, -ts * 0.45, -ts * 0.22 - wave, -ts * 0.05);
  g.lineTo(ts * 0.02, -ts * 0.1);
  g.closePath(); g.fill();
  // ноги
  g.fillStyle = "#3d3a4a";
  g.save(); g.translate(-ts * 0.08, -ts * 0.22); g.rotate(legSwing * 0.5); g.fillRect(-ts * 0.05, 0, ts * 0.1, ts * 0.24); g.restore();
  g.save(); g.translate(ts * 0.08, -ts * 0.22); g.rotate(-legSwing * 0.5); g.fillRect(-ts * 0.05, 0, ts * 0.1, ts * 0.24); g.restore();
  // торс
  const armor = g.createLinearGradient(-ts * 0.16, -ts * 0.6, ts * 0.16, -ts * 0.3);
  armor.addColorStop(0, "#aab3c2"); armor.addColorStop(1, "#6d7686");
  g.fillStyle = armor;
  g.beginPath();
  g.moveTo(-ts * 0.16, -ts * 0.62); g.lineTo(ts * 0.16, -ts * 0.62);
  g.lineTo(ts * 0.13, -ts * 0.2); g.lineTo(-ts * 0.13, -ts * 0.2);
  g.closePath(); g.fill();
  g.fillStyle = "#4a4550"; g.fillRect(-ts * 0.14, -ts * 0.34, ts * 0.28, ts * 0.06);
  g.fillStyle = fc; g.beginPath(); g.arc(0, -ts * 0.31, ts * 0.045, 0, Math.PI * 2); g.fill();
  // щит
  g.fillStyle = "#8d94a0";
  g.save(); g.translate(-ts * 0.2, -ts * 0.56); g.rotate(0.25); g.fillRect(-ts * 0.045, 0, ts * 0.09, ts * 0.26); g.restore();
  g.fillStyle = shade3(fc, 0.9);
  g.beginPath(); g.ellipse(-ts * 0.26, -ts * 0.34, ts * 0.11, ts * 0.14, 0.15, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#e8e2d2"; g.lineWidth = Math.max(1, ts * 0.02); g.stroke();
  g.fillStyle = "#e8e2d2"; g.beginPath(); g.arc(-ts * 0.26, -ts * 0.34, ts * 0.04, 0, Math.PI * 2); g.fill();
  // меч
  g.fillStyle = "#8d94a0";
  g.save(); g.translate(ts * 0.2, -ts * 0.56); g.rotate(-0.2); g.fillRect(-ts * 0.045, 0, ts * 0.09, ts * 0.24); g.restore();
  g.strokeStyle = "#d8dee8"; g.lineWidth = Math.max(1.5, ts * 0.045);
  g.beginPath(); g.moveTo(ts * 0.28, -ts * 0.4); g.lineTo(ts * 0.34, -ts * 0.86); g.stroke();
  g.strokeStyle = "#e8c84a"; g.lineWidth = Math.max(1, ts * 0.03);
  g.beginPath(); g.moveTo(ts * 0.22, -ts * 0.42); g.lineTo(ts * 0.33, -ts * 0.38); g.stroke();
  // голова: шлем + плюмаж
  g.fillStyle = "#9aa3b2"; g.beginPath(); g.arc(0, -ts * 0.74, ts * 0.115, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1c1610"; g.fillRect(-ts * 0.09, -ts * 0.76, ts * 0.18, ts * 0.035);
  g.fillStyle = fc;
  g.beginPath(); g.moveTo(0, -ts * 0.86); g.quadraticCurveTo(ts * 0.06, -ts * 1.0, -ts * 0.02, -ts * 1.04); g.quadraticCurveTo(0, -ts * 0.92, -ts * 0.04, -ts * 0.85); g.closePath(); g.fill();
  // знамя
  const fpX = -ts * 0.3, fpTop = -ts * 1.3;
  g.strokeStyle = "#5d4a30"; g.lineWidth = Math.max(1, ts * 0.03);
  g.beginPath(); g.moveTo(fpX, -ts * 0.3); g.lineTo(fpX, fpTop); g.stroke();
  const fw = Math.sin(t * 0.008) * ts * 0.04;
  g.fillStyle = fc;
  g.beginPath();
  g.moveTo(fpX, fpTop);
  g.quadraticCurveTo(fpX + ts * 0.2, fpTop + ts * 0.02 + fw, fpX + ts * 0.34, fpTop + ts * 0.08 + fw);
  g.lineTo(fpX + ts * 0.3, fpTop + ts * 0.2 + fw * 0.5);
  g.quadraticCurveTo(fpX + ts * 0.15, fpTop + ts * 0.16, fpX, fpTop + ts * 0.22);
  g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,.22)";
  g.beginPath(); g.moveTo(fpX, fpTop); g.quadraticCurveTo(fpX + ts * 0.2, fpTop + fw, fpX + ts * 0.34, fpTop + ts * 0.08 + fw); g.lineTo(fpX + ts * 0.17, fpTop + ts * 0.1); g.closePath(); g.fill();
  g.restore();
}

/* ================= РЕЛЬЕФ: ТАЙЛ ================= */
function drawTile3(g, a, x, y, ts, time, seed) {
  const t = a.tiles[y][x].t;
  const px = x * ts, py = y * ts;
  const n = (k) => advN2(x, y, seed, k);
  const fill = (col) => { g.fillStyle = col; g.fillRect(px, py, ts + 0.5, ts + 0.5); };
  const h = advHeight3(t);

  if (t === "plains") {
    fill(shade3(ADV_BASE3.plains, 0.92 + n(1) * 0.16));
    g.strokeStyle = "rgba(30,60,25,.45)"; g.lineWidth = Math.max(1, ts * 0.025);
    for (let i = 0; i < 3; i++) {
      if (n(10 + i) < 0.5) continue;
      const gx = px + (0.15 + 0.7 * n(20 + i)) * ts, gy = py + (0.2 + 0.6 * n(30 + i)) * ts;
      g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + ts * 0.03, gy - ts * 0.1); g.stroke();
    }
    if (n(40) < 0.25) { // цветы
      g.fillStyle = n(41) < 0.5 ? "#e8d44f" : "#d96a6a";
      g.beginPath(); g.arc(px + (0.2 + 0.6 * n(42)) * ts, py + (0.2 + 0.6 * n(43)) * ts, ts * 0.045, 0, Math.PI * 2); g.fill();
    }
  } else if (t === "forest") {
    fill(shade3(ADV_BASE3.forest, 0.9 + n(1) * 0.2));
    const trees = 3 + Math.floor(n(2) * 3);
    for (let i = 0; i < trees; i++) {
      const tx = px + (0.16 + 0.68 * n(i * 2 + 3)) * ts;
      const ty = py + (0.22 + 0.6 * n(i * 2 + 4)) * ts;
      const r = ts * (0.13 + 0.05 * n(i + 9));
      g.fillStyle = "#5b3a1e"; g.fillRect(tx - ts * 0.02, ty, ts * 0.04, r * 0.9);
      g.fillStyle = i % 2 ? "#2d5229" : "#356030";
      g.beginPath(); g.arc(tx, ty - r * 0.25, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,255,255,.08)";
      g.beginPath(); g.arc(tx - r * 0.3, ty - r * 0.5, r * 0.5, 0, Math.PI * 2); g.fill();
    }
  } else if (t === "hills") {
    fill(shade3(ADV_BASE3.hills, 0.9 + n(1) * 0.2));
    for (let i = 0; i < 2; i++) {
      const hx = px + (0.15 + 0.5 * i + 0.15 * n(i + 5)) * ts, hy = py + (0.55 + 0.15 * n(i + 7)) * ts;
      g.fillStyle = i === 0 ? "#8a7a4a" : "#918150";
      g.beginPath(); g.moveTo(hx - ts * 0.32, hy + ts * 0.18); g.quadraticCurveTo(hx, hy - ts * 0.3, hx + ts * 0.32, hy + ts * 0.18); g.closePath(); g.fill();
    }
  } else if (t === "sand") {
    fill(shade3(ADV_BASE3.sand, 0.94 + n(1) * 0.12));
    g.strokeStyle = "rgba(170,145,90,.5)"; g.lineWidth = Math.max(1, ts * 0.035);
    for (let i = 0; i < 2; i++) {
      const dy = py + (0.25 + 0.4 * i + 0.1 * n(i + 3)) * ts;
      g.beginPath(); g.moveTo(px + 0.1 * ts, dy); g.quadraticCurveTo(px + 0.5 * ts, dy - ts * 0.08, px + 0.9 * ts, dy); g.stroke();
    }
  } else if (t === "snow") {
    fill(shade3(ADV_BASE3.snow, 0.96 + n(1) * 0.08));
    g.fillStyle = "rgba(160,180,205,.3)";
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.ellipse(px + (0.2 + 0.6 * n(i + 5)) * ts, py + (0.25 + 0.5 * n(i + 8)) * ts, ts * 0.14, ts * 0.05, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (t === "swamp") {
    fill(shade3(ADV_BASE3.swamp, 0.88 + n(1) * 0.24));
    g.fillStyle = "rgba(35,55,45,.6)";
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.ellipse(px + (0.25 + 0.5 * n(i + 3)) * ts, py + (0.3 + 0.4 * n(i + 6)) * ts, ts * 0.16, ts * 0.07, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(60,45,30,.7)"; g.lineWidth = Math.max(1, ts * 0.022);
    const bxx = px + (0.3 + 0.4 * n(9)) * ts, byy = py + (0.3 + 0.4 * n(10)) * ts;
    g.beginPath(); g.moveTo(bxx, byy); g.lineTo(bxx + ts * 0.02, byy - ts * 0.16);
    g.moveTo(bxx, byy - ts * 0.1); g.lineTo(bxx + ts * 0.07, byy - ts * 0.16); g.stroke();
  } else if (t === "mountain") {
    fill(shade3(ADV_BASE3.mountain, 0.85 + n(1) * 0.3));
    g.fillStyle = "#57504a";
    g.beginPath(); g.moveTo(px + ts * 0.06, py + ts * 0.94); g.lineTo(px + ts * 0.44, py + ts * 0.2); g.lineTo(px + ts * 0.82, py + ts * 0.94); g.closePath(); g.fill();
    g.fillStyle = "#8d887c";
    g.beginPath(); g.moveTo(px + ts * 0.4, py + ts * 0.94); g.lineTo(px + ts * 0.72, py + ts * 0.4); g.lineTo(px + ts * 0.98, py + ts * 0.94); g.closePath(); g.fill();
    g.fillStyle = "#e8ecef";
    g.beginPath(); g.moveTo(px + ts * 0.34, py + ts * 0.38); g.lineTo(px + ts * 0.44, py + ts * 0.2); g.lineTo(px + ts * 0.55, py + ts * 0.4); g.lineTo(px + ts * 0.47, py + ts * 0.34); g.lineTo(px + ts * 0.4, py + ts * 0.42); g.closePath(); g.fill();
  } else if (t === "volcano") {
    fill(shade3(ADV_BASE3.volcano, 0.85 + n(1) * 0.3));
    g.strokeStyle = "#ff6a2a"; g.lineWidth = Math.max(1, ts * 0.04);
    g.globalAlpha = 0.55 + 0.45 * Math.sin(time * 0.002 + x * 2.1 + y * 1.3);
    g.beginPath();
    g.moveTo(px + ts * 0.15, py + ts * 0.82); g.lineTo(px + ts * 0.4, py + ts * 0.5); g.lineTo(px + ts * 0.34, py + ts * 0.2);
    g.moveTo(px + ts * 0.55, py + ts * 0.9); g.lineTo(px + ts * 0.78, py + ts * 0.55);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = "#1c1512";
    g.beginPath(); g.ellipse(px + ts * 0.5, py + ts * 0.32, ts * 0.15, ts * 0.07, 0, 0, Math.PI * 2); g.fill();
  } else if (t === "water") {
    const grad = g.createLinearGradient(px, py, px, py + ts);
    grad.addColorStop(0, "#2a62a5"); grad.addColorStop(1, "#1d4f8c");
    g.fillStyle = grad; g.fillRect(px, py, ts + 0.5, ts + 0.5);
  } else if (t === "river") {
    drawRiver3(g, a, x, y, ts, time);
    return; // река — отдельное русло
  } else if (t === "road") {
    drawRoad3(g, a, x, y, ts);
    return; // дорога — отдельная лента
  } else {
    fill(ADV_BASE3[t] || "#4d7f42");
  }
  drawEdges3(g, a, x, y, ts, h, seed);
}

/* Дорога: соединительная лента (к дорогам и городам) */
function drawRoad3(g, a, x, y, ts) {
  const px = x * ts, py = y * ts, cx = px + ts / 2, cy = py + ts / 2;
  const bw = ts * 0.56;
  const conn = [
    (y > 0 && a.tiles[y - 1][x].t === "road") || (y > 0 && advTownAt(a, x, y - 1)),
    (x + 1 < a.w && a.tiles[y][x + 1].t === "road") || (x + 1 < a.w && advTownAt(a, x + 1, y)),
    (y + 1 < a.h && a.tiles[y + 1][x].t === "road") || (y + 1 < a.h && advTownAt(a, x, y + 1)),
    (x > 0 && a.tiles[y][x - 1].t === "road") || (x > 0 && advTownAt(a, x - 1, y)),
  ];
  g.lineCap = "round";
  // обочина
  g.strokeStyle = "#5d4a30"; g.lineWidth = bw + ts * 0.1;
  g.beginPath(); g.arc(cx, cy, (bw + ts * 0.1) / 2, 0, Math.PI * 2); g.fill();
  for (let d = 0; d < 4; d++) {
    if (!conn[d]) continue;
    const ex = cx + [0, 1, 0, -1][d] * ts / 2, ey = cy + [-1, 0, 1, 0][d] * ts / 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
  }
  // грунт
  g.fillStyle = "#8a6f4d"; g.strokeStyle = "#8a6f4d"; g.lineWidth = bw;
  g.beginPath(); g.arc(cx, cy, bw / 2, 0, Math.PI * 2); g.fill();
  for (let d = 0; d < 4; d++) {
    if (!conn[d]) continue;
    const ex = cx + [0, 1, 0, -1][d] * ts / 2, ey = cy + [-1, 0, 1, 0][d] * ts / 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
  }
  // колеи
  g.strokeStyle = "rgba(93,74,48,.55)"; g.lineWidth = Math.max(1, ts * 0.028);
  g.beginPath(); g.moveTo(cx - bw * 0.18, cy - ts * 0.4); g.lineTo(cx - bw * 0.18, cy + ts * 0.4); g.stroke();
  g.beginPath(); g.moveTo(cx + bw * 0.18, cy - ts * 0.4); g.lineTo(cx + bw * 0.18, cy + ts * 0.4); g.stroke();
}

/* Река: русло с берегами и бликами */
function drawRiver3(g, a, x, y, ts, time) {
  const px = x * ts, py = y * ts, cx = px + ts / 2, cy = py + ts / 2;
  const isR = (nx, ny) => nx >= 0 && ny >= 0 && nx < a.w && ny < a.h && a.tiles[ny][nx].t === "river";
  const conn = [isR(x, y - 1), isR(x + 1, y), isR(x, y + 1), isR(x - 1, y)];
  const rw = ts * 0.5;
  g.lineCap = "round";
  // берега
  g.fillStyle = "#4a6d3a"; g.strokeStyle = "#4a6d3a"; g.lineWidth = rw + ts * 0.16;
  g.beginPath(); g.arc(cx, cy, (rw + ts * 0.16) / 2, 0, Math.PI * 2); g.fill();
  for (let d = 0; d < 4; d++) {
    if (!conn[d]) continue;
    const ex = cx + [0, 1, 0, -1][d] * ts / 2, ey = cy + [-1, 0, 1, 0][d] * ts / 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
  }
  // вода
  g.fillStyle = "#3a85c8"; g.strokeStyle = "#3a85c8"; g.lineWidth = rw;
  g.beginPath(); g.arc(cx, cy, rw / 2, 0, Math.PI * 2); g.fill();
  for (let d = 0; d < 4; d++) {
    if (!conn[d]) continue;
    const ex = cx + [0, 1, 0, -1][d] * ts / 2, ey = cy + [-1, 0, 1, 0][d] * ts / 2;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
  }
  // блик
  g.strokeStyle = "rgba(190,225,255,.55)"; g.lineWidth = Math.max(1, ts * 0.035);
  const ph = time * 0.002 + x * 1.3 + y * 2.1;
  g.beginPath();
  g.moveTo(cx - rw * 0.25, cy + Math.sin(ph) * ts * 0.06);
  g.quadraticCurveTo(cx, cy + Math.sin(ph + 1) * ts * 0.08, cx + rw * 0.25, cy + Math.sin(ph + 2) * ts * 0.06);
  g.stroke();
}

/* Кромки: скалы между высотами, пена у воды, мягкие переходы одноуровневых биомов */
function drawEdges3(g, a, x, y, ts, h, seed) {
  const px = x * ts, py = y * ts;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (const [dx, dy] of dirs) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
    const nt = a.tiles[ny][nx].t;
    const nh = advHeight3(nt);
    const waterN = nt === "water" || nt === "river";
    if (nh < h) {
      // скальная кромка
      const d = ts * 0.28;
      const rock = g.createLinearGradient(
        dx === 1 ? px + ts - d : dx === -1 ? px : px,
        dy === 1 ? py + ts - d : dy === -1 ? py : py,
        dx === 1 ? px + ts : dx === -1 ? px + d : px + d,
        dy === 1 ? py + ts : dy === -1 ? py + d : py + d);
      rock.addColorStop(0, "#7a5c3e"); rock.addColorStop(1, "#4a3524");
      g.fillStyle = rock;
      if (dy === -1) g.fillRect(px, py, ts + 0.5, d);
      else if (dy === 1) g.fillRect(px, py + ts - d, ts + 0.5, d);
      else if (dx === -1) g.fillRect(px, py, d, ts + 0.5);
      else g.fillRect(px + ts - d, py, d, ts + 0.5);
      // зубчатая кромка скалы
      g.fillStyle = shade3(ADV_BASE3[a.tiles[y][x].t] || "#4d7f42", 1.08);
      for (let i = 0; i < 4; i++) {
        const f = i / 4, jit = 0.5 + advN2(x * 9 + i + dx * 3, y * 9 + dy * 3, seed, 6) * 0.9;
        if (dy === -1) g.fillRect(px + f * ts, py + d - ts * 0.05 * jit, ts / 4 + 1, ts * 0.06 * jit);
        else if (dy === 1) g.fillRect(px + f * ts, py + ts - d - ts * 0.01, ts / 4 + 1, ts * 0.06 * jit);
        else if (dx === -1) g.fillRect(px + d - ts * 0.05 * jit, py + f * ts, ts * 0.06 * jit, ts / 4 + 1);
        else g.fillRect(px + ts - d - ts * 0.01, py + f * ts, ts * 0.06 * jit, ts / 4 + 1);
      }
      // травяной навис над водой/песком
      if (h <= 2 && nh <= 1) {
        g.fillStyle = "#3f6d36";
        for (let i = 0; i < 5; i++) {
          const f = (i + 0.5) / 5;
          if (dy === -1) { g.beginPath(); g.arc(px + f * ts, py + d * 0.5, ts * 0.05, 0, Math.PI * 2); g.fill(); }
          else if (dy === 1) { g.beginPath(); g.arc(px + f * ts, py + ts - d * 0.5, ts * 0.05, 0, Math.PI * 2); g.fill(); }
          else if (dx === -1) { g.beginPath(); g.arc(px + d * 0.5, py + f * ts, ts * 0.05, 0, Math.PI * 2); g.fill(); }
          else { g.beginPath(); g.arc(px + ts - d * 0.5, py + f * ts, ts * 0.05, 0, Math.PI * 2); g.fill(); }
        }
      }
    } else if (waterN && h > 0) {
      // берег: пена
      g.strokeStyle = "rgba(215,238,255,.7)"; g.lineWidth = Math.max(1.5, ts * 0.05);
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const fx = px + (i / 6) * ts, fy = py + ts * 0.05 + Math.sin(i * 1.7 + x * 3 + y) * ts * 0.025;
        let X = fx, Y = fy;
        if (dy === 1) { X = fx; Y = py + ts - ts * 0.05 + Math.sin(i * 1.7 + x * 3 + y) * ts * 0.025; }
        else if (dx === -1) { X = px + ts * 0.05 + Math.sin(i * 1.7 + x * 3 + y) * ts * 0.025; Y = fy; }
        else if (dx === 1) { X = px + ts - ts * 0.05 + Math.sin(i * 1.7 + x * 3 + y) * ts * 0.025; Y = fy; }
        i ? g.lineTo(X, Y) : g.moveTo(X, Y);
      }
      g.stroke();
      if (a.tiles[y][x].t === "sand") {
        g.fillStyle = "rgba(150,130,85,.45)";
        if (dy === -1) g.fillRect(px, py + ts * 0.07, ts, ts * 0.08);
        else if (dy === 1) g.fillRect(px, py + ts - ts * 0.15, ts, ts * 0.08);
        else if (dx === -1) g.fillRect(px + ts * 0.07, py, ts * 0.08, ts);
        else g.fillRect(px + ts - ts * 0.15, py, ts * 0.08, ts);
      }
    } else if (nh === h && nt !== a.tiles[y][x].t && !waterN) {
      // мягкий переход одноуровневых биомов
      g.globalAlpha = 0.3;
      g.fillStyle = ADV_BASE3[nt] || "#4d7f42";
      for (let i = 0; i < 4; i++) {
        const f = (i + 0.5) / 4;
        if (dy === -1) { g.beginPath(); g.arc(px + f * ts, py + ts * 0.05, ts * 0.08, 0, Math.PI * 2); g.fill(); }
        else if (dy === 1) { g.beginPath(); g.arc(px + f * ts, py + ts - ts * 0.05, ts * 0.08, 0, Math.PI * 2); g.fill(); }
        else if (dx === -1) { g.beginPath(); g.arc(px + ts * 0.05, py + f * ts, ts * 0.08, 0, Math.PI * 2); g.fill(); }
        else { g.beginPath(); g.arc(px + ts - ts * 0.05, py + f * ts, ts * 0.08, 0, Math.PI * 2); g.fill(); }
      }
      g.globalAlpha = 1;
    }
  }
}

/* ================= МИНИКАРТА ================= */
let _mini3 = { key: "", canvas: null };
function miniTerrain3(a) {
  let key = a.w + "x" + a.h;
  for (let y = 0; y < a.h; y++) key += a.tiles[y].map(c => c.t[0]).join("");
  if (_mini3.key === key && _mini3.canvas) return _mini3.canvas;
  const c = document.createElement("canvas");
  c.width = a.w; c.height = a.h;
  const g = c.getContext("2d");
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    g.fillStyle = ADV_BASE3[a.tiles[y][x].t] || "#4d7f42";
    g.fillRect(x, y, 1, 1);
  }
  _mini3 = { key, canvas: c };
  return c;
}

function drawMinimap3(g, a, cw, ch, ts) {
  const mw = Math.min(cw * 0.3, ts * 3.6), mh = mw * a.h / a.w;
  const mx = cw - mw - ts * 0.25, my = ch - mh - ts * 0.25;
  g.save();
  g.globalAlpha = 0.93;
  g.fillStyle = "#05030a";
  g.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
  g.imageSmoothingEnabled = false;
  g.drawImage(miniTerrain3(a), mx, my, mw, mh);
  const sx = mw / a.w, sy = mh / a.h;
  // туман
  g.fillStyle = "#05030a";
  g.beginPath();
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    if (!a.tiles[y][x].rev) g.rect(mx + x * sx, my + y * sy, sx + 0.6, sy + 0.6);
  }
  g.fill();
  // точки
  const fcOf = (f) => f && f !== "free" ? ((factionById(f) || {}).color || "#9ca3af") : "#9ca3af";
  const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(mx + (x + 0.5) * sx, my + (y + 0.5) * sy, r, 0, Math.PI * 2); g.fill(); };
  for (const t of a.towns) if (a.tiles[t.y][t.x].rev) dot(t.x, t.y, Math.max(2, sx), fcOf(t.faction));
  for (const m of a.mines) if (a.tiles[m.y][m.x].rev) dot(m.x, m.y, Math.max(1.5, sx * 0.6), m.kind === "gold" ? "#e8c84a" : m.kind === "wood" ? "#8a5f38" : m.kind === "food" ? "#65a30d" : "#8d94a0");
  for (const l of a.landmarks) if (!l.cleared && a.tiles[l.y][l.x].rev) dot(l.x, l.y, Math.max(1.5, sx * 0.55), "#a78bfa");
  const pulse = 1 + 0.3 * Math.sin(Date.now() * 0.006);
  const heroCol = (factionById((a.towns[0] || {}).faction) || {}).color || "#38bdf8";
  dot(a.heroX, a.heroY, Math.max(2.5, sx * 1.2) * pulse, "#ffffff");
  dot(a.heroX, a.heroY, Math.max(2.5, sx * 1.2) * pulse * 0.55, heroCol);
  g.strokeStyle = "#2a2440"; g.lineWidth = 2;
  g.strokeRect(mx - 2, my - 2, mw + 4, mh + 4);
  g.restore();
}

/* ================= ГЛАВНЫЙ РЕНДЕР ================= */
/* o = { ts, camX, camY, viewW, viewH, time, hero:{x,y,moving,dir,color} } */
function advMapDraw(canvas, a, o) {
  if (!canvas || !a) return;
  const g = canvas.getContext("2d");
  const ts = o.ts, cw = canvas.width, ch = canvas.height;
  const time = o.time || 0;
  const camX = o.camX || 0, camY = o.camY || 0;
  const seed = a.seed || 7;
  canvas._advTs = ts;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#05030a";
  g.fillRect(0, 0, cw, ch);
  g.save();
  g.translate(-camX * ts, -camY * ts);
  const x0 = Math.max(0, Math.floor(camX)), y0 = Math.max(0, Math.floor(camY));
  const x1 = Math.min(a.w - 1, Math.ceil(camX + o.viewW)), y1 = Math.min(a.h - 1, Math.ceil(camY + o.viewH));

  // 1) рельеф
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const tile = a.tiles[y][x];
      if (!tile.rev) continue;
      drawTile3(g, a, x, y, ts, time, seed);
    }
  }
  // 2) анимация воды
  g.strokeStyle = "rgba(160,210,255,.4)";
  g.lineWidth = Math.max(1, ts * 0.04);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const tile = a.tiles[y][x];
      if (!tile.rev || tile.t !== "water") continue;
      const px = x * ts, py = y * ts;
      const ph = time * 0.0016 + advN2(x, y, seed, 3) * 6.28;
      for (let i = 0; i < 2; i++) {
        const wy = py + ts * (0.3 + 0.4 * i) + Math.sin(ph + i * 2) * ts * 0.05;
        g.beginPath();
        g.moveTo(px + ts * 0.15, wy);
        g.quadraticCurveTo(px + ts * 0.5, wy + Math.sin(ph + i) * ts * 0.06, px + ts * 0.85, wy);
        g.stroke();
      }
    }
  }
  // 3) сущности (спрайты, сортировка по низу)
  const fcOf = (f) => f && f !== "free" ? ((factionById(f) || {}).color || "#9ca3af") : "#9ca3af";
  const heroColor = (o.hero && o.hero.color) || fcOf((a.towns[0] || {}).faction);
  const ents = [];
  const inView = (x, y, mx2, my2) => x >= x0 - mx2 && x <= x1 + mx2 && y >= y0 - my2 && y <= y1 + my2;
  for (const t of a.towns) {
    if (!a.tiles[t.y][t.x].rev || !inView(t.x, t.y, 2, 3)) continue;
    const col = fcOf(t.faction);
    ents.push({ y: t.y * ts + ts, draw: () => {
      const s = castleSpr3(ts, col, t.level || 2);
      g.drawImage(s, t.x * ts + ts / 2 - s.width / 2, t.y * ts + ts * 1.02 - s.height);
    }});
  }
  for (const m of a.mines) {
    if (!a.tiles[m.y][m.x].rev || !inView(m.x, m.y, 1, 1)) continue;
    ents.push({ y: m.y * ts + ts, draw: () => {
      const s = mineSpr3(ts, m.kind, m.owner === "player", heroColor);
      g.drawImage(s, m.x * ts + ts / 2 - s.width / 2, m.y * ts + ts * 1.02 - s.height);
      if (m.guard && m.guard.alive) {
        const gm = (typeof wildMonsterById === "function") ? wildMonsterById(m.guard.monsterId) : null;
        const ms = monsterSpr3(ts * 0.62, gm, m.guard.count);
        g.drawImage(ms, m.x * ts + ts * 0.62, m.y * ts - ts * 0.5);
      }
    }});
  }
  for (const ob of a.objects) {
    const def = (typeof ADV_OBJECTS !== "undefined") ? ADV_OBJECTS[ob.type] : null;
    const fresh = def && def.weekly ? ob.weekUsed !== a.week : !ob.used;
    if (!a.tiles[ob.y][ob.x].rev || !inView(ob.x, ob.y, 1, 1)) continue;
    ents.push({ y: ob.y * ts + ts, draw: () => {
      g.save();
      if (!fresh) g.globalAlpha = 0.45;
      const s = objectSpr3(ts, ob.type, fresh);
      g.drawImage(s, ob.x * ts + ts / 2 - s.width / 2, ob.y * ts + ts * 1.02 - s.height);
      g.restore();
    }});
  }
  for (const lm of a.landmarks) {
    if (lm.cleared || !a.tiles[lm.y][lm.x].rev || !inView(lm.x, lm.y, 1, 2)) continue;
    const loc = (typeof worldLocById === "function") ? worldLocById(lm.locId) : null;
    const tier = (loc && loc.tier) || 1;
    ents.push({ y: lm.y * ts + ts, draw: () => {
      const s = monumentSpr3(ts, tier);
      g.drawImage(s, lm.x * ts + ts / 2 - s.width / 2, lm.y * ts + ts * 1.02 - s.height);
    }});
  }
  for (const w of a.wanderers) {
    if (!w.alive || !a.tiles[w.y][w.x].rev || !inView(w.x, w.y, 1, 1)) continue;
    const mon = (typeof wildMonsterById === "function") ? wildMonsterById(w.monsterId) : null;
    ents.push({ y: w.y * ts + ts, draw: () => {
      const s = monsterSpr3(ts, mon, w.count);
      g.drawImage(s, w.x * ts + ts / 2 - s.width / 2, w.y * ts + ts * 1.02 - s.height);
    }});
  }
  if (o.hero) {
    const hx = o.hero.x * ts + ts / 2, hy = o.hero.y * ts + ts;
    ents.push({ y: hy + 0.5, draw: () => {
      g.save();
      g.translate(hx - ts * 0.7, hy - ts * 1.64);
      drawHero3(g, ts, heroColor, time, !!o.hero.moving, o.hero.dir || 1);
      g.restore();
    }});
  }
  ents.sort((p, q) => p.y - q.y);
  for (const e of ents) e.draw();

  // 4) туман войны — чёрный, как в HoMM3
  g.fillStyle = "#05030a";
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!a.tiles[y][x].rev) g.fillRect(x * ts, y * ts, ts + 0.5, ts + 0.5);
    }
  }
  // 5) подсветка достижимых шагов
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
      const x = a.heroX + dx, y = a.heroY + dy;
      if (x < 0 || y < 0 || x >= a.w || y >= a.h) continue;
      const tile = a.tiles[y][x];
      if (!tile || !tile.rev || !advPassable(tile.t)) continue;
      g.strokeStyle = "rgba(255,236,170,.5)";
      g.lineWidth = Math.max(1.5, ts * 0.04);
      g.strokeRect(x * ts + ts * 0.08, y * ts + ts * 0.08, ts * 0.84, ts * 0.84);
    }
  }
  g.restore();
  // 6) миникарта
  drawMinimap3(g, a, cw, ch, ts);
}

/* Клик/тап по канвасу → координаты тайла (учитывает камеру). */
function advMapTileXY(canvas, a, ev, o) {
  if (!canvas || !a) return null;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  let x, y;
  if (o && o.viewW) {
    x = Math.floor((o.camX || 0) + (ev.clientX - rect.left) / rect.width * o.viewW);
    y = Math.floor((o.camY || 0) + (ev.clientY - rect.top) / rect.height * o.viewH);
  } else {
    x = Math.floor((ev.clientX - rect.left) / (rect.width / a.w));
    y = Math.floor((ev.clientY - rect.top) / (rect.height / a.h));
  }
  if (x < 0 || y < 0 || x >= a.w || y >= a.h) return null;
  return { x, y };
}