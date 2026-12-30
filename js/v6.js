/* v6.js — крупное обновление: Эпохи, Застройка города, Флот, Классы героев,
   Бездна (рогалик-экспедиция), Боевая колода войск.
   Данные + чистая логика: все функции принимают s — состояние игры.
   Грузится после logic.js (использует canAfford/payCost/effectMult/clamp и т.д.). */

/* ================= 1. ЭПОХИ ================= */

const AGES = [
  { id: 1, name: "Эпоха Племени", icon: "🛖", art: "age_tribal", bonus: 0, req: null, cost: null,
    desc: "Начало пути: деревянные хижины и первые союзники." },
  { id: 2, name: "Эпоха Фьев", icon: "🏰", art: "age_feudal", bonus: 0.05, req: { lvl: 4, bsum: 20 },
    cost: { wood: 2500, stone: 2000, iron: 1200, food: 2500, gold: 300 },
    desc: "Каменные стены и рыцари. +5% производства, новые здания и заклинания." },
  { id: 3, name: "Эпоха Магии", icon: "🔮", art: "age_magic", bonus: 0.10, req: { lvl: 8, bsum: 45 },
    cost: { wood: 6000, stone: 5000, iron: 3000, food: 6000, gold: 800 },
    desc: "Парящие башни и ручьи маны. +10% производства." },
  { id: 4, name: "Арканная Эпоха", icon: "🌌", art: "age_arcane", bonus: 0.15, req: { lvl: 12, bsum: 80 },
    cost: { wood: 12000, stone: 10000, iron: 6000, food: 12000, gold: 2000 },
    desc: "Цитадель между миров. +15% производства, высшая власть." },
];

function ageInfo(s) { return AGES.find(a => a.id === (s.age || 1)) || AGES[0]; }
function ageNameById(id) { const a = AGES.find(x => x.id === id); return a ? a.name : "эпоха " + id; }
function ageBonus(s) { return ageInfo(s).bonus || 0; }

function totalBuildLevels(s) {
  let t = 0;
  for (const lvl of Object.values(s.buildings || {})) t += lvl || 0;
  return t;
}

/* Прогресс до следующей эпохи: требования (уровень игрока + сумма уровней зданий) и цена. */
function ageProgress(s) {
  const cur = ageInfo(s);
  const next = AGES.find(a => a.id === cur.id + 1);
  if (!next) return { max: true, cur };
  const lvl = (typeof playerLevel === "function") ? playerLevel(s) : 1;
  const bsum = totalBuildLevels(s);
  return {
    max: false, cur, next,
    lvl, bsum,
    lvlOk: lvl >= next.req.lvl,
    bsumOk: bsum >= next.req.bsum,
    can: lvl >= next.req.lvl && bsum >= next.req.bsum && canAfford(s, next.cost),
    cost: next.cost,
  };
}

function advanceAge(s) {
  const p = ageProgress(s);
  if (p.max) return { ok: false, why: "Достигнута высшая эпоха" };
  if (!p.lvlOk) return { ok: false, why: `Нужен уровень игрока ${p.next.req.lvl}` };
  if (!p.bsumOk) return { ok: false, why: `Прокачайте здания до ${p.next.req.bsum} ур. (сейчас ${p.bsum})` };
  if (!canAfford(s, p.cost)) return { ok: false, why: "Не хватает ресурсов", cost: p.cost };
  payCost(s, p.cost);
  s.age = p.next.id;
  s.ageUpgradedAt = Date.now();
  if (typeof bumpCounter === "function") bumpCounter(s, "ages", 1);
  return { ok: true, age: s.age };
}

/* Здания, открываемые эпохами (дописываются в общий BUILDINGS). */
BUILDINGS.push(
  { id: "shipyard", name: "Верфь", icon: "⚓", cat: "mil", age: 2, max: 3, cost: { wood: 500, stone: 300, gold: 100 },
    effect: { speed: 0.02 }, desc: "Строит корабли и открывает морские рейсы. +2% скорости за уровень" },
  { id: "aqueduct", name: "Акведук", icon: "🚰", cat: "res", age: 2, max: 10, cost: { wood: 400, stone: 500 },
    prod: { food: 25 }, desc: "+25 продовольствия/час за уровень" },
  { id: "bastion", name: "Бастион", icon: "🛡️", cat: "mil", age: 2, max: 10, cost: { stone: 600, iron: 300 },
    effect: { def: 0.04 }, desc: "+4% защиты за уровень" },
  { id: "arcane_spire", name: "Аркадная башня", icon: "🗼", cat: "infra", age: 3, max: 10, cost: { stone: 900, iron: 500, gold: 200 },
    effect: { skillPower: 0.06, research: 0.05 }, desc: "+6% силы способностей, +5% исследований за уровень" },
  { id: "mana_well", name: "Колодец маны", icon: "⛲", cat: "infra", age: 3, max: 10, cost: { stone: 700, iron: 400 },
    effect: { gold: 0.05, skillPower: 0.03 }, desc: "+5% золота, +3% силы способностей за уровень" },
  { id: "citadel_arcane", name: "Цитадель Аркан", icon: "🏯", cat: "mil", age: 4, max: 5, cost: { stone: 2500, iron: 1500, gold: 600 },
    effect: { atk: 0.05, def: 0.05 }, desc: "+5% атаки и защиты за уровень" },
  { id: "oblivion_gate", name: "Врата Забвения", icon: "🌀", cat: "main", age: 4, max: 1, cost: { stone: 4000, iron: 2500, gold: 1500 },
    effect: { loot: 0.08 }, desc: "+8% добычи: врата питают королевство" },
);

/* Заклинания, открываемые эпохами (дописываются в общий SPELLS). */
SPELLS.push(
  { id: "sp_holy_light", name: "Свет искупления", icon: "✨", lvl: 2, mp: 8, age: 2, type: "heal", power: 0.40, desc: "Вернуть 40% макс. HP" },
  { id: "sp_stone_wall", name: "Стена скал", icon: "🪨", lvl: 3, mp: 7, age: 2, type: "buff_def", power: 0.5, dur: 3, desc: "+50% защита на 3 хода" },
  { id: "sp_mana_storm", name: "Мана-буря", icon: "🌪️", lvl: 5, mp: 14, age: 3, type: "damage", power: 3.0, desc: "Мана-буря: 300% силы" },
  { id: "sp_arcane_ward", name: "Аркановый оплот", icon: "🔰", lvl: 6, mp: 10, age: 3, type: "buff_def", power: 0.6, dur: 3, desc: "+60% защита на 3 хода" },
  { id: "sp_arcane_doom", name: "Аркановый рок", icon: "💀", lvl: 8, mp: 20, age: 4, type: "damage", power: 5.0, desc: "Рока: 500% силы" },
  { id: "sp_phoenix_song", name: "Песнь феникса", icon: "🔥", lvl: 8, mp: 16, age: 4, type: "heal", power: 0.8, desc: "Вернуть 80% макс. HP" },
);

/* ================= 2. ЗАСТРОЙКА ГОРОДА (сетка 8×8) ================= */

const CITY_GRID_SIZE = 64; // 8×8

const CITY_STRUCTS = [
  { id: "wall_seg", name: "Стена", icon: "🧱", cost: { stone: 250 }, bonus: { def: 0.012 }, desc: "+1.2% защиты" },
  { id: "tower", name: "Башня", icon: "🗼", cost: { stone: 400, iron: 150 }, bonus: { def: 0.018, atk: 0.006 }, desc: "+1.8% защиты, +0.6% атаки" },
  { id: "moat", name: "Ров", icon: "🌊", cost: { stone: 200, food: 150 }, bonus: { def: 0.010 }, desc: "+1% защиты" },
  { id: "gate", name: "Ворота", icon: "🚪", cost: { wood: 250, iron: 100 }, bonus: { gold: 0.008 }, desc: "+0.8% золота" },
  { id: "banner", name: "Шпиль знамён", icon: "🚩", cost: { wood: 200, gold: 60 }, bonus: { loot: 0.010 }, desc: "+1% добычи" },
  { id: "garden", name: "Сад памяти", icon: "🌸", cost: { food: 250, wood: 150 }, bonus: { prod: 0.010 }, desc: "+1% производства" },
];

/* Ратуша — центр города, занимает 2×2 в середине сетки 8×8 (индексы 27,28,35,36).
   Вокруг неё — 60 участков застройки. */
const TOWNHALL_CELLS = [27, 28, 35, 36];
function isTownHallCell(idx) { return TOWNHALL_CELLS.indexOf(idx) >= 0; }

/* Арт ратуши зависит от эпохи: age_tribal -> townhall_tribal и т.д. */
function townHallArtId(s) {
  const p = ageProgress(s);
  return p.cur && p.cur.art ? p.cur.art.replace("age_", "townhall_") : "townhall_feudal";
}

function cityGrid(s) {
  if (!Array.isArray(s.cityGrid) || s.cityGrid.length !== CITY_GRID_SIZE) {
    s.cityGrid = new Array(CITY_GRID_SIZE).fill(null);
  }
  /* Миграция: ратуша всегда в центре — очищаем её клетки, если там что-то стояло. */
  let moved = false;
  for (const i of TOWNHALL_CELLS) {
    if (s.cityGrid[i]) { s.cityGrid[i] = null; moved = true; }
  }
  return s.cityGrid;
}

function cityStructById(id) {
  if (id === "road") return (typeof CITY_ROAD !== "undefined") ? CITY_ROAD : null;
  return CITY_STRUCTS.find(x => x.id === id) || null;
}

/* Суммарная защита застройки (для силы игрока и отображения). */
function cityDefense(s) {
  let d = 0;
  for (const c of cityGrid(s)) {
    const st = cityStructById(c);
    if (st && st.bonus.def) d += st.bonus.def;
  }
  return d;
}

/* Все бонусы застройки как множители effectMult. */
function cityGridBonus(s) {
  const b = {};
  for (const c of cityGrid(s)) {
    const st = cityStructById(c);
    if (!st) continue;
    for (const [k, v] of Object.entries(st.bonus)) b[k] = (b[k] || 0) + v;
  }
  return b;
}

function buildCityStruct(s, idx, structId) {
  const st = cityStructById(structId);
  if (!st) return { ok: false, why: "Нет такой постройки" };
  const g = cityGrid(s);
  if (!Number.isInteger(idx) || idx < 0 || idx >= g.length) return { ok: false, why: "Пусто" };
  if (isTownHallCell(idx)) return { ok: false, why: "Здесь стоит ратуша" };
  if (g[idx]) return { ok: false, why: "Ячейка занята" };
  if (!canAfford(s, st.cost)) return { ok: false, why: "Не хватает ресурсов", cost: st.cost };
  payCost(s, st.cost);
  g[idx] = st.id;
  /* v6.4: звук постройки + вибро */
  if (typeof Snd !== "undefined") { try { Snd.build(); } catch (e) {} }
  if (typeof fxHaptic === "function") { try { fxHaptic("medium"); } catch (e) {} }
  return { ok: true, struct: st };
}

function removeCityStruct(s, idx) {
  const g = cityGrid(s);
  if (!Number.isInteger(idx) || idx < 0 || idx >= g.length) return { ok: false, why: "Пусто" };
  const st = cityStructById(g[idx]);
  if (!st) return { ok: false, why: "Ячейка пуста" };
  g[idx] = null;
  for (const [r, v] of Object.entries(st.cost)) {
    s.res[r] = Math.min(s.cap ? s.cap[r] : 999999, (s.res[r] || 0) + Math.floor(v * 0.5));
  }
  return { ok: true, refund: st.cost };
}

/* ================= 3. ФЛОТ И МОРСКИЕ РЕЙСЫ ================= */

const FLEET_SHIPS = [
  { id: "sloop", name: "Торговый шлюп", icon: "⛵", art: "ship_trader",
    cost: { wood: 900, food: 400, gold: 150 }, cargo: 500, combat: 25, req: 1 },
  { id: "galleon", name: "Военная галера", icon: "🚢", art: "ship_war",
    cost: { wood: 1800, iron: 900, gold: 350 }, cargo: 900, combat: 70, req: 2 },
  { id: "mystic", name: "Мистический катамаран", icon: "🛶", art: "ship_mystic",
    cost: { wood: 2600, iron: 1400, gold: 700 }, cargo: 1400, combat: 110, req: 3 },
];

const SEA_VOYAGES = [
  { id: "v_pearl", name: "Архипелаг Жемчуга", icon: "🏝️", time: 15 * 60000, danger: 0.15, defense: 40,
    loot: { gold: [400, 700], food: [300, 600], wood: [200, 500] }, shards: 2 },
  { id: "v_coral", name: "Коралловые рифы", icon: "🪸", time: 30 * 60000, danger: 0.30, defense: 90,
    loot: { gold: [800, 1400], iron: [300, 600], stone: [300, 600] }, shards: 4 },
  { id: "v_temple", name: "Затонувший храм", icon: "🛕", time: 60 * 60000, danger: 0.50, defense: 160,
    loot: { gold: [1500, 2500], iron: [600, 1000] }, shards: 7, art: 0.25, artTier: 3 },
  { id: "v_shadows", name: "Континент Теней", icon: "🌑", time: 120 * 60000, danger: 0.70, defense: 260,
    loot: { gold: [3000, 5000], iron: [1000, 1800], wood: [1000, 1800] }, shards: 12, art: 0.50, artTier: 4 },
];

function shipsOf(s) { s.ships = s.ships || {}; return s.ships; }
function voyagesOf(s) { s.voyages = s.voyages || []; return s.voyages; }
function shipyardLevel(s) { return (typeof bLevel === "function") ? bLevel(s, "shipyard") : 0; }
function shipDef(id) { return FLEET_SHIPS.find(x => x.id === id) || null; }
function voyageDef(id) { return SEA_VOYAGES.find(x => x.id === id) || null; }

function buildShip(s, shipId) {
  const sh = shipDef(shipId);
  if (!sh) return { ok: false, why: "Нет такого корабля" };
  if (shipyardLevel(s) < sh.req) return { ok: false, why: `Нужна верфь ур. ${sh.req}` };
  if (!canAfford(s, sh.cost)) return { ok: false, why: "Не хватает ресурсов", cost: sh.cost };
  payCost(s, sh.cost);
  const ships = shipsOf(s);
  ships[shipId] = (ships[shipId] || 0) + 1;
  return { ok: true, ship: sh };
}

function startVoyage(s, shipId, voyageId) {
  const sh = shipDef(shipId), v = voyageDef(voyageId);
  if (!sh || !v) return { ok: false, why: "Неизвестный рейс" };
  if ((shipsOf(s)[shipId] || 0) < 1) return { ok: false, why: "Нет такого корабля" };
  const vs = voyagesOf(s);
  if (vs.some(x => x.shipId === shipId)) return { ok: false, why: "Корабль уже в плавании" };
  const m = effectMult(s);
  const time = Math.ceil(v.time * (1 - clamp(m.speed || 0, 0, 0.3)));
  vs.push({ id: "voy" + Date.now() + Math.floor(Math.random() * 1000), shipId, voyageId, start: Date.now(), end: Date.now() + time });
  return { ok: true, time };
}

/* Разрешить завершённый рейс: добыча, морская схватка, осколки карт, шанс артефакта. */
function resolveVoyage(s, v) {
  const sh = shipDef(v.shipId), voy = voyageDef(v.voyageId);
  s.voyages = (s.voyages || []).filter(x => x.id !== v.id);
  if (!sh || !voy) return null;
  const m = effectMult(s);
  let battle = false, win = true;
  if (Math.random() < voy.danger) {
    battle = true;
    const fleetPower = (sh.combat + (shipsOf(s)[v.shipId] || 1) * 10) * (1 + (m.atk || 0));
    win = fleetPower >= voy.defense * (0.8 + Math.random() * 0.4);
  }
  const res = { ship: sh.name, voyage: voy.name, battle, win, loot: {}, shards: 0, artifact: null };
  if (!win) {
    // поражение в схватке: корабль отбит, добыча потеряна, но осколок удачи остаётся
    res.shards = 1;
    if (typeof grantCardShards === "function") grantCardShards(s, 1);
    return res;
  }
  for (const [r, range] of Object.entries(voy.loot)) {
    const amt = Math.round((range[0] + Math.random() * (range[1] - range[0])) * (1 + (m.loot || 0)));
    s.res[r] = Math.min(s.cap ? s.cap[r] : 999999, (s.res[r] || 0) + amt);
    res.loot[r] = amt;
  }
  res.shards = voy.shards || 0;
  if (typeof grantCardShards === "function" && res.shards) grantCardShards(s, res.shards);
  const artChance = (voy.art || 0) + (m.loot || 0) * 0.3;
  if (Math.random() < artChance && typeof artifactPoolForTier === "function" && typeof rollArtifact === "function" && typeof grantArtifact === "function") {
    const pool = artifactPoolForTier(Math.min(6, voy.artTier || 2));
    const aid = rollArtifact(pool);
    if (aid) { s.artifacts = s.artifacts || {}; grantArtifact(s, aid); res.artifact = aid; }
  }
  return res;
}

/* Тик V6: разрешает завершённые морские рейсы. Возвращает текст-уведомления. */
function v6Tick(s, now = Date.now()) {
  const out = [];
  const vs = s.voyages || [];
  for (const v of [...vs]) {
    if (now >= v.end) {
      const res = resolveVoyage(s, v);
      if (res) {
        if (res.battle && !res.win) out.push(`⚓ ${res.voyage}: схватка проиграна! Корабль отбит, но осколок карты уцелел.`);
        else {
          const lootTxt = Object.entries(res.loot).map(([r, a]) => `${RES_ICON[r] || ""}${a}`).join(" ");
          out.push(`⚓ ${res.voyage}: рейс завершён! ${lootTxt}${res.artifact ? " 🎁 артефакт!" : ""}`);
        }
      }
    }
  }
  return out;
}

/* ================= 4. КЛАССЫ ГЕРОЕВ ================= */

const HERO_CLASSES = [
  { id: "necro", name: "Некромант", icon: "💀", art: "cls_necromancer",
    ability: { name: "Подъём мёртвых", icon: "☠️", desc: "Скелеты наносят 220% урона и лечат вас на 10%" },
    passive: { text: "+5% добычи в набегах" }, passiveKey: "raidLoot", passiveVal: 0.05 },
  { id: "tamer", name: "Укротитель звей", icon: "🐺", art: "cls_tamer",
    ability: { name: "Рывок стаи", icon: "🐾", desc: "Волны ринутся вперёд: 200% урона + защита +30% на 1 ход" },
    passive: { text: "+5% скорость походов" }, passiveKey: "marchSpeed", passiveVal: 0.05 },
  { id: "chrono", name: "Хрономант", icon: "⏳", art: "cls_chrono",
    ability: { name: "Стоп-время", icon: "🕰️", desc: "Враг теряет следующий ход" },
    passive: { text: "−8% время экспедиций" }, passiveKey: "expSpeed", passiveVal: 0.08 },
  { id: "summoner", name: "Призыватель", icon: "🌀", art: "cls_summoner",
    ability: { name: "Шторм стихий", icon: "⚡", desc: "Стихии бушуют: 260% урона" },
    passive: { text: "+4% шанс артефакта в подземельях" }, passiveKey: "artChance", passiveVal: 0.04 },
  { id: "warlord", name: "Войсковод", icon: "📯", art: "cls_warlord",
    ability: { name: "Боевой клич", icon: "🗣️", desc: "+50% атаки на 3 хода" },
    passive: { text: "+5% атака войска в походах" }, passiveKey: "armyAtk", passiveVal: 0.05 },
  { id: "guardian", name: "Страж", icon: "🛡️", art: "cls_guardian",
    ability: { name: "Несокрушимая стена", icon: "🧱", desc: "+80% защиты на 2 хода" },
    passive: { text: "−5% потери войск" }, passiveKey: "losses", passiveVal: 0.05 },
  { id: "alchemist", name: "Алхимик", icon: "⚗️", art: "cls_alchemist",
    ability: { name: "Филон дурмана", icon: "🧪", desc: "Случайный эликсир: лечение 40%, мана +60 или взрыв 150%" },
    passive: { text: "+20% эффективность зелий" }, passiveKey: "potionPower", passiveVal: 0.20 },
  { id: "shadow", name: "Тень", icon: "🌑", art: "cls_shadow",
    ability: { name: "Удар из тьмы", icon: "🗡️", desc: "Гарантированный крит 250% урона + лечение 15%" },
    passive: { text: "+5% шанс крита" }, passiveKey: "crit", passiveVal: 0.05 },
];

function classById(id) { return HERO_CLASSES.find(c => c.id === id) || null; }
function classOf(s, g) { return g && g.cls ? classById(g.cls) : null; }
function activeClass(s) {
  if (!s || !s.generals) return null;
  return classOf(s, s.generals[s.activeGeneral]);
}

/* Пассив класса активного генерала по ключу. */
function classPassive(s, key) {
  const cls = activeClass(s);
  if (!cls) return 0;
  const map = {
    raidLoot: classRaidLoot, marchSpeed: classMarchSpeed, expSpeed: classExpSpeed,
    artChance: classArtChance, armyAtk: classArmyAtk, losses: classLosses,
    potionPower: classPotionPower, crit: classCrit,
  };
  const fn = map[key];
  return fn ? fn(s) : 0;
}

function classRaidLoot(s) { return classPassiveRaw(s, "raidLoot"); }
function classMarchSpeed(s) { return classPassiveRaw(s, "marchSpeed"); }
function classExpSpeed(s) { return classPassiveRaw(s, "expSpeed"); }
function classArtChance(s) { return classPassiveRaw(s, "artChance"); }
function classArmyAtk(s) { return classPassiveRaw(s, "armyAtk"); }
function classLosses(s) { return classPassiveRaw(s, "losses"); }
function classPotionPower(s) { return classPassiveRaw(s, "potionPower"); }
function classCrit(s) { return classPassiveRaw(s, "crit"); }

function classPassiveRaw(s, key) {
  const cls = activeClass(s);
  if (!cls || cls.passiveKey !== key) return 0;
  return cls.passiveVal || 0;
}

/* Сила классового умения растёт с уровнем генерала. */
function classPowerMul(g) { return 1 + (((g && g.lvl) || 1) - 1) * 0.05; }

/* ================= 5. БОЕВАЯ КОЛОДА (осколки карт войск) ================= */

const CARD_MAX_LVL = 5;
const CARD_SHARD_BASE = { common: 4, rare: 7, epic: 12, legend: 20 };
const CARD_RARITY_NAME = { common: "Обычная", rare: "Редкая", epic: "Эпическая", legend: "Легендарная" };

/* Редкость карты по индексу юнита в расе (u1..u8) + нейтральные. */
function unitRarity(u) {
  if (!u) return "common";
  const m = String(u.id).match(/_u(\d+)$/);
  if (!m) return "common"; // ополчение/разведчик/обоз
  const i = parseInt(m[1], 10);
  if (i <= 3) return "common";
  if (i <= 5) return "rare";
  if (i <= 7) return "epic";
  return "legend";
}

function cardsOf(s) { s.cards = s.cards || {}; return s.cards; }
function shardsOf(s) { s.cardShards = s.cardShards || {}; return s.cardShards; }
function deckOf(s) {
  if (!Array.isArray(s.deck) || s.deck.length !== 7) s.deck = new Array(7).fill(null);
  return s.deck;
}
function cardLvl(s, uid) { return cardsOf(s)[uid] || 0; }
function cardShardNeed(uid, lvl) {
  const base = CARD_SHARD_BASE[unitRarity(typeof unitDef === "function" ? unitDef(uid) : null)] || 4;
  return base * (lvl + 1);
}

/* Выдать n случайных осколков (только юниты не максимального уровня). */
function grantCardShards(s, n) {
  const sh = shardsOf(s), cards = cardsOf(s);
  const pool = UNITS.filter(u => (cards[u.id] || 0) < CARD_MAX_LVL);
  if (!pool.length) return 0;
  let granted = 0;
  for (let i = 0; i < n; i++) {
    const u = pool[Math.floor(Math.random() * pool.length)];
    sh[u.id] = (sh[u.id] || 0) + 1;
    granted++;
  }
  return granted;
}

function cardLevelUp(s, uid) {
  const u = typeof unitDef === "function" ? unitDef(uid) : null;
  if (!u) return { ok: false, why: "Нет такой карты" };
  const sh = shardsOf(s), cards = cardsOf(s);
  const lvl = cards[uid] || 0;
  if (lvl >= CARD_MAX_LVL) return { ok: false, why: "Максимальный уровень" };
  const need = cardShardNeed(uid, lvl);
  if ((sh[uid] || 0) < need) return { ok: false, why: `Нужно ${need} осколков`, need };
  sh[uid] -= need;
  cards[uid] = lvl + 1;
  return { ok: true, lvl: lvl + 1 };
}

function deckSet(s, slot, uid) {
  const deck = deckOf(s);
  if (!Number.isInteger(slot) || slot < 0 || slot > 6) return { ok: false, why: "Слот не найден" };
  if (uid) {
    if (!unitDef || !unitDef(uid)) return { ok: false, why: "Нет такой карты" };
    if ((cardsOf(s)[uid] || 0) <= 0) return { ok: false, why: "Карта не собрана" };
    deck.forEach((x, i) => { if (x === uid && i !== slot) deck[i] = null; });
  }
  deck[slot] = uid || null;
  return { ok: true };
}

/* Множитель силы юнита в походе от карты в колоде (+2% за уровень карты). */
function deckCardMul(s, uid) {
  const deck = deckOf(s);
  if (!deck.includes(uid)) return 0;
  return 0.02 * (cardsOf(s)[uid] || 0);
}

/* ================= 6. БЕЗДНА (рогалик-экспедиция, 20 этажей) ================= */

const ABYSS_MAX_FLOOR = 20;

const ABYSS_DRAFTS = [
  { id: "d_atk", name: "Клинок ярости", icon: "⚔️", desc: "+15% атака", type: "buff" },
  { id: "d_hp", name: "Сердце голема", icon: "❤️", desc: "+25% макс. HP", type: "buff" },
  { id: "d_def", name: "Панцирь титана", icon: "🛡️", desc: "+20% защита", type: "buff" },
  { id: "d_leech", name: "Кровавая печать", icon: "🩸", desc: "Вампиризм 25%", type: "relic" },
  { id: "d_thorn", name: "Шипастая броня", icon: "🌵", desc: "30% урона врагу в ответ", type: "relic" },
  { id: "d_regen", name: "Дыхание феникса", icon: "🔥", desc: "+15% HP между этажами", type: "relic" },
  { id: "d_fury", name: "Неистовство", icon: "😡", desc: "+30% атака, −10% защита", type: "curse" },
  { id: "d_greed", name: "Проклятие жадности", icon: "💰", desc: "+60% осколков, −15% макс. HP", type: "curse" },
];

const ABYSS_META = [
  { id: "hp", name: "Стойкость", icon: "❤️", desc: "+6% макс. HP", base: 12 },
  { id: "atk", name: "Ярость", icon: "⚔️", desc: "+4% атака", base: 15 },
  { id: "def", name: "Закалка", icon: "🛡️", desc: "+4% защита", base: 15 },
  { id: "luck", name: "Удача", icon: "🍀", desc: "+5% осколков", base: 20 },
];

const ABYSS_ZONE_NAMES = ["Туннели Забвения", "Костяные мосты", "Залы Шёпота", "Ловушки Пустоты"];
const ABYSS_ZONE_ICONS = ["🕸️", "💀", "👁️", "🌀"];

function abyssOf(s) {
  if (!s.abyss) s.abyss = { best: 0, wins: 0, shards: 0, meta: { hp: 0, atk: 0, def: 0, luck: 0 } };
  s.abyss.meta = Object.assign({ hp: 0, atk: 0, def: 0, luck: 0 }, s.abyss.meta || {});
  s.abyss.shards = s.abyss.shards || 0;
  s.abyss.best = s.abyss.best || 0;
  s.abyss.wins = s.abyss.wins || 0;
  return s.abyss;
}

function abyssHeroStats(s) {
  const meta = abyssOf(s).meta;
  return {
    maxHp: Math.round(130 * (1 + 0.06 * meta.hp)),
    atk: Math.round(22 * (1 + 0.04 * meta.atk)),
    def: Math.round(12 * (1 + 0.04 * meta.def)),
  };
}

function abyssEnemy(floor) {
  const boss = floor >= ABYSS_MAX_FLOOR;
  const zone = Math.min(3, Math.floor((floor - 1) / 4));
  const hp = Math.round(80 * Math.pow(1.30, floor - 1) * (boss ? 3.2 : 1));
  const atk = Math.round(11 * Math.pow(1.22, floor - 1) * (boss ? 1.4 : 1));
  const def = Math.round(5 * Math.pow(1.18, floor - 1) * (boss ? 1.3 : 1));
  return {
    name: boss ? "Пожиратель Бездны" : ABYSS_ZONE_NAMES[zone],
    icon: boss ? "👁️" : ABYSS_ZONE_ICONS[zone],
    hp, maxHp: hp, atk, def, boss,
  };
}

function startAbyssRun(s) {
  const ab = abyssOf(s);
  if (ab.run) return { ok: false, why: "Экспедиция уже идёт" };
  const st = abyssHeroStats(s);
  ab.run = {
    floor: 1, hp: st.maxHp, maxHp: st.maxHp,
    atkMul: 1, defMul: 1, leech: 0, thorn: 0, regen: 0, shardMul: 1,
    relics: [], earned: 0, pendingDraft: null,
    enemy: abyssEnemy(1),
    log: [{ who: "sys", text: "🕳️ Вы спускаетесь в Бездну. Этаж 1 впереди." }],
  };
  return { ok: true };
}

function rollDrafts(n) {
  const pool = [...ABYSS_DRAFTS];
  const out = [];
  while (out.length < n && pool.length) {
    const i = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/* Штурм текущего этажа: авто-симуляция боя героя с врагом. */
function abyssStrike(s) {
  const ab = abyssOf(s);
  const run = ab.run;
  if (!run) return { ok: false, why: "Нет активной экспедиции" };
  if (run.pendingDraft) return { ok: false, why: "Сначала выберите дар Бездны" };
  const st = abyssHeroStats(s);
  const meta = ab.meta;
  let hp = run.hp;
  const maxHp = run.maxHp;
  const atk = Math.round(st.atk * run.atkMul);
  const def = Math.round(st.def * run.defMul);
  const e = { ...run.enemy };
  const hits = [];
  let turn = 0, dead = false;
  while (turn++ < 60) {
    const dmg = Math.max(1, Math.round(atk * (0.9 + Math.random() * 0.2) - e.def * 0.6));
    e.hp -= dmg;
    if (run.leech) hp = Math.min(maxHp, hp + Math.max(1, Math.round(dmg * run.leech)));
    if (e.hp <= 0) break;
    const edmg = Math.max(1, Math.round(e.atk * (0.85 + Math.random() * 0.3) - def * 0.6));
    hp -= edmg;
    if (run.thorn) e.hp -= Math.max(1, Math.round(edmg * run.thorn));
    if (turn % 3 === 1) hits.push(`Вы бьёте: ${dmg} · враг отвечает: ${edmg}`);
    if (hp <= 0) { dead = true; break; }
    if (e.hp <= 0) break;
  }
  run.log = (run.log || []).concat(hits.slice(-4));

  if (dead || turn >= 60) {
    // Поражение: экспедиция окончена, половина добычи сохраняется
    const cleared = run.floor - 1;
    ab.best = Math.max(ab.best, cleared);
    const kept = Math.floor(run.earned * 0.5);
    ab.shards = (ab.shards || 0) + kept;
    ab.run = null;
    return { ok: true, result: "dead", cleared, kept };
  }

  // Победа над этажом
  const F = run.floor;
  const gain = Math.ceil(F * (1 + 0.05 * meta.luck) * run.shardMul);
  run.earned += gain;
  if (typeof grantCardShards === "function") grantCardShards(s, 1);

  if (F >= ABYSS_MAX_FLOOR) {
    // Бездна пройдена
    run.earned += 100;
    const total = run.earned;
    ab.shards = (ab.shards || 0) + total;
    ab.wins++;
    ab.best = Math.max(ab.best, ABYSS_MAX_FLOOR);
    ab.run = null;
    return { ok: true, result: "victory", floor: F, earned: total };
  }

  run.hp = hp;
  if (F % 2 === 0) {
    run.pendingDraft = rollDrafts(3);
    return { ok: true, result: "draft", floor: F, gained: gain, hp };
  }
  run.floor = F + 1;
  run.hp = Math.min(maxHp, hp + Math.round(maxHp * (0.10 + run.regen)));
  run.enemy = abyssEnemy(run.floor);
  run.log.push({ who: "sys", text: `⬇️ Этаж ${run.floor}: ${run.enemy.icon} ${run.enemy.name} ждёт впереди.` });
  return { ok: true, result: "cleared", floor: run.floor, gained: gain, hp };
}

/* Выбор дара/проклятия после чётных этажей → переход на следующий этаж. */
function abyssPickDraft(s, idx) {
  const ab = abyssOf(s);
  const run = ab.run;
  if (!run || !run.pendingDraft) return { ok: false, why: "Сейчас нет выбора" };
  const d = run.pendingDraft[idx];
  if (!d) return { ok: false, why: "Выбор не найден" };
  run.pendingDraft = null;
  if (d.id === "d_atk") run.atkMul += 0.15;
  else if (d.id === "d_hp") { run.maxHp = Math.round(run.maxHp * 1.25); run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.25)); }
  else if (d.id === "d_def") run.defMul += 0.20;
  else if (d.id === "d_leech") run.leech += 0.25;
  else if (d.id === "d_thorn") run.thorn += 0.30;
  else if (d.id === "d_regen") run.regen += 0.15;
  else if (d.id === "d_fury") { run.atkMul += 0.30; run.defMul = Math.max(0.5, run.defMul - 0.10); }
  else if (d.id === "d_greed") { run.shardMul += 0.60; run.maxHp = Math.max(30, Math.round(run.maxHp * 0.85)); run.hp = Math.min(run.hp, run.maxHp); }
  run.relics.push(d.id);
  run.log.push({ who: "sys", text: `${d.icon} ${d.name}: ${d.desc}` });
  run.floor++;
  run.enemy = abyssEnemy(run.floor);
  if (run.regen) run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * run.regen));
  return { ok: true, draft: d, floor: run.floor };
}

/* Отступление: сохранить всю добычу, закрыть забег. */
function abyssRetreat(s) {
  const ab = abyssOf(s);
  const run = ab.run;
  if (!run) return { ok: false, why: "Нет активной экспедиции" };
  const cleared = run.floor - 1;
  ab.best = Math.max(ab.best, cleared);
  ab.shards = (ab.shards || 0) + run.earned;
  ab.run = null;
  return { ok: true, cleared, kept: run.earned };
}

function abyssUpgradeCost(s, id) {
  const def = ABYSS_META.find(x => x.id === id);
  if (!def) return 0;
  const lvl = abyssOf(s).meta[id] || 0;
  return Math.ceil(def.base * Math.pow(1.6, lvl));
}

function abyssBuyUpgrade(s, id) {
  const ab = abyssOf(s);
  if (ab.run) return { ok: false, why: "Нельзя улучшать во время экспедиции" };
  const def = ABYSS_META.find(x => x.id === id);
  if (!def) return { ok: false, why: "Нет такого улучшения" };
  const cost = abyssUpgradeCost(s, id);
  if ((ab.shards || 0) < cost) return { ok: false, why: `Нужно ${cost} осколков` };
  ab.shards -= cost;
  ab.meta[id] = (ab.meta[id] || 0) + 1;
  return { ok: true, lvl: ab.meta[id] };
}

/* ================= 7. МИГРАЦИЯ И ТИК ================= */

/* Достроить поля V6 в старом сохранении + назначить классы генералам. */
function ensureV6(s) {
  s.age = s.age || 1;
  shipsOf(s);
  voyagesOf(s);
  cardsOf(s);
  shardsOf(s);
  deckOf(s);
  const ab = abyssOf(s);
  for (const g of s.generals || []) {
    if (!g.cls) g.cls = HERO_CLASSES[Math.floor(Math.random() * HERO_CLASSES.length)].id;
  }
  return s;
}

/* Жизнь города: детерминированные оживления застроенного участка.
   Чистая функция (HTML-фрагмент) — тестируется headless. */
function townLifeHTML(st, dh, justBuilt) {
  if (!st) return "";
  let life = "";
  if (dh % 3 === 0) life += `<span class="plot-smoke" aria-hidden="true"><i></i><i></i><i></i></span>`;
  if (st.id === "tower") life += `<span class="plot-spark" aria-hidden="true">✨</span>`;
  if (st.id === "garden") life += `<span class="plot-flutter" aria-hidden="true">🦋</span>`;
  if (st.id === "gate") life += `<span class="plot-lantern" aria-hidden="true"></span>`;
  if (st.id === "moat") life += `<span class="plot-glimmer" aria-hidden="true"></span>`;
  if (justBuilt) life += `<span class="plot-burst" aria-hidden="true">✨🎉</span>`;
  return life;
}
