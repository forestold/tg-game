/* state.js v2 — состояние игры, генерация мира, сохранение. */

const SAVE_KEY = "tg-anime-mmortals-v2";

function rnd(seed) {
  // детерминированный псевдослучайный генератор (mulberry32)
  let t = seed + 0x6D2B79F5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function hashId(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

function genCastleMeta(o) {
  const f = factionById(o.faction);
  const h = hashId(o.id);
  const gen = f.generals[(h >> 3) % f.generals.length];
  const garrison = Math.round(40 + o.level * 25 + (h % 7) * 12);
  const defense = Math.round(o.guard * 1.4 + garrison * 3);
  return {
    ownerFaction: f.id,
    general: `${gen.name} «${gen.title}»`,
    garrison, defense,
  };
}

function genWorld() {
  const world = [];
  const FID = FACTIONS.map(f => f.id);

  // Столицы пяти фракций (недоступны для атаки)
  for (const f of FACTIONS) {
    const p = CAPITAL_POS[f.id];
    world.push({
      id: "cap_" + f.id, type: "capital", faction: f.id, name: f.capital,
      x: p.x, y: p.y, level: 10, guard: 0, loot: {}, tribute: 0,
    });
  }

  // Замки фракций (по 3 на фракцию)
  const castlePos = {
    kageri: [[110, 260], [280, 110], [300, 250]],
    eizen: [[720, 110], [880, 230], [750, 270]],
    hikaris: [[430, 250], [580, 250], [500, 410]],
    arkvel: [[130, 450], [290, 560], [120, 570]],
    noktari: [[700, 470], [870, 560], [690, 570]],
  };
  let ci = 0;
  for (const fid of FID) {
    castlePos[fid].forEach((p, i) => {
      const level = 2 + i;
      world.push({
        id: "cas_" + fid + "_" + i, type: "castle", faction: fid,
        name: CASTLE_NAMES[ci++ % CASTLE_NAMES.length],
        x: p[0], y: p[1], level,
        guard: 80 + level * 60,
        loot: { wood: 150 + level * 80, stone: 150 + level * 80, iron: 80 + level * 50, food: 150 + level * 80, gold: 10 + level * 5 },
        tribute: 4 + level,
        ...genCastleMeta({ id: "cas_" + fid + "_" + i, faction: fid, level, guard: 80 + level * 60 }),
      });
    });
  }

  // Пограничные крепости (спорные зоны между фракциями)
  const fortPos = [[340, 240], [660, 240], [340, 450], [660, 450], [200, 330]];
  fortPos.forEach((p, i) => {
    const level = 4 + (i % 3);
    const id = "for_" + i;
    world.push({
      id, type: "fortress", faction: null, name: "Крепость «" + CASTLE_NAMES[(i + 5) % CASTLE_NAMES.length] + "»",
      x: p[0], y: p[1], level,
      guard: 300 + level * 90,
      loot: { wood: 400 + level * 100, stone: 400 + level * 100, iron: 250 + level * 70, food: 400 + level * 100, gold: 30 + level * 8 },
      tribute: 12 + level * 2,
      owner: "Нейтральный гарнизон", general: "—",
      garrison: Math.round(150 + level * 40), defense: Math.round((300 + level * 90) * 1.5),
    });
  });

  // Военные цитадели (ценные трофеи)
  const citPos = [[500, 230], [430, 480], [760, 330]];
  citPos.forEach((p, i) => {
    const level = 6 + i;
    world.push({
      id: "cit_" + i, type: "citadel", faction: null, name: "Цитадель " + ["Первой Зари", "Тихого Предела", "Эхо"][i],
      x: p[0], y: p[1], level,
      guard: 600 + level * 120,
      loot: { wood: 700 + level * 120, stone: 700 + level * 120, iron: 450 + level * 90, food: 700 + level * 120, gold: 60 + level * 10 },
      tribute: 25 + level * 3,
      owner: "Орден Хранителей", general: "—",
      garrison: Math.round(300 + level * 60), defense: Math.round((600 + level * 120) * 1.6),
    });
  });

  // Ресурсные территории (бонус к добыче при захвате)
  const resPos = [
    { res: "wood", p: [250, 310], name: "Лесной край" },
    { res: "stone", p: [610, 170], name: "Гранитные поля" },
    { res: "iron", p: [290, 520], name: "Рудные копи" },
    { res: "food", p: [760, 460], name: "Пшеничные равнины" },
  ];
  resPos.forEach((r, i) => {
    const level = 3 + i;
    world.push({
      id: "res_" + i, type: "resource", res: r.res, faction: null, name: r.name,
      x: r.p[0], y: r.p[1], level,
      guard: 200 + level * 70,
      loot: { [r.res]: 300 + level * 100, gold: 20 + level * 5 },
      tribute: 0,
    });
  });

  // Оазисы (бонус ко всей добыче)
  OASES.forEach(o => {
    world.push({
      id: o.id, type: "oasis", res: o.res, bonus: o.bonus, faction: null, name: o.name, icon: o.icon,
      x: o.x, y: o.y, level: 3, guard: o.guard, loot: { gold: 25 }, tribute: 0,
    });
  });

  // Руины (разовый грабёж + шанс артефакта)
  const ruinPos = [[170, 290], [830, 280], [250, 470], [760, 600]];
  ruinPos.forEach((p, i) => {
    const level = 3 + (i % 4);
    world.push({
      id: "ruin_" + i, type: "ruin", faction: null, name: "Руины " + ["Древних Печатей", "Павших Императоров", "Первого Рассвета", "Заброшенных Гильдий"][i],
      x: p[0], y: p[1], level, guard: 150 + level * 80, loot: {}, tribute: 0,
    });
  });

  // Логова чудовищ: PvE-цели в нейтральной пустоши (сильный стражник, ценная добыча, шанс артефакта)
  const lairSpots = [
    { m: "wolf",   x: 238, y: 388 },
    { m: "spider", x: 486, y: 126 },
    { m: "golem",  x: 560, y: 560 },
    { m: "drake",  x: 945, y: 300 },
    { m: "wraith", x: 64,  y: 352 },
    { m: "kraken", x: 500, y: 622 },
  ];
  for (const spot of lairSpots) {
    const mon = monsterDef(spot.m);
    if (!mon) continue;
    world.push({
      id: "lair_" + spot.m, type: "lair", monster: spot.m, icon: mon.icon, faction: null,
      name: "Логово: " + mon.name, x: spot.x, y: spot.y, level: mon.tier,
      guard: mon.guard, loot: { ...mon.loot }, tribute: 0, color: mon.color,
    });
  }

  // Дикие земли: локации для странствий генералов (подземелья, пещеры, святилища...)
  for (const l of WORLD_LOCS) {
    world.push({
      id: l.id, type: l.type, name: l.name, icon: l.icon,
      x: l.x, y: l.y, tier: l.tier, kind: l.kind, faction: null,
    });
  }

  return world;
}

function newState(nickname, factionId) {
  return {
    version: VERSION,
    nickname: nickname || "Владыка",
    faction: factionId,
    res: { wood: 1000, stone: 1000, iron: 500, food: 1000, gold: 250 },
    buildings: { castle: 1, farm: 1, lumber: 1, quarters: 1 },
    build: null,
    train: null,
    army: {},
    trainedTotal: {},
    upgrades: { atk: 0, def: 0 },
    artifacts: {},
  spells: {},
  album: {},
    sound: true,              // v6.4: звук вкл/выкл (процедурный WebAudio)
    haptics: true,            // v6.5: вибро-отклик вкл/выкл
    generals: [],
    activeGeneral: null,
    expeditions: [],
    captured: [],
    chronicle: [],          // летопись великих дел (визуалы v6.3)
    hunted: {},           // логова: { lairId: timestamp последней охоты }
    monsterKills: 0,      // total monster kills
    marches: [],        // армии в походе на карту
    scouted: [],        // разведанные объекты
    garrison: {},       // подкрепления на захваченных объектах: { objId: {uid: n} }
    world: genWorld(),
    quests: {},
    research: [],
    researchDone: [],
    energy: ENERGY_MAX,
    lastEnergy: Date.now(),
    buff: null,
    abilitiesUsed: 0,
    // подземелья генералов
    potions: { hp: 0, mp: 0 },
    equipBag: [],
    dungeon: null,
    dungeonMap: null,         // пространственная карта (Heroes-стиль): активное исследование
    worldMap: null,           // полноценная карта мира: активное исследование
    adventure: null,          // постоянная карта приключений (Heroes-стиль): город/шахта/бой (монстры, локации, выход)
    dungeonStats: { runs: 0, wins: 0 },
    depthRecord: 0,             // рекорд глубины подземелий (этаж)
    weather: null,              // текущая погода (id из WEATHER)
    weatherUntil: 0,            // до какого времени
    worldEvent: null,           // активное мировое событие {id, until}
    lastEventRoll: 0,           // анти-спам броска событий
    raidAttempts: { day: "", used: 0 },  // дневные лимиты рейдов
    raided: {},                 // { lordId: timestamp последнего набега }
    raidWins: 0,                // побед в рейдах
    ach: {},                    // достижения: { id: timestamp }
    streak: { count: 0, lastDay: "" },   // серия входов
    // питомцы
    pets: {},                   // { petId: количество }
    activePet: null,            // id активного питомца
    // сюжетная кампания
    campaign: { done: [] },     // пройденные миссии: ["cmp01", ...]
    // гильдия
    guild: null,                // { id, xp, level, bossHp, bossDay, bossHits }
    // самоцветы
    gems: {},                   // { gemId: количество }
    sockets: {},                // { "genIdx:slot": { gemId, lvl } } — вставки в экипировку
    // ежедневные/еженедельные задания
    counters: { day: "", daily: {}, week: "", weekly: {} },  // счётчики метрик
    dqDone: { day: "" },        // выполненные дневные задания
    wqDone: { week: "" },       // выполненные недельные задания
    chestDay: "",               // когда открыт дневной сундук
    chestWeek: "",              // когда открыт недельный сундук
    // сезоны
    season: { num: -1, claimed: false },  // текущий сезон и флаг награды
    seasonTitles: [],          // полученные сезонные титулы
    seasonTitle: null,         // текущий (последний) сезонный титул
    campaignFight: null,       // активный бой кампании {mi, gi, ghp, ...}
    // великий мир: странствия генералов по диким землям
    journey: null,            // { generalId, toId, fromX, fromY, toX, toY, start, end }
    discovered: [],           // исследованные дикие земли (id локаций)
    cleared: {},              // посещённые локации: { locId: timestamp }
    heroPos: null,            // позиция героя на мир-карте {x,y} (движение за энергию)
    heroAt: null,             // id локации, где сейчас находится герой
    buffs: { expedition: null }, // благословение святилища: { atkPct, defPct, until }
    lastTick: Date.now(),
    created: Date.now(),
  };
}

function save(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* quota */ }
}

/* v6.5: экспорт/импорт — защита от потери прогресса (очистка кэша WebView) */
function exportSave(s) {
  try { return JSON.stringify(s || S); } catch (e) { return null; }
}
function importSave(raw) {
  try {
    const s = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!s || typeof s !== "object") return { ok: false, why: "Пустой сейв" };
    if (s.version !== VERSION) return { ok: false, why: "Сейв другой версии игры" };
    if (!s.nickname || !s.faction) return { ok: false, why: "Сейв повреждён" };
    return { ok: true, s };
  } catch (e) { return { ok: false, why: "Некорректный JSON" }; }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.version !== VERSION) return null; // миграция со старой версии — новая игра
    /* v6.5: экспорт/импорт сейва */
    s.haptics = s.haptics !== false;
    // достраиваем поля, которых может не быть
    s.research = s.research || [];
    s.researchDone = s.researchDone || [];
    s.captured = s.captured || [];
    s.hunted = s.hunted || {};
    s.monsterKills = s.monsterKills || 0;
    s.quests = s.quests || {};
    s.artifacts = s.artifacts || {};
  s.spells = s.spells || {};
  s.album = s.album || {};
  for (const aid of Object.keys(s.artifacts || {})) s.album[aid] = true;
    s.expeditions = s.expeditions || [];
    s.marches = s.marches || [];
    s.scouted = s.scouted || [];
    s.garrison = s.garrison || {};
    s.generals = s.generals || [];
    s.trainedTotal = s.trainedTotal || {};
    // генералы: достраиваем экипировку и историю для старых сохранений
    for (const g of s.generals || []) {
      g.equip = g.equip || {};
      g.history = g.history || [{ text: "Вступил в строй", ts: Date.now() }];
      // v14: стили дыхания — старые генералы получают случайный стиль
      if (!g.style && typeof BREATHING_STYLES !== "undefined" && BREATHING_STYLES.length) {
        g.style = BREATHING_STYLES[Math.floor(Math.random() * BREATHING_STYLES.length)].id;
      }
    }
    // V6: эпоха, классы героев, флот, колода, Бездна
    if (typeof ensureV6 === "function") ensureV6(s);
    s.world = (s.world && s.world.length) ? s.world : genWorld();
    s.energy = s.energy == null ? ENERGY_MAX : s.energy;
    s.abilitiesUsed = s.abilitiesUsed || 0;
    // подземелья генералов
    s.potions = s.potions || { hp: 0, mp: 0 };
    s.equipBag = s.equipBag || [];
    s.dungeon = s.dungeon || null;
    s.dungeonMap = s.dungeonMap || null;
    s.worldMap = s.worldMap || null;
    s.adventure = s.adventure || null;
    s.dungeonStats = s.dungeonStats || { runs: 0, wins: 0 };
    // великий мир: странствия генералов
    s.journey = s.journey || null;
    s.discovered = s.discovered || [];
    s.cleared = s.cleared || {};
    s.buffs = s.buffs || {};
    s.buffs.expedition = s.buffs.expedition || null;
    // миграция старых сохранений: дописываем дикие земли на карту
    if (Array.isArray(s.world) && typeof WORLD_LOCS !== "undefined") {
      const have = new Set(s.world.map(o => o.id));
      for (const l of WORLD_LOCS) {
        if (!have.has(l.id)) {
          s.world.push({ id: l.id, type: l.type, name: l.name, icon: l.icon, x: l.x, y: l.y, tier: l.tier, kind: l.kind, faction: null });
        }
      }
    }
    return s;
  } catch (e) {
    return null;
  }
}

function wipe() {
  localStorage.removeItem(SAVE_KEY);
}

/* Оффлайн-прогресс: производство за прошлые часы + энергия + таймеры. */
function offlineProgress(s) {
  const now = Date.now();
  const hours = Math.max(0, (now - (s.lastTick || now)) / 3600000);
  applyProduction(s, Math.min(hours, 24)); // максимум 24 часа оффлайн-производства
  energyTick(s, now);
  if (typeof advTick === "function") advTick(s); // недельный цикл карты приключений
  const done = completeTimers(s, now);
  s.lastTick = now;
  return { hours, done };
}