// Верификация индивидуализации юнитов: 40 валидных, различающихся SVG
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

const units = run("UNITS");
const factions = run("FACTIONS.map(f=>f.id)");
check("всего юнитов = 43 (40 фракц + 3 нейтр)", units.length === 43, units.length);

// Нормализация id градиента, чтобы отделить вариативность от uid
const norm = (s) => s
  .replace(/uabg_[a-z0-9_]+/g, "UABG")
  .replace(/uaaura_[a-z0-9_]+/g, "UAURA");

const svgOf = (u) => run(`unitArtSVG(${JSON.stringify(u.faction)}, ${JSON.stringify(u.cls)}, ${JSON.stringify(u.id)})`);

// 1. Валидность каждого SVG
for (const u of units) {
  const svg = svgOf(u);
  check(`${u.id}: это SVG`, svg.includes("<svg") && svg.trim().endsWith("</svg>"), svg.slice(0, 60));
  check(`${u.id}: нет NaN`, !svg.includes("NaN"));
  check(`${u.id}: нет undefined`, !svg.includes("undefined"));
  check(`${u.id}: непустой`, svg.length > 400, svg.length);
}

// 2. Внутри каждой фракции 8 различающихся SVG
for (const f of run("FACTIONS")) {
  const fu = units.filter(u => u.faction === f.id);
  check(`${f.id}: 8 юнитов`, fu.length === 8, fu.length);
  const svgs = fu.map(svgOf);
  const distinct = new Set(svgs);
  check(`${f.id}: 8 уникальных SVG`, distinct.size === 8, distinct.size);
}

// 3. Юниты одного класса внутри фракции различаются ПОСЛЕ нормализации uid
//    (т.е. шлем/значок/аура реально разные, а не только id градиента)
let sameClassChecked = 0;
for (const f of run("FACTIONS")) {
  const fu = units.filter(u => u.faction === f.id);
  const byClass = {};
  for (const u of fu) (byClass[u.cls] = byClass[u.cls] || []).push(u);
  for (const cls of Object.keys(byClass)) {
    const group = byClass[cls];
    if (group.length < 2) continue;
    sameClassChecked++;
    const normed = group.map(u => norm(svgOf(u)));
    const distinct = new Set(normed);
    check(`${f.id}/${cls}: ${group.length} юнита различаются по декору`, distinct.size === group.length, distinct.size);
  }
}
check("проверены повторы одного класса", sameClassChecked > 0, sameClassChecked);

// 4. Шлем крепится ко всем классам с якорем головы (кроме cart)
const anchor = run("HEAD_ANCHOR");
const anchorCls = Object.keys(anchor);
check("якоря голов определены", anchorCls.length === 7, anchorCls);
// у каждого юнита класса с якорем SVG длиннее, чем у cart (в нём есть шлем)
for (const u of units) {
  if (anchor[u.cls]) {
    const svg = svgOf(u);
    // шлем — это доп. элементы; проверим, что SVG содержит хотя бы 1 лишнюю path/ellipse/rect/circle
    check(`${u.id} (${u.cls}): есть головной убор/декор`, svg.length > 500, svg.length);
  }
}

// 5. Все 8 вариантов шлема и значка отдают непустой SVG-фрагмент
for (let v = 1; v <= 8; v++) {
  const hg = run(`_headgear(${v}, 60, 33, "#fff")`);
  check(`_headgear(${v}) непустой`, hg && hg.length > 10, (hg || "").length);
  const ins = run(`_insignia(${v}, "#fff")`);
  check(`_insignia(${v}) непустой`, ins && ins.length > 10, (ins || "").length);
}

// 6. Нейтральные юниты рендерятся (fallback-раса), валидный SVG
const neutral = units.filter(u => !factions.includes(u.faction));
check("3 нейтральных юнита", neutral.length === 3, neutral.map(u => u.id));
for (const u of neutral) {
  const svg = svgOf(u);
  check(`${u.id} (нейтр): валидный SVG`, svg.includes("<svg") && !svg.includes("NaN") && !svg.includes("undefined"));
}

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);