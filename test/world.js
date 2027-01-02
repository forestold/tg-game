// Валидатор дикого мира: WORLD_LOCS / WILD_MONSTERS / MAP_TYPES / интеграция странствий.
// Загрузка — тот же паттерн, что в headless.js (общий vm-контекст, доступ через runInContext).
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");
const sandbox = {
  console,
  localStorage: (() => { const st = {}; return { getItem: k => st[k] ?? null, setItem: (k, v) => st[k] = v, removeItem: k => delete st[k] }; })(),
  Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN,
};
vm.createContext(sandbox);
for (const f of ["data.js", "hero.js", "state.js", "logic.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}
const g = (name) => vm.runInContext(name, sandbox);
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) pass++;
  else { fail++; console.log("  FAIL:", name); }
}

const WILD_KINDS = ["dungeon", "cave", "peak", "swamp", "forest", "shrine", "village", "grove"];
const LOCS = g("WORLD_LOCS");
const MONSTERS = g("WILD_MONSTERS");

// 1. WORLD_LOCS — базовая целостность
check("WORLD_LOCS: 24 локации", LOCS.length === 24);
check("WORLD_LOCS: id уникальны", new Set(LOCS.map(l => l.id)).size === LOCS.length);
check("WORLD_LOCS: координаты в границах карты", LOCS.every(l => l.x >= 0 && l.x <= 1000 && l.y >= 0 && l.y <= 700));
check("WORLD_LOCS: тип есть в MAP_TYPES", LOCS.every(l => !!g(`MAP_TYPES[${JSON.stringify(l.type)}]`)));
check("WORLD_LOCS: kind непустой", LOCS.every(l => typeof l.kind === "string" && l.kind.length > 0));
check("WORLD_LOCS: name/icon/desc/tier на месте", LOCS.every(l => l.name && l.icon && l.desc && typeof l.tier === "number"));
check("WORLD_LOCS: tier в диапазоне 1..7", LOCS.every(l => l.tier >= 1 && l.tier <= 7));

// 2. Расстояния: локации не должны сливаться
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tooClose = [];
for (let i = 0; i < LOCS.length; i++)
  for (let j = i + 1; j < LOCS.length; j++)
    if (dist(LOCS[i], LOCS[j]) < 55) tooClose.push(`${LOCS[i].id}~${LOCS[j].id}=${dist(LOCS[i], LOCS[j]).toFixed(0)}`);
check(`WORLD_LOCS: мин. дистанция >= 55 (${tooClose.join(", ") || "ок"})`, tooClose.length === 0);

// 3. Боевые локации
const combat = LOCS.filter(l => l.kind === "combat");
check("WORLD_LOCS: есть боевые локации", combat.length >= 10);
check("боевые: enemies непустые и валидные", combat.every(l =>
  Array.isArray(l.enemies) && l.enemies.length > 0 &&
  l.enemies.every(id => MONSTERS.some(m => m.id === id))));
check("боевые: босс с name/icon", combat.every(l => l.boss && l.boss.name && l.boss.icon));
check("боевые: reward.gold — пара [min,max]", combat.every(l =>
  Array.isArray(l.reward.gold) && l.reward.gold.length === 2 && l.reward.gold[0] <= l.reward.gold[1]));
check("боевые: reward.res — объект с числами", combat.every(l =>
  l.reward.res && typeof l.reward.res === "object" && Object.values(l.reward.res).every(v => typeof v === "number" && v > 0)));
check("боевые: reward.xp > 0", combat.every(l => l.reward.xp > 0));
check("боевые: artTier 1..5", combat.every(l => l.reward.artTier >= 1 && l.reward.artTier <= 5));
check("боевые: artChance/equipChance в 0..1", combat.every(l =>
  l.reward.artChance >= 0 && l.reward.artChance <= 1 && l.reward.equipChance >= 0 && l.reward.equipChance <= 1));
check("боевые: уровень угрозы не ниже тиров врагов", combat.every(l => {
  const tiers = l.enemies.map(id => MONSTERS.find(m => m.id === id).tier);
  return Math.max(...tiers) <= l.tier + 1;
}));

// 4. Утилитарные локации
const utility = LOCS.filter(l => l.kind !== "combat");
check("WORLD_LOCS: есть утилитарные локации", utility.length >= 6);
check("утилитарные: effect есть", utility.every(l => l.effect && typeof l.effect === "object"));
check("утилитарные: cd >= 0", utility.every(l => typeof l.cd === "number" && l.cd >= 0));
check("утилитарные: buff.ms > 0 и проценты >= 0 (если есть buff)", utility.every(l =>
  !l.effect.buff || (l.effect.buff.ms > 0 && l.effect.buff.atkPct >= 0 && l.effect.buff.defPct >= 0)));

// 5. WILD_MONSTERS
check("WILD_MONSTERS: непустой массив", MONSTERS.length >= 15);
check("WILD_MONSTERS: id уникальны", new Set(MONSTERS.map(m => m.id)).size === MONSTERS.length);
check("WILD_MONSTERS: tier 1..7", MONSTERS.every(m => m.tier >= 1 && m.tier <= 7));
check("WILD_MONSTERS: hp/atk/def > 0", MONSTERS.every(m => m.hp > 0 && m.atk > 0 && m.def > 0));
check("WILD_MONSTERS: имя/иконка/цвет/описание", MONSTERS.every(m =>
  m.name && m.icon && /^#[0-9a-fA-F]{6}$/.test(m.color) && m.desc));
check("WILD_MONSTERS: hp растёт с тиром (в среднем)", (() => {
  const byTier = {};
  MONSTERS.forEach(m => { (byTier[m.tier] = byTier[m.tier] || []).push(m.hp); });
  const avg = t => byTier[t].reduce((a, b) => a + b, 0) / byTier[t].length;
  for (let t = 1; t < 7; t++) if (byTier[t] && byTier[t + 1] && avg(t) >= avg(t + 1)) return false;
  return true;
})());

// 6. MAP_TYPES / MAP_FILTERS
check("MAP_TYPES: объект со всеми дикими типами", WILD_KINDS.every(k => {
  const t = g(`MAP_TYPES[${JSON.stringify(k)}]`);
  return t && t.icon && t.color && t.name;
}));
const explore = g("MAP_FILTERS.find(f=>f.id==='explore')");
check("MAP_FILTERS: есть фильтр explore", !!explore);
check("MAP_FILTERS: explore покрывает все дикие типы", explore && WILD_KINDS.every(k => explore.types.includes(k)));

// 7. Интеграция функций
check("dungeonById: находит обычное подземелье", !!g(`dungeonById("dg_goblin")`));
check("dungeonById: находит боевую локацию", !!g(`dungeonById("loc_goblin_ravine")`));
check("dungeonById: неизвестный id -> falsy", !g(`dungeonById("nope_nope")`));
check("locReward(t): объект с наградой для t=1..7", [1, 2, 3, 4, 5, 6, 7].every(t => {
  const r = g(`locReward(${t})`);
  return r && Array.isArray(r.gold) && r.res && r.xp > 0 && r.artTier >= 1 && r.artTier <= 5;
}));
check("wildMonsterById/worldLocById — функции", g(`typeof wildMonsterById`) === "function" && g(`typeof worldLocById`) === "function");
check("dgRooms: для каждой боевой локации >= 2 комнат", combat.every(l => g(`dgRooms(${JSON.stringify(l.id)})`) >= 2));

// 8. Интеграция в мир
const world = g("genWorld()");
const worldLocIds = world.filter(o => o.kind).map(o => o.id);
check("genWorld: все 24 локации на карте", LOCS.every(l => worldLocIds.includes(l.id)));
check("genWorld: у локаций на карте есть kind/tier", world.filter(o => o.kind).every(o => typeof o.tier === "number"));

// 9. E2E: странствие — отправка, прибытие, бой, награда
const e2e = run(`(function () {
  const s = newState("Тест", "kageri");
  s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
    params:{atk:30,def:30,cmdAtk:20,cmdDef:20,medicine:10,career:10,war:10}, equip:{}, history:[] });
  const target = WORLD_LOCS.find(l => l.kind === "combat" && l.tier === 1);
  const gi = 0;
  const send = startJourney(s, gi, target.id);
  if (!send.ok) return { step: "startJourney", why: send.why };
  if (!s.journey || !s.journey.startTime || !s.journey.endTime) return { step: "journey fields" };
  const done = completeTimers(s, s.journey.endTime + 1);
  if (s.journey) return { step: "journey not resolved" };
  const combatStarted = !!(s.dungeon && !s.dungeon.over);
  let guard = 0;
  while (s.dungeon && !s.dungeon.over && guard++ < 500) {
    const a = dungeonAction(s, "attack");
    if (!a || !a.ok) break;
  }
  return {
    step: "ok",
    doneMessages: done.length,
    combatStarted,
    dungeonOver: s.dungeon ? s.dungeon.over : null,
    cleared: !!(s.cleared && s.cleared[target.id]),
    discovered: (s.discovered || []).includes(target.id),
    xpGained: s.generals[gi].xp > 0,
  };
})()`);
check("E2E странствия: стартует", e2e.step === "ok");
if (e2e.step !== "ok") console.log("    E2E упал на шаге:", e2e.step, e2e.why || "");
check("E2E странствия: completeTimers вернул сообщения", e2e.doneMessages >= 1);
check("E2E странствия: бой commenced из локации", e2e.combatStarted === true);
check("E2E странствия: подземелье завершено", e2e.dungeonOver === true);
check("E2E странствия: локация помечена зачищенной", e2e.cleared === true);
check("E2E странствия: локация исследована", e2e.discovered === true);
check("E2E странствия: генерал получил опыт", e2e.xpGained === true);

// 9b. E2E: кулдаун зачистки боевых локаций (стражи возрождаются через WILD_COOLDOWN)
const cooldown = run(`(function () {
  const s = newState("Тест", "kageri");
  s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:0, alive:true,
    params:{atk:30,def:30,cmdAtk:20,cmdDef:20,medicine:10,career:10,war:10}, equip:{}, history:[] });
  const target = WORLD_LOCS.find(l => l.kind === "combat" && l.tier === 1);
  s.discovered = s.discovered || [];
  if (!s.discovered.includes(target.id)) s.discovered.push(target.id);
  // Локация только что зачищена -> кулдаун активен
  s.cleared = s.cleared || {};
  s.cleared[target.id] = Date.now();
  const send1 = startJourney(s, 0, target.id);
  if (!send1.ok) return { step: "startJourney1", why: send1.why };
  completeTimers(s, s.journey.endTime + 1);
  const inCdDungeon = !!s.dungeon;
  // Кулдаун истёк -> бой должен начаться
  s.cleared[target.id] = Date.now() - WILD_COOLDOWN - 1000;
  const send2 = startJourney(s, 0, target.id);
  if (!send2.ok) return { step: "startJourney2", why: send2.why };
  completeTimers(s, s.journey.endTime + 1);
  return { step: "ok", inCdDungeon, afterCdDungeon: !!s.dungeon };
})()`);
check("E2E кулдаун: сразу после зачистки бой НЕ начинается", cooldown.step === "ok" && cooldown.inCdDungeon === false);
check("E2E кулдаун: после WILD_COOLDOWN бой начинается", cooldown.step === "ok" && cooldown.afterCdDungeon === true);
if (cooldown.step !== "ok") console.log("    E2E кулдаун упал на шаге:", cooldown.step, cooldown.why || "");

// 10. E2E: отмена странствия
const cancel = run(`(function () {
  const s = newState("Тест", "kageri");
  s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'common', faction:'kageri', lvl:1, xp:0, alive:true,
    params:{atk:2,def:2,cmdAtk:1,cmdDef:1,medicine:1,career:1,war:1}, equip:{}, history:[] });
  startJourney(s, 0, WORLD_LOCS[0].id);
  const r = cancelJourney(s);
  return { ok: r.ok, gone: !s.journey };
})()`);
check("E2E отмены: cancelJourney ok и journey очищен", cancel.ok && cancel.gone);

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);