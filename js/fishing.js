/* js/fishing.js — v7.2 #1: Рыбалка.
   Замок стоит у озера: игрок ловит рыбу (броски в течение дня, кулдаун между
   бросками). Вид рыбы Determined-рандом по (день + бросок + фракция), удача
   растёт с удочкой. Улов: готовить в еду, продавать за золото, или кормить
   драконов (чешуя редкой рыбы даёт XP). */

const FISH_SPECIES = [
  { id: "fsh_gudgeon", name: "Гольян", icon: "🐟", rarity: "common", food: 12, gold: 6, xp: 8 },
  { id: "fsh_dace", name: "Пескарь", icon: "🐟", rarity: "common", food: 16, gold: 9, xp: 10 },
  { id: "fsh_crucian", name: "Карась", icon: "🐠", rarity: "common", food: 22, gold: 13, xp: 12 },
  { id: "fsh_loach", name: "Сомик", icon: "🟤", rarity: "rare", food: 45, gold: 32, xp: 22 },
  { id: "fsh_herring", name: "Сельдь", icon: "🐟", rarity: "rare", food: 38, gold: 48, xp: 25 },
  { id: "fsh_perch", name: "Полосатый окунь", icon: "🐠", rarity: "rare", food: 42, gold: 44, xp: 24 },
  { id: "fsh_golden", name: "Золотая рыбка", icon: "🐡", rarity: "epic", food: 15, gold: 220, xp: 45 },
  { id: "fsh_eel", name: "Морской змей-угорь", icon: "🐍", rarity: "epic", food: 60, gold: 180, xp: 50 },
  { id: "fsh_whale", name: "Лунный кит", icon: "🐋", rarity: "legend", food: 120, gold: 650, xp: 90 },
];

const FISH_RODS = [
  { id: "rod_bamboo", name: "Бамбуковая удочка", icon: "🎣", luck: 0, cost: null },
  { id: "rod_steel", name: "Стальное удилище", icon: "🎣", luck: 14, cost: { gold: 900, iron: 250 } },
  { id: "rod_legend", name: "Легендарный удилище", icon: "🎣", luck: 32, cost: { gold: 3200, iron: 700 } },
];

const FISH_RARITY_W = { common: 60, rare: 30, epic: 9, legend: 1 };
const FISH_CASTS_PER_DAY = 6;
const FISH_COOLDOWN_MS = 10 * 60 * 1000; // 10 минут между бросками
const FISH_RARITY_NAME = { common: "Обычная", rare: "Редкая", epic: "Эпическая", legend: "Легендарная" };
const FISH_RARITY_COLOR = { common: "#9ca3af", rare: "#60a5fa", epic: "#a78bfa", legend: "#fbbf24" };

function fshDayKey(now) {
  const d = new Date(now || Date.now());
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

/* Локальный mulberry32 (rnd(seed) в state.js — разовое число) */
function fshRand(seed) {
  let t = seed + 0x6D2B79F5;
  return function () {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fshState(s) {
  if (!s.fsh) s.fsh = { day: "", casts: 0, lastCast: 0, rod: "rod_bamboo", inv: {}, log: [], total: 0, best: null };
  return s.fsh;
}

function fshRodById(id) { return FISH_RODS.find(r => r.id === id) || FISH_RODS[0]; }
function fshFishById(id) { return FISH_SPECIES.find(f => f.id === id) || null; }
function fshInvCount(s, fishId) { return (fshState(s).inv || {})[fishId] || 0; }

/* Бросок: детерминирован по (день, номер броска, фракция) */
function fshRoll(s, now) {
  const f = fshState(s);
  const day = fshDayKey(now);
  const seed = hashId("fish:" + day + ":" + f.casts + ":" + (s.faction || "?"));
  const rand = fshRand(seed);
  const rod = fshRodById(f.rod);
  // удача удачи: сдвиг весов в сторону редкостей
  const luck = rod.luck;
  const weights = {
    common: Math.max(5, FISH_RARITY_W.common - luck),
    rare: FISH_RARITY_W.rare + luck * 0.5,
    epic: FISH_RARITY_W.epic + luck * 0.35,
    legend: FISH_RARITY_W.legend + luck * 0.15,
  };
  const total = weights.common + weights.rare + weights.epic + weights.legend;
  let roll = rand() * total;
  let rarity = "common";
  for (const [r, w] of Object.entries(weights)) {
    roll -= w;
    if (roll <= 0) { rarity = r; break; }
  }
  const pool = FISH_SPECIES.filter(f2 => f2.rarity === rarity);
  const fish = pool[Math.floor(rand() * pool.length)] || pool[0];
  return { fish, rarity };
}

function fshCanCast(s, now) {
  now = now || Date.now();
  const f = fshState(s);
  if (fshDayKey(now) !== f.day) return { ok: true, why: "" };
  if (f.casts >= FISH_CASTS_PER_DAY) return { ok: false, why: "Броски на сегодня кончились" };
  const left = FISH_COOLDOWN_MS - (now - f.lastCast);
  if (left > 0) return { ok: false, why: "Рыбу нужно подождать: ещё " + Math.ceil(left / 60000) + " мин" };
  return { ok: true, why: "" };
}

function fshCast(s, now) {
  now = now || Date.now();
  const can = fshCanCast(s, now);
  if (!can.ok) return { ok: false, why: can.why };
  const f = fshState(s);
  const day = fshDayKey(now);
  if (day !== f.day) { f.day = day; f.casts = 0; }
  const { fish, rarity } = fshRoll(s, now);
  f.casts += 1;
  f.lastCast = now;
  f.inv[fish.id] = (f.inv[fish.id] || 0) + 1;
  f.total += 1;
  if (!f.best || FISH_SPECIES.indexOf(fish) < FISH_SPECIES.indexOf(fshFishById(f.best))) f.best = fish.id;
  f.log.unshift({ day, fishId: fish.id, ts: now });
  if (f.log.length > 20) f.log.length = 20;
  return { ok: true, fish, rarity, castsLeft: FISH_CASTS_PER_DAY - f.casts };
}

/* Продать рыбу (золото) */
function fshSell(s, fishId, n) {
  n = n || 1;
  const f = fshState(s);
  const have = f.inv[fishId] || 0;
  if (have < n) return { ok: false, why: "Нет такой рыбы" };
  const fish = fshFishById(fishId);
  if (!fish) return { ok: false, why: "Неизвестная рыба" };
  f.inv[fishId] = have - n;
  const gold = fish.gold * n;
  addRes(s, "gold", gold);
  return { ok: true, gold };
}

/* Приготовить рыбу в еду */
function fshCook(s, fishId, n) {
  n = n || 1;
  const f = fshState(s);
  const have = f.inv[fishId] || 0;
  if (have < n) return { ok: false, why: "Нет такой рыбы" };
  const fish = fshFishById(fishId);
  if (!fish) return { ok: false, why: "Неизвестная рыба" };
  f.inv[fishId] = have - n;
  const food = fish.food * n;
  addRes(s, "food", food);
  return { ok: true, food };
}

/* Покормить дракона рыбой: XP вместо еды (только epic/legend дают много) */
function fshFeedDragon(s, dragonId, fishId) {
  const fish = fshFishById(fishId);
  if (!fish) return { ok: false, why: "Неизвестная рыба" };
  if (typeof drState !== "function") return { ok: false, why: "Логово ещё не открыто" };
  const dragon = drState(s).dragons.find(d => d.id === dragonId);
  if (!dragon) return { ok: false, why: "Дракон не найден" };
  const f = fshState(s);
  if ((f.inv[fishId] || 0) < 1) return { ok: false, why: "Нет такой рыбы" };
  f.inv[fishId] -= 1;
  const xp = fish.xp;
  dragon.xp = (dragon.xp || 0) + xp;
  // взросление как в drFeed
  let stageUp = false;
  const need = (typeof DR_XP_TO_ADULT !== "undefined") ? DR_XP_TO_ADULT : 60;
  if (dragon.stage < 2 && dragon.xp >= need) { dragon.stage = 2; stageUp = true; }
  else if (dragon.stage < 1 && dragon.xp >= need / 2) { dragon.stage = 1; }
  return { ok: true, xp, stageUp, fish };
}

/* Улучшить удочку */
function fshUpgradeRod(s) {
  const f = fshState(s);
  const cur = FISH_RODS.findIndex(r => r.id === f.rod);
  if (cur < 0 || cur >= FISH_RODS.length - 1) return { ok: false, why: "Удочка уже лучшая" };
  const next = FISH_RODS[cur + 1];
  if (!canAfford(s, next.cost)) return { ok: false, why: "Не хватает ресурсов" };
  payCost(s, next.cost);
  f.rod = next.id;
  return { ok: true, rod: next };
}

/* Рендер */
function renderFishing(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const f = fshState(s);
  const can = fshCanCast(s, now);
  const rod = fshRodById(f.rod);
  const dayFresh = fshDayKey(now) === f.day;
  const castsLeft = dayFresh ? FISH_CASTS_PER_DAY - f.casts : FISH_CASTS_PER_DAY;

  let html = `<div class="fsh-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>🎣 Рыбалка</b><span class="head-note">улова: ${f.total}</span></div>
    <div class="scene-art">${sceneArtSVG("fishing")}<div class="scene-title">🎣 Озеро Зеркальной Тишины</div></div>

    <section class="panel">
      <div class="panel-head">${rod.icon} ${rod.name} · удача +${rod.luck}</div>
      <p class="muted">Озёра замка полны рыбы. Бросков сегодня: <b>${castsLeft}</b> из ${FISH_CASTS_PER_DAY} (кулдаун ${FISH_COOLDOWN_MS / 60000} мин).</p>
      ${can.ok ? `<button class="btn primary" data-fshcast="1">🎣 Забросить удочку</button>` : `<p class="empty">${can.why}</p>`}
      ${(() => { const cur = FISH_RODS.findIndex(r => r.id === f.rod); const next = FISH_RODS[cur + 1]; return next ? `<button class="btn ghost sm" data-fshrod="1" style="margin-top:8px">⬆️ Улучшить: ${next.name} (${Object.entries(next.cost).map(([r, n]) => `${RES_ICON[r] || r}${n}`).join(" + ")})</button>` : `<p class="empty">🏆 Лучшая удочка уже в руках.</p>`; })()}
    </section>

    <section class="panel">
      <div class="panel-head">🧺 Улов</div>
      ${Object.keys(f.inv).filter(id => f.inv[id] > 0).length ? Object.entries(f.inv).filter(([, n]) => n > 0).map(([id, n]) => {
        const fish = fshFishById(id);
        if (!fish) return "";
        return `<div class="fsh-row" style="--fc:${FISH_RARITY_COLOR[fish.rarity]}">
          <span class="fsh-ico">${fish.icon}</span>
          <div class="fsh-info"><b style="color:${FISH_RARITY_COLOR[fish.rarity]}">${fish.name}</b> ×${n}
            <div class="muted">${FISH_RARITY_NAME[fish.rarity]} · 🍖${fish.food} · 💰${fish.gold} · 🐉+${fish.xp} XP</div></div>
          <div class="fsh-actions">
            <button class="btn ghost sm" data-fshsell="${id}">💰 Продать</button>
            <button class="btn ghost sm" data-fshcook="${id}">🍖 Cook</button>
          </div>
        </div>`;
      }).join("") : `<p class="empty">Пусто. Забрось удочку — озёра ждут.</p>`}
    </section>

    ${f.log.length ? `<section class="panel"><div class="panel-head">📜 дневник улова</div>
      ${f.log.slice(0, 6).map(e => { const fish = fshFishById(e.fishId); return fish ? `<div class="fsh-logrow">${fish.icon} ${fish.name} <span class="muted">(${e.day})</span></div>` : ""; }).join("")}
    </section>` : ""}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  const cast = host.querySelector("[data-fshcast]");
  if (cast) cast.onclick = () => {
    const r = fshCast(s, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`${r.fish.icon} ${r.fish.name}! (${FISH_RARITY_NAME[r.rarity]})`);
    render();
  };
  const rodBtn = host.querySelector("[data-fshrod]");
  if (rodBtn) rodBtn.onclick = () => {
    const r = fshUpgradeRod(s);
    if (!r.ok) { toast(r.why); return; }
    toast(`🎣 ${r.rod.name} — удача +${r.rod.luck}`);
    render();
  };
  host.querySelectorAll("[data-fshsell]").forEach(b => b.onclick = () => {
    const r = fshSell(s, b.dataset.fshsell, 1);
    if (!r.ok) { toast(r.why); return; }
    toast(`💰 Продано за ${r.gold} золота`);
    render();
  });
  host.querySelectorAll("[data-fshcook]").forEach(b => b.onclick = () => {
    const r = fshCook(s, b.dataset.fshcook, 1);
    if (!r.ok) { toast(r.why); return; }
    toast(`🍖 Приготовлено: +${r.food} еды`);
    render();
  });
}