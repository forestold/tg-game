/* =========================================================
   DATA v2 — «Аниме-фэнтези MMO»: пять фракций и рас.
   Единая конфигурация проекта: расы, здания, войска,
   генералы, способности, технологии, мир.
   Оригинальный контент — не копия чужих вселенных.
   ========================================================= */

const VERSION = 2;
const GAME_TITLE = "Королевства";

const RES = ["wood", "stone", "iron", "food"];
const RES_ICON = { wood: "🪵", stone: "🪨", iron: "⛏️", food: "🍖", gold: "💰" };

/* v6.5: человеческие имена EFFECT-ключей (гильдии, питомцы, достижения, постройки).
   Без этой карты рендер гильдии падал с ReferenceError: EFFECT_NAME is not defined. */
const EFFECT_NAME = {
  atk: "Атака", def: "Защита", gold: "Золото", wood: "Дерево", stone: "Камень",
  iron: "Железо", food: "Еда", prod: "Добыча", loot: "Добыча", losses: "Потери",
  buildSpeed: "Скорость стройки", trainSpeed: "Скорость найма", research: "Исследования",
  skillPower: "Сила навыков", energyRegen: "Восстановление энергии", genXp: "Опыт генералов",
  luck: "Удача", popCap: "Вместимость", hp: "Здоровье", mp: "Мана", speed: "Скорость", xp: "Опыт",
  morale: "Боевой дух",
};

/* v6.5: рендер наград квестов/сундуков с вложенным res: {gold: 2000, res: {food: 1500}}.
   Прямой Object.entries печатал «[object Object]». */
function rewardHTML(reward) {
  const parts = [];
  for (const [r, v] of Object.entries(reward || {})) {
    if (r === "res" && v && typeof v === "object") {
      for (const [rr, vv] of Object.entries(v)) parts.push(`${RES_ICON[rr] || ""}${vv}`);
    } else {
      parts.push(`${RES_ICON[r] || ""}${v}`);
    }
  }
  return parts.join(" ");
}
const RES_NAME = { wood: "Дерево", stone: "Камень", iron: "Железо", food: "Продовольствие", gold: "Золото" };

/* ================= ФРАКЦИИ И РАСЫ ================= */

const FACTIONS = [
  {
    id: "kageri",
    name: "Кагэри",
    race: "Кагэрины",
    title: "Союз теневых кланов",
    energyName: "Чакра",
    energyIcon: "🌀",
    color: "#a78bfa",
    color2: "#5b21b6",
    capital: "Крепость Пяти Печатей",
    lore: "Кагэрины — народ теневых кланов, скрывающий силу за печатями и молчанием. Их воины движутся бесшумно, как туман над рисовыми полями, а чакра течёт по их жилам руслами горных рек. Они не воюют первыми — но помнят каждую обиду.",
    bonus: { atk: 0.25, loot: 0.20, def: -0.10 },
    bonusText: "+25% атака в засадах и набегах, +20% добыча, −10% защита",
    penaltyText: "Слабая оборона: теневые кланы живут атакой, а не стеной.",
    uniqueBuildings: [
      { id: "hall_seals", name: "Зал клановых печатей", icon: "🔯", max: 10, cost: { stone: 400, iron: 200, gold: 30 }, effect: { genXp: 0.08 }, desc: "+8% опыта генералов за уровень" },
      { id: "covert_ops", name: "Центр скрытых операций", icon: "🕶️", max: 10, cost: { wood: 350, stone: 350, gold: 25 }, effect: { loot: 0.08 }, desc: "+8% добычи с набегов за уровень" },
      { id: "elemental_shrine", name: "Святилище стихий", icon: "🌊", max: 10, cost: { stone: 300, iron: 300, gold: 30 }, effect: { atk: 0.06 }, desc: "+6% атака за уровень" },
      { id: "shadow_blades", name: "Двор теневых клинков", icon: "🗡️", max: 5, cost: { wood: 400, iron: 350, gold: 40 }, effect: { atk: 0.05 }, desc: "Открывает элиту теней. +5% атака за уровень" },
      { id: "spatial_tower", name: "Башня пространственных меток", icon: "🗼", max: 5, cost: { stone: 450, iron: 250, gold: 45 }, effect: { loot: 0.04, def: 0.04 }, desc: "+4% добыча, +4% защита за уровень" },
    ],
    units: [
      ["Клановый боец", "inf", 12, 10, 5, 1, { food: 60, wood: 40 }, 60, { barracks: 1 }],
      ["Теневой разведчик", "scout", 6, 6, 12, 1, { food: 40 }, 30, { barracks: 1 }],
      ["Метатель печатей", "arch", 18, 8, 5, 1, { food: 80, wood: 50, iron: 20 }, 90, { barracks: 2 }],
      ["Стихийный боец", "mag", 24, 14, 5, 2, { food: 100, wood: 60, iron: 60 }, 150, { elemental_shrine: 1 }],
      ["Клинок ночи", "elite", 34, 16, 8, 2, { food: 150, iron: 100, gold: 10 }, 200, { shadow_blades: 1 }],
      ["Призыватель зверя", "beast", 28, 20, 4, 3, { food: 180, wood: 100, iron: 80 }, 240, { elemental_shrine: 2 }],
      ["Мастер барьеров", "mag", 20, 30, 4, 2, { food: 120, wood: 80, iron: 100 }, 220, { hall_seals: 2 }],
      ["Теневой командир", "elite", 50, 35, 6, 4, { food: 300, wood: 200, iron: 250, gold: 30 }, 400, { barracks: 4 }],
    ],
    generals: [
      { name: "Райдзен Куро", title: "Громовой наследник", rarity: "epic", params: { atk: 6, def: 3, cmdAtk: 5, cmdDef: 2, medicine: 1, career: 3, war: 5 } },
      { name: "Мэйра Сэн", title: "Хозяйка теней", rarity: "rare", params: { atk: 4, def: 3, cmdAtk: 3, cmdDef: 3, medicine: 2, career: 4, war: 3 } },
      { name: "Дзэн Кагэ", title: "Старейшина печатей", rarity: "rare", params: { atk: 2, def: 5, cmdAtk: 2, cmdDef: 4, medicine: 3, career: 5, war: 2 } },
    ],
    abilities: [
      { id: "thunder_command", name: "Громовой приказ", icon: "⚡", energy: 30, duration: 600, effect: { atk: 0.30 }, desc: "+30% атака на 10 минут" },
      { id: "false_trail", name: "Ложный след", icon: "🌫️", energy: 25, duration: 600, effect: { loot: 0.35 }, desc: "+35% добыча на 10 минут" },
      { id: "clan_barrier", name: "Клановый барьер", icon: "🛡️", energy: 35, duration: 600, effect: { def: 0.30 }, desc: "+30% защита на 10 минут" },
    ],
    techs: [
      { id: "seal_of_speed", name: "Печать скорости", icon: "💨", cost: { food: 500, gold: 40 }, time: 300, effect: { atk: 0.06 }, req: { academy: 1 }, desc: "+6% атака" },
      { id: "shadow_step", name: "Скитание теней", icon: "👣", cost: { wood: 500, gold: 40 }, time: 300, effect: { loot: 0.10 }, req: { covert_ops: 1 }, desc: "+10% добыча" },
    ],
  },
  {
    id: "eizen",
    name: "Эйдзэн",
    race: "Эйдзэри",
    title: "Империя духовного клинка",
    energyName: "Духовная сила",
    energyIcon: "🔥",
    color: "#f87171",
    color2: "#991b1b",
    capital: "Тронный город Сэйхо",
    lore: "Эйдзэри куют свою силу в пламени духовных клинков: каждый клинок их мастеров пропитан волей предков. Они не терпят отступлений — их империя держится на стальных стройках и обетах, данных предкам.",
    bonus: { atk: 0.15, trainSpeed: 0.20, prod: -0.10 },
    bonusText: "+15% атака, +20% скорость тренировки, −10% добыча ресурсов",
    penaltyText: "Мало ресурсов: клинки важнее зерна.",
    uniqueBuildings: [
      { id: "spirit_temple", name: "Храм духовного оружия", icon: "⛩️", max: 10, cost: { stone: 400, iron: 300, gold: 30 }, effect: { atk: 0.06 }, desc: "+6% атака за уровень" },
      { id: "pressure_tower", name: "Башня духовного давления", icon: "🌋", max: 10, cost: { stone: 450, iron: 200, gold: 30 }, effect: { def: 0.06 }, desc: "+6% защита за уровень" },
      { id: "release_hall", name: "Зал высвобождения", icon: "💥", max: 5, cost: { wood: 400, stone: 400, iron: 200, gold: 45 }, effect: { atk: 0.08 }, desc: "Открывает высвобождённых воинов. +8% атака за уровень" },
      { id: "memory_necropolis", name: "Некрополь памяти", icon: "🕯️", max: 10, cost: { stone: 350, iron: 250, gold: 25 }, effect: { losses: -0.05 }, desc: "−5% потерь в боях за уровень" },
      { id: "elder_court", name: "Двор старших клинков", icon: "🏯", max: 5, cost: { wood: 350, stone: 450, iron: 300, gold: 50 }, effect: { atk: 0.05, def: 0.05 }, desc: "+5% атака и защита за уровень" },
    ],
    units: [
      ["Духовный пехотинец", "inf", 14, 12, 4, 1, { food: 60, wood: 50 }, 60, { barracks: 1 }],
      ["Клинок стража", "inf", 18, 18, 4, 1, { food: 80, wood: 60, iron: 30 }, 90, { barracks: 2 }],
      ["Лучник душ", "arch", 20, 10, 5, 1, { food: 70, wood: 80 }, 90, { archery: 1 }],
      ["Духовный дуэлянт", "elite", 30, 18, 6, 2, { food: 140, iron: 90 }, 180, { barracks: 3 }],
      ["Освобождённый воин", "inf", 26, 24, 4, 2, { food: 160, wood: 100, iron: 70 }, 200, { release_hall: 1 }],
      ["Призрачный всадник", "cav", 32, 20, 9, 3, { food: 180, wood: 80, iron: 120 }, 240, { stable: 2 }],
      ["Хранитель печати", "elite", 28, 34, 4, 3, { food: 200, wood: 150, iron: 150 }, 280, { pressure_tower: 1 }],
      ["Аватар клинка", "elite", 55, 40, 5, 4, { food: 350, wood: 250, iron: 300, gold: 40 }, 420, { elder_court: 1 }],
    ],
    generals: [
      { name: "Сэйран Арк", title: "Владыка клинка", rarity: "epic", params: { atk: 7, def: 3, cmdAtk: 6, cmdDef: 2, medicine: 1, career: 3, war: 6 } },
      { name: "Акира Нэцу", title: "Пылающая душа", rarity: "epic", params: { atk: 6, def: 4, cmdAtk: 5, cmdDef: 3, medicine: 2, career: 2, war: 5 } },
      { name: "Рэйдэн Сё", title: "Первый хранитель", rarity: "rare", params: { atk: 3, def: 6, cmdAtk: 2, cmdDef: 5, medicine: 4, career: 4, war: 3 } },
    ],
    abilities: [
      { id: "release", name: "Высвобождение", icon: "💥", energy: 35, duration: 600, effect: { atk: 0.35 }, desc: "+35% атака на 10 минут" },
      { id: "spirit_press", name: "Духовный натиск", icon: "🌪️", energy: 30, duration: 600, effect: { atk: 0.20, def: 0.15 }, desc: "+20% атака, +15% защита на 10 минут" },
      { id: "firm_stance", name: "Непоколебимый строй", icon: "🛡️", energy: 30, duration: 600, effect: { def: 0.35 }, desc: "+35% защита на 10 минут" },
    ],
    techs: [
      { id: "blade_release", name: "Высвобождение клинка", icon: "⚔️", cost: { iron: 500, gold: 40 }, time: 300, effect: { atk: 0.08 }, req: { spirit_temple: 1 }, desc: "+8% атака" },
      { id: "spirit_body", name: "Тело духа", icon: "👻", cost: { stone: 500, gold: 40 }, time: 300, effect: { def: 0.06 }, req: { pressure_tower: 1 }, desc: "+6% защита" },
    ],
  },
  {
    id: "arkvel",
    name: "Арквель",
    race: "Арквели",
    title: "Великие гильдии охотников",
    energyName: "Аура",
    energyIcon: "🍃",
    color: "#4ade80",
    color2: "#166534",
    capital: "Великий бастион Вельд",
    lore: "Арквели — народ гильдий: каждый второй носит след зверя на плече, каждый третий — карту трофейных земель. Они торгуют трофеями, охотятся на чудовищ и живут аурой дикой земли, которая откликается на их зов.",
    bonus: { prod: 0.20, loot: 0.15, def: -0.10 },
    bonusText: "+20% добыча ресурсов, +15% добыча с набегов и экспедиций, −10% защита",
    penaltyText: "Охотники не сидят за стенами: оборона слабее.",
    uniqueBuildings: [
      { id: "trial_guild", name: "Гильдия испытаний", icon: "🏹", max: 10, cost: { wood: 400, stone: 300, gold: 25 }, effect: { atk: 0.05, def: 0.03 }, desc: "+5% атака, +3% защита за уровень" },
      { id: "beast_lab", name: "Лаборатория существ", icon: "🧪", max: 5, cost: { wood: 350, stone: 350, iron: 200, gold: 40 }, effect: { atk: 0.06 }, desc: "Открывает звериные отряды. +6% атака за уровень" },
      { id: "aura_hall", name: "Зал ауры", icon: "🌿", max: 10, cost: { wood: 300, stone: 300, gold: 25 }, effect: { prod: 0.06 }, desc: "+6% добыча ресурсов за уровень" },
      { id: "hunting_armory", name: "Охотничий арсенал", icon: "🎯", max: 10, cost: { wood: 350, iron: 300, gold: 30 }, effect: { atk: 0.06 }, desc: "+6% атака за уровень" },
      { id: "beast_nursery", name: "Звериный питомник", icon: "🐾", max: 5, cost: { wood: 400, stone: 250, food: 300, gold: 35 }, effect: { def: 0.04, popCap: 0.05 }, desc: "+4% защита, +5% лимит населения за уровень" },
    ],
    units: [
      ["Ученик охотника", "inf", 11, 9, 6, 1, { food: 55, wood: 35 }, 55, { barracks: 1 }],
      ["Следопыт", "scout", 8, 7, 11, 1, { food: 45, wood: 20 }, 35, { barracks: 1 }],
      ["Лучник гильдии", "arch", 19, 9, 6, 1, { food: 75, wood: 70 }, 85, { archery: 1 }],
      ["Мастер ауры", "mag", 22, 16, 5, 2, { food: 110, wood: 70, iron: 50 }, 140, { aura_hall: 1 }],
      ["Зверолов", "beast", 26, 18, 6, 2, { food: 150, wood: 120, iron: 40 }, 190, { beast_nursery: 1 }],
      ["Охотник-ветеран", "inf", 30, 22, 5, 2, { food: 170, wood: 100, iron: 90 }, 210, { trial_guild: 1 }],
      ["Укротитель", "beast", 34, 26, 5, 3, { food: 220, wood: 160, iron: 100 }, 260, { beast_lab: 1 }],
      ["Великий охотник", "elite", 48, 32, 7, 4, { food: 320, wood: 240, iron: 220, gold: 30 }, 400, { trial_guild: 2 }],
    ],
    generals: [
      { name: "Кайр Вельд", title: "Великий охотник", rarity: "epic", params: { atk: 5, def: 4, cmdAtk: 4, cmdDef: 4, medicine: 2, career: 5, war: 4 } },
      { name: "Сельва Найт", title: "Следопыт гильдий", rarity: "rare", params: { atk: 3, def: 3, cmdAtk: 3, cmdDef: 3, medicine: 3, career: 6, war: 2 } },
      { name: "Драл Мугаш", title: "Укротитель чудовищ", rarity: "rare", params: { atk: 5, def: 5, cmdAtk: 3, cmdDef: 3, medicine: 4, career: 2, war: 4 } },
    ],
    abilities: [
      { id: "hunter_gaze", name: "Взгляд следопыта", icon: "👁️", energy: 25, duration: 600, effect: { loot: 0.30 }, desc: "+30% добыча на 10 минут" },
      { id: "hunt_aura", name: "Аура охоты", icon: "🍃", energy: 30, duration: 600, effect: { atk: 0.25 }, desc: "+25% атака на 10 минут" },
      { id: "beast_call", name: "Зов зверей", icon: "🐺", energy: 30, duration: 600, effect: { atk: 0.10, def: 0.20 }, desc: "+10% атака, +20% защита на 10 минут" },
    ],
    techs: [
      { id: "guild_bounty", name: "Добыча гильдий", icon: "🏆", cost: { food: 500, gold: 40 }, time: 300, effect: { prod: 0.08 }, req: { aura_hall: 1 }, desc: "+8% добыча ресурсов" },
      { id: "beast_mastery", name: "Звериное мастерство", icon: "🐾", cost: { wood: 500, gold: 40 }, time: 300, effect: { atk: 0.05, def: 0.05 }, req: { beast_lab: 1 }, desc: "+5% атака и защита" },
    ],
  },
  {
    id: "noktari",
    name: "Ноктари",
    race: "Ноктари",
    title: "Владыки эфирных искусств",
    energyName: "Эфир",
    energyIcon: "💎",
    color: "#38bdf8",
    color2: "#075985",
    capital: "Цитадель Нуар",
    lore: "Ноктари черпают силу из эфира — ткани, что шьёт звёздная пыль между мирами. Их города парят над кристальными скалами, а барьеры Ноктари держат удары армий. Они молчаливы, потому что говорят на языке пространственных линий.",
    bonus: { def: 0.20, research: 0.25, atk: -0.10 },
    bonusText: "+20% защита, +25% скорость исследований, −10% атака",
    penaltyText: "Маги эфира редки в ближнем бою: атака слабее.",
    uniqueBuildings: [
      { id: "crystal_spire", name: "Кристальный шпиль", icon: "🔮", max: 10, cost: { stone: 400, iron: 300, gold: 30 }, effect: { def: 0.08 }, desc: "+8% защита за уровень" },
      { id: "aether_workshop", name: "Мастерская эфира", icon: "⚗️", max: 10, cost: { stone: 350, iron: 350, gold: 30 }, effect: { research: 0.08, prod: 0.03 }, desc: "+8% исследования, +3% добыча за уровень" },
      { id: "mirror_hall", name: "Зал зеркал", icon: "🪞", max: 5, cost: { stone: 400, iron: 300, gold: 45 }, effect: { def: 0.05, atk: 0.05 }, desc: "+5% защита и атака за уровень" },
      { id: "echo_observatory", name: "Обсерватория эха", icon: "🔭", max: 5, cost: { stone: 350, wood: 300, gold: 40 }, effect: { loot: 0.10 }, desc: "+10% добыча за уровень" },
      { id: "rift_gate", name: "Врата разлома", icon: "🌀", max: 5, cost: { stone: 500, iron: 400, gold: 55 }, effect: { def: 0.06 }, desc: "Открывает архонтов нуара. +6% защита за уровень" },
    ],
    units: [
      ["Ученик эфира", "mag", 10, 12, 4, 1, { food: 55, wood: 45 }, 60, { barracks: 1 }],
      ["Ткач барьеров", "mag", 12, 20, 4, 1, { food: 75, wood: 60, iron: 30 }, 90, { crystal_spire: 1 }],
      ["Кристальный страж", "inf", 16, 24, 3, 2, { food: 90, wood: 80, iron: 60 }, 130, { crystal_spire: 2 }],
      ["Искатель разломов", "scout", 14, 10, 10, 1, { food: 60, wood: 30 }, 50, { echo_observatory: 1 }],
      ["Звездочёт", "mag", 26, 18, 4, 2, { food: 130, wood: 90, iron: 70 }, 170, { echo_observatory: 2 }],
      ["Хранитель врат", "elite", 24, 36, 3, 3, { food: 190, wood: 140, iron: 130 }, 250, { rift_gate: 1 }],
      ["Магистр эфира", "mag", 36, 28, 4, 3, { food: 240, wood: 180, iron: 160, gold: 15 }, 300, { aether_workshop: 1 }],
      ["Архонт Нуара", "elite", 46, 48, 4, 4, { food: 340, wood: 260, iron: 280, gold: 40 }, 430, { mirror_hall: 2 }],
    ],
    generals: [
      { name: "Вестра Нуар", title: "Хранительница врат", rarity: "epic", params: { atk: 3, def: 7, cmdAtk: 2, cmdDef: 6, medicine: 3, career: 4, war: 3 } },
      { name: "Орин Твай", title: "Звездочёт", rarity: "rare", params: { atk: 4, def: 4, cmdAtk: 3, cmdDef: 4, medicine: 2, career: 6, war: 2 } },
      { name: "Магистер Вейл", title: "Архонт эфира", rarity: "epic", params: { atk: 5, def: 6, cmdAtk: 4, cmdDef: 5, medicine: 2, career: 3, war: 4 } },
    ],
    abilities: [
      { id: "aether_barrier", name: "Эфирный барьер", icon: "💠", energy: 35, duration: 600, effect: { def: 0.40 }, desc: "+40% защита на 10 минут" },
      { id: "space_warp", name: "Искажение пространства", icon: "🌀", energy: 30, duration: 600, effect: { loot: 0.30, def: 0.10 }, desc: "+30% добыча, +10% защита на 10 минут" },
      { id: "crystal_guard", name: "Кристальная гарда", icon: "🛡️", energy: 30, duration: 600, effect: { atk: 0.10, def: 0.25 }, desc: "+10% атака, +25% защита на 10 минут" },
    ],
    techs: [
      { id: "aether_focus", name: "Фокус эфира", icon: "💎", cost: { iron: 500, gold: 40 }, time: 300, effect: { research: 0.10, prod: 0.04 }, req: { aether_workshop: 1 }, desc: "+10% исследования, +4% добыча" },
      { id: "rift_wisdom", name: "Мудрость разлома", icon: "🌌", cost: { stone: 500, gold: 40 }, time: 300, effect: { def: 0.08 }, req: { crystal_spire: 1 }, desc: "+8% защита" },
    ],
  },
  {
    id: "hikaris",
    name: "Хикарис",
    race: "Хикариты",
    title: "Орден Вечного Рассвета",
    energyName: "Жизненное дыхание",
    energyIcon: "☀️",
    color: "#fbbf24",
    color2: "#92400e",
    capital: "Золотая крепость Акира",
    lore: "Хикариты — народ рассвета: они живут в утренние часы, когда солнце касается горизонта, и черпают силу из дыхания жизни. Их стойки несокрушимы, а контрудары точны, как удар по струне самисена.",
    bonus: { def: 0.15, prod: 0.10, popCap: 0.10, atk: -0.10 },
    bonusText: "+15% защита, +10% добыча, +10% лимит населения, −10% атака",
    penaltyText: "Монахи не гонятся за силой: атака слабее.",
    uniqueBuildings: [
      { id: "dawn_temple", name: "Храм рассвета", icon: "🌅", max: 10, cost: { stone: 400, wood: 300, gold: 30 }, effect: { atk: 0.06, def: 0.04 }, desc: "+6% атака, +4% защита за уровень" },
      { id: "eternal_flame", name: "Зал вечного пламени", icon: "🕯️", max: 10, cost: { stone: 350, iron: 250, gold: 25 }, effect: { losses: -0.05 }, desc: "−5% потерь в боях за уровень" },
      { id: "stance_monastery", name: "Монастырь стоек", icon: "🧘", max: 10, cost: { stone: 400, wood: 350, gold: 30 }, effect: { def: 0.08 }, desc: "+8% защита за уровень" },
      { id: "sword_shrine", name: "Святилище клинка", icon: "⛩️", max: 5, cost: { wood: 400, iron: 350, gold: 45 }, effect: { atk: 0.07 }, desc: "Открывает клинки зари. +7% атака за уровень" },
      { id: "first_light_tower", name: "Башня первого света", icon: "🌞", max: 5, cost: { stone: 450, iron: 250, gold: 50 }, effect: { def: 0.05, prod: 0.05 }, desc: "+5% защита, +5% добыча за уровень" },
    ],
    units: [
      ["Боевой монах", "inf", 13, 13, 4, 1, { food: 60, wood: 40 }, 60, { barracks: 1 }],
      ["Мастер стойки", "inf", 15, 19, 4, 1, { food: 80, wood: 50, iron: 30 }, 90, { stance_monastery: 1 }],
      ["Клинок рассвета", "elite", 22, 16, 6, 2, { food: 120, iron: 80 }, 150, { sword_shrine: 1 }],
      ["Лучник зари", "arch", 18, 10, 6, 1, { food: 70, wood: 75 }, 85, { archery: 1 }],
      ["Хранитель дыхания", "inf", 20, 26, 4, 2, { food: 140, wood: 90, iron: 80 }, 180, { eternal_flame: 1 }],
      ["Клинок зари", "cav", 30, 22, 8, 3, { food: 180, wood: 90, iron: 110 }, 230, { stable: 2 }],
      ["Мастер вечного движения", "elite", 38, 30, 6, 3, { food: 230, wood: 170, iron: 150, gold: 20 }, 290, { dawn_temple: 1 }],
      ["Гранд-мастер Акира", "elite", 50, 44, 5, 4, { food: 330, wood: 240, iron: 260, gold: 35 }, 420, { first_light_tower: 1 }],
    ],
    generals: [
      { name: "Акира Сун", title: "Первый мастер стойки", rarity: "epic", params: { atk: 4, def: 6, cmdAtk: 3, cmdDef: 5, medicine: 3, career: 4, war: 5 } },
      { name: "Хана Юки", title: "Клинок рассвета", rarity: "epic", params: { atk: 6, def: 4, cmdAtk: 5, cmdDef: 3, medicine: 2, career: 3, war: 4 } },
      { name: "Генсин Мару", title: "Наставник вечного пламени", rarity: "rare", params: { atk: 3, def: 5, cmdAtk: 2, cmdDef: 4, medicine: 5, career: 5, war: 3 } },
    ],
    abilities: [
      { id: "dawn_breath", name: "Дыхание рассвета", icon: "🌅", energy: 30, duration: 600, effect: { def: 0.20, losses: -0.30 }, desc: "+20% защита, −30% потери на 10 минут" },
      { id: "counter_stance", name: "Стойка контрудара", icon: "⚔️", energy: 30, duration: 600, effect: { atk: 0.20, def: 0.20 }, desc: "+20% атака и защита на 10 минут" },
      { id: "eternal_flame_ab", name: "Пламя вечности", icon: "🔥", energy: 40, duration: 600, effect: { atk: 0.30, def: 0.15 }, desc: "+30% атака, +15% защита на 10 минут" },
    ],
    techs: [
      { id: "eternal_stance", name: "Вечная стойка", icon: "🧘", cost: { stone: 500, gold: 40 }, time: 300, effect: { def: 0.08 }, req: { stance_monastery: 1 }, desc: "+8% защита" },
      { id: "breath_of_war", name: "Дыхание войны", icon: "☀️", cost: { wood: 500, gold: 40 }, time: 300, effect: { atk: 0.06, def: 0.04 }, req: { dawn_temple: 1 }, desc: "+6% атака, +4% защита" },
    ],
  },
];

function factionById(id) { return FACTIONS.find(f => f.id === id) || FACTIONS[0]; }

/* ================= ВОЙСКА ================= */
/* Расовые юниты + три универсальных (ополчение, разведка, обоз). */

const UNIT_CLASSES = {
  inf: { name: "Пехота", icon: "🗡️" },
  arch: { name: "Лучники", icon: "🏹" },
  cav: { name: "Кавалерия", icon: "🐎" },
  mag: { name: "Магия", icon: "🔮" },
  beast: { name: "Звери", icon: "🐾" },
  scout: { name: "Разведка", icon: "👁️" },
  elite: { name: "Элита", icon: "👑" },
  cart: { name: "Обоз", icon: "🛞" },
};

const UNITS = [];
FACTIONS.forEach(f => {
  f.units.forEach((u, i) => {
    UNITS.push({
      id: `${f.id}_u${i + 1}`, faction: f.id, name: u[0], cls: u[1],
      atk: u[2], def: u[3], speed: u[4], cap: u[5], cost: u[6], time: u[7], req: u[8] || null,
    });
  });
});
UNITS.push(
  { id: "militia", faction: null, name: "Ополчение", cls: "inf", atk: 5, def: 5, speed: 3, cap: 1, cost: { food: 40, wood: 20 }, time: 30, req: null },
  { id: "scout", faction: null, name: "Разведчик", cls: "scout", atk: 2, def: 3, speed: 9, cap: 1, cost: { food: 30 }, time: 20, req: null },
  { id: "transport", faction: null, name: "Обоз", cls: "cart", atk: 0, def: 2, speed: 5, cap: 1, cost: { wood: 60, food: 20 }, time: 45, req: null },
);

function unitDef(uid) { return UNITS.find(u => u.id === uid); }
function factionUnits(fid) { return UNITS.filter(u => u.faction === fid); }

/* ================= ЗДАНИЯ (общие) ================= */
/* Уникальные здания фракций живут в FACTIONS[].uniqueBuildings. */

const BUILDINGS = [
  { id: "castle", name: "Главная резиденция", icon: "🏰", cat: "main", max: 10, cost: { wood: 800, stone: 800, iron: 400, food: 800 }, desc: "Главная постройка. Ограничивает уровень остальных." },
  { id: "townhall", name: "Ратуша", icon: "🏛️", cat: "main", max: 10, cost: { wood: 300, stone: 300 }, effect: { gold: 0.08 }, desc: "+8% золота за уровень" },
  { id: "farm", name: "Ферма", icon: "🌾", cat: "res", max: 20, cost: { wood: 100, food: 40 }, prod: { food: 35 }, desc: "+35 продовольствия/час за уровень" },
  { id: "lumber", name: "Лесопилка", icon: "🪓", cat: "res", max: 20, cost: { wood: 100, food: 50 }, prod: { wood: 30 }, desc: "+30 дерева/час за уровень" },
  { id: "quarry", name: "Каменоломня", icon: "⛏️", cat: "res", max: 20, cost: { wood: 100, food: 50 }, prod: { stone: 25 }, desc: "+25 камня/час за уровень" },
  { id: "ironmine", name: "Железный рудник", icon: "🔩", cat: "res", max: 20, cost: { wood: 120, food: 60 }, prod: { iron: 20 }, desc: "+20 железа/час за уровень" },
  { id: "quarters", name: "Жилые кварталы", icon: "🛖", cat: "infra", max: 20, cost: { wood: 80, food: 40 }, pop: 50, desc: "+50 населения за уровень" },
  { id: "warehouse", name: "Склад", icon: "📦", cat: "infra", max: 20, cost: { wood: 150, stone: 100 }, cap: 3500, desc: "+3500 к лимиту ресурсов за уровень" },
  { id: "treasury", name: "Казначейство", icon: "🏦", cat: "infra", max: 10, cost: { stone: 300, iron: 150 }, effect: { gold: 0.06, protect: 0.05 }, desc: "+6% золота, +5% защита ресурсов за уровень" },
  { id: "barracks", name: "Казармы", icon: "⚔️", cat: "mil", max: 10, cost: { wood: 200, stone: 150, food: 100 }, desc: "Открывает тренировку войск и сильные юниты" },
  { id: "stable", name: "Конюшня", icon: "🐎", cat: "mil", max: 10, cost: { wood: 250, food: 150 }, effect: { speed: 0.03 }, desc: "Открывает кавалерию. +3% скорость за уровень" },
  { id: "archery", name: "Стрельбище", icon: "🏹", cat: "mil", max: 10, cost: { wood: 200, iron: 100 }, effect: { atk: 0.03 }, desc: "Открывает лучников. +3% атака за уровень" },
  { id: "academy", name: "Академия", icon: "📚", cat: "spec", max: 10, cost: { wood: 250, stone: 250, iron: 100 }, effect: { research: 0.05 }, desc: "Ячейка исследований. +5% скорость исследований за уровень" },
  { id: "university", name: "Университет", icon: "🎓", cat: "spec", max: 5, cost: { stone: 400, iron: 300, gold: 40 }, effect: { research: 0.08 }, desc: "Вторая ячейка исследований. +8% скорость за уровень" },
  { id: "smithy", name: "Кузница", icon: "🔨", cat: "mil", max: 10, cost: { wood: 150, stone: 200, iron: 100 }, desc: "Открывает улучшение атаки войск" },
  { id: "hospital", name: "Лазарет", icon: "🏥", cat: "mil", max: 10, cost: { wood: 200, stone: 200, food: 150 }, effect: { losses: -0.06 }, desc: "−6% потерь в боях за уровень" },
  { id: "wall", name: "Стены", icon: "🧱", cat: "mil", max: 10, cost: { stone: 300, iron: 100 }, effect: { def: 0.08 }, desc: "+8% защита за уровень" },
  { id: "cannon", name: "Орудийная башня", icon: "💣", cat: "mil", max: 10, cost: { stone: 350, iron: 250 }, effect: { def: 0.05, atk: 0.03 }, desc: "+5% защита, +3% атака за уровень" },
  { id: "watchtower", name: "Башня дозора", icon: "🗼", cat: "spec", max: 10, cost: { wood: 200, stone: 200 }, effect: { loot: 0.05, def: 0.03 }, desc: "+5% добыча, +3% защита за уровень" },
  { id: "market", name: "Рынок", icon: "⚖️", cat: "spec", max: 5, cost: { wood: 200, stone: 200 }, desc: "Открывает торговлю ресурсов на золото" },
  { id: "mage_guild", name: "Гильдия магов", icon: "🔮", cat: "spec", max: 5, cost: { wood: 300, stone: 400, gold: 100 }, effect: { skillPower: 0.04 }, desc: "Учит героя заклинаниям. +4% к силе умений за уровень" },
  { id: "hq", name: "Зал генералов", icon: "🎖️", cat: "spec", max: 5, cost: { wood: 300, stone: 300, iron: 200, gold: 50 }, desc: "Открывает наём генералов" },
  { id: "vault", name: "Тайник", icon: "🕳️", cat: "spec", max: 10, cost: { stone: 250, iron: 150 }, effect: { protect: 0.12 }, desc: "+12% защита ресурсов от грабежа за уровень" },
];

function allBuildings(fid) {
  const f = factionById(fid);
  return [...BUILDINGS, ...f.uniqueBuildings.map(b => ({ ...b, cat: "uniq" }))];
}
function bDef(id, fid) {
  return BUILDINGS.find(b => b.id === id) || (fid ? factionById(fid).uniqueBuildings.find(b => b.id === id) : null);
}

/* ================= ТЕХНОЛОГИИ ================= */

const TECHS = [
  { id: "war_craft_1", name: "Боевое искусство I", icon: "⚔️", cost: { iron: 300, gold: 30 }, time: 240, effect: { atk: 0.05 }, req: { academy: 1 }, desc: "+5% атака" },
  { id: "war_craft_2", name: "Боевое искусство II", icon: "⚔️", cost: { iron: 600, gold: 60 }, time: 480, effect: { atk: 0.08 }, req: { academy: 3 }, desc: "+8% атака" },
  { id: "iron_wall_1", name: "Железный свод I", icon: "🛡️", cost: { stone: 300, gold: 30 }, time: 240, effect: { def: 0.05 }, req: { academy: 1 }, desc: "+5% защита" },
  { id: "iron_wall_2", name: "Железный свод II", icon: "🛡️", cost: { stone: 600, gold: 60 }, time: 480, effect: { def: 0.08 }, req: { academy: 3 }, desc: "+8% защита" },
  { id: "harvest_1", name: "Щедрый урожай I", icon: "🌾", cost: { food: 300, gold: 30 }, time: 240, effect: { prod: 0.05 }, req: { academy: 1 }, desc: "+5% добыча" },
  { id: "harvest_2", name: "Щедрый урожай II", icon: "🌾", cost: { food: 600, gold: 60 }, time: 480, effect: { prod: 0.08 }, req: { academy: 3 }, desc: "+8% добыча" },
  { id: "swift_build", name: "Искусство зодчих", icon: "🏗️", cost: { wood: 400, gold: 40 }, time: 360, effect: { buildSpeed: 0.10 }, req: { townhall: 2 }, desc: "−10% время стройки" },
];
FACTIONS.forEach(f => f.techs.forEach(t => TECHS.push(t)));
function techDef(id) { return TECHS.find(t => t.id === id); }

/* ================= ОАЗИСЫ / АРТЕФАКТЫ / ЭКСПЕДИЦИИ ================= */

const OASES = [
  { id: "o1", name: "Древесный оазис", icon: "🌴", res: "wood", bonus: 0.25, guard: 150, x: 150, y: 330 },
  { id: "o2", name: "Каменный оазис", icon: "⛰️", res: "stone", bonus: 0.25, guard: 150, x: 620, y: 120 },
  { id: "o3", name: "Железный оазис", icon: "🗻", res: "iron", bonus: 0.25, guard: 180, x: 300, y: 560 },
  { id: "o4", name: "Пищевой оазис", icon: "🌾", res: "food", bonus: 0.25, guard: 180, x: 560, y: 500 },
  { id: "o5", name: "Смешанный оазис", icon: "🏝️", res: "all", bonus: 0.20, guard: 250, x: 880, y: 350 },
];

const ARTIFACTS = [
  // --- Дреvnие артефакты (оригинальные, id сохранены для совместимости сейвов) ---
  { id: "shield", name: "\u0414\u0440\u0435\u0432\u043d\u0438\u0439 \u0449\u0438\u0442", icon: "\ud83d\udee1\ufe0f", slot: "left", rarity: "common", effect: {def: 0.05}, desc: "+5% \u0437\u0430\u0449\u0438\u0442\u044b" },
  { id: "amulet", name: "\u0410\u043c\u0443\u043b\u0435\u0442 \u0443\u0440\u043e\u0436\u0430\u044f", icon: "\ud83e\uddff", slot: "neck", rarity: "common", effect: {prod: 0.05}, desc: "+5% \u0434\u043e\u0431\u044b\u0447\u0438 \u0432\u0441\u0435\u0433\u043e" },
  { id: "ring", name: "\u041a\u043e\u043b\u044c\u0446\u043e \u0438\u0441\u043a\u0430\u0442\u0435\u043b\u044f", icon: "\ud83d\udc8d", slot: "ring", rarity: "uncommon", effect: {atk: 0.06}, desc: "+6% \u0430\u0442\u0430\u043a\u0438" },
  { id: "orb", name: "Сфера хранителя", icon: "🔮", slot: "misc", rarity: "uncommon", effect: {def: 0.06}, desc: "+6% защиты. Активно: +40 маны", active: { type: "mp", power: 40, uses: 2 } },
  { id: "sword", name: "\u041c\u0435\u0447 \u0437\u0430\u0432\u043e\u0435\u0432\u0430\u0442\u0435\u043b\u044f", icon: "\u2694\ufe0f", slot: "right", rarity: "rare", effect: {atk: 0.08}, desc: "+8% \u0430\u0442\u0430\u043a\u0438" },
  { id: "chalice", name: "Чаша изобилия", icon: "🏆", slot: "misc", rarity: "rare", effect: {loot: 0.08}, desc: "+8% добычи в бою. Активно: +35% HP", active: { type: "heal", power: 0.35, uses: 1 } },
  { id: "tome", name: "Том архимага", icon: "📕", slot: "misc", rarity: "rare", effect: {atk: 0.05, def: 0.05}, desc: "+5% атаки и защиты. Активно: +25 маны", active: { type: "mp", power: 25, uses: 2 } },
  { id: "crown", name: "\u041a\u043e\u0440\u043e\u043d\u0430 \u043a\u043e\u0440\u043e\u043b\u0435\u0439", icon: "\ud83d\udc51", slot: "head", rarity: "epic", effect: {atk: 0.1, def: 0.1, prod: 0.1}, desc: "+10% \u043a\u043e \u0432\u0441\u0435\u043c\u0443" },
  { id: "relic", name: "\u0420\u0435\u043b\u0438\u043a\u0432\u0438\u044f \u043f\u0430\u0432\u0448\u0438\u0445", icon: "\u26b1\ufe0f", slot: "misc", rarity: "epic", effect: {atk: 0.12, def: 0.08}, desc: "+12% \u0430\u0442\u0430\u043a\u0438, +8% \u0437\u0430\u0449\u0438\u0442\u044b" },
  { id: "heart", name: "\u0421\u0435\u0440\u0434\u0446\u0435 \u0434\u0440\u0430\u043a\u043e\u043d\u0430", icon: "\ud83d\udc32", slot: "misc", rarity: "legendary", effect: {atk: 0.15, def: 0.12, loot: 0.1}, desc: "+15% \u0430\u0442\u0430\u043a\u0438, +12% \u0437\u0430\u0449\u0438\u0442\u044b, +10% \u0434\u043e\u0431\u044b\u0447\u0438" },
  // --- Каталог Heroes of Might and Magic III (133 шт., классы Treasure/Minor/Major/Relic/Relic-C) ---
  { id: "helm_alabaster_unicorn", name: "Шлем гипсового единорога", icon: "🦄", slot: "head", rarity: "common", effect: {energyRegen: 0.01}, desc: "+1% восст. энергии. Знание +1" },
  { id: "skull_helmet", name: "Шлем-череп", icon: "💀", slot: "head", rarity: "common", effect: {energyRegen: 0.02}, desc: "+2% восст. энергии. Знание +2" },
  { id: "helm_of_chaos", name: "Шлем хаоса", icon: "🌀", slot: "head", rarity: "uncommon", effect: {energyRegen: 0.03}, desc: "+3% восст. энергии. Знание +3" },
  { id: "crown_supreme_magi", name: "Корона верховного мага", icon: "👑", slot: "head", rarity: "uncommon", effect: {energyRegen: 0.04}, desc: "+4% восст. энергии. Знание +4" },
  { id: "hellstorm_helmet", name: "Каска адского буйства", icon: "🔥", slot: "head", rarity: "rare", effect: {energyRegen: 0.05}, desc: "+5% восст. энергии. Знание +5" },
  { id: "thunder_helmet", name: "Каска грома", icon: "⛈️", slot: "head", rarity: "epic", effect: {energyRegen: 0.1, skillPower: -0.02}, desc: "+10% восст. энергии, −2% сила умений. Знание +10, Сила магии −2" },
  { id: "crown_dragontooth", name: "Корона из зуба дракона", icon: "🦷", slot: "head", rarity: "epic", effect: {skillPower: 0.04, energyRegen: 0.04}, desc: "+4% сила умений, +4% восст. энергии. Сила магии +4, Знание +4" },
  { id: "sea_captains_hat", name: "Шлем морского капитана", icon: "⚓", slot: "head", rarity: "epic", effect: {speed: 0.1}, desc: "+10% скорость. Плавание по морю быстрее" },
  { id: "spellbinders_hat", name: "Шляпа заколдованного", icon: "🎩", slot: "head", rarity: "epic", effect: {skillPower: 0.15, energyRegen: 0.1}, desc: "+15% сила умений, +10% восст. энергии. Открывает высшую магию" },
  { id: "helm_heavenly_enlightenment", name: "Шлем небесного просветления", icon: "😇", slot: "head", rarity: "epic", effect: {atk: 0.06, def: 0.06, skillPower: 0.06, energyRegen: 0.06}, desc: "+6% атака, +6% защита, +6% сила умений, +6% восст. энергии. Все характеристики +6" },
  { id: "admirals_hat", name: "Шляпа адмирала", icon: "🎖️", slot: "head", rarity: "legendary", effect: {speed: 0.1, loot: 0.03}, desc: "+10% скорость, +3% добыча. Сборное: ожерелье морского проведения + шлем морского капитана. Без потерь на посадку/высадку" },
  { id: "pendant_dispassion", name: "Амулет бесстрастия", icon: "⚫", slot: "neck", rarity: "common", effect: {def: 0.04, losses: -0.02}, desc: "+4% защита, −2% потери. Иммунитет к «Ярости»" },
  { id: "pendant_free_will", name: "Амулет свободной воли", icon: "🕊️", slot: "neck", rarity: "common", effect: {def: 0.04, losses: -0.02}, desc: "+4% защита, −2% потери. Иммунитет к «Гипнозу»" },
  { id: "pendant_holiness", name: "Амулет святости", icon: "✨", slot: "neck", rarity: "common", effect: {def: 0.04, losses: -0.02}, desc: "+4% защита, −2% потери. Иммунитет к «Проклятию»" },
  { id: "collar_of_conjuring", name: "Волшебный ошейник", icon: "📿", slot: "neck", rarity: "common", effect: {skillPower: 0.015}, desc: "+2% сила умений. Длительность заклинаний +1 ход" },
  { id: "amulet_undertaker", name: "Амулет гробовщика", icon: "⚰️", slot: "neck", rarity: "common", effect: {losses: -0.03}, desc: "−3% потери. Некромантия +5" },
  { id: "pendant_death", name: "Амулет смерти", icon: "☠️", slot: "neck", rarity: "common", effect: {def: 0.04, losses: -0.02}, desc: "+4% защита, −2% потери. Иммунитет к «Уничтожению нежити»" },
  { id: "pendant_life", name: "Амулет жизни", icon: "💖", slot: "neck", rarity: "common", effect: {def: 0.04, losses: -0.02}, desc: "+4% защита, −2% потери. Иммунитет к «Волне смерти»" },
  { id: "pendant_total_recall", name: "Амулет «вспомнить всё»", icon: "🧠", slot: "neck", rarity: "common", effect: {def: 0.04, losses: -0.02}, desc: "+4% защита, −2% потери. Иммунитет к «Забытью»" },
  { id: "necklace_of_swiftness", name: "Ожерелье стремительности", icon: "💨", slot: "neck", rarity: "common", effect: {speed: 0.04}, desc: "+4% скорость. Боевая скорость +1" },
  { id: "statesman_medal", name: "Медаль политика", icon: "🏅", slot: "neck", rarity: "rare", effect: {losses: -0.04}, desc: "−4% потери. Дипломатия +3" },
  { id: "garniture_of_interference", name: "Мешающее украшение", icon: "🚫", slot: "neck", rarity: "rare", effect: {def: 0.025, losses: -0.01}, desc: "+2% защита, −1% потери. Сопротивление +5" },
  { id: "necklace_of_dragonteeth", name: "Ожерелье из зубов дракона", icon: "🐲", slot: "neck", rarity: "rare", effect: {skillPower: 0.03, energyRegen: 0.03}, desc: "+3% сила умений, +3% восст. энергии. Сила магии +3, Знание +3" },
  { id: "necklace_of_ocean_guidance", name: "Ожерелье морского проведения", icon: "🌊", slot: "neck", rarity: "rare", effect: {speed: 0.08}, desc: "+8% скорость. Плавание по морю быстрее" },
  { id: "pendant_of_courage", name: "Амулет доблести", icon: "🦁", slot: "neck", rarity: "rare", effect: {luck: 0.06, morale: 0.06}, desc: "+6% удача, +6% мораль. Удача +3, Мораль +3" },
  { id: "pendant_of_negativity", name: "Амулет отрицания", icon: "⚡", slot: "neck", rarity: "rare", effect: {def: 0.05, losses: -0.03}, desc: "+5% защита, −3% потери. Иммунитет к «Молнии» и «Цепной молнии»" },
  { id: "pendant_of_second_sight", name: "Амулет другого зрения", icon: "👁️", slot: "neck", rarity: "rare", effect: {def: 0.04, losses: -0.02}, desc: "+4% защита, −2% потери. Иммунитет к «Ослеплению»" },
  { id: "necklace_of_bliss", name: "Божественное ожерелье блаженства", icon: "🌟", slot: "neck", rarity: "epic", effect: {atk: 0.03, def: 0.03, skillPower: 0.03, energyRegen: 0.03}, desc: "+3% атака, +3% защита, +3% сила умений, +3% восст. энергии. Все характеристики +3" },
  { id: "breastplate_of_petrified_wood", name: "Кираса из окаменелого дерева", icon: "🪵", slot: "torso", rarity: "common", effect: {skillPower: 0.01}, desc: "+1% сила умений. Сила магии +1" },
  { id: "rib_cage", name: "Ребра", icon: "🦴", slot: "torso", rarity: "uncommon", effect: {skillPower: 0.02}, desc: "+2% сила умений. Сила магии +2" },
  { id: "scales_of_greater_basilisk", name: "Чешуя большого василиска", icon: "🐍", slot: "torso", rarity: "uncommon", effect: {skillPower: 0.03}, desc: "+3% сила умений. Сила магии +3" },
  { id: "armor_of_wonder", name: "Чудо-доспехи", icon: "🌈", slot: "torso", rarity: "uncommon", effect: {atk: 0.01, def: 0.01, skillPower: 0.01, energyRegen: 0.01}, desc: "+1% атака, +1% защита, +1% сила умений, +1% восст. энергии. Все характеристики +1" },
  { id: "breastplate_of_brimstone", name: "Кираса из серы", icon: "🌋", slot: "torso", rarity: "rare", effect: {skillPower: 0.05}, desc: "+5% сила умений. Сила магии +5" },
  { id: "tunic_of_cyclops_king", name: "Туника короля циклопов", icon: "🗿", slot: "torso", rarity: "rare", effect: {skillPower: 0.04}, desc: "+4% сила умений. Сила магии +4" },
  { id: "dragon_scale_armor", name: "Доспехи из чешуи дракона", icon: "🐉", slot: "torso", rarity: "epic", effect: {atk: 0.04, def: 0.04}, desc: "+4% атака, +4% защита. Атака +4, Защита +4" },
  { id: "titans_cuirass", name: "Кираса титана", icon: "🗿", slot: "torso", rarity: "epic", effect: {skillPower: 0.1, energyRegen: -0.02}, desc: "+10% сила умений, −2% восст. энергии. Сила магии +10, Знание −2" },
  { id: "armor_of_damned", name: "Доспехи проклятого", icon: "😈", slot: "torso", rarity: "legendary", effect: {atk: 0.06, losses: -0.04}, desc: "+6% атака, −4% потери. Сборное: меч мёртвого рыцаря + щит «Мёртвый зев» + шлем-череп + рёбра. Ослабляет врага перед боем" },
  { id: "power_dragon_father", name: "Сила Отца драконов", icon: "🐲", slot: "torso", rarity: "legendary", effect: {atk: 0.06, def: 0.06, skillPower: 0.06, energyRegen: 0.06, losses: -0.05}, desc: "+6% атака, +6% защита, +6% сила умений, +6% восст. энергии, −5% потери. Сборное: 9 драконьих компонентов. Иммунитет к магии ниже 5 уровня" },
  { id: "cape_of_conjuring", name: "Волшебная накидка", icon: "🧥", slot: "shoulders", rarity: "common", effect: {skillPower: 0.045}, desc: "+4% сила умений. Длительность заклинаний +3 хода" },
  { id: "vampire_cowl", name: "Капюшон вампира", icon: "🧛", slot: "shoulders", rarity: "uncommon", effect: {losses: -0.06}, desc: "−6% потери. Некромантия +10" },
  { id: "dragon_wing_tabard", name: "Плащ из крыльев дракона", icon: "🪽", slot: "shoulders", rarity: "uncommon", effect: {skillPower: 0.02, energyRegen: 0.02}, desc: "+2% сила умений, +2% восст. энергии. Сила магии +2, Знание +2" },
  { id: "recanters_cloak", name: "Мантия отреченца", icon: "🚭", slot: "shoulders", rarity: "rare", effect: {skillPower: -0.08}, desc: "−8% сила умений. Запрет магии выше 2 уровня (как в HoMM3)" },
  { id: "surcoat_of_counterpoise", name: "Одежда «противовеса»", icon: "⚖️", slot: "shoulders", rarity: "rare", effect: {def: 0.05, losses: -0.02}, desc: "+5% защита, −2% потери. Сопротивление +10" },
  { id: "cape_of_velocity", name: "Накидка скорости", icon: "🏃", slot: "shoulders", rarity: "rare", effect: {speed: 0.08}, desc: "+8% скорость. Боевая скорость +2" },
  { id: "ambassadors_sash", name: "Лента посла", icon: "🎗️", slot: "shoulders", rarity: "rare", effect: {losses: -0.05}, desc: "−5% потери. Дипломатия +5" },
  { id: "angel_wings", name: "Ангельские крылья", icon: "👼", slot: "shoulders", rarity: "epic", effect: {speed: 0.12}, desc: "+12% скорость. Активно: побег из подземелья с половиной добычи", active: { type: "escape", uses: 1 } },
  { id: "cloak_undead_king", name: "Плащ короля нежити", icon: "🧟", slot: "shoulders", rarity: "legendary", effect: {losses: -0.15, energyRegen: 0.04}, desc: "−15% потери, +4% восст. энергии. Сборное: амулет гробовщика + капюшон вампира + сапоги мертвеца. 30% павших встают скелетами" },
  { id: "centaurs_axe", name: "Топор кентавров", icon: "🪓", slot: "right", rarity: "common", effect: {atk: 0.02}, desc: "+2% атака. Атака +2" },
  { id: "blackshard_dead_knight", name: "Меч мёртвого рыцаря", icon: "🗡️", slot: "right", rarity: "uncommon", effect: {atk: 0.03}, desc: "+3% атака. Атака +3" },
  { id: "greater_gnolls_flail", name: "Большой цеп гнолла", icon: "⛓️", slot: "right", rarity: "uncommon", effect: {atk: 0.04}, desc: "+4% атака. Атака +4" },
  { id: "red_dragon_flame_tongue", name: "Огненный язык красного дракона", icon: "🐲", slot: "right", rarity: "uncommon", effect: {atk: 0.02, def: 0.02}, desc: "+2% атака, +2% защита. Атака +2, Защита +2" },
  { id: "ogres_club_of_havoc", name: "Огровская дубина разорения", icon: "🦧", slot: "right", rarity: "rare", effect: {atk: 0.05}, desc: "+5% атака. Атака +5" },
  { id: "sword_of_hellfire", name: "Меч адского огня", icon: "☄️", slot: "right", rarity: "rare", effect: {atk: 0.06}, desc: "+6% атака. Атака +6" },
  { id: "sword_of_judgement", name: "Меч правосудия", icon: "⚔️", slot: "right", rarity: "epic", effect: {atk: 0.05, def: 0.05, skillPower: 0.05, energyRegen: 0.05}, desc: "+5% атака, +5% защита, +5% сила умений, +5% восст. энергии. Все характеристики +5" },
  { id: "titans_gladius", name: "Гладиус титана", icon: "🗡️", slot: "right", rarity: "epic", effect: {atk: 0.12, def: -0.03}, desc: "+12% атака, −3% защита. Атака +12, Защита −3" },
  { id: "armageddons_blade", name: "Клинок Армагеддона", icon: "🌋", slot: "right", rarity: "epic", effect: {atk: 0.03, def: 0.03, skillPower: 0.03, energyRegen: 0.06}, desc: "+3% атака, +3% защита, +3% сила умений, +6% восст. энергии. Открывает заклинание «Армагеддон»" },
  { id: "angelic_alliance", name: "Ангельский альянс", icon: "👼", slot: "right", rarity: "legendary", effect: {morale: 0.08, atk: 0.03, def: 0.03}, desc: "+8% мораль, +3% атака, +3% защита. Сборное: 6 доблестных компонентов. Смешанная армия без штрафа морали" },
  { id: "titans_thunder", name: "Гром титана", icon: "🌩️", slot: "right", rarity: "legendary", effect: {skillPower: 0.25, atk: 0.04}, desc: "+25% сила умений, +4% атака. Сборное: гладиус + щит часового + каска грома + кираса титана. Заклинание «Молния титана»" },
  { id: "shield_dwarven_lords", name: "Щит гномьего господина", icon: "⛏️", slot: "left", rarity: "common", effect: {def: 0.02}, desc: "+2% защита. Защита +2" },
  { id: "shield_yawning_dead", name: "Щит «Мёртвый зев»", icon: "🧟", slot: "left", rarity: "uncommon", effect: {def: 0.03}, desc: "+3% защита. Защита +3" },
  { id: "buckler_gnoll_king", name: "Щит короля гноллов", icon: "🛡️", slot: "left", rarity: "uncommon", effect: {def: 0.04}, desc: "+4% защита. Защита +4" },
  { id: "targ_rampaging_ogre", name: "Щит яростного огра", icon: "🪵", slot: "left", rarity: "rare", effect: {def: 0.05}, desc: "+5% защита. Защита +5" },
  { id: "shield_damned", name: "Щит проклятого", icon: "🛡️", slot: "left", rarity: "rare", effect: {def: 0.06}, desc: "+6% защита. Защита +6" },
  { id: "dragon_scale_shield", name: "Щит из чешуи дракона", icon: "🐉", slot: "left", rarity: "rare", effect: {atk: 0.03, def: 0.03}, desc: "+3% атака, +3% защита. Атака +3, Защита +3" },
  { id: "lions_shield_courage", name: "Львиный щит бесстрашия", icon: "🦁", slot: "left", rarity: "epic", effect: {atk: 0.04, def: 0.04, skillPower: 0.04, energyRegen: 0.04}, desc: "+4% атака, +4% защита, +4% сила умений, +4% восст. энергии. Все характеристики +4" },
  { id: "sentinels_shield", name: "Щит часового", icon: "🛡️", slot: "left", rarity: "epic", effect: {def: 0.12, atk: -0.03}, desc: "+12% защита, −3% атака. Защита +12, Атака −3" },
  { id: "ring_of_conjuring", name: "Волшебное кольцо", icon: "💍", slot: "ring", rarity: "common", effect: {skillPower: 0.03}, desc: "+3% сила умений. Длительность заклинаний +2 хода" },
  { id: "ring_of_vitality", name: "Кольцо живучести", icon: "💚", slot: "ring", rarity: "common", effect: {losses: -0.04}, desc: "−4% потери. Здоровье войск +1" },
  { id: "quiet_eye_dragon", name: "Спокойный глаз дракона", icon: "👁️", slot: "ring", rarity: "common", effect: {atk: 0.01, def: 0.01}, desc: "+1% атака, +1% защита. Атака +1, Защита +1" },
  { id: "still_eye_dragon", name: "Неподвижный глаз дракона", icon: "🐉", slot: "ring", rarity: "common", effect: {luck: 0.02, morale: 0.02}, desc: "+2% удача, +2% мораль. Удача +1, Мораль +1" },
  { id: "ring_of_life", name: "Кольцо жизни", icon: "💍", slot: "ring", rarity: "uncommon", effect: {losses: -0.04}, desc: "−4% потери. Здоровье войск +1" },
  { id: "equestrians_gloves", name: "Перчатки наездника", icon: "🧤", slot: "ring", rarity: "uncommon", effect: {speed: 0.04}, desc: "+4% скорость. Скорость перемещения по карте" },
  { id: "diplomat_ring", name: "Кольцо дипломата", icon: "🤝", slot: "ring", rarity: "rare", effect: {losses: -0.03}, desc: "−3% потери. Дипломатия +2" },
  { id: "ring_wayfarer", name: "Кольцо странника", icon: "🧭", slot: "ring", rarity: "rare", effect: {speed: 0.04}, desc: "+4% скорость. Боевая скорость +1" },
  { id: "eversmoking_ring_sulfur", name: "Вечнодымящее кольцо серы", icon: "🌫️", slot: "ring", rarity: "rare", effect: {loot: 0.04}, desc: "+4% добыча. +1 сера каждый день" },
  { id: "ring_infinite_gems", name: "Кольцо бесконечных драгоценностей", icon: "💎", slot: "ring", rarity: "rare", effect: {loot: 0.04}, desc: "+4% добыча. +1 кристалл каждый день" },
  { id: "ring_magus", name: "Кольцо мага", icon: "🔮", slot: "ring", rarity: "legendary", effect: {skillPower: 0.15, energyRegen: 0.15}, desc: "+15% сила умений, +15% восст. энергии. Сборное: ошейник + волшебное кольцо + волшебная накидка. Длительность заклинаний +50 ходов" },
  { id: "dragonbone_greaves", name: "Наколенники из драконьих костей", icon: "🦴", slot: "feet", rarity: "common", effect: {skillPower: 0.01, energyRegen: 0.01}, desc: "+1% сила умений, +1% восст. энергии. Сила магии +1, Знание +1" },
  { id: "boots_of_speed", name: "Сапоги скорости", icon: "👢", slot: "feet", rarity: "uncommon", effect: {speed: 0.06}, desc: "+6% скорость. Скорость перемещения по карте" },
  { id: "dead_mans_boots", name: "Сапоги мертвеца", icon: "🥾", slot: "feet", rarity: "rare", effect: {losses: -0.09}, desc: "−9% потери. Некромантия +15" },
  { id: "boots_of_levitation", name: "Ботинки левитации", icon: "🪶", slot: "feet", rarity: "epic", effect: {speed: 0.08}, desc: "+8% скорость. Хождение по воде" },
  { id: "boots_of_polarity", name: "Ботинки противоположности", icon: "🧲", slot: "feet", rarity: "epic", effect: {def: 0.075, losses: -0.03}, desc: "+8% защита, −3% потери. Сопротивление +15" },
  { id: "sandals_saint", name: "Сандалии святого", icon: "👡", slot: "feet", rarity: "epic", effect: {atk: 0.02, def: 0.02, skillPower: 0.02, energyRegen: 0.02}, desc: "+2% атака, +2% защита, +2% сила умений, +2% восст. энергии. Все характеристики +2" },
  { id: "charm_of_mana", name: "Амулет маны", icon: "💧", slot: "misc", rarity: "common", effect: {energyRegen: 0.05}, desc: "+5% восст. энергии. +1 магия/день" },
  { id: "talisman_of_mana", name: "Талисман маны", icon: "🧿", slot: "misc", rarity: "common", effect: {energyRegen: 0.08}, desc: "+8% восст. энергии. +2 магии/день" },
  { id: "mystic_orb_of_mana", name: "Магический шар маны", icon: "🔮", slot: "misc", rarity: "common", effect: {energyRegen: 0.12}, desc: "+12% восст. энергии. +3 магии/день" },
  { id: "badge_of_courage", name: "Знак мужества", icon: "🎖️", slot: "misc", rarity: "common", effect: {morale: 0.02}, desc: "+2% мораль. Мораль +1" },
  { id: "crest_of_valor", name: "Гребень смелости", icon: "🦅", slot: "misc", rarity: "common", effect: {morale: 0.02}, desc: "+2% мораль. Мораль +1" },
  { id: "glyph_of_gallantry", name: "Глиф отваги", icon: "📜", slot: "misc", rarity: "common", effect: {morale: 0.02}, desc: "+2% мораль. Мораль +1" },
  { id: "clover_of_fortune", name: "Клевер удачи", icon: "🍀", slot: "misc", rarity: "common", effect: {luck: 0.02}, desc: "+2% удача. Удача +1" },
  { id: "cards_of_prophecy", name: "Карты предсказания", icon: "🃏", slot: "misc", rarity: "common", effect: {luck: 0.02}, desc: "+2% удача. Удача +1" },
  { id: "ladybird_of_luck", name: "Голубка удачи", icon: "🐞", slot: "misc", rarity: "common", effect: {luck: 0.02}, desc: "+2% удача. Удача +1" },
  { id: "speculum", name: "Телескоп", icon: "🔭", slot: "misc", rarity: "common", effect: {loot: 0.004}, desc: "+1% добыча. Разведка +1" },
  { id: "spyglass", name: "Подзорная труба", icon: "📡", slot: "misc", rarity: "common", effect: {loot: 0.004}, desc: "+1% добыча. Разведка +1" },
  { id: "bird_of_perception", name: "Птица восприятия", icon: "🐦", slot: "misc", rarity: "common", effect: {loot: 0.02}, desc: "+2% добыча. Зоркость +5" },
  { id: "stoic_watchman", name: "Стойкий дозорный", icon: "🦉", slot: "misc", rarity: "common", effect: {loot: 0.04}, desc: "+4% добыча. Зоркость +10" },
  { id: "emblem_of_cognizance", name: "Эмблема знания", icon: "🎓", slot: "misc", rarity: "uncommon", effect: {loot: 0.06}, desc: "+6% добыча. Зоркость +15" },
  { id: "bow_of_elven_cherrywood", name: "Эльфийский лук из вишни", icon: "🏹", slot: "misc", rarity: "common", effect: {atk: 0.02}, desc: "+2% атака. Стрельба +5" },
  { id: "bowstring_unicorn_mane", name: "Тетива из гривы единорога", icon: "🦄", slot: "misc", rarity: "uncommon", effect: {atk: 0.04}, desc: "+4% атака. Стрельба +10" },
  { id: "angel_feather_arrows", name: "Стрелы из ангельских перьев", icon: "🪶", slot: "misc", rarity: "rare", effect: {atk: 0.06}, desc: "+6% атака. Стрельба +15" },
  { id: "golden_bow", name: "Золотой лук", icon: "🏹", slot: "misc", rarity: "rare", effect: {atk: 0.05}, desc: "+5% атака. Стрельба без штрафа на любой дистанции" },
  { id: "bow_of_sharpshooter", name: "Лук снайпера", icon: "🎯", slot: "misc", rarity: "legendary", effect: {atk: 0.08, loot: 0.03}, desc: "+8% атака, +3% добыча. Сборное: эльфийский лук + тетива единорога + ангельские стрелы. Стрельба без штрафа вблизи" },
  { id: "endless_purse_of_gold", name: "Неисчерпаемый кошелёк золота", icon: "👛", slot: "misc", rarity: "rare", effect: {gold: 0.1}, desc: "+10% доход золота. +500 золота/день" },
  { id: "endless_bag_of_gold", name: "Неисчерпаемая сумка с золотом", icon: "💰", slot: "misc", rarity: "rare", effect: {gold: 0.15}, desc: "+15% доход золота. +750 золота/день" },
  { id: "endless_sack_of_gold", name: "Неисчерпаемый мешок золота", icon: "🎒", slot: "misc", rarity: "epic", effect: {gold: 0.25}, desc: "+25% доход золота. +1000 золота/день" },
  { id: "inexhaustible_cart_lumber", name: "Неисчерпаемая телега с бревнами", icon: "🛒", slot: "misc", rarity: "uncommon", effect: {prod: 0.03}, desc: "+3% добыча ресурсов. +дерево каждый день" },
  { id: "inexhaustible_cart_ore", name: "Неистощимая вагонетка с рудой", icon: "🪨", slot: "misc", rarity: "uncommon", effect: {prod: 0.03}, desc: "+3% добыча ресурсов. +руда каждый день" },
  { id: "everpouring_vial_mercury", name: "Вечноналивающийся виал ртути", icon: "⚗️", slot: "misc", rarity: "rare", effect: {loot: 0.04}, desc: "+4% добыча. +1 ртуть каждый день" },
  { id: "legs_of_legion", name: "Ноги Легиона", icon: "🦵", slot: "misc", rarity: "common", effect: {trainSpeed: 0.05}, desc: "+5% прирост войск. Прирост юнитов 2 уровня +5/нед" },
  { id: "loins_of_legion", name: "Поясница Легиона", icon: "🩳", slot: "misc", rarity: "uncommon", effect: {trainSpeed: 0.04}, desc: "+4% прирост войск. Прирост юнитов 3 уровня +4/нед" },
  { id: "torso_of_legion", name: "Торс Легиона", icon: "🎽", slot: "misc", rarity: "uncommon", effect: {trainSpeed: 0.03}, desc: "+3% прирост войск. Прирост юнитов 4 уровня +3/нед" },
  { id: "arms_of_legion", name: "Руки Легиона", icon: "💪", slot: "misc", rarity: "rare", effect: {trainSpeed: 0.02}, desc: "+2% прирост войск. Прирост юнитов 5 уровня +2/нед" },
  { id: "head_of_legion", name: "Голова Легиона", icon: "🗿", slot: "misc", rarity: "rare", effect: {trainSpeed: 0.01}, desc: "+1% прирост войск. Прирост юнитов 6 уровня +1/нед" },
  { id: "statue_of_legion", name: "Статуя Легиона", icon: "🗽", slot: "misc", rarity: "legendary", effect: {trainSpeed: 0.25}, desc: "+25% прирост войск. Сборное: все 5 частей Легиона. Прирост всех юнитов +50%" },
  { id: "orb_of_firmament", name: "Небесная сфера", icon: "🌌", slot: "misc", rarity: "rare", effect: {skillPower: 0.12}, desc: "+12% сила умений. Магия воздуха +50%" },
  { id: "orb_of_silt", name: "Сфера ила", icon: "🏔️", slot: "misc", rarity: "rare", effect: {skillPower: 0.12}, desc: "+12% сила умений. Магия земли +50%" },
  { id: "orb_of_tempestuous_fire", name: "Сфера бурного огня", icon: "🎇", slot: "misc", rarity: "rare", effect: {skillPower: 0.12}, desc: "+12% сила умений. Магия огня +50%" },
  { id: "orb_of_driving_rain", name: "Сфера ливня", icon: "🌧️", slot: "misc", rarity: "rare", effect: {skillPower: 0.12}, desc: "+12% сила умений. Магия воды +50%" },
  { id: "orb_of_inhibition", name: "Сфера подавления", icon: "🛑", slot: "misc", rarity: "epic", effect: {def: 0.06, losses: -0.03}, desc: "+6% защита, −3% потери. Запрет всей магии противника" },
  { id: "orb_of_vulnerability", name: "Сфера уязвимости", icon: "💥", slot: "misc", rarity: "epic", effect: {atk: 0.06}, desc: "+6% атака. Снимает иммунитеты всех юнитов" },
  { id: "sphere_of_permanence", name: "Сфера постоянства", icon: "♾️", slot: "misc", rarity: "rare", effect: {losses: -0.06, def: 0.03}, desc: "−6% потери, +3% защита. Иммунитет к «Рассеиванию»" },
  { id: "shackles_of_war", name: "Оковы войны", icon: "⛓️", slot: "misc", rarity: "rare", effect: {atk: 0.03, losses: -0.02}, desc: "+3% атака, −2% потери. Никто не сбежит из боя" },
  { id: "hourglass_evil_hour", name: "Песочные часы недоброго часа", icon: "⏳", slot: "misc", rarity: "common", effect: {luck: -0.03}, desc: "−3% удача. Активно: враг теряет ход", active: { type: "stun", uses: 1 } },
  { id: "spirit_of_oppression", name: "Дух подавленности", icon: "😞", slot: "misc", rarity: "common", effect: {morale: -0.03}, desc: "−3% мораль. Как в HoMM3: подавляет всплески морали" },
  { id: "vial_of_lifeblood", name: "Виал жизненной силы", icon: "🧪", slot: "misc", rarity: "rare", effect: {losses: -0.08}, desc: "−8% потери. Активно: +50% HP", active: { type: "heal", power: 0.5, uses: 1 } },
  { id: "vial_of_dragon_blood", name: "Виал с кровью дракона", icon: "🩸", slot: "misc", rarity: "epic", effect: {atk: 0.05, def: 0.05}, desc: "+5% атака, +5% защита. Драконы героя получают Атака +5, Защита +5" },
  { id: "tome_of_fire_magic", name: "Том магии огня", icon: "📕", slot: "misc", rarity: "epic", effect: {skillPower: 0.15, energyRegen: 0.05}, desc: "+15% сила умений, +5% восст. энергии. Все заклинания школы огня" },
  { id: "tome_of_air_magic", name: "Том магии воздуха", icon: "📘", slot: "misc", rarity: "epic", effect: {skillPower: 0.15, energyRegen: 0.05}, desc: "+15% сила умений, +5% восст. энергии. Все заклинания школы воздуха" },
  { id: "tome_of_water_magic", name: "Том магии воды", icon: "📗", slot: "misc", rarity: "epic", effect: {skillPower: 0.15, energyRegen: 0.05}, desc: "+15% сила умений, +5% восст. энергии. Все заклинания школы воды" },
  { id: "tome_of_earth_magic", name: "Том магии земли", icon: "📙", slot: "misc", rarity: "epic", effect: {skillPower: 0.15, energyRegen: 0.05}, desc: "+15% сила умений, +5% восст. энергии. Все заклинания школы земли" },
  { id: "elixir_of_life", name: "Эликсир жизни", icon: "🍶", slot: "misc", rarity: "legendary", effect: {losses: -0.12, morale: 0.04}, desc: "−12% потери, +4% мораль. Сборное: кольца живучести/жизни + виал жизненной силы. +25% HP живым войскам" },
  { id: "cornucopia", name: "Рог изобилия", icon: "🏺", slot: "misc", rarity: "legendary", effect: {gold: 0.15, loot: 0.12, prod: 0.06}, desc: "+15% доход золота, +12% добыча, +6% добыча ресурсов. Сборное: 4 компонента редких ресурсов. +4 редких ресурса/день" },
  { id: "wizards_well", name: "Волшебный родник", icon: "⛲", slot: "misc", rarity: "legendary", effect: {energyRegen: 0.4}, desc: "+40% восст. энергии. Сборное: 3 манa-артефакта. Полное восстановление маны/день" },
];

/* ================= РЕДКОСТЬ АРТЕФАКТОВ ================= */
/* Тир редкости определяет и вес дропа, и где артефакт может выпасть:
   слабые чудовища и короткие экспедиции не дадут легендарку. */
const RARITY_ORDER = ["common", "uncommon", "rare", "epic", "legendary"];
const RARITY_WEIGHT = { common: 100, uncommon: 55, rare: 26, epic: 11, legendary: 4 };
const RARITY_NAME = { common: "Обычный", uncommon: "Необычный", rare: "Редкий", epic: "Эпический", legendary: "Легендарный" };
const RARITY_COLOR = { common: "#9ca3af", uncommon: "#4ade80", rare: "#38bdf8", epic: "#a78bfa", legendary: "#fbbf24" };

/* ================= СБОРНЫЕ АРТЕФАКТЫ (СЕТЫ, КАК В HoMM3) =================
   Собери все компоненты сета — и легендарный артефакт соберётся сам.
   Компоненты расходуются при сборке. */
const ARTIFACT_SETS = [
  { id: "set_legion", name: "Статуя Легиона", icon: "🗽", reward: "statue_of_legion",
    components: ["legs_of_legion", "loins_of_legion", "torso_of_legion", "arms_of_legion", "head_of_legion"],
    desc: "5 частей Легиона: ноги, поясница, торс, руки, голова" },
  { id: "set_dragon", name: "Сила Отца драконов", icon: "🐲", reward: "power_dragon_father",
    components: ["dragon_scale_shield", "dragon_scale_armor", "crown_dragontooth", "necklace_of_dragonteeth", "dragon_wing_tabard", "dragonbone_greaves", "vial_of_dragon_blood", "red_dragon_flame_tongue"],
    desc: "8 драконьих реликвий: чешуя, зубы, крылья, кровь, пламя" },
  { id: "set_undead", name: "Плащ короля нежити", icon: "🧟", reward: "cloak_undead_king",
    components: ["vampire_cowl", "rib_cage", "dead_mans_boots", "skull_helmet", "amulet_undertaker", "shield_yawning_dead"],
    desc: "6 реликвий павших: капюшон, ребра, сапоги, череп, амулет, щит" },
  { id: "set_admiral", name: "Шляпа адмирала", icon: "🎖️", reward: "admirals_hat",
    components: ["sea_captains_hat", "necklace_of_ocean_guidance", "ring_wayfarer", "speculum", "bird_of_perception", "boots_of_levitation"],
    desc: "6 реликвий мореплавания: шлем, ожерелье, кольцо, телескоп, птица, ботинки" },
  { id: "set_titan", name: "Гром титана", icon: "🌩️", reward: "titans_thunder",
    components: ["titans_cuirass", "titans_gladius", "thunder_helmet", "orb_of_firmament", "boots_of_speed"],
    desc: "5 реликвий титанов: кираса, гладиус, каска грома, небесная сфера, скорость" },
  { id: "set_endless", name: "Рог изобилия", icon: "🏺", reward: "cornucopia",
    components: ["endless_purse_of_gold", "endless_bag_of_gold", "endless_sack_of_gold", "inexhaustible_cart_lumber", "inexhaustible_cart_ore", "everpouring_vial_mercury"],
    desc: "6 «неисчерпаемых» сокровищ: кошелёк, сумка, мешок, телега, вагонетка, виал" },
  { id: "set_life", name: "Эликсир жизни", icon: "🍶", reward: "elixir_of_life",
    components: ["vial_of_lifeblood", "chalice", "heart", "pendant_life", "sandals_saint", "clover_of_fortune"],
    desc: "6 реликвий жизни: жизненная сила, чаша, сердце, амулет, сандалии, клевер" },
  { id: "set_well", name: "Волшебный родник", icon: "⛲", reward: "wizards_well",
    components: ["tome_of_fire_magic", "tome_of_air_magic", "tome_of_water_magic", "tome_of_earth_magic", "collar_of_conjuring", "ring_of_conjuring"],
    desc: "4 тома стихий + ошейник и кольцо заклинания" },
  { id: "set_magus", name: "Кольцо мага", icon: "🔮", reward: "ring_magus",
    components: ["crown_supreme_magi", "orb", "mystic_orb_of_mana", "talisman_of_mana", "charm_of_mana", "ring"],
    desc: "6 манa-артефактов: корона, сферы, талисман, амулет, кольцо" },
];
function setById(id) { return ARTIFACT_SETS.find(x => x.id === id); }
/* Проверка: все ли компоненты сета есть в коллекции (>=1 каждого). */
function canComposeSet(s, setId) {
  const set = setById(setId);
  if (!set) return false;
  const have = s.artifacts || {};
  return set.components.every(c => (have[c] || 0) >= 1);
}

/* ================= ЗАКЛИНАНИЯ (ГИЛЬДИЯ МАГОВ) =================
   Изучаются в Гильдии магов за золото; тратят ману в подземельях.
   lvl — требуемый уровень гильдии. */
const SPELLS = [
  { id: "fireball", name: "Огненный шар", icon: "🔥", lvl: 1, mp: 6, type: "damage", power: 1.6, desc: "Огненный урон: 160% силы" },
  { id: "heal", name: "Исцеление", icon: "✨", lvl: 1, mp: 5, type: "heal", power: 0.25, desc: "Вернуть 25% макс. HP" },
  { id: "blessing", name: "Благословение", icon: "⚔️", lvl: 2, mp: 4, type: "buff_atk", power: 0.3, dur: 3, desc: "+30% атака на 3 хода" },
  { id: "stoneskin", name: "Каменная кожа", icon: "🛡️", lvl: 2, mp: 4, type: "buff_def", power: 0.3, dur: 3, desc: "+30% защита на 3 хода" },
  { id: "icebolt", name: "Ледяная стрела", icon: "❄️", lvl: 3, mp: 9, type: "damage", power: 2.2, desc: "Ледяной урон: 220% силы" },
  { id: "lightning", name: "Молния", icon: "⚡", lvl: 3, mp: 12, type: "damage", power: 2.6, desc: "Грозовой урон: 260% силы" },
];
function spellById(id) { return SPELLS.find(x => x.id === id); }
function spellLearnCost(sp) { return { gold: sp.lvl * 150 }; }

/* ================= АЛЬБОМ АРТЕФАКТОВ =================
   Полная коллекция редкости даёт постоянный бонус. */
const ALBUM_BONUS = {
  common: { loot: 0.02 },
  uncommon: { energyRegen: 0.05 },
  rare: { gold: 0.03 },
  epic: { atk: 0.04, def: 0.02 },
  legendary: { skillPower: 0.05 },
};
const ALBUM_BONUS_TEXT = {
  common: "+2% добыча", uncommon: "+5% восст. энергии", rare: "+3% доход золота",
  epic: "+4% атака, +2% защита", legendary: "+5% сила умений",
};

function rarityRank(r) { return RARITY_ORDER.indexOf(r); }

/* Взвешенный выбор артефакта из пула: чем реже тир, тем меньше шанс. */
function rollArtifact(pool) {
  const list = pool && pool.length ? pool : ARTIFACTS;
  let total = 0;
  for (const a of list) total += (RARITY_WEIGHT[a.rarity] || 10);
  let r = Math.random() * total;
  for (const a of list) {
    r -= (RARITY_WEIGHT[a.rarity] || 10);
    if (r <= 0) return a.id;
  }
  return list[list.length - 1].id;
}

/* Пул артефактов, доступных для чудовища данного тира (1–6).
   tier 1–2 → обычный/необычный; 3–4 → +редкий; 5–6 → +эпик/легендарный. */
function artifactPoolForTier(tier) {
  const maxIdx = tier <= 2 ? 1 : tier <= 4 ? 2 : 4;
  return ARTIFACTS.filter(a => rarityRank(a.rarity) <= maxIdx);
}

/* ================= ЧУДОВИЩА (PvE-логова на карте мира) ================= */
/* Логово — особая цель: сильнейший стражник, ценная добыча и шанс артефакта.
   Не захватывается; после охоты чудовище возрождается через MONSTER_COOLDOWN. */
const MONSTER_COOLDOWN = 90 * 60000; // 90 минут на возрождение логова

const MONSTERS = [
  { id: "wolf",   name: "Лютый волк",      icon: "🐺", tier: 1, guard: 220,  artChance: 0.15, color: "#94a3b8", desc: "Стая голодных зверей из Тёмного бора.",       loot: { wood: 300,  stone: 250,  iron: 120,  food: 300,  gold: 25 } },
  { id: "spider", name: "Ядерный паук",    icon: "🕷️", tier: 2, guard: 420,  artChance: 0.25, color: "#a3e635", desc: "Плетёт сети из ядовитой паутины под корнями.", loot: { wood: 450,  stone: 400,  iron: 250,  food: 450,  gold: 45 } },
  { id: "golem",  name: "Каменный голем",  icon: "🗿", tier: 3, guard: 750,  artChance: 0.35, color: "#f59e0b", desc: "Древний страж из гранита и оживших рун.",     loot: { wood: 400,  stone: 800,  iron: 450,  food: 400,  gold: 70 } },
  { id: "drake",  name: "Огненный драк",   icon: "🐉", tier: 4, guard: 1200, artChance: 0.50, color: "#ef4444", desc: "Пламя его крыльев плавит камень.",            loot: { wood: 650,  stone: 650,  iron: 750,  food: 650,  gold: 120 } },
  { id: "wraith", name: "Дух-мститель",    icon: "👻", tier: 5, guard: 1800, artChance: 0.65, color: "#a78bfa", desc: "Неупокоенная душа павшего магистр-некроманта.",loot: { wood: 850,  stone: 850,  iron: 950,  food: 850,  gold: 180 } },
  { id: "kraken", name: "Левиафан бездны", icon: "🐙", tier: 6, guard: 2600, artChance: 0.85, color: "#38bdf8", desc: "Щупальца из глубин, жаждущих поверхности.",   loot: { wood: 1100, stone: 1100, iron: 1300, food: 1100, gold: 300 } },
];
function monsterDef(id) { return MONSTERS.find(m => m.id === id); }

const EXPEDITIONS = [
  { id: "short", name: "Короткая — 2 мин", time: 2 * 60000 },
  { id: "mid", name: "Средняя — 5 мин", time: 5 * 60000 },
  { id: "long", name: "Долгая — 10 мин", time: 10 * 60000 },
];

const GENERAL_PARAMS = [
  { id: "atk", name: "Личная атака" },
  { id: "def", name: "Личная защита" },
  { id: "cmdAtk", name: "Управление атакой" },
  { id: "cmdDef", name: "Управление защитой" },
  { id: "medicine", name: "Медицина" },
  { id: "career", name: "Карьера" },
  { id: "war", name: "Военное дело" },
];

/* ================= КВЕСТЫ СОВЕТНИКА ================= */

const QUESTS = [
  { id: "q1", text: "Построй Жилые кварталы до 2 уровня", reward: { wood: 800, stone: 800, iron: 800, food: 800, gold: 50 }, check: s => (s.buildings.quarters || 0) >= 2 },
  { id: "q2", text: "Подготовь 10 воинов", reward: { wood: 1000, stone: 1000, iron: 1000, food: 1000, gold: 80 }, check: s => Object.values(s.trainedTotal || {}).reduce((a, b) => a + b, 0) >= 10 },
  { id: "q3", text: "Изучи первую технологию", reward: { wood: 1200, stone: 1200, iron: 1200, food: 1200, gold: 100 }, check: s => (s.researchDone || []).length > 0 },
  { id: "q4", text: "Захвати крепость или цитадель", reward: { wood: 1500, stone: 1500, iron: 1500, food: 1500, gold: 150 }, check: s => (s.world || []).some(o => s.captured.includes(o.id) && (o.type === "fortress" || o.type === "citadel")) },
  { id: "q5", text: "Активируй расовую способность", reward: { wood: 1000, stone: 1000, iron: 1000, food: 1000, gold: 100 }, check: s => (s.abilitiesUsed || 0) >= 1 },
  { id: "q6", text: "Отправь армию на карту мира", reward: { food: 1500, gold: 120 }, check: s => (s.marches || []).length > 0 || (s.world || []).some(o => s.captured.includes(o.id)) },
  { id: "q7", text: "Проведи разведку объекта на карте", reward: { wood: 800, stone: 800, gold: 60 }, check: s => (s.scouted || []).length > 0 },
  { id: "q8", text: "Найми генерала в Зал генералов", reward: { iron: 1200, gold: 100 }, check: s => (s.generals || []).length > 0 },
];

/* ================= МИР: ТЕРРИТОРИИ И КАРТА ================= */
/* viewBox 0 0 1000 700. Пути — декоративные территории фракций. */

const TERRITORIES = [
  { id: "kageri", path: "M70,90 C120,40 260,40 320,90 C370,130 360,230 310,280 C250,330 120,320 80,260 C40,200 40,130 70,90 Z" },
  { id: "eizen", path: "M680,80 C740,30 880,40 930,100 C970,160 960,250 900,290 C830,330 700,320 670,250 C640,180 640,120 680,80 Z" },
  { id: "hikaris", path: "M390,220 C440,180 560,180 610,230 C660,280 650,380 590,430 C530,470 430,470 390,420 C340,370 340,270 390,220 Z" },
  { id: "arkvel", path: "M100,400 C160,350 290,360 340,420 C380,470 370,570 310,620 C250,660 130,650 90,590 C50,530 50,440 100,400 Z" },
  { id: "noktari", path: "M660,420 C720,370 860,380 910,440 C950,500 940,590 880,630 C810,670 690,660 650,590 C610,530 610,460 660,420 Z" },
];

const CAPITAL_POS = {
  kageri: { x: 190, y: 170 }, eizen: { x: 810, y: 160 }, hikaris: { x: 500, y: 320 },
  arkvel: { x: 200, y: 500 }, noktari: { x: 800, y: 520 },
};

/* Типы объектов на карте. */
const MAP_TYPES = {
  capital: { name: "Столица", icon: "👑" },
  castle: { name: "Замок", icon: "🏰" },
  fortress: { name: "Пограничная крепость", icon: "🛡️" },
  citadel: { name: "Военная цитадель", icon: "⚔️" },
  resource: { name: "Ресурсная территория", icon: "💎" },
  oasis: { name: "Оазис", icon: "🌴" },
  ruin: { name: "Руины", icon: "🗿" },
  lair: { name: "Логово чудовищ", icon: "🕳️" },
  // Дикие земли (странствия генералов)
  dungeon: { name: "Подземелье", icon: "🕳️", color: "#7c3aed" },
  cave: { name: "Пещера", icon: "⛰️", color: "#57534e" },
  peak: { name: "Гора", icon: "🗻", color: "#0e7490" },
  swamp: { name: "Топи", icon: "🌿", color: "#3f6212" },
  forest: { name: "Лес", icon: "🌲", color: "#15803d" },
  shrine: { name: "Святилище", icon: "⛩️", color: "#dc2626" },
  village: { name: "Поселение", icon: "🏮", color: "#f59e0b" },
  grove: { name: "Роща", icon: "🌳", color: "#16a34a" },
};

const CASTLE_NAMES = ["Клык", "Тень", "Железо", "Рассвет", "Буря", "Ворон", "Пепел", "Мороз", "Солнце", "Луна", "Гроза", "Клык Севера", "Полынь", "Ястреб", "Заря"];

/* ================= ХАРАКТЕРИСТИКИ ВОЙСК (здоровье, содержание, способности) ================= */

const CLS_SPECIAL = {
  inf:   { hpF: 2.2, upkeep: 1.2, special: "Стойкий строй: +10% защита при обороне захваченного объекта" },
  arch:  { hpF: 1.4, upkeep: 1.0, special: "Залп: игнорирует 25% защиты гарнизона цели" },
  cav:   { hpF: 1.6, upkeep: 1.8, special: "Натиск: +15% скорость марша" },
  mag:   { hpF: 1.1, upkeep: 1.5, special: "Сплэш: задевает до 20% гарнизона целиком" },
  beast: { hpF: 1.9, upkeep: 2.2, special: "Свирепость: +12% атака при потерях отряда" },
  scout: { hpF: 0.9, upkeep: 0.7, special: "Разведка: точные данные о гарнизоне и защите цели" },
  elite: { hpF: 2.4, upkeep: 2.6, special: "Лидер: −6% потери всему отряду" },
  cart:  { hpF: 1.2, upkeep: 0.5, special: "Обоз: +20% добычи в набегах" },
};

UNITS.forEach(u => {
  const cs = CLS_SPECIAL[u.cls] || CLS_SPECIAL.inf;
  u.hp = Math.round(30 + u.atk * 0.6 + u.def * 1.8 * cs.hpF);
  u.upkeep = Math.max(1, Math.round(u.cap * cs.upkeep)); // продовольствия в час за 1 юнита
  u.special = cs.special;
});

function totalUpkeep(s) {
  let f = 0;
  for (const [uid, n] of Object.entries(s.army)) {
    const u = unitDef(uid);
    if (u) f += u.upkeep * n;
  }
  return f;
}

/* ================= ДЕЙСТВИЯ НА КАРТЕ ================= */

const ACTIONS = {
  scout:     { name: "Разведка",  icon: "🔭", energy: 5,  desc: "Раскрывает гарнизон, защиту и добычу цели. Армия не отправляется." },
  attack:    { name: "Нападение", icon: "⚔️", desc: "Полный штурм: захват объекта при победе, трофеи и дань." },
  raid:      { name: "Грабёж",    icon: "💰", desc: "Быстрый набег: добыча без захвата. Объект остаётся, но потери выше." },
  siege:     { name: "Осада",     icon: "🪨", desc: "Медленный штурм стен: −30% защиты цели, зато ниже потери." },
  reinforce: { name: "Подкрепление", icon: "🛡️", desc: "Отправка войск в свой захваченный объект." },
  capture:   { name: "Захват",    icon: "🚩", desc: "Захват объекта по правилам. Столицы захватить нельзя." },
};
/* Типы, которые можно захватить. Столицы — нельзя. */
const CAPTURABLE_TYPES = ["castle", "fortress", "citadel", "resource", "oasis", "ruin"];

/* ================= ЭКИПИРОВКА ГЕНЕРАЛОВ ================= */

const EQUIP_ITEMS = [
  { id: "eq_sword1", slot: "weapon", name: "Клинок мастера", icon: "🗡️", cost: { gold: 60 }, params: { atk: 2 }, desc: "+2 личной атаки" },
  { id: "eq_sword2", slot: "weapon", name: "Двуручный меч", icon: "⚔️", cost: { gold: 150 }, params: { atk: 4, war: 1 }, desc: "+4 атаки, +1 военное дело" },
  { id: "eq_armor1", slot: "armor", name: "Кольчуга", icon: "🥋", cost: { gold: 60 }, params: { def: 2 }, desc: "+2 личной защиты" },
  { id: "eq_armor2", slot: "armor", name: "Доспех лорда", icon: "🛡️", cost: { gold: 150 }, params: { def: 4, cmdDef: 1 }, desc: "+4 защиты, +1 управление защитой" },
  { id: "eq_tal1", slot: "talisman", name: "Талисман удачи", icon: "🧿", cost: { gold: 50 }, params: { career: 2 }, desc: "+2 карьеры (больше опыта)" },
  { id: "eq_tal2", slot: "talisman", name: "Свиток предков", icon: "📜", cost: { gold: 140 }, params: { career: 3, medicine: 2 }, desc: "+3 карьеры, +2 медицины" },
];
const EQUIP_SLOTS = [
  { slot: "weapon", name: "Оружие", icon: "⚔️" },
  { slot: "armor", name: "Доспех", icon: "🛡️" },
  { slot: "talisman", name: "Талисман", icon: "🧿" },
];

/* ================= СПОСОБНОСТИ И ПАССИВЫ ГЕНЕРАЛОВ ================= */

const GENERAL_ABILITIES = {
  kageri: [
    { id: "ga_shadow", name: "Тень клана", icon: "🌑", desc: "+8% к добыче отряда" },
    { id: "ga_seal", name: "Печать страха", icon: "🔯", desc: "−5% потери войск при штурме" },
  ],
  eizen: [
    { id: "ga_blade", name: "Духовный клинок", icon: "⚔️", desc: "+10% атака отряда" },
    { id: "ga_oath", name: "Обет предков", icon: "🏮", desc: "−6% потери войск в бою" },
  ],
  arkvel: [
    { id: "ga_hunt", name: "Охотничий зов", icon: "🏹", desc: "+15% скорость марша" },
    { id: "ga_wild", name: "Дикая тропа", icon: "🌿", desc: "+10% добыча из оазисов и ресурсных зон" },
  ],
  noktari: [
    { id: "ga_port", name: "Эфирный портал", icon: "🔮", desc: "+25% скорость марша" },
    { id: "ga_crystal", name: "Кристальный щит", icon: "💎", desc: "−8% потери при обороне" },
  ],
  hikaris: [
    { id: "ga_dawn", name: "Дыхание рассвета", icon: "🌅", desc: "+12% атака отряда" },
    { id: "ga_sword", name: "Стойка мастера", icon: "⛩️", desc: "−7% потери войск при контрударе" },
  ],
};

const GENERAL_PASSIVES = [
  { param: "cmdAtk", name: "Управление атакой", desc: "+0.5% атака отряда за уровень" },
  { param: "cmdDef", name: "Управление защитой", desc: "+0.5% защита отряда за уровень" },
  { param: "medicine", name: "Медицина", desc: "−1% потери войск за уровень" },
  { param: "war", name: "Военное дело", desc: "+0.5% добыча за уровень" },
  { param: "career", name: "Карьера", desc: "+10% получаемого опыта за уровень" },
];

/* ================= РАСПОЛОЖЕНИЕ ЗДАНИЙ НА ЭКРАНЕ ЗАМКА ================= */
/* ring — концентрическое кольцо вокруг резиденции (0 — центр). */

const CITY_LAYOUT = [
  { id: "castle", ring: 0 },
  { id: "barracks", ring: 1 }, { id: "stable", ring: 1 }, { id: "archery", ring: 1 },
  { id: "smithy", ring: 1 }, { id: "wall", ring: 1 }, { id: "cannon", ring: 1 }, { id: "hospital", ring: 1 },
  { id: "farm", ring: 2 }, { id: "lumber", ring: 2 }, { id: "quarry", ring: 2 }, { id: "ironmine", ring: 2 },
  { id: "quarters", ring: 2 }, { id: "warehouse", ring: 2 },
  { id: "townhall", ring: 3 }, { id: "treasury", ring: 3 }, { id: "academy", ring: 3 }, { id: "university", ring: 3 },
  { id: "watchtower", ring: 3 }, { id: "market", ring: 3 }, { id: "hq", ring: 3 }, { id: "vault", ring: 3 }, { id: "mage_guild", ring: 3 },
];

/* ================= ФИЛЬТРЫ КАРТЫ И ТИТУЛЫ ================= */

const MAP_FILTERS = [
  { id: "all", name: "Все объекты", types: null },
  { id: "capital", name: "Столицы", types: ["capital"] },
  { id: "castle", name: "Замки", types: ["castle"] },
  { id: "fortress", name: "Крепости", types: ["fortress", "citadel"] },
  { id: "resource", name: "Ресурсы", types: ["resource", "oasis"] },
  { id: "ruin", name: "Руины", types: ["ruin"] },
  { id: "lair", name: "Логова", types: ["lair"] },
  { id: "explore", name: "Дикие земли", types: ["dungeon", "cave", "peak", "swamp", "forest", "shrine", "village", "grove"] },
  { id: "captured", name: "Мои объекты", types: "captured" },
];

const PLAYER_TITLES = [
  { lvl: 1, title: "Поселенец" }, { lvl: 3, title: "Воевода" }, { lvl: 5, title: "Барон" },
  { lvl: 7, title: "Лорд" }, { lvl: 10, title: "Магнат" }, { lvl: 13, title: "Кондотьер" },
  { lvl: 16, title: "Владыка" }, { lvl: 20, title: "Император" },
];
function playerTitle(lvl) {
  let t = PLAYER_TITLES[0].title;
  for (const p of PLAYER_TITLES) if (lvl >= p.lvl) t = p.title;
  return t;
}
function playerLevel(s) {
  let bsum = 0;
  for (const lvl of Object.values(s.buildings)) bsum += lvl;
  return 1 + Math.floor(bsum / 6);
}

/* ================= ПОДЗЕМЕЛЬЯ ГЕНЕРАЛОВ =================
   Пошаговая PvE-боевка: генерал спускается в подземелье, заходит за энергию,
   сражается с врагами из комнат, кастует фракционные умения, пьёт зелья.
   Награды: золото, ресурсы, опыт генералу, зелья, шанс артефакта и снаряжения.
   Снаряжение из подземелий попадает в сумку (equipBag) и экипируется в generalModal. */

const POTION_DEFS = [
  { id: "hp", name: "Зелье здоровья", icon: "🧪", heal: 80, buy: 45, desc: "+80 HP в бою подземелья" },
  { id: "mp", name: "Зелье маны", icon: "🔷", mana: 50, buy: 40, desc: "+50 маны в бою подземелья" },
];

/* Боевые умения генерала в подземелье (тратят ману). По одному на тип: атака / защита / лечение. */
const DUNGEON_SKILLS = {
  kageri: [
    { id: "k1", name: "Теневой удар", icon: "🌑", mp: 15, type: "attack", power: 1.8, desc: "180% урона тенью" },
    { id: "k2", name: "Покрыв тьмы", icon: "🌫️", mp: 12, type: "defense", power: 0.5, dur: 2, desc: "−50% урона 2 хода" },
    { id: "k3", name: "Пожирание душ", icon: "💜", mp: 18, type: "heal", power: 0.30, desc: "Восстановить 30% HP" },
  ],
  eizen: [
    { id: "e1", name: "Духовный клинок", icon: "⚔️", mp: 15, type: "attack", power: 1.8, desc: "180% урона духом" },
    { id: "e2", name: "Барьер предков", icon: "🏮", mp: 12, type: "defense", power: 0.5, dur: 2, desc: "−50% урона 2 хода" },
    { id: "e3", name: "Целебный свет", icon: "✨", mp: 18, type: "heal", power: 0.30, desc: "Восстановить 30% HP" },
  ],
  arkvel: [
    { id: "a1", name: "Залп из засады", icon: "🏹", mp: 15, type: "attack", power: 1.8, desc: "180% урона из засады" },
    { id: "a2", name: "Кора дуба", icon: "🌳", mp: 12, type: "defense", power: 0.5, dur: 2, desc: "−50% урона 2 хода" },
    { id: "a3", name: "Дыхание леса", icon: "🌿", mp: 18, type: "heal", power: 0.30, desc: "Восстановить 30% HP" },
  ],
  noktari: [
    { id: "n1", name: "Эфирный луч", icon: "🔮", mp: 15, type: "attack", power: 1.8, desc: "180% урона эфиром" },
    { id: "n2", name: "Кристальный щит", icon: "💎", mp: 12, type: "defense", power: 0.5, dur: 2, desc: "−50% урона 2 хода" },
    { id: "n3", name: "Резонанс", icon: "💠", mp: 18, type: "heal", power: 0.30, desc: "Восстановить 30% HP" },
  ],
  hikaris: [
    { id: "h1", name: "Клинок рассвета", icon: "🌅", mp: 15, type: "attack", power: 1.8, desc: "180% урона рассвета" },
    { id: "h2", name: "Стойка мастера", icon: "⛩️", mp: 12, type: "defense", power: 0.5, dur: 2, desc: "−50% урона 2 хода" },
    { id: "h3", name: "Дар жизни", icon: "☀️", mp: 18, type: "heal", power: 0.30, desc: "Восстановить 30% HP" },
  ],
};

/* ---------- СТИЛИ ДЫХАНИЯ (v14) ----------
   Личный стиль генерала: пассивный бонус + 2 уникальных боевых приёма.
   Стиль выдаётся случайно при найме; смена стиля — за золото.
   Приёмы повторяют формат DUNGEON_SKILLS (attack/defense/heal). */
const BREATHING_STYLES = [
  { id: "water", name: "Стиль Воды", icon: "🌊", color: "#38bdf8",
    passive: { def: 0.06 },
    skills: [
      { id: "wat1", name: "Первая форма: Water Surface Slash", icon: "🌊", mp: 15, type: "attack", power: 1.7, desc: "170% урона плавным рассечением" },
      { id: "wat2", name: "Шестая форма: Водоворот", icon: "🌀", mp: 12, type: "defense", power: 0.45, dur: 2, desc: "−45% урона 2 хода" },
    ] },
  { id: "flame", name: "Стиль Пламени", icon: "🔥", color: "#fb923c",
    passive: { atk: 0.07 },
    skills: [
      { id: "fla1", name: "Первая форма: Unknowing Fire", icon: "🔥", mp: 15, type: "attack", power: 1.8, desc: "180% урона пылающим рывком" },
      { id: "fla2", name: "Пятая форма: Пламя кости", icon: "☄️", mp: 20, type: "attack", power: 2.0, desc: "200% урона восходящим пламенем" },
    ] },
  { id: "thunder", name: "Стиль Грома", icon: "⚡", color: "#facc15",
    passive: { atk: 0.05 },
    skills: [
      { id: "thu1", name: "Первая форма: Thunderclap and Flash", icon: "⚡", mp: 18, type: "attack", power: 1.9, desc: "190% урона со скоростью молнии" },
      { id: "thu2", name: "Шестая форма: Rice Spirit", icon: "🌾", mp: 18, type: "heal", power: 0.22, desc: "Восстановить 22% HP" },
    ] },
  { id: "stone", name: "Стиль Камня", icon: "🪨", color: "#a8a29e",
    passive: { def: 0.09 },
    skills: [
      { id: "sto1", name: "Первая форма: Stone Slash", icon: "🪨", mp: 14, type: "attack", power: 1.6, desc: "160% урона каменным ударом" },
      { id: "sto2", name: "Сердце скалы", icon: "⛰️", mp: 14, type: "defense", power: 0.55, dur: 2, desc: "−55% урона 2 хода" },
    ] },
  { id: "mist", name: "Стиль Тумана", icon: "🌫️", color: "#94a3b8",
    passive: { atk: 0.02, def: 0.04 },
    skills: [
      { id: "mis1", name: "Пыльная буря", icon: "🌪️", mp: 16, type: "attack", power: 1.7, desc: "170% урона вихрем пыли" },
      { id: "mis2", name: "Стена тумана", icon: "🌫️", mp: 12, type: "defense", power: 0.5, dur: 2, desc: "−50% урона 2 хода" },
    ] },
  { id: "serpent", name: "Стиль Змеи", icon: "🐍", color: "#34d399",
    passive: { atk: 0.06 },
    skills: [
      { id: "ser1", name: "Кольца змеи", icon: "🐍", mp: 16, type: "attack", power: 1.75, desc: "175% урона извивающимся ударом" },
      { id: "ser2", name: "Скольжение змеи", icon: "〰️", mp: 15, type: "heal", power: 0.20, desc: "Восстановить 20% HP" },
    ] },
  { id: "flower", name: "Стиль Цветка", icon: "🌸", color: "#f472b6",
    passive: { atk: 0.04, def: 0.04 },
    skills: [
      { id: "flo1", name: "Танец бабочки", icon: "🦋", mp: 15, type: "attack", power: 1.65, desc: "165% урона лёгким танцем" },
      { id: "flo2", name: "Лепестковая буря", icon: "🌸", mp: 19, type: "attack", power: 1.85, desc: "185% урона вихрем лепестков" },
    ] },
  { id: "dawn", name: "Стиль Рассвета", icon: "🌅", color: "#f97316",
    passive: { atk: 0.08, hp: -0.03 },
    skills: [
      { id: "daw1", name: "Танец огненного бога", icon: "🔥", mp: 24, type: "attack", power: 2.1, desc: "210% урона ритуальным танцем" },
      { id: "daw2", name: "Солнечный ореол", icon: "☀️", mp: 20, type: "heal", power: 0.25, desc: "Восстановить 25% HP" },
    ] },
];
const BREATHING_STYLE_COST = { gold: 300 };

/* Враги по тирам подземелий (не-боссы). Боссы — в DUNGEON_BOSSES. */
const DUNGEON_ENEMIES = {
  1: [
    { id: "goblin", name: "Гоблин-застрельщик", icon: "👺", hp: 60, atk: 14, def: 4 },
    { id: "bat", name: "Летучая мышь", icon: "🦇", hp: 45, atk: 16, def: 2 },
    { id: "skeleton", name: "Скелет-воин", icon: "💀", hp: 70, atk: 12, def: 6 },
    { id: "slime", name: "Кислотный слизень", icon: "🟢", hp: 80, atk: 10, def: 3 },
  ],
  2: [
    { id: "orc", name: "Орк-берсерк", icon: "👹", hp: 130, atk: 24, def: 10 },
    { id: "spider_d", name: "Гигантский паук", icon: "🕷️", hp: 110, atk: 28, def: 8 },
    { id: "ghost", name: "Бледный призрак", icon: "👻", hp: 100, atk: 26, def: 12 },
  ],
  3: [
    { id: "troll", name: "Пещерный тролль", icon: "🧌", hp: 240, atk: 38, def: 18 },
    { id: "golem_d", name: "Каменный голем", icon: "🗿", hp: 280, atk: 32, def: 26 },
    { id: "wyvern", name: "Виверна", icon: "🐉", hp: 220, atk: 42, def: 16 },
  ],
  4: [
    { id: "wraith_k", name: "Король-призрак", icon: "👑", hp: 420, atk: 52, def: 24 },
    { id: "demon", name: "Демон бездны", icon: "😈", hp: 480, atk: 56, def: 22 },
    { id: "drake_d", name: "Дракон-мученик", icon: "🐲", hp: 520, atk: 50, def: 28 },
  ],
  5: [
    { id: "tengu_d", name: "Тэнгу-небесный воин", icon: "🐦‍⬛", hp: 570, atk: 61, def: 27 },
    { id: "hydra_d", name: "Гидра из топей", icon: "🐉", hp: 630, atk: 57, def: 30 },
    { id: "lich_d", name: "Лич-архимаг", icon: "🧙", hp: 545, atk: 65, def: 25 },
  ],
};

/* Боссы — последняя комната каждого подземелья. */
const DUNGEON_BOSSES = {
  1: { id: "goblin_king", name: "Король гоблинов", icon: "👺", hp: 170, atk: 22, def: 8, boss: true },
  2: { id: "orc_warlord", name: "Орк-полководец", icon: "👹", hp: 340, atk: 38, def: 16, boss: true },
  3: { id: "bone_dragon", name: "Костяной дракон", icon: "☠️", hp: 540, atk: 52, def: 26, boss: true },
  4: { id: "abyssal_lord", name: "Повелитель бездны", icon: "🔥", hp: 780, atk: 60, def: 32, boss: true },
  5: { id: "void_king", name: "Король Пустоты", icon: "🌑", hp: 900, atk: 68, def: 32, boss: true },
};

/* Пять подземелий. Вход — за энергию. reqLvl — уровень генерала.
   reward.gold — [min,max]; res — ресурсы; xp — опыт генералу; potions — зелья;
   artTier — тир пула артефактов; artChance/equipChance — шансы дропа. */
const DUNGEONS = [
  {
    id: "dg_goblin", name: "Пещеры гоблинов", icon: "🕳️", tier: 1,
    energy: 8, reqLvl: 1, rooms: 3, floors: 3,
    desc: "Сырые тоннели под холмами. Гоблины копят там руду и похищают скот.",
    reward: { gold: [120, 200], res: { iron: 200, food: 150 }, xp: 50, potions: { hp: 1 }, artTier: 1, artChance: 0.15, equipChance: 0.25 },
  },
  {
    id: "dg_orc", name: "Ущелье орков", icon: "⛰️", tier: 2,
    energy: 14, reqLvl: 3, rooms: 3, floors: 5,
    desc: "Скальные ущелья, где орки куют оружие из костей павших врагов.",
    reward: { gold: [280, 420], res: { iron: 400, stone: 300 }, xp: 120, potions: { hp: 1, mp: 1 }, artTier: 2, artChance: 0.25, equipChance: 0.35 },
  },
  {
    id: "dg_wyvern", name: "Гнездо виверн", icon: "🐉", tier: 3,
    energy: 22, reqLvl: 6, rooms: 4, floors: 7,
    desc: "Гнёзда виверн в высотных пещерах. Воздух пропитан серой и страхом.",
    reward: { gold: [520, 760], res: { iron: 700, wood: 500 }, xp: 260, potions: { hp: 2 }, artTier: 3, artChance: 0.35, equipChance: 0.45 },
  },
  {
    id: "dg_beacon", name: "Маятник бездны", icon: "🔥", tier: 4,
    energy: 32, reqLvl: 10, rooms: 4, floors: 10,
    desc: "Разлом к бездне. Демоны охраняют древний маятник, качающий миры.",
    reward: { gold: [900, 1400], res: { iron: 1200, gold: 200 }, xp: 520, potions: { hp: 2, mp: 2 }, artTier: 4, artChance: 0.50, equipChance: 0.60 },
  },
  {
    id: "dg_void", name: "Трон Пустотного Короля", icon: "🌌", tier: 5,
    energy: 45, reqLvl: 15, rooms: 5, floors: 12,
    desc: "Трон на краю реальностей. Король Пустоты сплетёт миры из костей павших героев.",
    reward: { gold: [1600, 2400], res: { iron: 1800, gold: 350 }, xp: 950, potions: { hp: 3, mp: 3 }, artTier: 5, artChance: 0.65, equipChance: 0.75 },
  },
];

function dungeonById(id) {
  const d = DUNGEONS.find(x => x.id === id);
  if (d) return d;
  // боевые локации диких земель тоже «подземелья» для боя генерала
  const l = WORLD_LOCS.find(x => x.id === id && x.kind === "combat");
  return l || null;
}
function dungeonEnemy(id) {
  for (const t of Object.keys(DUNGEON_ENEMIES)) {
    const f = DUNGEON_ENEMIES[t].find(e => e.id === id);
    if (f) return f;
  }
  for (const t of Object.keys(DUNGEON_BOSSES)) if (DUNGEON_BOSSES[t].id === id) return DUNGEON_BOSSES[t];
  return null;
}
/* ================= ДИКИЕ ЗЕМЛИ: СТРАНСТВИЯ ГЕНЕРАЛА ================= */
/* Мирная карта расширена дикими землями: подземелья, пещеры, вершины, топи,
   леса, святилища и поселения. Генерал странствует между ними, исследует,
   сражается с дикими чудовищами и получает добычу. Монстры — в духе классических
   стратегий (гоблины, орки, тролли, циклопы, минотавры, медузы, личи, гидры,
   демоны, вампиры, ангелы), но с аниме-именами и образами. */

const WILD_MONSTERS = [
  // Тир 1
  { id: "goblin_scav", name: "Гоблин-падальщик", icon: "👺", tier: 1, hp: 75, atk: 15, def: 5, color: "#84cc16", desc: "Мелкий юркий гоблин с ржавым тесаком. Ходит стаей и крадёт всё блестящее." },
  { id: "plague_rat", name: "Крыса-падальщик", icon: "🐀", tier: 1, hp: 70, atk: 17, def: 4, color: "#a16207", desc: "Чумная крыра размером с пса. Перегрызает даже канаты мостов." },
  { id: "kodama", name: "Кодама-дух", icon: "🌱", tier: 1, hp: 90, atk: 13, def: 7, color: "#22c55e", desc: "Дух-росток из старого леса. Безобиден, пока не тронешь его рощу." },
  // Тир 2
  { id: "kappa", name: "Каппа-болотник", icon: "🐢", tier: 2, hp: 130, atk: 25, def: 13, color: "#0ea5e9", desc: "Водяной демон болот. Тянет путников на дно и крадёт чашу на голове." },
  { id: "tanuki", name: "Тануки-плут", icon: "🦝", tier: 2, hp: 120, atk: 28, def: 10, color: "#b45309", desc: "Зверь-перевертыш. Обманывает охотников и подменяет трофеи листвой." },
  { id: "bone_archer", name: "Костяной лучник", icon: "💀", tier: 2, hp: 110, atk: 30, def: 8, color: "#cbd5e1", desc: "Воин-скелет с луком из ребра дракона. Стреляет из темноты." },
  { id: "mantis", name: "Богомол-серп", icon: "🦗", tier: 2, hp: 115, atk: 29, def: 9, color: "#65a30d", desc: "Гигантский богомол с клинками вместо лап. Режет доспех, как бумагу." },
  // Тир 3
  { id: "raiju", name: "Райдзю-громовник", icon: "⚡", tier: 3, hp: 240, atk: 42, def: 18, color: "#facc15", desc: "Тигр, рождённый в грозе. Его рычание раскалывается на молнии." },
  { id: "yuki_onna", name: "Юки-онна", icon: "❄️", tier: 3, hp: 230, atk: 40, def: 20, color: "#7dd3fc", desc: "Снежная женщина. Её взгляд замораживает кровь, а дыхание — сердца." },
  { id: "cyclops", name: "Циклоп-кузнец", icon: "👁️", tier: 3, hp: 280, atk: 38, def: 22, color: "#f97316", desc: "Одноглазый великан, кующий оружие в кратерах спящих вулканов." },
  { id: "orc_war", name: "Орк-воевода", icon: "👹", tier: 3, hp: 260, atk: 40, def: 19, color: "#dc2626", desc: "Орк в шкурах врагов. Воюет за честь и куёт цепи из трофеев." },
  // Тир 4
  { id: "minotaur", name: "Минотавр-лабиринтный", icon: "🐂", tier: 4, hp: 460, atk: 55, def: 26, color: "#92400e", desc: "Рогатый гигант, хранитель кривых лабиринтов. Из него нет выхода." },
  { id: "medusa", name: "Медуза из туманов", icon: "🐍", tier: 4, hp: 430, atk: 58, def: 24, color: "#10b981", desc: "Змеиные волосы и взгляд, превращающий в камень. Туман — её плащ." },
  { id: "salamander", name: "Саламандра магмы", icon: "🦎", tier: 4, hp: 440, atk: 56, def: 25, color: "#ef4444", desc: "Ящер, живущий в лаве. Чешуя раскалена, кровь — магма." },
  { id: "bone_dragon_w", name: "Костяной дракон", icon: "☠️", tier: 4, hp: 480, atk: 52, def: 28, color: "#d6d3d1", desc: "Восставший дракон-нежить. Дыхание — ледяная смерть." },
  // Тир 5
  { id: "tengu", name: "Тэнгу-небесный воин", icon: "🐦‍⬛", tier: 5, hp: 620, atk: 66, def: 30, color: "#6366f1", desc: "Крылый горный демон со стальным веером. Сшибает ветер с вершин." },
  { id: "hydra", name: "Гидра из топей", icon: "🐉", tier: 5, hp: 680, atk: 62, def: 32, color: "#059669", desc: "Девятиголовая гидра. Отрежешь голову — вырастут две." },
  { id: "kraken_spawn", name: "Порождение krakena", icon: "🐙", tier: 5, hp: 640, atk: 68, def: 28, color: "#7c3aed", desc: "Щупальце самого krakena, оторванное в бездне. Всё ещё живо." },
  { id: "lich", name: "Лич-архимаг", icon: "🧙", tier: 5, hp: 600, atk: 70, def: 26, color: "#8b5cf6", desc: "Бессмертный маг в короне. Его слово — приговор, его жест — некроз." },
  // Тир 6
  { id: "abyss_demon", name: "Демон бездны", icon: "😈", tier: 6, hp: 800, atk: 78, def: 36, color: "#be123c", desc: "Древний демон из разлома. Пламя его крыльев гаснет только в крови." },
  { id: "blood_vampire", name: "Вампир кровавой луны", icon: "🧛", tier: 6, hp: 780, atk: 80, def: 34, color: "#9f1239", desc: "Аристократ ночи. Пьёт лунный свет и воспоминания своих жертв." },
  { id: "phoenix", name: "Багряный феникс", icon: "🔥", tier: 6, hp: 820, atk: 76, def: 35, color: "#f59e0b", desc: "Птица пламени. Сгорает и возрождается в пепле каждый рассвет." },
  // Тир 7
  { id: "fallen_angel", name: "Падший ангел", icon: "👼", tier: 7, hp: 1000, atk: 92, def: 40, color: "#eab308", desc: "Изгнанный с небес. Меч из пламени помнит его клятву — и проклятие." },
];

function wildMonsterById(id) { return WILD_MONSTERS.find(m => m.id === id); }

/* Награда за зачистку локации тира t. */
function locReward(t) {
  return {
    gold: [120 + 90 * t, 220 + 150 * t],
    res: { iron: 100 + 60 * t, stone: 60 + 40 * t, wood: 40 + 30 * t },
    xp: 55 + 42 * t,
    potions: t >= 5 ? { hp: 1, mp: 1 } : (t >= 3 ? { hp: 1 } : {}),
    artTier: Math.min(5, Math.ceil(t * 0.8)),
    artChance: Math.min(0.42, 0.12 + 0.03 * t),
    equipChance: Math.min(0.55, 0.20 + 0.035 * t),
  };
}

/* Боевые локации: enemies — пул чудовищ, boss — последний страж.
   rooms = 2 + floor(tier/2); последняя комната — босс (множители x1.9 HP, x1.2 ATK). */
const WORLD_LOCS = [
  {
    id: "loc_goblin_ravine", type: "dungeon", kind: "combat", icon: "👺", tier: 1, x: 175, y: 45,
    name: "Гоблинская расщелина", enemies: ["goblin_scav", "plague_rat"],
    boss: { name: "Кобун, Гоблин-Король", icon: "👑" },
    desc: "Тесные тоннели под холмами: гоблины копят ржавое железо и похищают скот у трактов.",
    reward: locReward(1),
  },
  {
    id: "loc_raiju_peak", type: "peak", kind: "combat", icon: "⚡", tier: 3, x: 310, y: 45,
    name: "Грозовая вершина Райдзю", enemies: ["raiju"],
    boss: { name: "Райдзю-Патриарх", icon: "🌩️" },
    desc: "Вершина, вечно укрытая грозовыми тучами. На ней живёт тигр-шторм.",
    reward: locReward(3),
  },
  {
    id: "loc_bone_cavern", type: "cave", kind: "combat", icon: "☠️", tier: 4, x: 560, y: 55,
    name: "Пещера Костяного Дракона", enemies: ["bone_dragon_w", "bone_archer"],
    boss: { name: "Древний Костяной Дракон", icon: "🦴" },
    desc: "Костяные гроты, где спит дракон-нежить, охраняя кучу краденого золота.",
    reward: locReward(4),
  },
  {
    id: "loc_lich_necropolis", type: "dungeon", kind: "combat", icon: "💀", tier: 5, x: 775, y: 65,
    name: "Некрополь Лич-Короля", enemies: ["lich", "bone_archer"],
    boss: { name: "Лич-Король Нежити", icon: "👑" },
    desc: "Чёрные башни над полями битв. Лич-Король собирает армии павших.",
    reward: locReward(5),
  },
  {
    id: "loc_medusa_swamp", type: "swamp", kind: "combat", icon: "🐍", tier: 4, x: 950, y: 195,
    name: "Туманные топи Медузы", enemies: ["medusa"],
    boss: { name: "Медуза-Царица", icon: "🐍" },
    desc: "Топи, где туман скрывает каменные статуи путников. Это не статуи.",
    reward: locReward(4),
  },
  {
    id: "loc_yuki_cave", type: "cave", kind: "combat", icon: "❄️", tier: 3, x: 55, y: 210,
    name: "Ледяная пещера Юки-Онны", enemies: ["yuki_onna"],
    boss: { name: "Снежная Королева Юки", icon: "👸" },
    desc: "Пещера, где снег не тает веками. Говорят, она плавит его взглядом влюблённых.",
    reward: locReward(3),
  },
  {
    id: "loc_minotaur_labyrinth", type: "dungeon", kind: "combat", icon: "🐂", tier: 4, x: 405, y: 335,
    name: "Лабиринт Минотавра-Царя", enemies: ["minotaur"],
    boss: { name: "Минотавр-Царь Лабиринта", icon: "🐂" },
    desc: "Кривые коридоры, что меняются каждую ночь. В центре — рогатый царь.",
    reward: locReward(4),
  },
  {
    id: "loc_phoenix_peak", type: "peak", kind: "combat", icon: "🔥", tier: 6, x: 60, y: 470,
    name: "Багровая вершина Феникса", enemies: ["phoenix"],
    boss: { name: "Багряный Феникс", icon: "🔥" },
    desc: "Вулканический пик, пылающий даже под снегом. Перья феникса — величайшая награда.",
    reward: locReward(6),
  },
  {
    id: "loc_cyclops_cavern", type: "cave", kind: "combat", icon: "👁️", tier: 3, x: 350, y: 625,
    name: "Пещера Циклопа-Кузнеца", enemies: ["cyclops", "goblin_scav"],
    boss: { name: "Циклоп-Чёрный Кузнец", icon: "🔨" },
    desc: "Подземная кузня: молоты циклопов слышно за три долины.",
    reward: locReward(3),
  },
  {
    id: "loc_fallen_angel_altar", type: "ruin", kind: "combat", icon: "👼", tier: 7, x: 475, y: 555,
    name: "Алтарь Падшего Ангела", enemies: ["fallen_angel"],
    boss: { name: "Падший Ангел-Страж", icon: "⚔️" },
    desc: "Древний алтарь на краю бездны. Ангел-изгнанник стережёт запечатанную дверь.",
    reward: locReward(7),
  },
  {
    id: "loc_hydra_swamp", type: "swamp", kind: "combat", icon: "🐉", tier: 5, x: 625, y: 645,
    name: "Топи Гидры", enemies: ["hydra"],
    boss: { name: "Девятиголовая Гидра", icon: "🐉" },
    desc: "Чёрная вода, девять теней и болотная свирепость. Гидра растёт здесь с древних времён.",
    reward: locReward(5),
  },
  {
    id: "loc_demon_rift", type: "dungeon", kind: "combat", icon: "😈", tier: 6, x: 930, y: 455,
    name: "Разлом Демона Бездны", enemies: ["abyss_demon"],
    boss: { name: "Демон-Лорд Бездны", icon: "🔱" },
    desc: "Трещина в земле, из которой сочится адский жар. Демоны строят там мосты в мир живых.",
    reward: locReward(6),
  },
  {
    id: "loc_kraken_cave", type: "cave", kind: "combat", icon: "🐙", tier: 5, x: 240, y: 640,
    name: "Коралловая пещера krakena", enemies: ["kraken_spawn"],
    boss: { name: "Мурена Бездны", icon: "🌊" },
    desc: "Затопленные гроты, где водоросли спутаны со щупальцами. krakena спит где-то глубже.",
    reward: locReward(5),
  },
  {
    id: "loc_tengu_fortress", type: "dungeon", kind: "combat", icon: "☁️", tier: 5, x: 610, y: 420,
    name: "Облачная твердыня Тэнгу", enemies: ["tengu"],
    boss: { name: "Тэнгу-Магистр Небес", icon: "🌪️" },
    desc: "Храм на пике, скрытый облаками. Тэнгу охраняют ветры и древние свитки.",
    reward: locReward(5),
  },
  {
    id: "loc_salamander_cave", type: "cave", kind: "combat", icon: "🦎", tier: 4, x: 505, y: 472,
    name: "Магмовая пещера Саламандры", enemies: ["salamander"],
    boss: { name: "Магма-Саламандра", icon: "🌋" },
    desc: "Гроты над лавовыми реками. Саламандры плавят в жерлах rudу.",
    reward: locReward(4),
  },
  {
    id: "loc_vampire_castle", type: "dungeon", kind: "combat", icon: "🧛", tier: 6, x: 820, y: 620,
    name: "Замок Кровавой Луны", enemies: ["blood_vampire"],
    boss: { name: "Граф Кровавой Луны", icon: "🌙" },
    desc: "Чёрный шпиль в пустошах. Каждая ночь в нём на одну свечу меньше — и на одного гостя больше.",
    reward: locReward(6),
  },
  // ---- Утилитарные локации (без боя: бонусы, исцеление, разведка, добыча) ----
  {
    id: "loc_kitsune_shrine", type: "shrine", kind: "shrine", icon: "🦊", tier: 2, x: 430, y: 90,
    name: "Святилище Девятихвостой Лисы",
    desc: "Старый храм под сакурой. Лиса-хранитель благословляет странников и прогоняет усталость.",
    effect: { heal: true, energy: 4, buff: { atkPct: 12, defPct: 12, ms: 2 * 3600 * 1000 } }, cd: 30 * 60 * 1000,
  },
  {
    id: "loc_wind_torii", type: "shrine", kind: "shrine", icon: "🌪️", tier: 2, x: 352, y: 152,
    name: "Врата Торий Духа Ветра",
    desc: "Алые врата на холме: ветер шепчет имена тех, кто войдёт внутрь.",
    effect: { heal: true, energy: 4, buff: { atkPct: 10, defPct: 14, ms: 2 * 3600 * 1000 } }, cd: 30 * 60 * 1000,
  },
  {
    id: "loc_deer_grove", type: "grove", kind: "grove", icon: "🦌", tier: 2, x: 600, y: 330,
    name: "Роща Оленя-Духа",
    desc: "Тихая роща, где оленьи духи делятся дарами леса с достойными.",
    effect: { heal: true, res: { wood: 260, food: 200, gold: 120 } }, cd: 40 * 60 * 1000,
  },
  {
    id: "loc_oni_village", type: "village", kind: "village", icon: "👹", tier: 3, x: 935, y: 85,
    name: "Деревня Масок Они",
    desc: "Деревня они в масках.",
    effect: { heal: true, reveal: 2, gold: [200, 350] }, cd: 60 * 60 * 1000,
  },
  {
    id: "loc_catspa_village", type: "village", kind: "village", icon: "🐱", tier: 1, x: 940, y: 625,
    name: "Деревня Горячих Источников",
    desc: "Кошачья деревня у гейзеров: пар исцеляет раны, а сны сбываются.",
    effect: { heal: true, energy: 5, reveal: 1 }, cd: 60 * 60 * 1000,
  },
  {
    id: "loc_tanuki_grove", type: "forest", kind: "forest", icon: "🦝", tier: 1, x: 65, y: 95,
    name: "Бамбуковая роща Тануки",
    desc: "Тануки заготавливают бамбук и делятся с путниками — но только кажется.",
    effect: { res: { wood: 220, food: 120 } }, cd: 35 * 60 * 1000,
  },
  {
    id: "loc_kodama_grove", type: "forest", kind: "forest", icon: "🌱", tier: 1, x: 665, y: 55,
    name: "Золотой лес Кодама",
    desc: "Духи-кодама поют в золотых кронах, а под деревьями растёт съедобный корень.",
    effect: { res: { food: 180, gold: 90 } }, cd: 35 * 60 * 1000,
  },
  {
    id: "loc_ninja_monkeys", type: "forest", kind: "forest", icon: "🐒", tier: 2, x: 45, y: 620,
    name: "Бамбуковый лес Ниндзя-Обезьян",
    desc: "Обезьяны-ниндзя крадут железо и прячут его в дуплах. Хитрые — но щедрые.",
    effect: { res: { iron: 90, gold: 120 } }, cd: 35 * 60 * 1000,
  },
];

function worldLocById(id) { return WORLD_LOCS.find(l => l.id === id); }

/* Скорость и время странствия генерала. */
const JOURNEY_CFG = { msPerUnit: 550, minMs: 15000 };
const WILD_COOLDOWN = 90 * 60000; // 90 минут: стражи зачищенной дикой земли возрождаются

/* ================= МИРОВЫЕ СОБЫТИЯ И ПОГОДА =================
   Каждые несколько часов на мире может вспыхнуть событие (караван, фестиваль,
   миграция драконов…) и смениться погода. События дают баффы/дебаффы экономике,
   погода влияет на урон в подземельях. */

const WORLD_EVENTS = [
  { id: "caravan", name: "Караван купцов", icon: "🐫", desc: "+20% добыча ресурсов", effect: { prod: 0.2 }, dur: 6 * 3600000, weight: 30 },
  { id: "festival", name: "Фестиваль урожая", icon: "🎆", desc: "+15% доход золота", effect: { gold: 0.15 }, dur: 4 * 3600000, weight: 25 },
  { id: "dragon_migration", name: "Миграция драконов", icon: "🐉", desc: "+25% шанс артефактов в подземельях", artChance: 0.25, dur: 8 * 3600000, weight: 15 },
  { id: "moon_festival", name: "Праздник луны", icon: "🌕", desc: "+30% опыт генералов", effect: { genXp: 0.3 }, dur: 6 * 3600000, weight: 12 },
  { id: "storm_front", name: "Фронт бурь", icon: "⛈️", desc: "−10% атака войск", effect: { atk: -0.1 }, dur: 4 * 3600000, weight: 10, bad: true },
  { id: "plague", name: "Эпизоотия", icon: "☠️", desc: "−10% добыча ресурсов", effect: { prod: -0.1 }, dur: 5 * 3600000, weight: 8, bad: true },
];

const WEATHER = [
  { id: "clear", name: "Ясно", icon: "☀️", dmgMul: 1.0, weight: 40 },
  { id: "rain", name: "Дождь", icon: "🌧️", dmgMul: 0.95, weight: 20 },
  { id: "storm", name: "Буря", icon: "⛈️", dmgMul: 0.9, weight: 12 },
  { id: "heat", name: "Жара", icon: "🔥", dmgMul: 1.08, weight: 10 },
  { id: "fog", name: "Туман", icon: "🌫️", dmgMul: 0.95, weight: 12 },
  { id: "wind", name: "Ветер", icon: "💨", dmgMul: 1.0, weight: 16 },
];

function weatherById(id) { return WEATHER.find(w => w.id === id) || null; }

/* ================= РЕЙДЫ ВЛАДЫК (АСИНХРОННЫЙ PVP) =================
   Соперники-владыки генерируются детерминированно на неделю вперёд.
   Атака: твоя сила (постройки+генералы+армия+артефакты) против силы владыки.
   Победа = % его склада. Набеги: 5 в день, кулдаун 12ч на владыку. */

const RAID_CFG = { daily: 5, cooldown: 12 * 3600000, count: 6 };

const RAID_NAMES = [
  "Акаци Чёрный Ветер", "Сэйро Урагана", "Мирра Nightbloom", "Кайто Пепельный",
  "Юна Тихий Шторм", "Дрен Каменный Щит", "Люмина Заря", "Тарг Грозный",
  "Сора Лунный Серп", "Рендо Стальной", "Элиса Ветер Severs", "Гром Маркграф",
];
const RAID_ICONS = ["🏰", "⚔️", "🐉", "🌙", "🔥", "🌊", "🗼", "🦅", "🌸", "🛡️", "🌪️", "⚡"];

function weekSeed() { return Math.floor(Date.now() / (7 * 86400000)); }

/* Детерминированный ГПСЧ (mulberry32) — одни и те же владыки всю неделю. */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ================= ДОСТИЖЕНИЯ И ТИТУЛЫ =================
   30+ достижений: каждое выполнено — титул и постоянный бонус в effectMult.
   Плюс ежедневная серия входов (streak) с растущей наградой (кап 7 дней). */

const ACHIEVEMENTS = [
  // Строительство
  { id: "build_any", name: "Первый камень", icon: "🧱", desc: "Иметь 5 построек любого уровня", check: s => Object.values(s.buildings || {}).filter(l => l > 0).length >= 5, bonus: { buildSpeed: 0.01 }, title: "Зодчий" },
  { id: "build_10", name: "Разорение lands", icon: "🏗️", desc: "Иметь 10 построек любого уровня", check: s => Object.values(s.buildings || {}).filter(l => l > 0).length >= 10, bonus: { buildSpeed: 0.02 }, title: "Зодчий" },
  { id: "build_20", name: "Град-крепость", icon: "🏯", desc: "Иметь 16 построек любого уровня", check: s => Object.values(s.buildings || {}).filter(l => l > 0).length >= 16, bonus: { buildSpeed: 0.04 }, title: "Градоначальник" },
  { id: "townhall3", name: "Управление", icon: "🏛️", desc: "Ратуша 3 уровня", check: s => (s.buildings.townhall || 0) >= 3, bonus: { gold: 0.02 }, title: "Управитель" },
  { id: "market2", name: "Купец", icon: "⚖️", desc: "Рынок 2 уровня", check: s => (s.buildings.market || 0) >= 2, bonus: { loot: 0.02 }, title: "Купец" },
  { id: "guild3", name: "Магистр", icon: "🔮", desc: "Гильдия магов 3 уровня", check: s => (s.buildings.mage_guild || 0) >= 3, bonus: { skillPower: 0.03 }, title: "Магистр" },
  { id: "wall3", name: "Бастион", icon: "🧱", desc: "Стена 3 уровня", check: s => (s.buildings.wall || 0) >= 3, bonus: { def: 0.02 }, title: "Бастион" },
  // Армия
  { id: "army_20", name: "Дружина", icon: "⚔️", desc: "Подготовь 20 воинов", check: s => Object.values(s.trainedTotal || {}).reduce((a, b) => a + b, 0) >= 20, bonus: { atk: 0.01 }, title: "Капитан" },
  { id: "army_100", name: "Полк", icon: "🛡️", desc: "Подготовь 100 воинов", check: s => Object.values(s.trainedTotal || {}).reduce((a, b) => a + b, 0) >= 100, bonus: { atk: 0.02 }, title: "Полковник" },
  { id: "army_500", name: "Легион", icon: "🏴", desc: "Подготовь 500 воинов", check: s => Object.values(s.trainedTotal || {}).reduce((a, b) => a + b, 0) >= 500, bonus: { atk: 0.04 }, title: "Маршал" },
  { id: "power_800", name: "Стальная сила", icon: "💪", desc: "Сила армии (атк+защ) 800+", check: s => { const p = armyPower(s); return p.atk + p.def >= 800; }, bonus: { losses: -0.02 }, title: "Непобедимый" },
  // Подземелья
  { id: "dg_first", name: "Первый спуск", icon: "🕳️", desc: "Победи в подземелье", check: s => (s.dungeonStats || {}).wins >= 1, bonus: { loot: 0.01 }, title: "Искатель" },
  { id: "dg_10", name: "Подземный исследователь", icon: "🔦", desc: "10 побед в подземельях", check: s => (s.dungeonStats || {}).wins >= 10, bonus: { loot: 0.02 }, title: "Искатель глубин" },
  { id: "dg_50", name: "Повелитель глубин", icon: "🌋", desc: "50 побед в подземельях", check: s => (s.dungeonStats || {}).wins >= 50, bonus: { loot: 0.05 }, title: "Повелитель глубин" },
  { id: "dg_all5", name: "Покоритель пяти бездн", icon: "🌌", desc: "Пройди все 5 подземелий (⭐ на карточках)", check: s => DUNGEONS.every(d => (s.cleared || {})[d.id]), bonus: { loot: 0.05 }, title: "Покоритель бездн" },
  { id: "depth_5", name: "Глубже!", icon: "⬇️", desc: "Достигни 5 этажа подземелья", check: s => (s.depthRecord || 0) >= 5, bonus: { atk: 0.01 }, title: "Родокопатель" },
  { id: "depth_8", name: "Бездна зовёт", icon: "🌀", desc: "Достигни 8 этажа подземелья", check: s => (s.depthRecord || 0) >= 8, bonus: { atk: 0.03 }, title: "Ходящая бездна" },
  { id: "kills_100", name: "Охотник", icon: "🏹", desc: "Убей 100 чудовищ", check: s => (s.monsterKills || 0) + Object.values(s.kills || {}).reduce((a, b) => a + b, 0) >= 100, bonus: { loot: 0.02 }, title: "Охотник" },
  // Артефакты
  { id: "art_10", name: "Коллекционер", icon: "📦", desc: "10 артефактов", check: s => Object.keys(s.artifacts || {}).length >= 10, bonus: { luck: 0.02 }, title: "Коллекционер" },
  { id: "art_30", name: "Собиратель реликвий", icon: "🏺", desc: "30 артефактов", check: s => Object.keys(s.artifacts || {}).length >= 30, bonus: { luck: 0.05 }, title: "Реликварий" },
  { id: "art_legend", name: "Легенда", icon: "✨", desc: "Первый легендарный артефакт", check: s => Object.keys(s.artifacts || {}).some(id => { const a = ARTIFACTS.find(x => x.id === id); return a && a.rarity === "legendary"; }), bonus: { skillPower: 0.02 }, title: "Легенда" },
  { id: "set_first", name: "Сборщик", icon: "🔨", desc: "Собери первый сет-артефакт", check: s => !!(s.artifacts || {}).statue_of_legion || !!(s.artifacts || {}).dragons_father_strength || !!(s.artifacts || {}).undead_kings_cloak, bonus: { loot: 0.02 }, title: "Сборщик" },
  // Мир
  { id: "cap_3", name: "Фронтир", icon: "🚩", desc: "Захвати 3 объекта", check: s => (s.captured || []).length >= 3, bonus: { prod: 0.02 }, title: "Завоеватель" },
  { id: "cap_10", name: "Империя", icon: "🗺️", desc: "Захвати 10 объектов", check: s => (s.captured || []).length >= 10, bonus: { prod: 0.05 }, title: "Импратор" },
  { id: "scout_5", name: "Стратег", icon: "🔭", desc: "Разведать 5 объектов", check: s => (s.scouted || []).length >= 5, bonus: { loot: 0.02 }, title: "Стратег" },
  { id: "quest_all", name: "Советник доволен", icon: "📜", desc: "Выполни все квесты советника", check: s => QUESTS.every(q => s.quests[q.id]), bonus: { gold: 0.03 }, title: "Друг Рэна" },
  { id: "research_5", name: "Учёный", icon: "📚", desc: "Изучи 5 технологий", check: s => (s.researchDone || []).length >= 5, bonus: { research: 0.05 }, title: "Учёный" },
  { id: "research_10", name: "Архимаг науки", icon: "🔬", desc: "Изучи 10 технологий", check: s => (s.researchDone || []).length >= 10, bonus: { research: 0.12 }, title: "Архимаг" },
  // Экономика
  { id: "gold_10k", name: "Сокровищница", icon: "💰", desc: "Накопи 10 000 золота", check: s => (s.res.gold || 0) >= 10000, bonus: { gold: 0.02 }, title: "Сокровищник" },
  { id: "res_5k", name: "Полные амбары", icon: "🏬", desc: "5000 любого ресурса", check: s => Object.values(s.res || {}).some(v => v >= 5000), bonus: { prod: 0.02 }, title: "Хозяин складов" },
  { id: "rate_50", name: "Золотой поток", icon: "🌊", desc: "Доход 50+ золота в час", check: s => rates(s).gold >= 50, bonus: { gold: 0.04 }, title: "Золотое руно" },
  // Рейды и серия
  { id: "raid_first", name: "Первый набег", icon: "🔥", desc: "Победи в рейде владыки", check: s => (s.raidWins || 0) >= 1, bonus: { atk: 0.01 }, title: "Набегчик" },
  { id: "raid_10", name: "Гроза владык", icon: "⚡", desc: "Победи в 10 рейдах", check: s => (s.raidWins || 0) >= 10, bonus: { atk: 0.04 }, title: "Гроза владык" },
  { id: "streak_7", name: "Верность", icon: "🔥", desc: "Серия входов 7 дней", check: s => (s.streak || {}).count >= 7, bonus: { energyRegen: 0.05 }, title: "Постоянный гость" },
  { id: "streak_30", name: "Железная воля", icon: "⛓️", desc: "Серия входов 30 дней", check: s => (s.streak || {}).count >= 30, bonus: { energyRegen: 0.12 }, title: "Железная воля" },
  // Прочее
  { id: "spec_any", name: "Путь избран", icon: "⭐", desc: "Выбери специализацию генералу", check: s => (s.generals || []).some(g => g.spec), bonus: { genXp: 0.05 }, title: "Избранный" },
  { id: "spells_3", name: "Чародей", icon: "🪄", desc: "Выучи 3 заклинания", check: s => Object.keys(s.spells || {}).length >= 3, bonus: { skillPower: 0.03 }, title: "Чародей" },
  { id: "bestiary_half", name: "Знаток тварей", icon: "📖", desc: "Заполни половину бестиария", check: s => Object.entries(s.kills || {}).filter(([id, n]) => n > 0 && monsterDef(id)).length >= Math.ceil(MONSTERS.length / 2), bonus: { loot: 0.03 }, title: "Бестиарий" },
];

/* v6.5: прогресс достижений — [текущее, цель] для баров в UI.
   Булевы достижения (легендарка, сет, специализация) прогресса не имеют. */
const _achBuilds = s => Object.values(s.buildings || {}).filter(l => l > 0).length;
const _achTrained = s => Object.values(s.trainedTotal || {}).reduce((a, b) => a + b, 0);
const ACH_PROG = {
  build_any: s => [_achBuilds(s), 5],
  build_10: s => [_achBuilds(s), 10],
  build_20: s => [_achBuilds(s), 16],
  townhall3: s => [(s.buildings || {}).townhall || 0, 3],
  market2: s => [(s.buildings || {}).market || 0, 2],
  guild3: s => [(s.buildings || {}).mage_guild || 0, 3],
  wall3: s => [(s.buildings || {}).wall || 0, 3],
  army_20: s => [_achTrained(s), 20],
  army_100: s => [_achTrained(s), 100],
  army_500: s => [_achTrained(s), 500],
  power_800: s => { const p = armyPower(s); return [p.atk + p.def, 800]; },
  dg_first: s => [(s.dungeonStats || {}).wins || 0, 1],
  dg_10: s => [(s.dungeonStats || {}).wins || 0, 10],
  dg_50: s => [(s.dungeonStats || {}).wins || 0, 50],
  depth_5: s => [s.depthRecord || 0, 5],
  depth_8: s => [s.depthRecord || 0, 8],
  kills_100: s => [(s.monsterKills || 0) + Object.values(s.kills || {}).reduce((a, b) => a + b, 0), 100],
  art_10: s => [Object.keys(s.artifacts || {}).length, 10],
  art_30: s => [Object.keys(s.artifacts || {}).length, 30],
  cap_3: s => [(s.captured || []).length, 3],
  cap_10: s => [(s.captured || []).length, 10],
  scout_5: s => [(s.scouted || []).length, 5],
  quest_all: s => [QUESTS.filter(q => (s.quests || {})[q.id]).length, QUESTS.length],
  research_5: s => [(s.researchDone || []).length, 5],
  research_10: s => [(s.researchDone || []).length, 10],
  gold_10k: s => [s.res ? s.res.gold || 0 : 0, 10000],
  res_5k: s => [Math.max(0, ...Object.values(s.res || {})), 5000],
  rate_50: s => [rates(s).gold, 50],
  raid_first: s => [s.raidWins || 0, 1],
  raid_10: s => [s.raidWins || 0, 10],
  streak_7: s => [(s.streak || {}).count || 0, 7],
  streak_30: s => [(s.streak || {}).count || 0, 30],
  spells_3: s => [Object.keys(s.spells || {}).length, 3],
  bestiary_half: s => [Object.entries(s.kills || {}).filter(([id, n]) => n > 0 && monsterDef(id)).length, Math.ceil(MONSTERS.length / 2)],
};
for (const a of ACHIEVEMENTS) if (ACH_PROG[a.id]) a.prog = ACH_PROG[a.id];

const STREAK_REWARDS = [
  { gold: 200 },
  { gold: 400, wood: 300 },
  { gold: 600, iron: 300 },
  { gold: 800, food: 500 },
  { gold: 1000, stone: 500 },
  { gold: 1500, iron: 500, wood: 500 },
  { gold: 2500, wood: 800, stone: 800, iron: 800, food: 800 },
];

/* ================= ПИТОМЦЫ И ЕЗДОВЫЕ ЖИВОТНЫЕ ================= */
/* Дропаются в подземельях (шанс растёт с тиром). Активный питомец даёт
   постоянный пассивный бонус. Коллекционируются в альбоме. */
const PETS = [
  { id: "pet_wolf",    name: "Дикий волк",     icon: "🐺", rarity: "common", bonus: { atk: 0.03 }, desc: "+3% атака" },
  { id: "pet_falcon",  name: "Сапсан",         icon: "🦅", rarity: "common", bonus: { speed: 0.06 }, desc: "+6% скорость экспедиций" },
  { id: "pet_boar",    name: "Вепрь",          icon: "🐗", rarity: "common", bonus: { prod: 0.03 }, desc: "+3% производство" },
  { id: "pet_owl",     name: "Филин",          icon: "🦉", rarity: "rare",   bonus: { research: 0.06 }, desc: "+6% скорость исследований" },
  { id: "pet_cat",     name: "Чёрный кот",     icon: "🐈‍⬛", rarity: "rare", bonus: { luck: 0.05 }, desc: "+5% удача" },
  { id: "pet_horse",   name: "Боевой конь",    icon: "🐴", rarity: "rare",   bonus: { trainSpeed: 0.10 }, desc: "+10% скорость найма" },
  { id: "pet_lion",    name: "Лев",            icon: "🦁", rarity: "epic",   bonus: { atk: 0.05, morale: 0.05 }, desc: "+5% атака, +5% мораль" },
  { id: "pet_drake",   name: "Драк",           icon: "🐉", rarity: "epic",   bonus: { loot: 0.08 }, desc: "+8% добыча" },
  { id: "pet_unicorn", name: "Единорог",       icon: "🦄", rarity: "epic",   bonus: { energyRegen: 0.12 }, desc: "+12% реген энергии" },
  { id: "pet_dragon",  name: "Молодой дракон", icon: "🐲", rarity: "legend", bonus: { atk: 0.07, def: 0.05 }, desc: "+7% атака, +5% защита" },
];
const PET_RARITY_W = { common: 60, rare: 28, epic: 10, legend: 2 };
const PET_DROP_CHANCE = tier => 0.015 + tier * 0.012; // шанс дропа питомца по тиру подземелья

/* ================= СЮЖЕТНАЯ КАМПАНИЯ ================= */
/* 12 авторских миссий. Каждая — бой с уникальным боссом и лором.
   Побеждай по порядку, открывай следующие. Награды гарантированы. */
const CAMPAIGN = [
  { id: "cmp01", num: 1, name: "Пробуждение", icon: "🌅", reqLvl: 1,
    lore: "Твои владения поднялись из пепла. Но у ворот уже виднеются тени гоблинов — они чуют слабую крепость.",
    boss: { name: "Гоблин-главарь", icon: "👺", hp: 220, atk: 18, def: 8 },
    reward: { gold: 400, res: { iron: 300 } }, artChance: 0.15 },
  { id: "cmp02", num: 2, name: "Голодные волки", icon: "🐺", reqLvl: 2,
    lore: "Стая голодных волков грызёт скот за стеной. Пока ты не прогонишь их, деревни не выйдут на поля.",
    boss: { name: "Вожак стаи", icon: "🐺", hp: 420, atk: 28, def: 14 },
    reward: { gold: 600, res: { food: 500 } }, artChance: 0.18 },
  { id: "cmp03", num: 3, name: "Тень над лесом", icon: "🌲", reqLvl: 3,
    lore: "Над Заветным лесом сгустилась тень. Гоблинский шаман поднимает мёртвых — лес умирает.",
    boss: { name: "Шаман Пепельного леса", icon: "🧙", hp: 700, atk: 40, def: 20 },
    reward: { gold: 900, res: { wood: 600 } }, artChance: 0.22 },
  { id: "cmp04", num: 4, name: "Кровавый алтарь", icon: "🩸", reqLvl: 4,
    lore: "Культисты принесли в жертву деревню. На алтаре в горах пульсирует тёмная магия — её нужно остановить.",
    boss: { name: "Жрец культа", icon: "🧛", hp: 1050, atk: 55, def: 28 },
    reward: { gold: 1300, res: { stone: 700 } }, artChance: 0.25 },
  { id: "cmp05", num: 5, name: "Осада бастиона", icon: "🏰", reqLvl: 5,
    lore: "Орды гоблинов собрались под стенами твоего бастиона. Это последняя оборона перед полным разгромом.",
    boss: { name: "Полковник Орд", icon: "💂", hp: 1500, atk: 72, def: 38 },
    reward: { gold: 1800, res: { iron: 900 } }, artChance: 0.28 },
  { id: "cmp06", num: 6, name: "Подводное царство", icon: "🌊", reqLvl: 6,
    lore: "Из глубин озера хлынули водные твари. Нептуновидный страж охраняет затонувший алтарь бури.",
    boss: { name: "Страж глубин", icon: "🐙", hp: 2100, atk: 92, def: 48 },
    reward: { gold: 2400, res: { food: 1200 } }, artChance: 0.32 },
  { id: "cmp07", num: 7, name: "Пепельные кристаллы", icon: "💎", reqLvl: 7,
    lore: "Древние кристаллы пробуждаются. Элементаль пепла яростен — его куётся в недрах вулкана.",
    boss: { name: "Элементаль пепла", icon: "🌋", hp: 2900, atk: 115, def: 60 },
    reward: { gold: 3200, res: { stone: 1500 } }, artChance: 0.36 },
  { id: "cmp08", num: 8, name: "Шёпот безумия", icon: "🌀", reqLvl: 8,
    lore: "Старшие боги шепчут из бездны. Разумный против них не устоит — только сила и воля.",
    boss: { name: "Пожиратель разумов", icon: "👁️", hp: 3900, atk: 140, def: 74 },
    reward: { gold: 4200, res: { gold: 1500 } }, artChance: 0.40 },
  { id: "cmp09", num: 9, name: "Сердце вулкана", icon: "🔥", reqLvl: 9,
    lore: "Дракон-тиран правит пепельными землями. Его чешуя — броня, пламя — приговор.",
    boss: { name: "Дракон-тиран", icon: "🐲", hp: 5200, atk: 170, def: 90 },
    reward: { gold: 5500, res: { iron: 2500 } }, artChance: 0.45 },
  { id: "cmp10", num: 10, name: "Король-лич", icon: "💀", reqLvl: 10,
    lore: "Некромант-король собрал армию мёртвых. Его трон — кость павших королей. Время финала.",
    boss: { name: "Король-лич", icon: "👑", hp: 6800, atk: 205, def: 110 },
    reward: { gold: 7000, res: { wood: 3000, stone: 3000 } }, artChance: 0.5 },
  { id: "cmp11", num: 11, name: "Падший титан", icon: "⚡", reqLvl: 11,
    lore: "Титан, падший с небес, сошёл с ума от тёмной магии. В его груди — источник первозданной силы.",
    boss: { name: "Безумный титан", icon: "🗿", hp: 8800, atk: 245, def: 135 },
    reward: { gold: 9000, res: { gold: 4000 } }, artChance: 0.55 },
  { id: "cmp12", num: 12, name: "Владыка Тьмы", icon: "🌑", reqLvl: 12,
    lore: "Финал. Владыка Тьмы — тот, кто сжёг твоё старое королевство. Последняя битва за Тайный мир.",
    boss: { name: "Владыка Тьмы", icon: "😈", hp: 12000, atk: 300, def: 165 },
    reward: { gold: 15000, res: { iron: 5000, stone: 5000, wood: 5000, food: 5000 } }, artChance: 1.0 },
];

/* ================= ГИЛЬДИИ ================= */
/* Игрок вступает в одну из 5 гильдий, вкладывает ресурсы → опыт гильдии
   → уровень → пассивный бонус. Раз в неделю — гильдийный босс. */
const GUILDS = [
  { id: "gd_vanguard", name: "Стальной Авангард", icon: "⚔️", color: "#c0392b", desc: "Воины и ветераны. Сила в клинке.", bonus: { atk: 0.02 } },
  { id: "gd_harvest",  name: "Золотой Колос",     icon: "🌾", color: "#f1c40f", desc: "Земледельцы и купцы. Полные амбары.", bonus: { prod: 0.04 } },
  { id: "gd_arcane",   name: "Арканный Круг",     icon: "🔮", color: "#9b59b6", desc: "Маги и мудрецы. Тайны познания.", bonus: { research: 0.05 } },
  { id: "gd_merchants",name: "Гильдия Купцов",    icon: "💰", color: "#e67e22", desc: "Торговцы со всех земель. Золотой поток.", bonus: { gold: 0.05 } },
  { id: "gd_wardens",  name: "Каменные Стражи",   icon: "🛡️", color: "#7f8c8d", desc: "Оплот и щит. Несгибаемая оборона.", bonus: { def: 0.03 } },
];
const GUILD_BOSS_CFG = {
  baseHp: 15000,          // базовое HP босса (растёт с номером недели)
  dmgPowerMul: 0.18,      // урон по боссу = playerPower * этот множитель
  dmgVar: 0.25,           // ±25% разброс урона
  hitCooldownH: 20,       // 1 удар в сутки (20ч кулдаун)
  rewardGold: 4000,
  rewardRes: { iron: 2000, stone: 2000, wood: 2000, food: 2000 },
  artChance: 0.5,
};
const GUILD_XP_PER_RES = 0.1;   // 100 ресурсов = 10 XP
const GUILD_XP_PER_LEVEL = 120; // XP для следующего уровня
const GUILD_LVL_BONUS_MUL = 0.15;  // каждый уровень гильдии усиливает её бонус на 15%

/* ================= САМОЦВЕТЫ (УЛУЧШЕНИЕ СНАРЯЖЕНИЯ) ================= */
/* Вковываются в слоты экипировки генерала. Один и тот же самоцвет в тот же
   слот повышает уровень вставки (макс 5). Бонус = val * lvl. */
const GEMS = [
  { id: "gem_ruby",     name: "Рубин",     icon: "🔴", stat: "atk",   val: 2, rarity: "common" },
  { id: "gem_sapphire", name: "Сапфир",    icon: "🔵", stat: "def",   val: 2, rarity: "common" },
  { id: "gem_emerald",  name: "Изумруд",   icon: "🟢", stat: "maxHp", val: 18, rarity: "common" },
  { id: "gem_amethyst", name: "Аметист",   icon: "🟣", stat: "maxMp", val: 10, rarity: "rare" },
  { id: "gem_topaz",    name: "Топаз",     icon: "🟡", stat: "gold",  val: 0.02, rarity: "rare" },
  { id: "gem_diamond",  name: "Алмаз",     icon: "⚪", stat: "luck",  val: 0.02, rarity: "epic" },
];
const GEM_RARITY_W = { common: 62, rare: 30, epic: 8 };
// кап уровня генерала: тир 5 подземелья требует ур. 15, +10 уровней запаса на эндшпиль
const MAX_GEN_LVL = 25;
const GEM_DROP_CHANCE = tier => 0.05 + tier * 0.02; // шанс дропа самоцвета
const GEM_MAX_LVL = 5;
/* Карта: стат самоцвета → ключ урона/экономики */
const GEM_STAT_KEY = { atk: "atk", def: "def", maxHp: "maxHp", maxMp: "maxMp", gold: "gold", luck: "luck" };
const GEM_STAT_NAME = { atk: "Атака", def: "Защита", maxHp: "HP", maxMp: "Мана", gold: "Золото", luck: "Удача" };

/* ================= ЕЖЕДНЕВНЫЕ / ЕЖЕНЕДЕЛЬНЫЕ ЗАДАНИЯ ================= */
/* Метрики копятся счётчиками (сброс по дате/неделе). Пул заданий выбирается
   детерминированно по дате/неделе. */
const DAILY_POOL = [
  { id: "dq_dg2",   text: "Победить в подземелье 2 раза",        metric: "dgWins",     target: 2,  reward: { gold: 300 } },
  { id: "dq_dg4",   text: "Победить в подземелье 4 раза",        metric: "dgWins",     target: 4,  reward: { gold: 600, res: { iron: 200 } } },
  { id: "dq_raid1", text: "Победить в набеге 1 раз",             metric: "raids",      target: 1,  reward: { gold: 400 } },
  { id: "dq_raid2", text: "Победить в набеге 2 раза",            metric: "raids",      target: 2,  reward: { gold: 800, res: { stone: 200 } } },
  { id: "dq_col3",  text: "Собрать ресурсы 3 раза",              metric: "collects",   target: 3,  reward: { food: 400 } },
  { id: "dq_col5",  text: "Собрать ресурсы 5 раз",               metric: "collects",   target: 5,  reward: { food: 700, wood: 200 } },
  { id: "dq_trn2",  text: "Нанять войско 2 раза",                metric: "trains",     target: 2,  reward: { gold: 350 } },
  { id: "dq_bld1",  text: "Построить или улучшить 1 раз",         metric: "builds",     target: 1,  reward: { stone: 400 } },
  { id: "dq_exp1",  text: "Отправить экспедицию 1 раз",          metric: "expeditions",target: 1,  reward: { gold: 300, res: { wood: 200 } } },
  { id: "dq_flr2",  text: "Спуститься на 2 этажа глубже",        metric: "floors",     target: 2,  reward: { gold: 450 } },
  { id: "dq_abs2",  text: "Использовать способность 2 раза",     metric: "abilities",  target: 2,  reward: { gold: 250 } },
  { id: "dq_kill10",text: "Убить 10 монстров",                   metric: "kills",      target: 10, reward: { iron: 400 } },
];
const WEEKLY_POOL = [
  { id: "wq_dg15",  text: "Победить в подземелье 15 раз",        metric: "dgWins",     target: 15, reward: { gold: 2500, res: { iron: 800 } } },
  { id: "wq_raid8", text: "Победить в набеге 8 раз",             metric: "raids",      target: 8,  reward: { gold: 3000 } },
  { id: "wq_col25", text: "Собрать ресурсы 25 раз",              metric: "collects",   target: 25, reward: { gold: 2000, res: { food: 1500 } } },
  { id: "wq_trn15", text: "Нанять 15 воинов",                    metric: "trains",     target: 15, reward: { gold: 2200, res: { wood: 800 } } },
  { id: "wq_flr15", text: "Спуститься на 15 этажей",             metric: "floors",     target: 15, reward: { gold: 2800 } },
  { id: "wq_abs15", text: "Использовать способность 15 раз",    metric: "abilities",  target: 15, reward: { gold: 1800, res: { stone: 800 } } },
];
const DAILY_CHEST = { gold: 800, res: { iron: 300, stone: 300, wood: 300, food: 300 } };
const WEEKLY_CHEST = { gold: 4000, res: { iron: 1500, stone: 1500, wood: 1500, food: 1500 }, artChance: 0.6 };

/* ================= МЕСЯЧНЫЕ СЕЗОНЫ ================= */
/* Каждый календарный месяц — сезон. По итогам сезона выдаётся эксклюзивный
   титул и награда по силе владыки. */
const SEASON_NAMES = [
  "Сезон Оттепели", "Сезон Зелёных Ветров", "Сезон Цветения", "Сезон Гроз",
  "Сезон Долгождя", "Сезон Зноя", "Сезон Золотой Пшеницы", "Сезон Листопада",
  "Сезон Первых Морозов", "Сезон Долгих Вечеров", "Сезон Снегов", "Сезон Полночи",
];
const SEASON_TITLES = [
  "Владыка Оттепели", "Владыка Ветров", "Владыка Цветения", "Владыка Гроз",
  "Владыка Ливней", "Владыка Зноя", "Владыка Жатвы", "Владыка Листопада",
  "Владыка Морозов", "Владыка Вечеров", "Владыка Снегов", "Владыка Полночи",
];
