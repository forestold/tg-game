/* visuals.js — визуальный слой v6.3:
   1. Ожившее главное меню (параллакс-сцены рас)
   2. Катсцены выхода боссов
   3. Армии-спрайты на карте мира + знамёна захватов
   4. Живописные фоны боёв + погода в бою
   5. Моменты триумфа (конфетти/фейерверки)
   6. Иллюстрированная летопись (книга событий)
   Чистый DOM-слой; логика не затрагивается. Загружается после fx.js, до ui.js. */

/* ================= 1. ПАРАЛЛАКС-МЕНЮ ================= */

/* Тематические слои сцены для каждой расы: небо / средний план / передний план. */
const RACE_SCENES = {
  kagari:  { mid: ["🗻", "🏮", "⛩️", "🌫️", "🗻"], fore: ["🌿", "🍁", "🌿", "🗿", "🌿"], sky: "linear-gradient(180deg,#1a1030 0%,#3b1d5e 55%,#5b2a6e 100%)" },
  eizen:   { mid: ["⛰️", "🌸", "🏯", "☁️", "⛰️"], fore: ["🌸", "🎋", "🌸", "⛩️", "🌸"], sky: "linear-gradient(180deg,#2a1a3a 0%,#7a3b5e 55%,#c96a7e 100%)" },
  arkvel:  { mid: ["🏰", "🌾", "🛡️", "☀️", "🏰"], fore: ["🌾", "🌻", "🌾", "🛡️", "🌾"], sky: "linear-gradient(180deg,#1a2a4a 0%,#3a5a8a 55%,#7a9ac0 100%)" },
  noktiri: { mid: ["🌲", "🌙", "🗿", "🦉", "🌲"], fore: ["🍄", "🌿", "🍄", "🕸️", "🌿"], sky: "linear-gradient(180deg,#0a1420 0%,#14324a 55%,#1e4a5e 100%)" },
  hikaris: { mid: ["🏜️", "🌅", "⛲", "🦅", "🏜️"], fore: ["🌵", "🏺", "🌵", "⛲", "🌵"], sky: "linear-gradient(180deg,#3a2410 0%,#8a5a1e 55%,#d09a3e 100%)" },
};

/* HTML параллакс-сцены (3 слоя с разной глубиной). */
function parallaxSceneHTML(fid) {
  const sc = RACE_SCENES[fid] || RACE_SCENES.kagari;
  const layer = (items, cls) => items.map((it, i) =>
    `<span class="px-item ${cls}" style="left:${8 + i * 21}%">${it}</span>`).join("");
  return `
    <div class="px-scene" data-px-root>
      <div class="px-layer px-sky" data-px-depth="6" style="background:${sc.sky}"></div>
      <div class="px-layer px-mid" data-px-depth="14">${layer(sc.mid, "px-mid-item")}</div>
      <div class="px-layer px-fore" data-px-depth="26">${layer(sc.fore, "px-fore-item")}</div>
    </div>`;
}

/* Единый делегированный слушатель: сдвигает [data-px-depth] слои от курсора/наклона. */
let _pxBound = false;
function fxBindParallax() {
  if (_pxBound || typeof document === "undefined") return;
  _pxBound = true;
  const onMove = (cx, cy) => {
    const w = window.innerWidth || 1, h = window.innerHeight || 1;
    const dx = (cx / w - 0.5), dy = (cy / h - 0.5);
    document.querySelectorAll("[data-px-depth]").forEach(el => {
      const d = +el.dataset.pxDepth || 10;
      el.style.transform = `translate3d(${(-dx * d).toFixed(1)}px, ${(-dy * d * 0.5).toFixed(1)}px, 0)`;
    });
  };
  document.addEventListener("pointermove", e => onMove(e.clientX, e.clientY), { passive: true });
  window.addEventListener("deviceorientation", e => {
    if (e.gamma == null) return;
    onMove((0.5 + e.gamma / 90) * (window.innerWidth || 1), (0.5 + (e.beta || 0) / 90) * (window.innerHeight || 1));
  }, { passive: true });
}

/* Сменить тему сцены при выборе расы (онбординг). */
function fxSetSceneTheme(fid) {
  if (typeof document === "undefined") return;
  const scene = document.querySelector("[data-px-root]");
  if (!scene) return;
  const sc = RACE_SCENES[fid];
  if (!sc) return;
  const sky = scene.querySelector(".px-sky");
  if (sky) sky.style.background = sc.sky;
  const put = (sel, items, cls) => {
    const el = scene.querySelector(sel);
    if (!el) return;
    el.innerHTML = items.map((it, i) =>
      `<span class="px-item ${cls}" style="left:${8 + i * 21}%">${it}</span>`).join("");
  };
  put(".px-mid", sc.mid, "px-mid-item");
  put(".px-fore", sc.fore, "px-fore-item");
  scene.dataset.race = fid;
}

/* ================= 2. КАТСЦЕНА БОССА ================= */

/* Полноэкранная катсцена: силуэт проступает из тумана, плашка имени, тряска, вспышка глаз.
   autoMs — через сколько открыть бой; клик/тап пропускает. */
function bossCutscene(boss, onDone) {
  if (typeof document === "undefined") { if (onDone) onDone(); return; }
  if (!boss) { if (onDone) onDone(); return; }
  const ov = document.createElement("div");
  ov.className = "boss-cutscene";
  ov.innerHTML = `
    <div class="bc-fog"></div>
    <div class="bc-silhouette">${boss.icon || "👹"}</div>
    <div class="bc-eyes"><span></span><span></span></div>
    <div class="bc-plate">
      <div class="bc-plate-title">⚔️ Встреча с боссом</div>
      <div class="bc-plate-name">${boss.name || "Неизвестный страж"}</div>
    </div>`;
  document.body.appendChild(ov);
  fxBindParallax();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    ov.classList.add("out");
    setTimeout(() => { ov.remove(); if (onDone) onDone(); }, 420);
  };
  ov.addEventListener("click", finish);
  requestAnimationFrame(() => ov.classList.add("in"));
  setTimeout(finish, (boss.autoMs) || 3000);
  return ov;
}

/* Хук для экранов боя: если пришёл босс и катсцена ещё не показана — показать.
   Возвращает true, если катсцена только что запущена. */
function maybeBossIntro(dungeonState) {
  if (typeof document === "undefined") return false;
  const e = dungeonState && dungeonState.enemy;
  if (!e || !e.boss || dungeonState.bossIntroShown) return false;
  dungeonState.bossIntroShown = true;
  bossCutscene(e);
  return true;
}

/* ================= 3. АРМИИ НА КАРТЕ МИРА ================= */

/* Спрайт колонны: 3–5 крошечных воинов вдоль маршрута + анимированный путь.
   x,y — текущая позиция марша (в координатах SVG карты). */
function marchTroopsSVG(x, y, color, action) {
  const icons = action === "reinforce" ? ["🛡️", "🏃", "🛡️"] : action === "raid" ? ["🏃", "💰", "🏃"] : ["⚔️", "🏃", "🛡️", "🏃"];
  const n = icons.length;
  const troops = icons.map((ic, i) => {
    const off = (i - (n - 1) / 2) * 9;
    return `<text class="march-troop" x="${x + off}" y="${y + 16 + (i % 2) * 4}" text-anchor="middle" font-size="9" style="animation-delay:${(i * 0.18).toFixed(2)}s">${ic}</text>`;
  }).join("");
  return `
    <g class="march-column">
      <ellipse cx="${x}" cy="${y + 14}" rx="${14 + n * 3}" ry="4" fill="${color}" opacity=".18"/>
      ${troops}
    </g>`;
}

/* ================= 4. ФONY БОЁВ + ПОГОДА ================= */

/* Тематический фон арены по подземелью + погодный слой. */
const BATTLE_BG = {
  dg_goblin: { cls: "bg-cave", sil: ["🦇", "🕳️", "🦇", "💎", "🦇"], tint: "#2a1f14" },
  dg_orc:    { cls: "bg-mountain", sil: ["⛰️", "🔥", "⛰️", "🗿", "⛰️"], tint: "#241a1a" },
  dg_wyvern: { cls: "bg-sky", sil: ["☁️", "🐉", "☁️", "⛰️", "☁️"], tint: "#1a2438" },
  dg_beacon: { cls: "bg-abyss", sil: ["🔥", "🌀", "🔥", "👁️", "🔥"], tint: "#2a0f14" },
  wild:      { cls: "bg-wild", sil: ["🌲", "⛰️", "🌲", "🏕️", "🌲"], tint: "#16281a" },
};
/* Погодные частицы боя: id погоды из WEATHER → конфиг частиц. */
const BATTLE_WEATHER = {
  rain:  { cls: "wx-rain", ch: "💧", n: 12 },
  storm: { cls: "wx-storm", ch: "⚡", n: 6 },
  heat:  { cls: "wx-embers", ch: "🔥", n: 10 },
  fog:   { cls: "wx-fog", ch: "🌫️", n: 5 },
  wind:  { cls: "wx-dust", ch: "🍂", n: 8 },
  snow:  { cls: "wx-snow", ch: "❄", n: 14 },
  blizzard: { cls: "wx-snow", ch: "❄", n: 16 },
};

function battleBgHTML(dungeonId, weatherId) {
  const bg = BATTLE_BG[dungeonId] || BATTLE_BG.dg_goblin;
  const sil = bg.sil.map((s, i) =>
    `<span class="bb-sil" style="left:${6 + i * 22}%;animation-delay:${(i * 1.3).toFixed(1)}s">${s}</span>`).join("");
  let wx = "";
  const wcfg = weatherId && BATTLE_WEATHER[weatherId];
  if (wcfg) {
    const parts = [];
    for (let i = 0; i < wcfg.n; i++) {
      parts.push(`<span class="bb-wx ${wcfg.cls}" style="left:${(i * 97) % 100}%;animation-delay:${((i * 0.37) % 3).toFixed(2)}s;animation-duration:${(2.2 + (i % 5) * 0.6).toFixed(1)}s">${wcfg.ch}</span>`);
    }
    wx = `<div class="bb-weather ${wcfg.cls}">${parts.join("")}</div>`;
  }
  return `<div class="battle-bg ${bg.cls}" style="--bb-tint:${bg.tint}">
    <div class="bb-sky"></div>
    <div class="bb-sils">${sil}</div>
    <div class="bb-ground"></div>
    ${wx}
  </div>`;
}

/* ================= 5. МОМЕНТЫ ТРИУМФА ================= */

/* Конфетти на весь экран. */
function fxConfetti(n) {
  if (typeof document === "undefined") return;
  const colors = ["#f43f5e", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#facc15"];
  const wrap = document.createElement("div");
  wrap.className = "fx-confetti-wrap";
  const cnt = n || 60;
  for (let i = 0; i < cnt; i++) {
    const p = document.createElement("span");
    p.className = "fx-confetti";
    p.style.left = Math.random() * 100 + "%";
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = (Math.random() * 0.8).toFixed(2) + "s";
    p.style.animationDuration = (1.6 + Math.random() * 1.4).toFixed(2) + "s";
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 3800);
}

/* Фейерверк: 3 залпа в случайных точках. */
function fxFireworks() {
  if (typeof document === "undefined") return;
  const wrap = document.createElement("div");
  wrap.className = "fx-fireworks-wrap";
  const colors = ["#f43f5e", "#facc15", "#22c55e", "#38bdf8", "#f0abfc"];
  for (let k = 0; k < 3; k++) {
    setTimeout(() => {
      const cx = 20 + Math.random() * 60, cy = 15 + Math.random() * 40;
      for (let i = 0; i < 18; i++) {
        const p = document.createElement("span");
        p.className = "fx-fw-p";
        const ang = (Math.PI * 2 * i) / 18;
        const dist = 40 + Math.random() * 60;
        p.style.left = cx + "%";
        p.style.top = cy + "%";
        p.style.background = colors[(i + k) % colors.length];
        p.style.setProperty("--dx", (Math.cos(ang) * dist).toFixed(0) + "px");
        p.style.setProperty("--dy", (Math.sin(ang) * dist).toFixed(0) + "px");
        wrap.appendChild(p);
        setTimeout(() => p.remove(), 1200);
      }
    }, k * 450);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 2600);
}

/* Единая точка входа: триумф разного масштаба. */
function fxTriumph(kind) {
  if (kind === "levelup" || kind === "achievement") fxConfetti(kind === "levelup" ? 70 : 50);
  else if (kind === "victory" || kind === "bosskill" || kind === "chest") fxFireworks();
  else fxConfetti(40);
}

/* ================= 6. ИЛЛЮСТРИРОВАННАЯ ЛЕТОПИСЬ ================= */

/* Данные летописи живут в S.chronicle (логика пишет через chronicleAdd в logic.js).
   Здесь — только книга-модалка. */

const CHRONICLE_SEAL = { major: "🔏", normal: "📌" };

function chronicleModal() {
  const entries = ((typeof S !== "undefined" && S && S.chronicle) || []).slice().reverse();
  const rows = entries.map((e, i) => `
    <div class="chron-entry ${e.major ? "major" : ""}" style="animation-delay:${Math.min(i * 0.05, 0.8).toFixed(2)}s">
      <span class="chron-seal">${CHRONICLE_SEAL[e.major ? "major" : "normal"]}</span>
      <span class="chron-mini">${e.icon || "📜"}</span>
      <span class="chron-text">${e.text}</span>
      <span class="chron-date">${e.date || ""}</span>
    </div>`).join("");
  const inner = `
    <div class="chron-head">
      <b>📜 Летопись королевства</b>
      <span class="chron-count">${entries.length} записей</span>
      <button class="bm-close" data-close="1">✕</button>
    </div>
    <div class="chron-body">
      <div class="chron-page">
        ${rows || `<p class="empty chron-empty">Летопись пуста. Соверши первое дело — и оно станет легендой.</p>`}
        <div class="chron-colophon">— Хроники Пяти Королевств —</div>
      </div>
    </div>`;
  const w = modalWrap(inner, "chron-modal");
  const page = w.querySelector(".chron-page");
  if (page) { page.classList.add("flip-in"); }
  return w;
}

/* Кнопка «Летопись» для быстрых действий дома. */
function chronicleButtonHTML(count) {
  return `<button class="quick-btn" data-chronicle="1">📜<span>Летопись${count ? ` (${count})` : ""}</span></button>`;
}

/* Открытие книги-летописи: модалка + клик мимо/крестик закрывают. */
function openChronicle() {
  if (typeof document === "undefined" || !document.body) return; // headless
  const w = chronicleModal();
  document.body.appendChild(w);
  w.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]") || e.target === w) w.remove();
  });
}