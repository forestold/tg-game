/* js/alchemy.js — v7.2 #2: Алхимия.
   Варка зелий из ресурсов (+ редкая рыба для Эликсира ярости — синергия с
   рыбалкой). Зелья копятся в запас, пьются по одному: активный бафф действует
   ограниченное время и умножается в bonusMult через alchActiveEffect(). */

const POTIONS = [
  { id: "alc_strength", name: "Эликсир силы", icon: "💪", effect: { atk: 0.10 }, dur: 2 * 3600e3, cost: { gold: 150, food: 200, iron: 50 }, desc: "+10% атака, 2 ч" },
  { id: "alc_stone", name: "Зелье каменной кожи", icon: "🪨", effect: { def: 0.12 }, dur: 2 * 3600e3, cost: { gold: 150, wood: 150, stone: 100 }, desc: "+12% защита, 2 ч" },
  { id: "alc_feast", name: "Напиток изобилия", icon: "🍲", effect: { prod: 0.10 }, dur: 2 * 3600e3, cost: { gold: 200, food: 300, wood: 100 }, desc: "+10% производство, 2 ч" },
  { id: "alc_greed", name: "Эликсир жадности", icon: "💰", effect: { loot: 0.15 }, dur: 3600e3, cost: { gold: 250, iron: 150, stone: 150 }, desc: "+15% добыча, 1 ч" },
  { id: "alc_fury", name: "Эликсир ярости", icon: "🔥", effect: { atk: 0.22 }, dur: 45 * 60e3, cost: { gold: 400, food: 100, iron: 300 }, fish: { id: "fsh_golden", n: 1 }, desc: "+22% атака, 45 мин · нужна Золотая рыбка" },
  { id: "alc_life", name: "Эликсир жизни", icon: "❤️", effect: { gold: 0.12 }, dur: 2 * 3600e3, cost: { gold: 300, stone: 200, iron: 200 }, desc: "+12% золота, 2 ч" },
];

const ALC_MAX_ACTIVE = 1; // активен только один бафф за раз

function alcById(id) { return POTIONS.find(p => p.id === id) || null; }

function alcState(s) {
  if (!s.alc) s.alc = { stock: {}, active: null, brewed: 0 };
  return s.alc;
}

/* Активный бафф (для хука в bonusMult): { effect } или null */
function alchActiveEffect(s, now) {
  now = now || Date.now();
  const a = alcState(s);
  if (!a.active) return null;
  if (a.active.until <= now) { a.active = null; return null; }
  const p = alcById(a.active.id);
  return p ? p.effect : null;
}

function alcTimeLeft(s, now) {
  now = now || Date.now();
  const a = alcState(s);
  if (!a.active) return 0;
  return Math.max(0, a.active.until - now);
}

/* Проверка Extra-требований (рыба для ярости) */
function alcExtraCheck(s, p) {
  if (!p.fish) return { ok: true };
  if (typeof fshInvCount !== "function") return { ok: false, why: "Нужна Золотая рыбка (рыбалка)" };
  if (fshInvCount(s, p.fish.id) < p.fish.n) return { ok: false, why: "Нужна Золотая рыбка (рыбалка)" };
  return { ok: true };
}

function alcBrew(s, id, now) {
  now = now || Date.now();
  const p = alcById(id);
  if (!p) return { ok: false, why: "Рецепт не найден" };
  const extra = alcExtraCheck(s, p);
  if (!extra.ok) return { ok: false, why: extra.why };
  if (!canAfford(s, p.cost)) return { ok: false, why: "Не хватает ресурсов" };
  payCost(s, p.cost);
  if (p.fish && typeof fshState === "function") {
    const f = fshState(s);
    f.inv[p.fish.id] = Math.max(0, (f.inv[p.fish.id] || 0) - p.fish.n);
  }
  const a = alcState(s);
  a.stock[id] = (a.stock[id] || 0) + 1;
  a.brewed += 1;
  return { ok: true, potion: p };
}

function alcDrink(s, id, now) {
  now = now || Date.now();
  const a = alcState(s);
  if ((a.stock[id] || 0) < 1) return { ok: false, why: "Нет такого зелья" };
  const p = alcById(id);
  if (!p) return { ok: false, why: "Рецепт не найден" };
  a.stock[id] -= 1;
  a.active = { id, until: now + p.dur };
  return { ok: true, potion: p };
}

/* Рендер */
function renderAlchemy(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const a = alcState(s);
  const act = alcById(a.active && a.active.id);
  const left = alcTimeLeft(s, now);

  let html = `<div class="alc-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>⚗️ Алхимия</b><span class="head-note">сварено: ${a.brewed}</span></div>
    <div class="scene-art">${sceneArtSVG("alchemy")}<div class="scene-title">⚗️ Лаборатория Пяти Аур</div></div>

    <section class="panel">
      <div class="panel-head">🧪 Активный эликсир</div>
      ${act && left > 0 ? `
        <p>${act.icon} <b>${act.name}</b> — ${act.desc}</p>
        <div class="alc-timer"><div class="alc-timerfill" style="width:${Math.round((left / act.dur) * 100)}%"></div><span>осталось ${Math.ceil(left / 60000)} мин</span></div>
      ` : `<p class="empty">Пей зелье, чтобы получить бафф. Активен только один одновременно.</p>`}
    </section>

    <section class="panel">
      <div class="panel-head">📜 Рецепты</div>
      ${POTIONS.map(p => {
        const stock = a.stock[p.id] || 0;
        const extra = alcExtraCheck(s, p);
        const afford = canAfford(s, p.cost) && extra.ok;
        return `<div class="alc-row">
          <div class="alc-info"><b>${p.icon} ${p.name}</b><div class="muted">${p.desc} · ${Object.entries(p.cost).map(([r, n]) => `${RES_ICON[r] || r}${n}`).join(" + ")}${p.fish ? " + 🐡 Золотая рыбка" : ""}</div></div>
          <div class="alc-actions">
            ${stock > 0 ? `<button class="btn primary sm" data-alcdrink="${p.id}">🥤 Выпить (${stock})</button>` : `<button class="btn ghost sm" data-alcbrew="${p.id}" ${afford ? "" : "disabled"}>⚗️ Сварить</button>`}
          </div>
        </div>`;
      }).join("")}
    </section>
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-alcbrew]").forEach(b => b.onclick = () => {
    const r = alcBrew(s, b.dataset.alcbrew, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`⚗️ Сварено: ${r.potion.name}`);
    render();
  });
  host.querySelectorAll("[data-alcdrink]").forEach(b => b.onclick = () => {
    const r = alcDrink(s, b.dataset.alcdrink, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`🥤 ${r.potion.name} выпит — бафф активен!`);
    render();
  });
}