/* advmap.js — CANVAS-рендер карты приключений в духе Heroes of Might & Magic 3.
   Бесшовный процедурный рельеф (без «клеток» и рамок), извилистые реки,
   ленты дорог, мягкий туман войны с размытой кромкой, подсветка доступных шагов,
   свечение объектов и героя. Чистый рендер: игровой логики не содержит.
   Зависит от: adventure.js (ADV_TERRAIN, ADV_OBJECTS, advTownAt, advPassable),
   data.js (wildMonsterById, worldLocById), logic.js (factionById).
   Загружается ПОСЛЕ adventure.js, ДО ui.js. */

/* ================= ДЕТЕРМИНИРОВАННЫЙ ШУМ ================= */
function advN2(x, y, seed, k) {
  let h = (Math.imul(x + 1013, 374761393) ^ Math.imul(y + 2029, 668265263) ^
    Math.imul((seed | 0) + 1, 974711) ^ Math.imul((k | 0) + 7, 69069)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* Базовые цвета биомов (используются и для плавки границ). */
const ADV_COL = {
  plains: "#77a83f", forest: "#3f6f35", hills: "#9c8b57", sand: "#e2c47c",
  snow: "#e9eff5", swamp: "#57652e", volcano: "#4c352d", mountain: "#6f685f",
  water: "#3a6fb5", river: "#3a6fb5", road: "#8a7350",
};
/* Тайлы одной группы не смешиваются между собой. */
function advGroup(t) { return (t === "water" || t === "river") ? "water" : t; }

/* ================= ПИНЗЕЛЬ МЕСТНОСТИ ================= */
function advPaintTile(ctx, a, x, y, ts, seed) {
  const tile = a.tiles[y][x];
  if (!tile) return;
  const t = tile.t;
  const px = x * ts, py = y * ts;
  const n = (k) => advN2(x, y, seed, k);
  const cx = px + ts / 2, cy = py + ts / 2;

  const fill = (col) => { ctx.fillStyle = col; ctx.fillRect(px, py, ts + 0.5, ts + 0.5); };
  const dot = (fx, fy, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px + fx * ts, py + fy * ts, r * ts, 0, 6.2832); ctx.fill(); };

  switch (t) {
    case "plains": {
      fill("#77a83f");
      for (let i = 0; i < 7; i++) dot(0.08 + 0.84 * n(i), 0.08 + 0.84 * n(i + 7), 0.045 + 0.03 * n(i + 14), n(i + 21) < 0.5 ? "#699a35" : "#85b64b");
      // трава: мини-пучки
      ctx.strokeStyle = "rgba(63,102,32,0.55)"; ctx.lineWidth = Math.max(1, ts * 0.05);
      for (let i = 0; i < 3; i++) {
        const gx = px + (0.15 + 0.7 * n(i + 30)) * ts, gy = py + (0.15 + 0.7 * n(i + 33)) * ts, h = ts * 0.16;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - h * 0.4, gy - h); ctx.moveTo(gx, gy); ctx.lineTo(gx + h * 0.4, gy - h * 0.9); ctx.stroke();
      }
      if (n(40) < 0.3) dot(0.2 + 0.6 * n(41), 0.2 + 0.6 * n(42), 0.05, n(43) < 0.5 ? "#e8d44f" : "#d96a6a"); // цветы
      break;
    }
    case "forest": {
      fill("#35602e");
      const trees = 3 + Math.floor(n(0) * 3);
      for (let i = 0; i < trees; i++) {
        const tx = px + (0.16 + 0.68 * n(i * 2 + 1)) * ts;
        const ty = py + (0.2 + 0.62 * n(i * 2 + 2)) * ts;
        const r = ts * (0.13 + 0.06 * n(i + 9));
        ctx.fillStyle = "#5b3a1e"; ctx.fillRect(tx - ts * 0.025, ty, ts * 0.05, r * 0.9); // ствол
        ctx.fillStyle = "#1e4a1e"; ctx.beginPath(); ctx.arc(tx, ty - r * 0.3, r, 0, 6.2832); ctx.fill();
        ctx.fillStyle = "#2c6a29"; ctx.beginPath(); ctx.arc(tx - r * 0.25, ty - r * 0.55, r * 0.62, 0, 6.2832); ctx.fill();
      }
      break;
    }
    case "hills": {
      fill("#9c8b57");
      for (let i = 0; i < 2; i++) {
        const hx = px + (0.1 + 0.5 * i + 0.2 * n(i)) * ts, hy = py + (0.55 + 0.2 * n(i + 4)) * ts;
        ctx.fillStyle = i === 0 ? "#8a7a4a" : "#918150";
        ctx.beginPath(); ctx.moveTo(hx - ts * 0.34, hy + ts * 0.2);
        ctx.quadraticCurveTo(hx, hy - ts * 0.34, hx + ts * 0.34, hy + ts * 0.2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(190,172,116,0.7)"; ctx.lineWidth = Math.max(1, ts * 0.05);
        ctx.beginPath(); ctx.moveTo(hx - ts * 0.3, hy + ts * 0.16);
        ctx.quadraticCurveTo(hx, hy - ts * 0.3, hx + ts * 0.3, hy + ts * 0.16); ctx.stroke();
      }
      break;
    }
    case "sand": {
      fill("#e2c47c");
      ctx.strokeStyle = "rgba(196,163,88,0.8)"; ctx.lineWidth = Math.max(1, ts * 0.05);
      for (let i = 0; i < 3; i++) {
        const dy = py + (0.2 + 0.3 * i + 0.12 * n(i)) * ts;
        ctx.beginPath(); ctx.moveTo(px + 0.06 * ts, dy);
        ctx.quadraticCurveTo(px + 0.5 * ts, dy - ts * 0.12 * (0.5 + n(i + 3)), px + 0.94 * ts, dy); ctx.stroke();
      }
      for (let i = 0; i < 4; i++) dot(0.1 + 0.8 * n(i + 8), 0.1 + 0.8 * n(i + 12), 0.035, "#c9a75e");
      break;
    }
    case "snow": {
      fill("#e9eff5");
      ctx.strokeStyle = "rgba(178,199,216,0.75)"; ctx.lineWidth = Math.max(1, ts * 0.055);
      for (let i = 0; i < 3; i++) {
        const dy = py + (0.18 + 0.3 * i + 0.1 * n(i)) * ts;
        ctx.beginPath(); ctx.moveTo(px + 0.08 * ts, dy);
        ctx.quadraticCurveTo(px + 0.5 * ts, dy + ts * 0.1 * (0.4 + n(i + 5)), px + 0.92 * ts, dy); ctx.stroke();
      }
      for (let i = 0; i < 5; i++) dot(0.1 + 0.8 * n(i + 9), 0.1 + 0.8 * n(i + 14), 0.03, "#ffffff");
      break;
    }
    case "swamp": {
      fill("#57652e");
      for (let i = 0; i < 2; i++) { // лужи
        const wx = px + (0.25 + 0.5 * n(i)) * ts, wy = py + (0.3 + 0.45 * n(i + 3)) * ts;
        ctx.fillStyle = "#33505c"; ctx.beginPath(); ctx.ellipse(wx, wy, ts * 0.2, ts * 0.11, 0, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = "rgba(120,134,72,0.8)"; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.strokeStyle = "#3c4a20"; ctx.lineWidth = Math.max(1, ts * 0.045); // камыш
      for (let i = 0; i < 5; i++) {
        const rx = px + (0.12 + 0.76 * n(i + 6)) * ts, ry = py + (0.5 + 0.4 * n(i + 11)) * ts;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + ts * 0.04 * (n(i + 16) - 0.5), ry - ts * 0.24); ctx.stroke();
      }
      ctx.fillStyle = "rgba(214,224,204,0.10)"; // дымка
      ctx.beginPath(); ctx.ellipse(cx, cy, ts * 0.44, ts * 0.2, 0, 0, 6.2832); ctx.fill();
      break;
    }
    case "volcano": {
      fill("#4c352d");
      ctx.save();
      ctx.shadowColor = "#ff5a1f"; ctx.shadowBlur = ts * 0.25;
      ctx.strokeStyle = "#ff7a3c"; ctx.lineWidth = Math.max(1, ts * 0.07); ctx.lineJoin = "round";
      for (let i = 0; i < 2; i++) { // трещины лавы
        ctx.beginPath();
        let lx = px + (0.1 + 0.3 * i) * ts, ly = py + (0.2 + 0.5 * n(i)) * ts;
        ctx.moveTo(lx, ly);
        for (let s = 1; s <= 3; s++) {
          lx += ts * (0.2 + 0.1 * n(i * 4 + s)); ly += ts * 0.18 * (n(i * 4 + s + 3) - 0.35);
          ctx.lineTo(Math.min(px + 0.95 * ts, lx), Math.max(py + 0.05 * ts, Math.min(py + 0.95 * ts, ly)));
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = "#ffc46b"; ctx.lineWidth = Math.max(1, ts * 0.03);
      ctx.beginPath(); ctx.moveTo(px + 0.15 * ts, py + 0.3 * ts); ctx.lineTo(px + 0.5 * ts, py + 0.5 * ts); ctx.lineTo(px + 0.85 * ts, py + 0.4 * ts); ctx.stroke();
      for (let i = 0; i < 3; i++) dot(0.15 + 0.7 * n(i + 20), 0.15 + 0.7 * n(i + 24), 0.035, "#ffb347");
      break;
    }
    case "mountain": {
      fill("#6f685f");
      // главный пик
      ctx.fillStyle = "#857d73";
      ctx.beginPath(); ctx.moveTo(px + 0.04 * ts, py + 0.96 * ts); ctx.lineTo(px + 0.5 * ts, py + 0.12 * ts); ctx.lineTo(px + 0.96 * ts, py + 0.96 * ts); ctx.closePath(); ctx.fill();
      // затенённая грань
      ctx.fillStyle = "#57504a";
      ctx.beginPath(); ctx.moveTo(px + 0.5 * ts, py + 0.12 * ts); ctx.lineTo(px + 0.96 * ts, py + 0.96 * ts); ctx.lineTo(px + 0.62 * ts, py + 0.96 * ts); ctx.closePath(); ctx.fill();
      // снежная шапка
      ctx.fillStyle = "#edf1f5";
      ctx.beginPath(); ctx.moveTo(px + 0.36 * ts, py + 0.4 * ts); ctx.lineTo(px + 0.5 * ts, py + 0.12 * ts); ctx.lineTo(px + 0.64 * ts, py + 0.4 * ts);
      ctx.lineTo(px + 0.56 * ts, py + 0.34 * ts); ctx.lineTo(px + 0.5 * ts, py + 0.42 * ts); ctx.lineTo(px + 0.44 * ts, py + 0.34 * ts); ctx.closePath(); ctx.fill();
      if (n(9) > 0.5) { // второй пик
        ctx.fillStyle = "#7a736a";
        ctx.beginPath(); ctx.moveTo(px - 0.05 * ts, py + 0.96 * ts); ctx.lineTo(px + 0.2 * ts, py + 0.45 * ts); ctx.lineTo(px + 0.45 * ts, py + 0.96 * ts); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case "water": {
      const g = ctx.createLinearGradient(px, py, px, py + ts);
      g.addColorStop(0, "#3a6fb5"); g.addColorStop(1, "#2c5894");
      ctx.fillStyle = g; ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
      ctx.strokeStyle = "rgba(122,166,220,0.55)"; ctx.lineWidth = Math.max(1, ts * 0.045);
      for (let i = 0; i < 3; i++) { // волны
        const wy = py + (0.22 + 0.28 * i + 0.08 * n(i)) * ts;
        const ph = n(i + 4) * 6.28;
        ctx.beginPath();
        for (let s = 0; s <= 8; s++) {
          const wx = px + (s / 8) * ts;
          const yy = wy + Math.sin(ph + s * 0.9) * ts * 0.035;
          if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
        }
        ctx.stroke();
      }
      if (n(8) < 0.5) dot(0.2 + 0.6 * n(10), 0.2 + 0.6 * n(11), 0.03, "rgba(255,255,255,0.6)");
      break;
    }
    case "river": {
      fill("#557a3c"); // берега
      for (let i = 0; i < 4; i++) dot(0.1 + 0.8 * n(i + 5), 0.1 + 0.8 * n(i + 9), 0.04, "#4a6c34");
      break;
    }
    case "road": {
      fill("#7a744a");
      for (let i = 0; i < 5; i++) dot(0.1 + 0.8 * n(i), 0.1 + 0.8 * n(i + 5), 0.04, n(i + 10) < 0.5 ? "#6c6740" : "#87815a");
      break;
    }
    default: fill("#77a83f");
  }
}

/* ================= Плавка границ биомов + береговая пена ================= */
function advBlendPass(ctx, a, ts) {
  const bw = ts * 0.45;
  for (let y = 0; y < a.h; y++) {
    for (let x = 0; x < a.w; x++) {
      const tile = a.tiles[y][x];
      if (!tile || !tile.rev) continue;
      const px = x * ts, py = y * ts;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
        const nb = a.tiles[ny][nx];
        if (!nb) continue;
        if (tile.t === "road" || nb.t === "road") continue; // дороги рисуются лентой отдельно
        const g0 = advGroup(tile.t), g1 = advGroup(nb.t);
        if (g0 === g1) continue;
        const ncol = ADV_COL[nb.t] || "#77a83f";
        // полоса цвета соседа, затухающая внутрь этой клетки
        let g;
        if (dx === 1) g = ctx.createLinearGradient(px + ts - bw, 0, px + ts, 0);
        else if (dx === -1) g = ctx.createLinearGradient(px, 0, px + bw, 0);
        else if (dy === 1) g = ctx.createLinearGradient(0, py + ts - bw, 0, py + ts);
        else g = ctx.createLinearGradient(0, py, 0, py + bw);
        g.addColorStop(0, ncol + "00");
        g.addColorStop(1, ncol + "88");
        ctx.fillStyle = g;
        if (dx === 1) ctx.fillRect(px + ts - bw, py, bw, ts);
        else if (dx === -1) ctx.fillRect(px, py, bw, ts);
        else if (dy === 1) ctx.fillRect(px, py + ts - bw, ts, bw);
        else ctx.fillRect(px, py, ts, bw);
        // пена на кромке воды у суши
        if (g0 === "water" && g1 !== "water") {
          ctx.strokeStyle = "rgba(159,196,232,0.65)";
          ctx.lineWidth = Math.max(1, ts * 0.07);
          ctx.beginPath();
          if (dx === 1) { ctx.moveTo(px + ts - 1, py); ctx.lineTo(px + ts - 1, py + ts); }
          else if (dx === -1) { ctx.moveTo(px + 1, py); ctx.lineTo(px + 1, py + ts); }
          else if (dy === 1) { ctx.moveTo(px, py + ts - 1); ctx.lineTo(px + ts, py + ts - 1); }
          else { ctx.moveTo(px, py + 1); ctx.lineTo(px + ts, py + 1); }
          ctx.stroke();
        }
      }
    }
  }
}

/* ================= Ленты: реки и дороги ================= */
function advRibbonPass(ctx, a, ts, kind) {
  const isConn = (t) => kind === "river" ? (t === "river" || t === "water") : (t === "road" || t === "town");
  for (let y = 0; y < a.h; y++) {
    for (let x = 0; x < a.w; x++) {
      const tile = a.tiles[y][x];
      if (!tile || !tile.rev || tile.t !== kind) continue;
      const px = x * ts, py = y * ts, cx = px + ts / 2, cy = py + ts / 2;
      let conns = 0;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
        const nb = a.tiles[ny][nx];
        if (!nb) continue;
        const isTown = kind === "road" && advTownAt(a, nx, ny);
        if (!isConn(nb.t) && !isTown) continue;
        conns++;
        const ex = cx + dx * ts / 2, ey = cy + dy * ts / 2; // середина общей стороны
        if (kind === "river") {
          ctx.strokeStyle = "#3f5f30"; ctx.lineWidth = ts * 0.72; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = "#3a6fb5"; ctx.lineWidth = ts * 0.5;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = "rgba(127,169,221,0.85)"; ctx.lineWidth = ts * 0.18;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
        } else {
          const len = isTown ? ts * 0.62 : ts / 2; // к городу — короткий отросток
          const ex2 = cx + dx * len, ey2 = cy + dy * len;
          ctx.lineCap = "round";
          ctx.strokeStyle = "#6b5636"; ctx.lineWidth = ts * 0.56;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex2, ey2); ctx.stroke();
          ctx.strokeStyle = "#c2a06a"; ctx.lineWidth = ts * 0.4;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex2, ey2); ctx.stroke();
          ctx.strokeStyle = "rgba(222,196,140,0.9)"; ctx.lineWidth = ts * 0.1;
          ctx.setLineDash([ts * 0.1, ts * 0.14]);
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex2, ey2); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      if (!conns) { // тупик — маленькое пятно
        ctx.fillStyle = kind === "river" ? "#3a6fb5" : "#c2a06a";
        ctx.beginPath(); ctx.arc(cx, cy, ts * (kind === "river" ? 0.26 : 0.22), 0, 6.2832); ctx.fill();
      }
    }
  }
}

/* ================= Туман войны ================= */
function advFogPass(ctx, a, ts, seed) {
  for (let y = 0; y < a.h; y++) {
    for (let x = 0; x < a.w; x++) {
      const tile = a.tiles[y][x];
      if (!tile) continue;
      const px = x * ts, py = y * ts;
      if (!tile.rev) {
        ctx.fillStyle = "rgba(9,7,18,0.93)";
        ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = "rgba(64,58,96,0.30)";
          ctx.beginPath();
          ctx.arc(px + advN2(x, y, seed, i + 50) * ts, py + advN2(x, y, seed, i + 60) * ts, ts * 0.09, 0, 6.2832);
          ctx.fill();
        }
      } else {
        // мягкая кромка тумана у исследованной клетки
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
          const nb = a.tiles[ny][nx];
          if (!nb || nb.rev) continue;
          const bw = ts * 0.4;
          let g;
          if (dx === 1) g = ctx.createLinearGradient(px + ts - bw, 0, px + ts, 0);
          else if (dx === -1) g = ctx.createLinearGradient(px, 0, px + bw, 0);
          else if (dy === 1) g = ctx.createLinearGradient(0, py + ts - bw, 0, py + ts);
          else g = ctx.createLinearGradient(0, py, 0, py + bw);
          g.addColorStop(0, "rgba(9,7,18,0)");
          g.addColorStop(1, "rgba(9,7,18,0.75)");
          ctx.fillStyle = g;
          if (dx === 1) ctx.fillRect(px + ts - bw, py, bw, ts);
          else if (dx === -1) ctx.fillRect(px, py, bw, ts);
          else if (dy === 1) ctx.fillRect(px, py + ts - bw, ts, bw);
          else ctx.fillRect(px, py, ts, bw);
        }
      }
    }
  }
}

/* ================= Подсветка доступных шагов ================= */
function advReachPass(ctx, a, ts) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
      const x = a.heroX + dx, y = a.heroY + dy;
      if (x < 0 || y < 0 || x >= a.w || y >= a.h) continue;
      const tile = a.tiles[y][x];
      if (!tile || !tile.rev || !advPassable(tile.t)) continue;
      const px = x * ts, py = y * ts;
      ctx.fillStyle = "rgba(255,236,170,0.12)";
      ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(px + 1.5, py + 1.5, ts - 3, ts - 3);
    }
  }
}

/* ================= Сущности ================= */
function advDrawEmoji(ctx, icon, cx, cy, size, glow) {
  ctx.save();
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = size * 0.6; }
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(cx, cy + size * 0.42, size * 0.34, size * 0.13, 0, 0, 6.2832); ctx.fill();
  ctx.font = size + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(icon, cx, cy);
  ctx.restore();
}

function advEntityPass(ctx, a, ts, seed) {
  const ring = (x, y, r, col, lw) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(x * ts + ts / 2, y * ts + ts / 2, r * ts, 0, 6.2832); ctx.stroke();
  };
  // шахты
  for (const m of a.mines || []) {
    const tile = a.tiles[m.y] && a.tiles[m.y][m.x];
    if (!tile || !tile.rev) continue;
    const cx = m.x * ts + ts / 2, cy = m.y * ts + ts / 2;
    if (m.guard && m.guard.alive) { advDrawEmoji(ctx, "👿", cx, cy, ts * 0.62, "rgba(248,113,113,0.9)"); ring(m.x, m.y, 0.42, "rgba(248,113,113,0.8)", ts * 0.06); }
    else if (m.owner === "player") { advDrawEmoji(ctx, m.stock > 0 ? "🪙" : "⛏️", cx, cy, ts * 0.6, "rgba(74,222,128,0.8)"); ring(m.x, m.y, 0.42, "rgba(74,222,128,0.85)", ts * 0.06); }
    else advDrawEmoji(ctx, m.kind === "gold" ? "🪙" : "⛏️", cx, cy, ts * 0.58, null);
  }
  // объекты
  for (const o of a.objects || []) {
    const tile = a.tiles[o.y] && a.tiles[o.y][o.x];
    if (!tile || !tile.rev) continue;
    const def = ADV_OBJECTS[o.type];
    if (!def) continue;
    const fresh = def.weekly ? o.weekUsed !== a.week : !o.used;
    const cx = o.x * ts + ts / 2, cy = o.y * ts + ts / 2;
    ctx.save();
    if (!fresh) ctx.globalAlpha = 0.4;
    advDrawEmoji(ctx, def.icon, cx, cy, ts * 0.58, fresh ? "rgba(192,132,252,0.7)" : null);
    ctx.restore();
  }
  // локации-памятники
  for (const lm of a.landmarks || []) {
    if (lm.cleared) continue;
    const tile = a.tiles[lm.y] && a.tiles[lm.y][lm.x];
    if (!tile || !tile.rev) continue;
    const loc = (typeof worldLocById === "function") ? worldLocById(lm.locId) : null;
    const cx = lm.x * ts + ts / 2, cy = lm.y * ts + ts / 2;
    advDrawEmoji(ctx, loc ? loc.icon : "❓", cx, cy, ts * 0.6, "rgba(167,139,250,0.8)");
    ring(lm.x, lm.y, 0.44, "rgba(167,139,250,0.7)", ts * 0.05);
  }
  // бродячие монстры
  for (const w of a.wanderers || []) {
    if (!w.alive) continue;
    const tile = a.tiles[w.y] && a.tiles[w.y][w.x];
    if (!tile || !tile.rev) continue;
    const m = (typeof wildMonsterById === "function") ? wildMonsterById(w.monsterId) : null;
    advDrawEmoji(ctx, m ? m.icon : "👹", w.x * ts + ts / 2, w.y * ts + ts / 2, ts * 0.58, "rgba(248,113,113,0.6)");
  }
  // города
  for (const town of a.towns || []) {
    const tile = a.tiles[town.y] && a.tiles[town.y][town.x];
    if (!tile || !tile.rev) continue;
    const fac = town.faction === "free" ? null : (typeof factionById === "function" ? factionById(town.faction) : null);
    const col = fac ? fac.color : "#38bdf8";
    ctx.save();
    ctx.shadowColor = col; ctx.shadowBlur = ts * 0.5;
    advDrawEmoji(ctx, "🏰", town.x * ts + ts / 2, town.y * ts + ts / 2, ts * 0.72, null);
    ctx.restore();
    ring(town.x, town.y, 0.46, col, ts * 0.07);
  }
  // герой
  {
    const cx = a.heroX * ts + ts / 2, cy = a.heroY * ts + ts / 2;
    ctx.save();
    ctx.shadowColor = "rgba(250,204,21,0.95)"; ctx.shadowBlur = ts * 0.65;
    advDrawEmoji(ctx, "🧝", cx, cy, ts * 0.7, null);
    ctx.restore();
    ring(a.heroX, a.heroY, 0.46, "rgba(250,204,21,0.9)", ts * 0.07);
    ring(a.heroX, a.heroY, 0.52, "rgba(255,255,255,0.4)", ts * 0.03);
  }
}

/* ================= ГЛАВНАЯ ФУНКЦИЯ ================= */
function advMapDraw(canvas, a, availWidth) {
  if (!canvas || !a) return;
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  let ts = Math.floor((availWidth || 360) / a.w);
  ts = Math.max(13, Math.min(44, ts));
  const W = a.w * ts, H = a.h * ts;
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvas._advTs = ts;
  const seed = a.seed || 7;

  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) advPaintTile(ctx, a, x, y, ts, seed);
  advBlendPass(ctx, a, ts);
  advRibbonPass(ctx, a, ts, "river");
  advRibbonPass(ctx, a, ts, "road");
  advFogPass(ctx, a, ts, seed);
  advReachPass(ctx, a, ts);
  advEntityPass(ctx, a, ts, seed);
}

/* Клик/тап по канвасу → координаты тайла. */
function advMapTileXY(canvas, a, ev) {
  if (!canvas || !a) return null;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const tsx = rect.width / a.w, tsy = rect.height / a.h;
  const x = Math.floor((ev.clientX - rect.left) / tsx);
  const y = Math.floor((ev.clientY - rect.top) / tsy);
  if (x < 0 || y < 0 || x >= a.w || y >= a.h) return null;
  return { x, y };
}