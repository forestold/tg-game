/* js/twwk.js — локация «Замок» в стиле браузерной MMO «Третий Мир: Война Королей» (TWWK):
   небо → зелёный ландшафт → Ратуша в центре, постройки кольцами вокруг,
   статус-лампы зелёный/оранжевый/красный (как в TWWK: готово/строится/заблокировано),
   пергаментные окна улучшений, палитра из APK TWWK: дерево #7a502a, пергамент #e5ceaf,
   нижняя панель #3d1904, бирюза #1abab6, шрифт Georgia.
   Механика — существующая (canBuild/startBuild), visuals — только подача. */

/* Порядок и позиции построек в сцене (проценты от края сцены).
   Ратуша — в центре; кольцо 1 — хозяйственные и казармы; кольцо 2 — прочее. */
const TWWK_RING1 = ["farm", "lumber", "quarry", "ironmine", "barracks", "smithy"];
const TWWK_RING2 = ["stable", "archery", "academy", "university", "hospital", "wall", "quarters", "warehouse", "market"];
const TWWK_POS1 = [[31, 33], [50, 24], [69, 33], [29, 54], [71, 54], [50, 62]];
const TWWK_POS2 = [[16, 20], [38, 14], [62, 14], [84, 20], [12, 46], [88, 46], [21, 66], [50, 74], [79, 66]];
/* Декор сцены: облака и деревья (детерминировано, без рандома на рендере) */
const TWWK_DECOR = [
  { e: "☁️", x: 12, y: 8, s: 22, c: "cloud" }, { e: "☁️", x: 78, y: 6, s: 26, c: "cloud" }, { e: "☁️", x: 48, y: 4, s: 18, c: "cloud" },
  { e: "🌲", x: 5, y: 58, s: 24 }, { e: "🌳", x: 94, y: 60, s: 24 }, { e: "🌲", x: 90, y: 30, s: 18 },
  { e: "🌳", x: 8, y: 28, s: 18 }, { e: "🪨", x: 88, y: 78, s: 16 }, { e: "🌾", x: 10, y: 80, s: 16 },
  { e: "🏮", x: 27, y: 70, s: 18, c: "lantern" }, { e: "🏮", x: 73, y: 70, s: 18, c: "lantern" },
];

/* Фаза суток по местному времени: рассвет/день/закат/ночь (чистая функция — headless-тесты).
   Границы: 5–8 рассвет, 8–17 день, 17–20 закат, иначе ночь. */
function twwkDayPhase(d) {
  const dt = typeof d === "number" ? new Date(d) : (d || new Date());
  const h = dt.getHours();
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 20) return "dusk";
  return "night";
}

/* v6.9: площадь с фонтаном в передней части сцены + мощёные дорожки к постройкам.
   Плитки детерминированы (хэш от индекса), без рандома на рендере. */
const TWWK_PLAZA = { x: 50, y: 86 };
function twwkPathTiles() {
  const tiles = [];
  const targets = [[50, 46]].concat(TWWK_POS1, TWWK_POS2); // ратуша + все постройки колец
  targets.forEach((p, ti) => {
    const dx = p[0] - TWWK_PLAZA.x, dy = p[1] - TWWK_PLAZA.y;
    const dist = Math.hypot(dx, dy);
    const n = Math.max(2, Math.round(dist / 5));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (t < 0.12 || t > 0.86) continue; // не заезжаем на площадь и на постройки
      tiles.push({ x: TWWK_PLAZA.x + dx * t, y: TWWK_PLAZA.y + dy * t, shade: 9 + ((ti * 7 + i * 3) % 5) });
    }
  });
  return tiles;
}

/* v6.9: фракционный облик замка — акцентный цвет и тематический декор. */
const TWWK_THEMES = {
  kageri:  { accent: "#7a4a9a", decor: [{ e: "⛩️", x: 50, y: 11, s: 20 }, { e: "🌑", x: 90, y: 10, s: 16 }, { e: "🦇", x: 12, y: 15, s: 12 }, { e: "🗿", x: 6, y: 50, s: 14 }] },
  eizen:   { accent: "#3a9a8a", decor: [{ e: "🎋", x: 8, y: 42, s: 18 }, { e: "⚔️", x: 90, y: 12, s: 16 }, { e: "🍃", x: 62, y: 9, s: 12 }, { e: "🏮", x: 36, y: 12, s: 14 }] },
  arkvel:  { accent: "#4a8a3a", decor: [{ e: "🍄", x: 12, y: 76, s: 14 }, { e: "🦌", x: 88, y: 76, s: 16 }, { e: "🌿", x: 6, y: 66, s: 16 }, { e: "🌸", x: 92, y: 52, s: 14 }] },
  noktari: { accent: "#4a6aba", decor: [{ e: "🔮", x: 10, y: 13, s: 16 }, { e: "🦉", x: 90, y: 15, s: 14 }, { e: "✨", x: 38, y: 9, s: 12 }, { e: "🌟", x: 64, y: 7, s: 12 }] },
  hikaris: { accent: "#d09a3a", decor: [{ e: "🌻", x: 10, y: 76, s: 16 }, { e: "🕊️", x: 88, y: 11, s: 14 }, { e: "💛", x: 60, y: 8, s: 12 }, { e: "🌼", x: 30, y: 10, s: 14 }] },
};
function twwkTheme(factionId) {
  return TWWK_THEMES[factionId] || { accent: "#c83f2a", decor: [] };
}

/* Статус постройки для статус-лампы: up — строится (оранжевая),
   ok — можно строить/улучшать (зелёная), blocked — заблокировано (красная), max — максимум (бирюза). */
function twwkStatus(s, b) {
  if (s.build && s.build.id === b.id) return "up";
  const lvl = bLevel(s, b.id);
  if (lvl >= b.max) return "max";
  const c = canBuild(s, b.id);
  return c.ok ? "ok" : "blocked";
}

/* ---- Изометрические постройки (2:1 iso): конфиг на тип здания ----
   rx — полуширина экрана, h — высота стен, rh — высота крыши (0 = плоская).
   Тени/блики выводятся из wall/roof через twwkShade. */
const TWWK_ART = {
  townhall:   { rx: 20, h: 24, rh: 13, wall: "#b09878", roof: "#a8402c", emblem: "🏛️", flag: true },
  farm:       { rx: 14, h: 13, rh: 10, wall: "#8a6a3a", roof: "#d8b45a", emblem: "🌾" },
  lumber:     { rx: 13, h: 12, rh: 9,  wall: "#7a5a34", roof: "#c8a44e", emblem: "🪓" },
  quarry:     { rx: 14, h: 10, rh: 0,  wall: "#9a8a70", roof: "#7a6c56", emblem: "⛏️", flat: true },
  ironmine:   { rx: 15, h: 11, rh: 0,  wall: "#6a6258", roof: "#55504a", emblem: "⚒️", flat: true },
  barracks:   { rx: 16, h: 14, rh: 12, wall: "#8a5a3a", roof: "#8a3222", emblem: "⚔️" },
  smithy:     { rx: 14, h: 13, rh: 10, wall: "#6e5a44", roof: "#4a4038", emblem: "🔥", chimney: true },
  stable:     { rx: 16, h: 12, rh: 9,  wall: "#8a6a3a", roof: "#b8944a", emblem: "🐴" },
  archery:    { rx: 13, h: 12, rh: 9,  wall: "#7a5a34", roof: "#6a8a4a", emblem: "🏹" },
  academy:    { rx: 15, h: 17, rh: 12, wall: "#c0b090", roof: "#4a6a9a", emblem: "📖" },
  university: { rx: 16, h: 18, rh: 13, wall: "#b8a888", roof: "#7a5a9a", emblem: "🎓" },
  hospital:   { rx: 14, h: 14, rh: 10, wall: "#d8d0c0", roof: "#b8b0a0", emblem: "🏥" },
  wall:       { rx: 17, h: 15, rh: 0,  wall: "#9a8a6a", roof: "#8a7a5e", emblem: "🧱", crenel: true },
  quarters:   { rx: 13, h: 12, rh: 9,  wall: "#8a6a44", roof: "#a8402c", emblem: "🛏️" },
  warehouse:  { rx: 16, h: 14, rh: 11, wall: "#7a5a34", roof: "#d8b45a", emblem: "📦" },
  market:     { rx: 15, h: 9,  rh: 0,  wall: "#8a6a3a", roof: "#c83f2a", emblem: "💰", awning: true },
};

/* Затемнение/осветление hex-цвета: f<1 темнее, f>1 светлее */
function twwkShade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.min(255, Math.max(0, Math.round(v * f)));
  const r = ch((n >> 16) & 255), gg = ch((n >> 8) & 255), b = ch(n & 255);
  return "#" + ((1 << 24) + (r << 16) + (gg << 8) + b).toString(16).slice(1);
}

/* Изометрическое здание: фундамент (не построено) или коробка+крытьё+эмблема.
   lvl растит здание на 3% за уровень (до +30%). Чистая функция — headless-тестируема. */
function twwkBuildingSVG(b, lvl, built) {
  const cfg = TWWK_ART[b.id] || { rx: 14, h: 13, rh: 9, wall: "#8a6a3a", roof: "#d8b45a", emblem: b.icon || "🏠" };
  const k = 1 + Math.min(Math.max(lvl, 0), 10) * 0.03;
  const rx = cfg.rx * k, ry = rx / 2, h = cfg.h * k, rh = (cfg.rh || 0) * k;
  const cx = 50, by = 78; // центр основания, низ коробки
  const shadow = `<ellipse cx="${cx}" cy="${by + ry * 0.4}" rx="${rx + 7}" ry="${(rx + 7) / 2.6}" fill="rgba(0,0,0,.28)"/>`;

  if (!built) {
    // Фундамент: пунктирный ромб площадки + «+»
    const fx = rx + 4, fy = ry + 2;
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${shadow}
      <polygon points="${cx},${by - fy} ${cx + fx},${by} ${cx},${by + fy} ${cx - fx},${by}"
        fill="rgba(61,25,4,.35)" stroke="#e5ceaf" stroke-width="2" stroke-dasharray="5 4"/>
      <text x="${cx}" y="${by + 6}" text-anchor="middle" font-size="22" font-weight="bold" fill="#e5ceaf" opacity=".9">+</text>
    </svg>`;
  }

  const wall = cfg.wall, roof = cfg.roof;
  const wallL = twwkShade(wall, 0.68), wallR = twwkShade(wall, 0.88), wallT = twwkShade(wall, 1.22);
  const roofL = twwkShade(roof, 0.7), roofR = twwkShade(roof, 1.05);
  // Вершины коробки: N/E/S/W верхней грани (на высоте h), низ — на by
  const nT = `${cx},${by - h - ry}`, eT = `${cx + rx},${by - h}`, sT = `${cx},${by - h + ry}`, wT = `${cx - rx},${by - h}`;
  const wB = `${cx - rx},${by}`, sB = `${cx},${by + ry}`, eB = `${cx + rx},${by}`;
  let out = shadow;
  // Стены: левая грань (темнее), правая (средняя), верх (светлый)
  out += `<polygon points="${wT} ${sT} ${sB} ${wB}" fill="${wallL}"/>`;
  out += `<polygon points="${sT} ${eT} ${eB} ${sB}" fill="${wallR}"/>`;
  out += `<polygon points="${nT} ${eT} ${sT} ${wT}" fill="${wallT}"/>`;
  // Дверь на правой грани (u вдоль S→E, v вниз по высоте)
  const du = (u, v) => `${(cx + u * rx).toFixed(1)},${(by - h + ry - u * ry + v * h).toFixed(1)}`;
  out += `<polygon points="${du(0.4, 0.5)} ${du(0.62, 0.5)} ${du(0.62, 1)} ${du(0.4, 1)}" fill="#3d1904" opacity=".75"/>`;

  if (cfg.crenel) {
    // Зубцы: три мини-блона на каждой передней кромке верхней грани
    for (const [ax, ay, bx, byy] of [[cx - rx, by - h, cx, by - h + ry], [cx, by - h + ry, cx + rx, by - h]]) {
      for (const t of [0.18, 0.5, 0.82]) {
        const mx = ax + (bx - ax) * t, my = ay + (byy - ay) * t;
        out += `<rect x="${(mx - 2.4).toFixed(1)}" y="${(my - 5).toFixed(1)}" width="4.8" height="5" fill="${wallT}"/>`;
      }
    }
  } else if (cfg.flat) {
    // Плоская крыша: парапет
    const o = 2.5;
    out += `<polygon points="${cx},${by - h - ry - o / 2} ${cx + rx + o},${by - h} ${cx},${by - h + ry + o / 2} ${cx - rx - o},${by - h}" fill="none" stroke="${roof}" stroke-width="2.4"/>`;
  } else {
    // Двускатная (пирамидальная) крыша с карнизом
    const o = 3, ro = ry + o / 2;
    const apex = `${cx},${by - h - rh}`;
    out += `<polygon points="${cx - rx - o},${by - h} ${cx},${by - h + ro} ${apex}" fill="${roofL}"/>`;
    out += `<polygon points="${cx},${by - h + ro} ${cx + rx + o},${by - h} ${apex}" fill="${roofR}"/>`;
    if (cfg.flag) {
      out += `<line x1="${cx}" y1="${by - h - rh}" x2="${cx}" y2="${by - h - rh - 11}" stroke="#4a2812" stroke-width="1.6"/>`;
      out += `<polygon points="${cx},${by - h - rh - 11} ${cx + 9},${by - h - rh - 8} ${cx},${by - h - rh - 5}" fill="#c83f2a"/>`;
    }
  }

  if (cfg.chimney) {
    const chx = cx + rx * 0.45, chy = by - h - rh * 0.45;
    out += `<rect x="${chx.toFixed(1)}" y="${(chy - 8).toFixed(1)}" width="4.5" height="9" fill="${twwkShade(wall, 0.6)}"/>`;
    out += `<circle class="tw-smoke" cx="${(chx + 2).toFixed(1)}" cy="${(chy - 11).toFixed(1)}" r="2.6" fill="#cfc8bc" opacity=".7"/>`;
    out += `<circle class="tw-smoke tw-smoke2" cx="${(chx + 4).toFixed(1)}" cy="${(chy - 15).toFixed(1)}" r="2" fill="#cfc8bc" opacity=".5"/>`;
  }
  if (cfg.awning) {
    // Полосатый навес перед правой гранью: 4 полосы red/white
    for (let i = 0; i < 4; i++) {
      const u1 = 0.08 + i * 0.21, u2 = u1 + 0.21;
      out += `<polygon points="${du(u1, 0.06)} ${du(u2, 0.06)} ${du(u2, 0.3)} ${du(u1, 0.3)}" fill="${i % 2 ? "#e5ceaf" : roof}"/>`;
    }
  }
  // Эмблема над крышей
  const ey = cfg.crenel || cfg.flat ? by - h - ry - 4 : by - h - rh - (cfg.flag ? 14 : 5);
  out += `<text x="${cx}" y="${ey.toFixed(1)}" text-anchor="middle" font-size="12">${cfg.emblem}</text>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${out}</svg>`;
}

function twwkBHTML(b, x, y, big) {
  const lvl = bLevel(S, b.id);
  const st = twwkStatus(S, b);
  const built = lvl > 0;
  const up = st === "up";
  /* v6.9: фундамент «растёт» по мере стройки (только для непостроенного) */
  let grow = "";
  if (up && !built && S.build) {
    const total = Math.max(1, S.build.endTime - S.build.startTime);
    const p = Math.min(1, Math.max(0, (Date.now() - S.build.startTime) / total));
    grow = ` style="transform:scale(${(0.55 + 0.45 * p).toFixed(2)});transform-origin:50% 100%"`;
  }
  return `<button class="twwk-b ${built ? "built" : ""} ${big ? "big" : ""} ${up ? "tw-building" : ""}" data-twwkb="${b.id}" style="left:${x}%;top:${y}%;z-index:${Math.round(y)}" title="${b.name}">
    <span class="tw-svg"${grow}>${twwkBuildingSVG(b, lvl, built)}</span>
    ${built ? `<span class="tw-lvl">${lvl}</span>` : ""}
    ${up ? `<span class="tw-crane" aria-hidden="true">🏗️</span><span class="tw-dust" aria-hidden="true"></span><span class="tw-dust tw-dust2" aria-hidden="true"></span>` : ""}
    <span class="tw-light ${st}"></span>
  </button>`;
}

function renderTWWKCastle(host) {
  const f = factionOf(S);
  const r = rates(S);
  const resBar = RES.map(k => `<span class="tw-res" data-rk="${k}">${RES_ICON[k] || ""}${Math.floor(S.res[k] || 0)}</span>`).join("") +
  `<span class="tw-res" data-rk="gold" title="Золото">💰${Math.floor(S.res.gold || 0)}</span>` +
  `<span class="tw-res" title="Население: армия/лимит">👥${armyPop(S)}/${r.popCap}</span>`;

  const phase = twwkDayPhase();
  const theme = twwkTheme(S.faction);
  let scene = `<div class="twwk-scene tod-${phase} tw-f-${S.faction}" style="--tw-accent:${theme.accent}">
    <div class="twwk-sky"></div><div class="twwk-ground"></div><div class="twwk-wall" aria-hidden="true"></div>
    <span class="twwk-sun" aria-hidden="true">☀️</span><span class="twwk-moon" aria-hidden="true">🌙</span>
    <span class="twwk-bird" style="left:18%;top:14%;animation-delay:0s" aria-hidden="true">🕊️</span>
    <span class="twwk-bird" style="left:52%;top:9%;animation-delay:-7s;font-size:12px" aria-hidden="true">🕊️</span>
    <span class="twwk-bird" style="left:70%;top:17%;animation-delay:-13s;font-size:10px" aria-hidden="true">🕊️</span>`;
  for (const d of TWWK_DECOR.concat(theme.decor)) {
    scene += `<span class="twwk-decor ${d.c ? "twwk-decor-" + d.c : ""}" style="left:${d.x}%;top:${d.y}%;font-size:${d.s}px" aria-hidden="true">${d.e}</span>`;
  }
  /* v6.9: мощёные дорожки от площади к постройкам + фонтан на площади */
  scene += `<div class="twwk-paths" aria-hidden="true">`;
  for (const t of twwkPathTiles()) {
    scene += `<span class="tw-tile" style="left:${t.x.toFixed(1)}%;top:${t.y.toFixed(1)}%;filter:brightness(${(t.shade / 10).toFixed(2)})"></span>`;
  }
  scene += `<span class="tw-fountain" style="left:${TWWK_PLAZA.x}%;top:${TWWK_PLAZA.y}%">⛲</span></div>`;
  /* Фракционный флаг у ратуши */
  scene += `<span class="tw-fbanner" aria-hidden="true">⚑</span>`;
  const th = bDef("townhall", S.faction);
  if (th) scene += twwkBHTML(th, 50, 46, true);
  TWWK_RING1.forEach((id, i) => { const b = bDef(id, S.faction); if (b) scene += twwkBHTML(b, TWWK_POS1[i][0], TWWK_POS1[i][1], false); });
  TWWK_RING2.forEach((id, i) => { const b = bDef(id, S.faction); if (b) scene += twwkBHTML(b, TWWK_POS2[i][0], TWWK_POS2[i][1], false); });
  scene += `</div>`;

  /* Остальные постройки (включая уникальные фракционные) — чипы «посадка замка» */
  const placed = new Set(["townhall", ...TWWK_RING1, ...TWWK_RING2]);
  const rest = allBuildings(S.faction).filter(b => !placed.has(b.id));
  const chips = rest.length ? `<div class="tw-chips">${rest.map(b => {
    const lvl = bLevel(S, b.id);
    const st = twwkStatus(S, b);
    return `<button class="tw-chip ${lvl ? "built" : ""}" data-twwkb="${b.id}">
      <span class="tw-light ${st}"></span>${b.icon} ${b.name}${lvl ? ` · ${lvl}` : ""}
    </button>`;
  }).join("")}</div>` : "";

  /* Нижняя панель TWWK: прогресс стройки (бирюза) или подсказка */
  let bottom;
  if (S.build) {
    const b = bDef(S.build.id, S.faction);
    const total = Math.max(1, S.build.endTime - S.build.startTime);
    const done = Math.min(1, (Date.now() - S.build.startTime) / total);
    bottom = `<div class="tw-bottom">
      <span>🔨 ${b ? b.icon + " " + b.name : "Стройка"} — строится</span>
      <span class="tw-prog"><i style="width:${Math.round(done * 100)}%"></i></span>
      <span class="tw-time">${fmtTime(S.build.endTime - Date.now())}</span>
    </div>`;
  } else {
    bottom = `<div class="tw-bottom"><span>🏰 ${f.capital}: нажми на постройку, чтобы строить или улучшать. Ратуша — сердце замка, от её уровня зависит всё остальное.</span></div>`;
  }

  host.innerHTML = `
    <div class="tw-topbar">${resBar}</div>
    ${scene}
    ${chips}
    ${bottom}`;

  host.querySelectorAll("[data-twwkb]").forEach(el => {
    el.onclick = () => openTwwkWindow(el.dataset.twwkb);
  });
}

/* Пергаментное окно постройки в стиле TWWK (аналог Window.png из APK). */
function openTwwkWindow(bid) {
  const b = bDef(bid, S.faction);
  if (!b) return;
  const lvl = bLevel(S, bid);
  const st = twwkStatus(S, b);
  const c = canBuild(S, bid);
  const isUp = S.build && S.build.id === bid;

  let effLine = "";
  if (b.prod) {
    effLine = Object.entries(b.prod).map(([k, v]) =>
      `+${v * Math.max(lvl, 1)} ${RES_NAME[k] || k}/час`).join(", ");
  } else if (b.pop) {
    effLine = `+${b.pop * Math.max(lvl, 1)} населения`;
  }

  const inner = `
    <button class="tw-x" data-twx aria-label="Закрыть">✕</button>
    <div class="tw-head">
      <span class="tw-ico-big"><span class="tw-svg-big">${twwkBuildingSVG(b, lvl, lvl > 0)}</span></span>
      <div>
        <b class="tw-name">${b.name}</b>
        <div class="tw-sub">Уровень ${lvl}${lvl ? ` из ${b.max}` : ""}${st === "up" ? " · 🔨 строится" : st === "max" ? " · ★ максимум" : ""}</div>
      </div>
    </div>
    <div class="tw-body">
      <div class="tw-desc">${b.desc || ""}</div>
      ${effLine ? `<div class="tw-eff">⚙️ ${effLine}</div>` : ""}
      ${isUp ? progressHTML(S.build, Date.now()) : ""}
      ${lvl < b.max
        ? `<div class="tw-cost">Цена: ${c.ok ? resLine(c.cost) : `<span class="bad">${c.why || "недоступно"}</span>`}</div>
           <button class="tw-btn" data-twwb="${bid}" ${c.ok ? "" : "disabled"}>${lvl ? `⬆ Улучшить до ур. ${lvl + 1}` : "🔨 Построить"}</button>`
        : `<div class="tw-max">★ Максимальный уровень достигнут</div>`}
    </div>`;

  const w = modalWrap(inner, "tw-modal");
  document.body.appendChild(w);
  w.addEventListener("click", (e) => {
    if (e.target === w || e.target.closest("[data-twx]")) { w.remove(); return; }
    const btn = e.target.closest("[data-twwb]");
    if (!btn) return;
    const res = startBuild(S, btn.dataset.twwb);
    if (res.ok) { toast(`🔨 Строительство начато: ${b.name}`); w.remove(); render(); }
    else toast(res.why);
  });
}