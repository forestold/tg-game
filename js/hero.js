/* hero.js — система героя в духе HoMM3: СЛОТЫ АРТЕФАКТОВ + ВТОРОСТЕПЕННЫЕ НАВЫКИ.
   Чистая логика (без DOM). Генерал = герой. Все функции меняют g / s.
   Зависит от ARTIFACTS (data.js) — загружается после него. */

/* ================= СЛОТЫ АРТЕФАКТОВ (paper-doll) ================= */

const ARTIFACT_SLOTS = [
  { id: "weapon",    name: "Оружие",    icon: "⚔️" },
  { id: "armor",     name: "Доспех",    icon: "🛡️" },
  { id: "accessory", name: "Аксессуар", icon: "💍" },
  { id: "relic",     name: "Реликвия",  icon: "🔮" },
];

function artSlotsOf(g) {
  if (!g.artSlots) g.artSlots = { weapon: null, armor: null, accessory: null, relic: null };
  return g.artSlots;
}

/* Надеть артефакт в слот. Артефакт должен быть в коллекции (s.artifacts).
   slotId можно не задавать (null) — тогда артефакт встанет в первый свободный слот.
   Слот мог быть занят — старый артефакт просто снимается (остаётся в коллекции). */
function equipArtifact(s, gi, slotId, artifactId) {
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Герой недоступен" };
  const slots = artSlotsOf(g);
  if (!slotId) {
    const empty = ARTIFACT_SLOTS.find(sl => !slots[sl.id]);
    if (!empty) return { ok: false, why: "Все слоты заняты — сначала снимите артефакт" };
    slotId = empty.id;
  }
  const slot = ARTIFACT_SLOTS.find(x => x.id === slotId);
  if (!slot) return { ok: false, why: "Нет такого слота" };
  if (!(s.artifacts && s.artifacts[artifactId] > 0)) return { ok: false, why: "Артефакта нет в коллекции" };
  const def = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(a => a.id === artifactId);
  if (!def) return { ok: false, why: "Неизвестный артефакт" };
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

/* Сумма эффектов НАДЕТЫХ артефактов (основные ключи effectMult). */
function heroEquipBonus(g) {
  const out = { atk: 0, def: 0, prod: 0, loot: 0 };
  for (const id of equippedArtifactIds(g)) {
    const a = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(x => x.id === id);
    if (a && a.effect) for (const k of Object.keys(out)) if (a.effect[k]) out[k] += a.effect[k];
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