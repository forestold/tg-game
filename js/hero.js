/* hero.js — система героя в духе HoMM3: СЛОТЫ АРТЕФАКТОВ + ВТОРОСТЕПЕННЫЕ НАВЫКИ.
   Чистая логика (без DOM). Генерал = герой. Все функции меняют g / s.
   Зависит от ARTIFACTS (data.js) — загружается после него. */

/* ================= СЛОТЫ АРТЕФАКТОВ (paper-doll, как в HoMM3 SoD) ================= */
/* 14 обычных слотов: голова, шея, торс, плечи, правая/левая рука, 2 кольца, ноги, 5 «разное».
   accept — какой тип артефакта носится в слоте (ring → оба кольцевых, misc → все 5 ячеек разное). */
const ARTIFACT_SLOTS = [
  { id: "head",      name: "Голова",       icon: "🎩", accept: "head" },
  { id: "neck",      name: "Шея",          icon: "📿", accept: "neck" },
  { id: "torso",     name: "Торс",         icon: "🦺", accept: "torso" },
  { id: "shoulders", name: "Плечи",        icon: "🧣", accept: "shoulders" },
  { id: "right",     name: "Правая рука",  icon: "⚔️", accept: "right" },
  { id: "left",      name: "Левая рука",   icon: "🛡️", accept: "left" },
  { id: "ring1",     name: "Кольцо I",     icon: "💍", accept: "ring" },
  { id: "ring2",     name: "Кольцо II",    icon: "💍", accept: "ring" },
  { id: "feet",      name: "Ноги",         icon: "👢", accept: "feet" },
  { id: "misc1",     name: "Разное I",     icon: "🔮", accept: "misc" },
  { id: "misc2",     name: "Разное II",    icon: "🔮", accept: "misc" },
  { id: "misc3",     name: "Разное III",   icon: "🔮", accept: "misc" },
  { id: "misc4",     name: "Разное IV",    icon: "🔮", accept: "misc" },
  { id: "misc5",     name: "Разное V",     icon: "🔮", accept: "misc" },
];
/* Миграция старых сейвов: 4 слота прежней системы → новые. */
const OLD_SLOT_MAP = { weapon: "right", armor: "torso", accessory: "ring1", relic: "misc1" };

function artSlotsOf(g) {
  if (!g.artSlots) g.artSlots = {};
  for (const [old, nw] of Object.entries(OLD_SLOT_MAP)) {
    if (g.artSlots[old] !== undefined) {
      if (!g.artSlots[nw] && g.artSlots[old]) g.artSlots[nw] = g.artSlots[old];
      delete g.artSlots[old];
    }
  }
  for (const sl of ARTIFACT_SLOTS) if (g.artSlots[sl.id] === undefined) g.artSlots[sl.id] = null;
  return g.artSlots;
}

/* Сколько копий артефакта уже надето на всех генералов (как в HoMM3 — уникальные,
   но у нас несколько генералов, поэтому копия = один генерал). */
function equippedCopies(s, artifactId) {
  let n = 0;
  for (const g of s.generals || []) {
    for (const id of equippedArtifactIds(g)) if (id === artifactId) n++;
  }
  return n;
}

function slotAccepts(slot, def) {
  return !!slot && !!def && slot.accept === def.slot;
}

/* Надеть артефакт в слот. Артефакт должен быть в коллекции (s.artifacts).
   slotId можно не задавать (null) — тогда артефакт встанет в первый свободный
   совместимый слот (кольца — в ring1/ring2, разное — в misc1..misc5).
   Слот мог быть занят — старый артефакт просто снимается (остаётся в коллекции). */
function equipArtifact(s, gi, slotId, artifactId) {
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Герой недоступен" };
  const def = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(a => a.id === artifactId);
  if (!def) return { ok: false, why: "Неизвестный артефакт" };
  if (!def.slot) return { ok: false, why: "У артефакта нет слота" };
  const slots = artSlotsOf(g);
  if (!slotId) {
    const empty = ARTIFACT_SLOTS.find(sl => !slots[sl.id] && slotAccepts(sl, def));
    if (!empty) return { ok: false, why: "Нет свободного слота для этого артефакта" };
    slotId = empty.id;
  }
  const slot = ARTIFACT_SLOTS.find(x => x.id === slotId);
  if (!slot) return { ok: false, why: "Нет такого слота" };
  if (!slotAccepts(slot, def)) return { ok: false, why: `Слот «${slot.name}» не подходит этому артефакту` };
  if (!(s.artifacts && s.artifacts[artifactId] > 0)) return { ok: false, why: "Артефакта нет в коллекции" };
  const alreadyHere = Object.values(slots).includes(artifactId);
  if (alreadyHere) return { ok: false, why: "Артефакт уже надет на этого героя" };
  const copies = equippedCopies(s, artifactId);
  if (copies >= s.artifacts[artifactId]) return { ok: false, why: "Все копии артефакта уже надеты" };
  slots[slotId] = artifactId;
  return { ok: true, slot: slotId };
}

function unequipArtifact(s, gi, slotId) {
  const g = s.generals && s.generals[gi];
  if (!g) return { ok: false, why: "Герой недоступен" };
  const slots = artSlotsOf(g);
  if (!slots[slotId]) return { ok: false, why: "Слот пуст" };
  slots[slotId] = null;
  return { ok: true };
}

function equippedArtifactIds(g) {
  const slots = artSlotsOf(g);
  return ARTIFACT_SLOTS.map(sl => slots[sl.id]).filter(Boolean);
}

/* Сумма эффектов НАДЕТЫХ артефактов — все ключи effectMult (как в HoMM3:
   работают только надетые артефакты, а не вся коллекция). */
function heroEquipBonus(g) {
  const out = {};
  for (const id of equippedArtifactIds(g)) {
    const a = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(x => x.id === id);
    if (a && a.effect) for (const [k, v] of Object.entries(a.effect)) out[k] = (out[k] || 0) + v;
  }
  return out;
}

/* ================= ВТОРОСТЕПЕННЫЕ НАВЫКИ ================= */
/* 10 навыков, у каждого 3 уровня. Очки навыков производны от уровня героя
   (+1 очко каждые 2 уровня), поэтому не требуют отдельного начисления при левел-апе.
   Ключи: существующие effectMult (atk,def,prod,loot,losses,speed,genXp)
   + новые (luck, morale, energyRegen, skillPower). */

const SKILLS = [
  { id: "blade",     name: "Клинок бури",       icon: "⚔️", desc: "Атака героя и войска.",           maxLevel: 3, effects: [{ atk: 0.05 }, { atk: 0.11 }, { atk: 0.19 }] },
  { id: "aegis",     name: "Бастион духа",      icon: "🛡️", desc: "Защита героя и войска.",          maxLevel: 3, effects: [{ def: 0.05 }, { def: 0.11 }, { def: 0.19 }] },
  { id: "windstep",  name: "Шаг ветра",         icon: "💨", desc: "Скорость и манёвренность.",        maxLevel: 3, effects: [{ speed: 0.05 }, { speed: 0.11 }, { speed: 0.19 }] },
  { id: "warlord",   name: "Маршал",            icon: "🎖️", desc: "Атака и мораль войска.",          maxLevel: 3, effects: [{ atk: 0.04, morale: 0.04 }, { atk: 0.08, morale: 0.09 }, { atk: 0.14, morale: 0.15 }] },
  { id: "fortune",   name: "Счастливая звезда", icon: "🌠", desc: "Удача: шанс критического удара.",  maxLevel: 3, effects: [{ luck: 0.05 }, { luck: 0.11 }, { luck: 0.19 }] },
  { id: "zen",       name: "Дзен",              icon: "☯️", desc: "Ускоренная регенерация энергии.",  maxLevel: 3, effects: [{ energyRegen: 0.15 }, { energyRegen: 0.35 }, { energyRegen: 0.60 }] },
  { id: "foresight", name: "Провидение",        icon: "👁️", desc: "Сила умений и добыча.",            maxLevel: 3, effects: [{ skillPower: 0.10, loot: 0.03 }, { skillPower: 0.22, loot: 0.07 }, { skillPower: 0.38, loot: 0.12 }] },
  { id: "endurance", name: "Железная воля",     icon: "🗿", desc: "Меньшие потери в бою.",             maxLevel: 3, effects: [{ losses: -0.05 }, { losses: -0.11 }, { losses: -0.19 }] },
  { id: "harvest",   name: "Золотые руки",      icon: "🌾", desc: "Производство ресурсов.",            maxLevel: 3, effects: [{ prod: 0.05 }, { prod: 0.11 }, { prod: 0.19 }] },
  { id: "sage",      name: "Мудрец",            icon: "📜", desc: "Опыт за походы и бои.",             maxLevel: 3, effects: [{ genXp: 0.05 }, { genXp: 0.11 }, { genXp: 0.19 }] },
];

const SKILL_MAX_COUNT = 8; // как в HoMM3: не более 8 одновременно изученных навыков

function skillsOf(g) {
  if (!g.skills) g.skills = {};
  return g.skills;
}

function maxSkillPoints(g) { return Math.max(1, Math.floor((g.lvl || 1) / 2)); }

function spentSkillPoints(g) {
  return Object.values(skillsOf(g)).reduce((a, b) => a + b, 0);
}

function unspentSkillPoints(g) { return Math.max(0, maxSkillPoints(g) - spentSkillPoints(g)); }

function skillLevel(g, skillId) { return skillsOf(g)[skillId] || 0; }

function canLearnSkill(s, gi, skillId) {
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Герой недоступен" };
  const def = SKILLS.find(x => x.id === skillId);
  if (!def) return { ok: false, why: "Нет такого навыка" };
  const cur = skillLevel(g, skillId);
  if (cur >= def.maxLevel) return { ok: false, why: "Навык уже максимального уровня" };
  const count = Object.keys(skillsOf(g)).length;
  if (cur === 0 && count >= SKILL_MAX_COUNT) return { ok: false, why: `Больше ${SKILL_MAX_COUNT} навыков нельзя` };
  if (unspentSkillPoints(g) < 1) return { ok: false, why: "Нет свободных очков навыков" };
  return { ok: true };
}

function learnSkill(s, gi, skillId) {
  const c = canLearnSkill(s, gi, skillId);
  if (!c.ok) return c;
  const sk = skillsOf(s.generals[gi]);
  sk[skillId] = (sk[skillId] || 0) + 1;
  return { ok: true };
}

/* Агрегированный эффект всех изученных навыков героя. */
function heroSkillBonus(g) {
  const out = { atk: 0, def: 0, prod: 0, loot: 0, losses: 0, speed: 0, genXp: 0, luck: 0, morale: 0, energyRegen: 0, skillPower: 0 };
  for (const [skillId, lvl] of Object.entries(skillsOf(g))) {
    const def = SKILLS.find(x => x.id === skillId);
    if (!def || !lvl) continue;
    const eff = def.effects[Math.min(lvl, def.effects.length) - 1];
    if (!eff) continue;
    for (const [k, v] of Object.entries(eff)) if (k in out) out[k] += v;
  }
  return out;
}

/* Совместно: экипировка + навыки — единый бонус героя для effectMult и UI. */
function heroTotalBonus(g) {
  const eq = heroEquipBonus(g);
  const sk = heroSkillBonus(g);
  const out = {};
  const keys = new Set([...Object.keys(eq), ...Object.keys(sk)]);
  for (const k of keys) out[k] = (eq[k] || 0) + (sk[k] || 0);
  // Специализация (10+ уровень): Путь Силы или Путь Магии
  const spec = g && SPEC_BONUSES && SPEC_BONUSES[g.spec];
  if (spec) for (const [k, v] of Object.entries(spec)) out[k] = (out[k] || 0) + v;
  return out;
}

/* Читаемый вид эффектов (для UI): {atk:0.05,def:-0.1} → "+5% Атака, −10% Потери". */
const EFFECT_LABEL = {
  atk: "Атака", def: "Защита", prod: "Производство", loot: "Добыча",
  losses: "Потери", speed: "Скорость", genXp: "Опыт", luck: "Удача",
  morale: "Мораль", energyRegen: "Реген. энергии", skillPower: "Сила умений",
};
function formatHeroEffect(eff) {
  if (!eff) return "";
  return Object.entries(eff)
    .filter(([, v]) => v)
    .map(([k, v]) => `${v > 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)}% ${EFFECT_LABEL[k] || k}`)
    .join(", ");
}

/* ================= КОЛЛЕКЦИЯ И АЛЬБОМ ================= */
/* Единственная точка выдачи артефактов: кладёт в коллекцию и отмечает в альбоме. */
function grantArtifact(s, artifactId, n) {
  n = n || 1;
  s.artifacts = s.artifacts || {};
  s.album = s.album || {};
  s.artifacts[artifactId] = (s.artifacts[artifactId] || 0) + n;
  s.album[artifactId] = true;
  // Эпические артефакты — в летопись (остальные слишком частые, засорят)
  try {
    if (typeof ARTIFACTS !== "undefined" && typeof chronicleAdd === "function") {
      const a = ARTIFACTS.find(x => x.id === artifactId);
      if (a && a.rarity === "epic") chronicleAdd(s, "💎", `Получен эпический артефакт: ${a.name}`, true);
    }
  } catch (e) { /* летопись не ломает игру */ }
  return s.artifacts[artifactId];
}

/* Сколько редкостей «добрано» в альбоме (для бонуса effectMult). */
function albumCompletion(s) {
  const out = {};
  if (typeof ARTIFACTS === "undefined") return out;
  for (const rar of RARITY_ORDER) {
    const all = ARTIFACTS.filter(a => a.rarity === rar);
    if (!all.length) continue;
    const have = all.filter(a => (s.album || {})[a.id]).length;
    out[rar] = { have, total: all.length, complete: have >= all.length };
  }
  return out;
}

/* ================= СБОРКА СЕТОВ (КАК В HoMM3) ================= */
/* Если все компоненты сета есть — собрать: компоненты расходуются,
   вместо них выдаётся легендарный комбо-артефакт. */
function composeSet(s, setId) {
  const set = (typeof setById === "function") ? setById(setId) : null;
  if (!set) return { ok: false, why: "Нет такого сета" };
  if (!canComposeSet(s, setId)) return { ok: false, why: "Не все компоненты собраны" };
  for (const c of set.components) s.artifacts[c] -= 1;
  grantArtifact(s, set.reward);
  return { ok: true, reward: set.reward };
}

/* ================= СПЕЦИАЛИЗАЦИЯ ГЕРОЯ (10 УРОВЕНЬ) ================= */
/* Как в HoMM3: с 10-го уровня герой выбирает путь — Сила или Магия. Выбор необратим. */
const SPEC_BONUSES = {
  might: { atk: 0.10, def: 0.05, losses: -0.05 },
  magic: { skillPower: 0.20, energyRegen: 0.10 },
};
const SPEC_NAME = { might: "Путь Силы ⚔️", magic: "Путь Магии 🔮" };

function canSpecialize(g) {
  return !!(g && g.alive && !g.spec && (g.lvl || 0) >= 10);
}

function specializeHero(s, gi, kind) {
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Герой недоступен" };
  if (g.spec) return { ok: false, why: "Специализация уже выбрана" };
  if ((g.lvl || 0) < 10) return { ok: false, why: "Нужен 10-й уровень" };
  if (!SPEC_BONUSES[kind]) return { ok: false, why: "Нет такой специализации" };
  g.spec = kind;
  return { ok: true, spec: kind };
}

/* Надетые активные артефакты героя (для кнопки «✨» в бою). */
function heroActiveArtifacts(g) {
  const out = [];
  for (const id of equippedArtifactIds(g)) {
    const a = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(x => x.id === id);
    if (a && a.active) out.push(a);
  }
  return out;
}
