/* js/artifacts.js — v7.1 #2: Кузница артефактов.
   Кража/добыча материалов → ковка артефактов (16 шт., 3 слота, редкости),
   экипировка на генералов (до 3), бонусы к бою. Интеграция: generalCombatStats. */

const FORGE_ARTS = [
  // common
  { id: "af_ironblade", name: "Железный клинок", icon: "🗡️", slot: "weapon", rarity: "common", cost: { iron: 200, gold: 150 }, effects: { atk: 6 }, lore: "Просто клинок. Но свой." },
  { id: "af_oakshield", name: "Дубовый щит", icon: "🛡️", slot: "armor", rarity: "common", cost: { wood: 250, gold: 100 }, effects: { def: 5 }, lore: "Из векового дуба." },
  { id: "af_boneamulet", name: "Костяной амулет", icon: "🦴", slot: "trinket", rarity: "common", cost: { stone: 200, gold: 120 }, effects: { hp: 40 }, lore: "Тёплый на ощупь. Странно." },
  { id: "af_hunterbow", name: "Охотничий лук", icon: "🏹", slot: "weapon", rarity: "common", cost: { wood: 300, iron: 100 }, effects: { atk: 5, def: 1 }, lore: "Трофей первого зверя." },
  { id: "af_leatherarmor", name: "Кожаная броня", icon: "🥋", slot: "armor", rarity: "common", cost: { food: 300, gold: 80 }, effects: { def: 3, hp: 25 }, lore: "Лёгкая и незаметная." },
  // rare
  { id: "af_flamebrand", name: "Пламенный меч", icon: "⚔️", slot: "weapon", rarity: "rare", cost: { iron: 500, stone: 300, gold: 500 }, effects: { atk: 14 }, lore: "Не гаснет в дождь." },
  { id: "af_guardwall", name: "Стена стража", icon: "🏰", slot: "armor", rarity: "rare", cost: { stone: 600, iron: 300, gold: 400 }, effects: { def: 12, hp: 60 }, lore: "За ней — дом." },
  { id: "af_moonpendant", name: "Лунный кулон", icon: "🌙", slot: "trinket", rarity: "rare", cost: { gold: 700, food: 300 }, effects: { hp: 90, atk: 4 }, lore: "Светит в полной фазе." },
  { id: "af_stormboots", name: "Сапоги бури", icon: "👢", slot: "trinket", rarity: "rare", cost: { iron: 350, gold: 450 }, effects: { atk: 7, def: 4 }, lore: "Быстрее ветра слухов." },
  { id: "af_drakescale", name: "Чешуя дракона", icon: "🐉", slot: "armor", rarity: "rare", cost: { iron: 450, gold: 600 }, effects: { def: 9, hp: 80 }, lore: "Тепло от пламени древних." },
  // epic
  { id: "af_kingsblade", name: "Клинок королей", icon: "👑", slot: "weapon", rarity: "epic", cost: { iron: 1200, stone: 800, gold: 2000 }, effects: { atk: 26, def: 6 }, lore: "Кован в звёздный полдень." },
  { id: "af_aegis", name: "Эгида пяти земель", icon: "✨", slot: "armor", rarity: "epic", cost: { stone: 1500, iron: 900, gold: 1800 }, effects: { def: 22, hp: 150 }, lore: "Щит пяти фракций." },
  { id: "af_heartmountain", name: "Сердце горы", icon: "💎", slot: "trinket", rarity: "epic", cost: { stone: 1800, gold: 1500 }, effects: { hp: 260, def: 8 }, lore: "Бьётся в такт землетрясениям." },
  { id: "af_phoenixfeather", name: "Перо феникса", icon: "🔥", slot: "trinket", rarity: "epic", cost: { gold: 2500, food: 1000 }, effects: { atk: 18, hp: 120 }, lore: "Возрождает в пепле." },
  { id: "af_voidreaper", name: "Жнец пустоты", icon: "🌑", slot: "weapon", rarity: "epic", cost: { iron: 1600, gold: 2200 }, effects: { atk: 32 }, lore: "Режет и тень, и время." },
  { id: "af_worldtree", name: "Клок мирового древа", icon: "🌳", slot: "armor", rarity: "epic", cost: { wood: 2000, stone: 1000, gold: 1200 }, effects: { def: 16, hp: 200 }, lore: "Корни до неба, ветви в бездну." },
  // v15: Удача и Боевой дух (слой HoMM3) — шанс ×2 урона / доп. атаки
  { id: "af_ladyclove", name: "Божья коровка удачи", icon: "🐞", slot: "trinket", rarity: "common", cost: { gold: 250, food: 200 }, effects: { luck: 0.06 }, lore: "Семь пятнышек — семь счастливых ударов." },
  { id: "af_clover", name: "Клевер удачи", icon: "🍀", slot: "trinket", rarity: "rare", cost: { gold: 600, food: 400 }, effects: { luck: 0.12 }, lore: "Четырёхлистный талисман, сгибающий судьбу." },
  { id: "af_courage", name: "Знак мужества", icon: "🎖️", slot: "trinket", rarity: "rare", cost: { iron: 400, gold: 500 }, effects: { morale: 0.12 }, lore: "Видя его в бою, legionеры забывают страх." },
  { id: "af_bell", name: "Колокол доблести", icon: "🔔", slot: "trinket", rarity: "epic", cost: { stone: 800, gold: 1500 }, effects: { morale: 0.16, atk: 4 }, lore: "Его звон поднимает дух всего ополчения." },
];

const AF_RARITY_NAME = { common: "обычный", rare: "редкий", epic: "эпический" };
const AF_SLOT_NAME = { weapon: "оружие", armor: "доспех", trinket: "безделушка" };

/* ── v13: Пробуждение клинка (← Блич: дзенкай → банкай) ──
   Оружие-артефакт несёт духа. Дух пробуждается в двух ступенях; каждая даёт
   постоянный бонус к боевым статам генерала. Бонус масштабируется редкостью
   оружия и суммируется в afBonus → generalCombatStats (интеграция в бой автоматом). */
const AF_AWAKEN_STAGES = [
  { name: "Пробуждение",  icon: "✨", cost: { iron: 300, gold: 400 },              atk: 6,  def: 0, hp: 0,  lore: "Клинок отзывается на зов владельца." },
  { name: "Высшая форма", icon: "🔥", cost: { iron: 700, stone: 400, gold: 1200 }, atk: 12, def: 5, hp: 40, lore: "Дух оружия раскрыл истинную силу." },
];
const AF_AWAKEN_RARITY = { common: 1.0, rare: 1.6, epic: 2.4 };

function afState(s) {
  if (!s.af) s.af = { owned: [], equipped: {} };
  return s.af;
}

function afById(id) { return FORGE_ARTS.find(a => a.id === id) || null; }

function afCanForge(s, id) {
  const a = afById(id);
  if (!a) return { ok: false, why: "Артефакт не найден" };
  if (afState(s).owned.includes(id)) return { ok: false, why: "Уже выкован" };
  if (!canAfford(s, a.cost)) return { ok: false, why: "Не хватает материалов" };
  return { ok: true };
}

function afForge(s, id) {
  const chk = afCanForge(s, id);
  if (!chk.ok) return chk;
  const a = afById(id);
  payCost(s, a.cost);
  afState(s).owned.push(id);
  return { ok: true, artifact: a };
}

/* Экипировка: до 3 артефактов, по одному каждого типа слота */
function afEquip(s, genIdx, artId) {
  const af = afState(s);
  const g = (s.generals || [])[genIdx];
  if (!g) return { ok: false, why: "Генерал не найден" };
  const a = afById(artId);
  if (!a) return { ok: false, why: "Артефакт не найден" };
  if (!af.owned.includes(artId)) return { ok: false, why: "Артефакт не выкован" };
  const eq = af.equipped[genIdx] || {};
  // артефакт не может быть в двух генералах одновременно
  for (const [gi, list] of Object.entries(af.equipped)) {
    if (+gi !== genIdx && Object.values(list).includes(artId)) return { ok: false, why: "Уже надет на другого генерала" };
  }
  if (eq[a.slot] === artId) return { ok: false, why: "Уже надет" };
  eq[a.slot] = artId;
  af.equipped[genIdx] = eq;
  return { ok: true };
}

function afUnequip(s, genIdx, slot) {
  const af = afState(s);
  const eq = af.equipped[genIdx];
  if (!eq || !eq[slot]) return { ok: false, why: "Нечего снимать" };
  delete eq[slot];
  return { ok: true };
}

/* ── Пробуждение клинка (v13) ── */
function afAwakenStage(s, artId) {
  const af = afState(s);
  return (af.awakened && af.awakened[artId]) || 0;
}

function afAwakenCheck(s, artId) {
  const af = afState(s);
  const a = afById(artId);
  if (!a) return { ok: false, why: "Артефакт не найден" };
  if (a.slot !== "weapon") return { ok: false, why: "Пробуждению подлежит лишь оружие" };
  if (!af.owned.includes(artId)) return { ok: false, why: "Сначала выкуйте это оружие" };
  const stage = afAwakenStage(s, artId);
  if (stage >= AF_AWAKEN_STAGES.length) return { ok: false, why: "Дух уже раскрыт полностью" };
  const next = AF_AWAKEN_STAGES[stage];
  if (!canAfford(s, next.cost)) return { ok: false, why: "Не хватает материалов" };
  return { ok: true, stage, next, a };
}

function afAwaken(s, artId) {
  const chk = afAwakenCheck(s, artId);
  if (!chk.ok) return chk;
  const af = afState(s);
  if (!af.awakened) af.awakened = {};
  payCost(s, chk.next.cost);
  af.awakened[artId] = (af.awakened[artId] || 0) + 1;
  return { ok: true, stage: af.awakened[artId], name: chk.next.name, icon: chk.next.icon };
}

/* Суммарный бонус пробуждения для оружия (плоские atk/def/hp), масштабируется редкостью */
function afAwakenBonus(s, artId) {
  const stage = afAwakenStage(s, artId);
  const out = { atk: 0, def: 0, hp: 0 };
  if (stage <= 0) return out;
  const a = afById(artId);
  if (!a) return out;
  const rm = AF_AWAKEN_RARITY[a.rarity] || 1;
  for (let i = 0; i < stage && i < AF_AWAKEN_STAGES.length; i++) {
    out.atk += Math.round(AF_AWAKEN_STAGES[i].atk * rm);
    out.def += Math.round(AF_AWAKEN_STAGES[i].def * rm);
    out.hp  += Math.round(AF_AWAKEN_STAGES[i].hp * rm);
  }
  return out;
}

/* Суммарный бонус генерала от артефактов (включая пробуждение оружия) */
function afBonus(s, genIdx) {
  const out = { atk: 0, def: 0, hp: 0 };
  const eq = afState(s).equipped[genIdx];
  if (!eq) return out;
  for (const artId of Object.values(eq)) {
    const a = afById(artId);
    if (!a) continue;
    for (const [k, v] of Object.entries(a.effects)) out[k] = (out[k] || 0) + v;
    const aw = afAwakenBonus(s, artId); // v13: дух оружия
    for (const [k, v] of Object.entries(aw)) out[k] = (out[k] || 0) + v;
  }
  return out;
}

/* Карточка «выковано» для оружия: ступени духа + кнопка пробуждения (v13) */
function afAwakenCardHtml(s, a, af) {
  if (a.slot !== "weapon") return `<div class="af-owned">✅ выкован</div>`;
  const stage = afAwakenStage(s, a.id);
  const total = AF_AWAKEN_STAGES.length;
  const stars = "★".repeat(stage) + "☆".repeat(total - stage);
  let html = `<div class="af-owned">✅ выкован · Дух: <span class="af-stars">${stars}</span></div>`;
  if (stage < total) {
    const next = AF_AWAKEN_STAGES[stage];
    const costStr = Object.entries(next.cost).map(([r, v]) => `${RES_ICON[r] || r}${v}`).join(" ");
    const can = canAfford(s, next.cost);
    html += `<button class="btn ghost sm" data-afawaken="${a.id}" ${can ? "" : "disabled"}>${next.icon} ${next.name} · ${costStr}</button>`;
  } else {
    html += `<div class="muted">Дух раскрыт полностью</div>`;
  }
  return html;
}

/* Рендер кузницы */
function renderForge(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const af = afState(s);
  const gens = s.generals || [];

  let html = `<div class="af-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>⚒️ Кузница артефактов</b><span class="head-note">выковано: ${af.owned.length}/${FORGE_ARTS.length}</span></div>
    ${featureBanner("af_forge", "⚒️ Кузница артефактов", "⚒️")}

    <section class="panel">
      <div class="panel-head">🔥 Горн</div>
      <div class="af-grid">
        ${FORGE_ARTS.map(a => {
          const owned = af.owned.includes(a.id);
          const can = canAfford(s, a.cost);
          const costStr = Object.entries(a.cost).map(([r, v]) => `${RES_ICON[r] || r}${v}`).join(" ");
          const effStr = Object.entries(a.effects).map(([k, v]) => `+${v} ${{ atk: "⚔️", def: "🛡️", hp: "❤️" }[k] || k}`).join(" ");
          return `<div class="af-card r-${a.rarity} ${owned ? "owned" : ""}">
            <div class="af-ico">${artImg("artf_" + a.id.replace(/^af_/, ""), a.icon)}</div>
            <div class="af-info"><b>${a.name}</b> <small>${AF_RARITY_NAME[a.rarity]} · ${AF_SLOT_NAME[a.slot]}</small>
              <div class="muted">${effStr}</div>
              <div class="muted af-lore">${a.lore}</div>
              ${owned ? afAwakenCardHtml(s, a, af) : `<div class="af-cost">${costStr}</div><button class="btn ghost sm" data-afforge="${a.id}" ${can ? "" : "disabled"}>Выковать</button>`}
            </div>
          </div>`;
        }).join("")}
      </div>
    </section>

    ${gens.length ? `<section class="panel"><div class="panel-head">🎖️ Снаряжение генералов</div>
      ${gens.map((g, gi) => {
        const eq = af.equipped[gi] || {};
        const bonus = afBonus(s, gi);
        return `<div class="af-gen"><b>${g.name}</b> <small>${g.title || ""}</small>
          <div class="af-slots">${["weapon", "armor", "trinket"].map(slot => {
            const artId = eq[slot];
            const a = artId ? afById(artId) : null;
            const awStars = (a && a.slot === "weapon" && afAwakenStage(s, a.id) > 0) ? ` <span class="af-stars">${"★".repeat(afAwakenStage(s, a.id))}</span>` : "";
            return `<div class="af-slot ${a ? "filled" : ""}">${a ? `${a.icon} ${a.name}${awStars}` : `— ${AF_SLOT_NAME[slot]} —`}${a ? ` <button class="btn ghost sm" data-afunequip="${gi}:${slot}">✕</button>` : ""}</div>`;
          }).join("")}</div>
          <div class="muted">Бонус: ⚔️+${bonus.atk || 0} 🛡️+${bonus.def || 0} ❤️+${bonus.hp || 0}</div>
          <div class="af-equiprow">${af.owned.filter(id => !Object.values(eq).includes(id)).slice(0, 6).map(id => {
            const a = afById(id);
            return `<button class="btn ghost sm" data-afequip="${gi}:${id}" title="${a.name}">${a.icon}</button>`;
          }).join("") || "<span class='muted'>нет свободных артефактов</span>"}</div>
        </div>`;
      }).join("")}
    </section>` : `<section class="panel"><p class="muted">⚔️ Сначала найми генерала (Зал генералов), чтобы снаряжать артефакты.</p></section>`}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-afforge]").forEach(b => b.onclick = () => {
    const r = afForge(s, b.dataset.afforge);
    if (!r.ok) { toast(r.why); return; }
    toast(`⚒️ Выкован: ${r.artifact.icon} ${r.artifact.name}!`);
    render();
  });
  host.querySelectorAll("[data-afequip]").forEach(b => b.onclick = () => {
    const [gi, id] = b.dataset.afequip.split(":");
    const r = afEquip(s, +gi, id);
    if (!r.ok) { toast(r.why); return; }
    render();
  });
  host.querySelectorAll("[data-afunequip]").forEach(b => b.onclick = () => {
    const [gi, slot] = b.dataset.afunequip.split(":");
    afUnequip(s, +gi, slot);
    render();
  });
  host.querySelectorAll("[data-afawaken]").forEach(b => b.onclick = () => {
    const r = afAwaken(s, b.dataset.afawaken);
    if (!r.ok) { toast(r.why); return; }
    toast(`${r.icon} ${r.name}! Дух оружия пробуждён.`);
    render();
  });
}