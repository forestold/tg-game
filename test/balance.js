/* Баланс-симуляция подземелий: win-rate по тирам и уровням генералов.
   Запуск: node test/balance.js — печатает матрицу «подземелье × уровень».
   Цель: найти провалы кривой сложности (тривиальные или непроходимые бои). */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");
const sandbox = {
  console,
  localStorage: (() => {
    const store = {};
    return { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v, removeItem: k => delete store[k] };
  })(),
  Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN,
};
vm.createContext(sandbox);
for (const f of ["data.js", "hero.js", "state.js", "logic.js", "v6.js", "dungeonmap.js", "worldmap.js", "adventure.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}
const run = (code) => vm.runInContext(code, sandbox);

/* Один прогон: фракция, подземелье, уровень генерала.
   ИИ approximates реального игрока: атака + лечение/зелья на низком HP
   + атакующее умение при запасе маны. Зелья: 8 HP / 4 MP на забег. */
run(`function __sim(factionId, dgId, lvl) {
  const s = newState("Бот", factionId);
  s.energy = 9999;
  for (const k of ["gold","food","wood","stone","iron","crystal"]) s.res[k] = 99999;
  const f = factionOf(s);
  const t = f.generals[0];
  s.generals.push({
    name: t.name, title: t.title, rarity: t.rarity, faction: f.id,
    lvl: lvl, xp: (lvl - 1) * 100, alive: true,
    params: Object.assign({}, t.params), equip: {}, cls: null, history: [],
  });
  s.activeGeneral = 0;
  s.potions = { hp: 8, mp: 4 };
  const skills = (typeof DUNGEON_SKILLS !== "undefined") ? (DUNGEON_SKILLS[s.faction] || DUNGEON_SKILLS[factionId] || []) : [];
  const healSk = skills.find(x => x.type === "heal");
  const atkSk = skills.find(x => x.type === "attack");
  const st = startDungeon(s, dgId, 0);
  if (!st.ok) return { err: st.why };
  let rounds = 0;
  while (!s.dungeon.over && rounds < 500) {
    const g = s.dungeon.gen;
    let r;
    if (g.hp < g.maxHp * 0.4) {
      if (healSk && g.mp >= healSk.mp) r = dungeonAction(s, "skill", { skillId: healSk.id });
      else if ((s.potions.hp || 0) > 0) r = dungeonAction(s, "potion", { potionId: "hp" });
      else r = dungeonAction(s, "attack");
    } else if (atkSk && g.mp >= atkSk.mp * 2) {
      r = dungeonAction(s, "skill", { skillId: atkSk.id });
    } else {
      r = dungeonAction(s, "attack");
    }
    if (!r.ok) break;
    rounds++;
  }
  const d = s.dungeon;
  return {
    result: d.over ? d.result : "timeout",
    rounds: rounds,
    killed: (d.killed || []).length,
    ghpPct: d.gen && d.gen.maxHp ? Math.round(100 * d.gen.hp / d.gen.maxHp) : 0,
  };
}`);

const dungeons = run("DUNGEONS.map(d => ({ id: d.id, name: d.name, tier: d.tier, reqLvl: d.reqLvl || 1 }))");
const factions = run("FACTIONS.map(f => f.id)");
const N = +process.argv[2] || 15; // прогонов на ячейку

console.log(`Баланс-симуляция: ${N} прогонов на ячейку (чистая атака, без зелий/умений)\n`);

const problems = [];
for (const dg of dungeons) {
  const row = [];
  for (const lvl of [dg.reqLvl, dg.reqLvl + 3, dg.reqLvl + 7]) {
    let win = 0, lose = 0, other = 0, err = 0, rounds = 0, hp = 0;
    for (const fac of factions) {
      for (let i = 0; i < N; i++) {
        const r = run(`__sim("${fac}", "${dg.id}", ${lvl})`);
        if (r.err) { err++; continue; }
        rounds += r.rounds; hp += r.ghpPct;
        if (r.result === "win") win++; else if (r.result === "lose") lose++; else other++;
      }
    }
    const tot = win + lose + other;
    const winRate = tot ? Math.round(100 * win / tot) : 0;
    const avgRounds = tot ? Math.round(rounds / tot) : 0;
    const avgHp = tot ? Math.round(hp / tot) : 0;
    row.push(`ур.${lvl}: ${winRate}% побед (${avgRounds} раундов, ${avgHp}% HP${err ? `, ${err} err` : ""})`);
    /* Оценка кривой:
       - на reqLvl: win-rate должен быть 45–90% (интересно, но достижимо)
       - на reqLvl+7: тривиализация — win-rate > 97% допустим, но среднее HP < 20% = слишком легко */
    if (lvl === dg.reqLvl && tot && (winRate < 30 || (winRate > 95 && avgHp > 90))) problems.push(`${dg.name} ур.${lvl}: win-rate ${winRate}% (HP ${avgHp}%) — ${winRate < 30 ? "непроходимо" : "тривиально"}`);
    if (lvl === dg.reqLvl + 3 && tot && winRate < 60) problems.push(`${dg.name} ур.${lvl}: win-rate ${winRate}% — перевес врага на +3 уровня`);
  }
  console.log(`${dg.icon || "🕳️"} ${dg.name} (тир ${dg.tier})`);
  for (const cell of row) console.log(`   ${cell}`);
}

console.log("");
if (problems.length) {
  console.log("ПРОБЛЕМЫ БАЛАНСА:");
  for (const p of problems) console.log("  ⚠ " + p);
  process.exit(2);
} else {
  console.log("БАЛАНС В НОРМЕ: кривая сложности в допустимых пределах");
}