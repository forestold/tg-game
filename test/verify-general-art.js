// Верификация индивидуализации портретов генералов: 15 валидных, различающихся SVG
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");
const sandbox = {
  console, Math, JSON, Object, Array, String, Number,
  parseInt, parseFloat, isNaN, Date,
};
vm.createContext(sandbox);
for (const f of ["data.js", "assets.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) { pass++; }
  else { fail++; console.log("  FAIL:", name, extra !== undefined ? "-> " + JSON.stringify(extra) : ""); }
};

const STARS = { common: 1, rare: 2, epic: 3 };
const gens = run("FACTIONS.flatMap(f => f.generals.map(g => ({ name: g.name, title: g.title, rarity: g.rarity, faction: f.id })))");
check("всего генералов = 15", gens.length === 15, gens.length);

// Нормализация id градиента фона, чтобы отделить вариативность акцентов от uid
const norm = (s) => s.replace(/gp_[a-z]+/g, "GP");
const svgOf = (g) => run(`generalPortraitSVG(${JSON.stringify(g.faction)}, ${STARS[g.rarity] || 1}, ${JSON.stringify(g.name)})`);

// 1. Валидность каждого SVG
for (const g of gens) {
  const svg = svgOf(g);
  check(`${g.name}: это SVG`, svg.includes("<svg") && svg.trim().endsWith("</svg>"), svg.slice(0, 60));
  check(`${g.name}: нет NaN`, !svg.includes("NaN"));
  check(`${g.name}: нет undefined`, !svg.includes("undefined"));
  check(`${g.name}: непустой`, svg.length > 800, svg.length);
}

// 2. Все 15 портретов различаются (после нормализации id градиента)
const distinct = new Set(gens.map(g => norm(svgOf(g))));
check("15 уникальных портретов", distinct.size === 15, distinct.size);

// 3. Пары одной фракции И редкости (самые рискованные на повтор) различаются
for (const f of run("FACTIONS")) {
  const fg = f.generals.map(g => ({ ...g, faction: f.id }));
  const byR = {};
  for (const g of fg) (byR[g.rarity] = byR[g.rarity] || []).push(g);
  for (const r of Object.keys(byR)) {
    const group = byR[r];
    if (group.length < 2) continue;
    const set = new Set(group.map(g => norm(svgOf(g))));
    check(`${f.id}/${r}: ${group.length} генерала различаются`, set.size === group.length, set.size);
  }
}

// 4. Детерминизм: одно имя -> один и тот же набор акцентов
for (const g of gens) {
  const a1 = run(`JSON.stringify(_generalAccents(${JSON.stringify(g.name)}, "#fff", "#000"))`);
  const a2 = run(`JSON.stringify(_generalAccents(${JSON.stringify(g.name)}, "#fff", "#000"))`);
  check(`${g.name}: акценты детерминированы`, a1 === a2);
}

// 5. Разнообразие акцентов: наборы реально варьируются, а не схлопнулись в один
const accSets = new Set(gens.map(g => run(`JSON.stringify(_generalAccents(${JSON.stringify(g.name)}, "#fff", "#000"))`)));
check("акценты варьируются (>=10 наборов)", accSets.size >= 10, accSets.size);

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);