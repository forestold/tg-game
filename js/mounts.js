/* js/mounts.js — v7.2 #4: Снаряды (епит).
   Ездовые животные для генералов: бонусы к боевым статам (hp/atk/def),
   очки катания → уровни → рост бонуса. Источники: мировой босс, рейды,
   магазин трофеев (дуэли). Экипировка: один снаряд на генерала. */

const MOUNTS = [
  { id: "mnt_gryphon", name: "Грифон", icon: "🦅", rarity: "common", bonus: { atk: 0.04 }, desc: "+4% атака" },
  { id: "mnt_wolf", name: "Волк пустошей", icon: "🐺", rarity: "common", bonus: { def: 0.04, hp: 0.03 }, desc: "+4% защита, +3% HP" },
  { id: "mnt_elephant", name: "Боевой слон", icon: "🐘", rarity: "rare", bonus: { hp: 0.10 }, desc: "+10% HP" },
  { id: "mnt_boar", name: "Кабан-богатырь", icon: "🐗", rarity: "rare", bonus: { atk: 0.03, hp: 0.05 }, desc: "+3% атака, +5% HP" },
  { id: "mnt_drake", name: "Ящер-дракон", icon: "🦎", rarity: "rare", bonus: { atk: 0.05, def: 0.02 }, desc: "+5% атака, +2% защита" },
  { id: "mnt_unicorn", name: "Единорог", icon: "🦄", rarity: "epic", bonus: { atk: 0.04, def: 0.04, hp: 0.05 }, desc: "+4% атака, +4% защита, +5% HP" },
  { id: "mnt_phoenix", name: "Феникс", icon: "🐦‍🔥", rarity: "legend", bonus: { atk: 0.07, def: 0.05, hp: 0.08 }, desc: "+7% атака, +5% защита, +8% HP" },
];

const MNT_RARITY_NAME = { common: "Обычный", rare: "Редкий", epic: "Эпический", legend: "Легендарный" };
const MNT_RARITY_W = { common: 55, rare: 30, epic: 12, legend: 3 };
/* Шанс дропа по источнику */
const MNT_DROP = { worldboss: 0.5, raid: 0.22, campaign: 0.3 };
/* Цены магазина трофеев */
const MNT_SHOP_COST = { common: 40, rare: 90, epic: 180, legend: 350 };
const MNT_XP_THRESHOLDS = [0, 5, 15, 30]; // катаний → уровень 1..4
const MNT_LVL_BONUS = 0.15; // +15% к бонусу за уровень

function mntById(id) { return MOUNTS.find(m => m.id === id) || null; }

function mntState(s) {
  if (!s.mnt) s.mnt = { owned: [], equipped: {}, xp: {} };
  return s.mnt;
}

function mntLvl(s, mountId) {
  const xp = (mntState(s).xp || {})[mountId] || 0;
  let lvl = 1;
  for (let i = 0; i < MNT_XP_THRESHOLDS.length; i++) if (xp >= MNT_XP_THRESHOLDS[i]) lvl = i + 1;
  return lvl;
}

/* Бонус снаряда генералу (доли): { hp, atk, def } — хук в generalCombatStats */
function mntBonus(s, genIdx) {
  const m = mntState(s);
  const mountId = (m.equipped || {})[genIdx];
  if (!mountId) return null;
  const mount = mntById(mountId);
  if (!mount) return null;
  const mult = 1 + MNT_LVL_BONUS * (mntLvl(s, mountId) - 1);
  const out = {};
  for (const [k, v] of Object.entries(mount.bonus)) out[k] = v * mult;
  return out;
}

/* Выдать случайного снаряда по редкостям; учитывает dups → трофеи */
function mntGrant(s, source, now) {
  now = now || Date.now();
  const chance = MNT_DROP[source];
  if (typeof chance === "undefined") chance = 0.1;
  // детерминированный бросок по (source, день)
  const day = Math.floor(now / 86400000);
  const rand = (function () {
    let t = hashId("mnt:" + source + ":" + day + ":" + (s.id || "?")) + 0x6D2B79F5;
    return function () {
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  if (rand() >= chance) return { ok: false, why: "Снаряд не выпал" };
  const total = Object.values(MNT_RARITY_W).reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  let rarity = "common";
  for (const [r, w] of Object.entries(MNT_RARITY_W)) { roll -= w; if (roll <= 0) { rarity = r; break; } }
  const pool = MOUNTS.filter(m => m.rarity === rarity);
  const mount = pool[Math.floor(rand() * pool.length)] || pool[0];
  const m = mntState(s);
  if (m.owned.indexOf(mount.id) >= 0) {
    // дубликат → трофеи
    const refund = Math.round(MNT_SHOP_COST[mount.rarity] / 2);
    if (typeof duelsAddTrophies === "function") duelsAddTrophies(s, refund);
    else if (s.dl) s.dl.trophies = (s.dl.trophies || 0) + refund;
    return { ok: true, mount, dup: true, refund };
  }
  m.owned.push(mount.id);
  m.xp[mount.id] = m.xp[mount.id] || 0;
  return { ok: true, mount, dup: false };
}

/* Покупка за трофеи */
function mntBuy(s, mountId) {
  const mount = mntById(mountId);
  if (!mount) return { ok: false, why: "Снаряд не найден" };
  const m = mntState(s);
  if (m.owned.indexOf(mountId) >= 0) return { ok: false, why: "Уже в стойле" };
  const cost = MNT_SHOP_COST[mount.rarity];
  const tro = (typeof duelsTrophies === "function") ? duelsTrophies(s) : ((s.dl || {}).trophies || 0);
  if (tro < cost) return { ok: false, why: `Нужно ${cost} трофеев (дуэли), у тебя ${tro}` };
  if (typeof duelsSpendTrophies === "function") duelsSpendTrophies(s, cost);
  else if (s.dl) s.dl.trophies = (s.dl.trophies || 0) - cost;
  m.owned.push(mountId);
  m.xp[mountId] = 0;
  return { ok: true, mount, cost };
}

function mntEquip(s, genIdx, mountId) {
  const m = mntState(s);
  if (m.owned.indexOf(mountId) < 0) return { ok: false, why: "Снаряда нет в стойле" };
  // один снаряд на генерала; снятие с другого генерала
  for (const [gi, mid] of Object.entries(m.equipped)) {
    if (mid === mountId && String(gi) !== String(genIdx)) delete m.equipped[gi];
  }
  m.equipped[genIdx] = mountId;
  return { ok: true, mount: mntById(mountId) };
}

function mntUnequip(s, genIdx) {
  const m = mntState(s);
  if (!m.equipped[genIdx]) return { ok: false, why: "Генерал без снаряда" };
  delete m.equipped[genIdx];
  return { ok: true };
}

/* Катание: XP за поездку (вызывается из дуэлей/рейдов при победе) */
function mntRide(s, mountId) {
  const m = mntState(s);
  if (m.owned.indexOf(mountId) < 0) return;
  m.xp[mountId] = (m.xp[mountId] || 0) + 1;
}

/* Рендер */
function renderMounts(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const m = mntState(s);
  const tro = (typeof duelsTrophies === "function") ? duelsTrophies(s) : ((s.dl || {}).trophies || 0);
  const gens = s.generals || [];

  let html = `<div class="mnt-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>🐎 Снаряды</b><span class="head-note">трофеи: ${tro}</span></div>
    <div class="scene-art">${sceneArtSVG("mounts")}<div class="scene-title">🐎 Конюшня Небесных Клыков</div></div>

    <section class="panel">
      <div class="panel-head">🏇 Экипировка генералов</div>
      ${gens.length ? gens.map((g, gi) => {
        const mid = m.equipped[gi];
        const mount = mid ? mntById(mid) : null;
        return `<div class="mnt-row">
          <div class="mnt-info"><b>${g.name || "Генерал " + (gi + 1)}</b><div class="muted">${mount ? `${mount.icon} ${mount.name} · ур.${mntLvl(s, mid)} · ${mount.desc}` : "без снаряда"}</div></div>
          <div class="mnt-actions">${mount ? `<button class="btn ghost sm" data-mntunequip="${gi}">Снять</button>` : `<select class="mnt-sel" data-mntsel="${gi}"><option value="">— выбрать —</option>${m.owned.filter(id => !Object.values(m.equipped).includes(id)).map(id => { const mo = mntById(id); return `<option value="${id}">${mo.icon} ${mo.name}</option>`; }).join("")}</select>`}</div>
        </div>`;
      }).join("") : `<p class="empty">Сначала найми генералов.</p>`}
    </section>

    <section class="panel">
      <div class="panel-head">🐎 Стойло (${m.owned.length}/${MOUNTS.length})</div>
      ${MOUNTS.map(mo => {
        const owned = m.owned.indexOf(mo.id) >= 0;
        const lvl = owned ? mntLvl(s, mo.id) : 0;
        const xp = (m.xp || {})[mo.id] || 0;
        return `<div class="mnt-row ${owned ? "" : "locked"}">
          <div class="mnt-info"><b>${mo.icon} ${mo.name}</b> <span class="muted">${MNT_RARITY_NAME[mo.rarity]}</span>
            <div class="muted">${owned ? `ур.${lvl} · катаний: ${xp} · ${mo.desc}` : mo.desc + " · в магазине: " + MNT_SHOP_COST[mo.rarity] + "🏆"}</div></div>
          <div class="mnt-actions">${owned ? "" : `<button class="btn ghost sm" data-mntbuy="${mo.id}" ${tro >= MNT_SHOP_COST[mo.rarity] ? "" : "disabled"}>🏆 Купить</button>`}</div>
        </div>`;
      }).join("")}
    </section>

    <section class="panel"><p class="muted">Снаряды выпадают: 🌋 мировой босс (50%), ⚔️ рейды (22%), 📜 кампания (30%). Дубликаты превращаются в трофеи. Катания (победы в дуэлях) поднимают уровень снаряда: +15% к бонусу за уровень.</p></section>
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-mntbuy]").forEach(b => b.onclick = () => {
    const r = mntBuy(s, b.dataset.mntbuy);
    if (!r.ok) { toast(r.why); return; }
    toast(`🐎 ${r.mount.name} в стойле!`);
    render();
  });
  host.querySelectorAll("[data-mntunequip]").forEach(b => b.onclick = () => {
    mntUnequip(s, parseInt(b.dataset.mntunequip, 10));
    render();
  });
  host.querySelectorAll("[data-mntsel]").forEach(sel => sel.onchange = () => {
    if (!sel.value) return;
    const r = mntEquip(s, parseInt(sel.dataset.mntsel, 10), sel.value);
    if (!r.ok) { toast(r.why); return; }
    toast(`🐎 ${r.mount.name} оседлан!`);
    render();
  });
}