/* js/council.js — v7.2 #6: Военный совет.
   Постоянные доктрины army-wide за трофеи дуэлей + золото. До 5 уровней каждая.
   Хуки: councilBonus(s) → bonusMult; councilTradeDiscount(s) → market.js. */

const DOCTRINES = [
  { id: "doc_attack", name: "Наступательная доктрина", icon: "⚔️", effect: { atk: 0.02 }, max: 5, cost: { trophies: 10, gold: 400 }, desc: "+2% атака за уровень" },
  { id: "doc_defense", name: "Оборонительная доктрина", icon: "🛡️", effect: { def: 0.02 }, max: 5, cost: { trophies: 10, gold: 400 }, desc: "+2% защита за уровень" },
  { id: "doc_march", name: "Доктрина марш-броска", icon: "🏃", effect: { prod: 0.02 }, max: 5, cost: { trophies: 8, gold: 350 }, desc: "+2% производство за уровень" },
  { id: "doc_greed", name: "Доктрина наживы", icon: "💰", effect: { loot: 0.02 }, max: 5, cost: { trophies: 12, gold: 500 }, desc: "+2% добыча за уровень" },
  { id: "doc_mobil", name: "Доктрина мобилизации", icon: "📯", effect: { trainSpeed: 0.03 }, max: 3, cost: { trophies: 15, gold: 600 }, desc: "+3% скорость найма за уровень" },
  { id: "doc_eng", name: "Инженерная доктрина", icon: "🏗️", effect: { buildSpeed: 0.03 }, max: 3, cost: { trophies: 15, gold: 600 }, desc: "+3% скорость стройки за уровень" },
  { id: "doc_trade", name: "Торговая доктрина", icon: "🤝", effect: {}, max: 3, cost: { trophies: 12, gold: 450 }, desc: "−2% комиссия рынка за уровень" },
  { id: "doc_endur", name: "Доктрина выносливости", icon: "⚡", effect: { energyRegen: 0.05 }, max: 3, cost: { trophies: 14, gold: 550 }, desc: "+5% реген энергии за уровень" },
];

function docById(id) { return DOCTRINES.find(d => d.id === id) || null; }

function councilState(s) {
  if (!s.council) s.council = {};
  return s.council;
}

function councilLevel(s, id) { return councilState(s)[id] || 0; }

/* Суммарный бонус доктрин (хук в bonusMult) */
function councilBonus(s) {
  const c = councilState(s);
  const m = {};
  for (const d of DOCTRINES) {
    const lvl = c[d.id] || 0;
    if (!lvl) continue;
    for (const [k, v] of Object.entries(d.effect)) m[k] = (m[k] || 0) + v * lvl;
  }
  return Object.keys(m).length ? m : null;
}

/* Скидка комиссии рынка (хук в market.js) */
function councilTradeDiscount(s) {
  return councilLevel(s, "doc_trade") * 0.02;
}

function councilBuy(s, id) {
  const d = docById(id);
  if (!d) return { ok: false, why: "Доктрина не найдена" };
  const c = councilState(s);
  const lvl = c[id] || 0;
  if (lvl >= d.max) return { ok: false, why: "Доктрина уже максимального уровня" };
  const trophies = d.cost.trophies * (lvl + 1);
  const gold = d.cost.gold * (lvl + 1);
  const tro = (typeof duelsTrophies === "function") ? duelsTrophies(s) : ((s.dl || {}).trophies || 0);
  if (tro < trophies) return { ok: false, why: `Нужно ${trophies} трофеев, у тебя ${tro}` };
  if (!canAfford(s, { gold })) return { ok: false, why: `Не хватает золота (${gold})` };
  if (typeof duelsSpendTrophies === "function") duelsSpendTrophies(s, trophies);
  else if (s.dl) s.dl.trophies = Math.max(0, (s.dl.trophies || 0) - trophies);
  payCost(s, { gold });
  c[id] = lvl + 1;
  return { ok: true, doctrine: d, level: lvl + 1, trophies, gold };
}

/* Рендер */
function renderCouncil(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const tro = (typeof duelsTrophies === "function") ? duelsTrophies(s) : ((s.dl || {}).trophies || 0);
  const bonus = councilBonus(s);

  let html = `<div class="cnc-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>📯 Военный совет</b><span class="head-note">🏆 ${tro}</span></div>
    <div class="scene-art">${sceneArtSVG("council")}<div class="scene-title">📯 Шатёр Военного Совета</div></div>

    <section class="panel">
      <div class="panel-head">🗺️ Текущие доктрины</div>
      ${bonus ? `<p>${Object.entries(bonus).map(([k, v]) => `<b>+${Math.round(v * 100)}%</b> ${k}`).join(" · ")}${councilTradeDiscount(s) ? ` · комиссия рынка −${Math.round(councilTradeDiscount(s) * 100)}%` : ""}</p>` : `<p class="empty">Совет ещё не собран. Трофеи добываются в ⚔️ Дуэлях.</p>`}
    </section>

    <section class="panel">
      <div class="panel-head">📜 Доктрины</div>
      ${DOCTRINES.map(d => {
        const lvl = councilLevel(s, d.id);
        const maxed = lvl >= d.max;
        const trophies = d.cost.trophies * (lvl + 1);
        const gold = d.cost.gold * (lvl + 1);
        const afford = tro >= trophies && canAfford(s, { gold });
        return `<div class="cnc-row ${maxed ? "maxed" : ""}">
          <div class="cnc-info"><b>${d.icon} ${d.name}</b> <span class="muted">ур.${lvl}/${d.max}</span>
            <div class="muted">${d.desc}${maxed ? "" : ` · ${trophies}🏆 + ${gold}💰 за уровень`}</div></div>
          ${maxed ? `<span class="cnc-max">✅ МАКС</span>` : `<button class="btn ghost sm" data-cncbuy="${d.id}" ${afford ? "" : "disabled"}>Изучить</button>`}
        </div>`;
      }).join("")}
    </section>
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-cncbuy]").forEach(b => b.onclick = () => {
    const r = councilBuy(s, b.dataset.cncbuy);
    if (!r.ok) { toast(r.why); return; }
    toast(`📯 ${r.doctrine.name} — уровень ${r.level}!`);
    render();
  });
}