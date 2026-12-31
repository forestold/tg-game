/* js/dragons.js — v7.1 #3: Dragon's Roost.
   Яйца (с рейдов/обороны/мирового босса) → вылупление → выращивание (кормление, XP),
   3 стадии (яйцо → детёныш → взрослый). Взрослые драконы дают воздушную поддержку
   (atk-бонус обороне, мировому боссу и отряду рейда). */

const DRAGON_SPECIES = [
  { id: "dr_kageri", name: "Пепельный хикари", faction: "kageri", icon: "🐲", color: "#f87171", eggIcon: "🥚", bonus: { atk: 0.10 }, feed: { food: 150 } },
  { id: "dr_eizen", name: "Грозовой эйдзэн", faction: "eizen", icon: "🐉", color: "#60a5fa", eggIcon: "🥚", bonus: { atk: 0.12 }, feed: { food: 180 } },
  { id: "dr_arkvel", name: "Лесной арквель", faction: "arkvel", icon: "🦎", color: "#4ade80", eggIcon: "🥚", bonus: { atk: 0.08 }, feed: { food: 120 } },
  { id: "dr_noktari", name: "Кристальный noktari", faction: "noktari", icon: "🐲", color: "#c084fc", eggIcon: "🥚", bonus: { atk: 0.11 }, feed: { food: 160 } },
  { id: "dr_hikaris", name: "Солнечный hikaris", faction: "hikaris", icon: "🐉", color: "#fbbf24", eggIcon: "🥚", bonus: { atk: 0.09 }, feed: { food: 140 } },
];

const DR_STAGE_NAMES = ["Яйцо", "Детёныш", "Взрослый"];
const DR_XP_TO_ADULT = 60;    // XP для перехода детёныш → взрослый (3 кормления в день)
const DR_FEED_PER_DAY = 3;    // кормлений в день на дракона

function drById(id) { return DRAGON_SPECIES.find(d => d.id === id) || null; }

function drState(s) {
  if (!s.dr) s.dr = { dragons: [], eggs: {}, fedDay: {}, log: [] };
  if (!s.dr.eggs) s.dr.eggs = {};
  if (!s.dr.fedDay) s.dr.fedDay = {};
  return s.dr;
}

/* Выдать яйцо (источник: raid|castle-defense|worldboss|quest) */
function drGrantEgg(s, source) {
  const dr = drState(s);
  // детерминированный выбор вида по дню и источнику
  const key = (typeof cdDayKey === "function") ? cdDayKey(Date.now()) : String(Math.floor(Date.now() / 86400000));
  const seed = hashId("egg:" + key + ":" + source + ":" + (s.faction || "?"));
  const sp = DRAGON_SPECIES[seed % DRAGON_SPECIES.length];
  dr.eggs[sp.id] = (dr.eggs[sp.id] || 0) + 1;
  dr.log.unshift({ text: `🥚 Яйцо: ${sp.name} (${source})`, ts: Date.now() });
  return sp;
}

/* вылупить: яйцо → детёныш */
function drHatch(s, speciesId) {
  const dr = drState(s);
  if ((dr.eggs[speciesId] || 0) <= 0) return { ok: false, why: "Нет этого яйца" };
  if (dr.dragons.some(d => d.species === speciesId)) return { ok: false, why: "Такой дракон уже в логове" };
  dr.eggs[speciesId]--;
  const sp = drById(speciesId);
  dr.dragons.push({ id: speciesId, species: speciesId, stage: 1, xp: 0, born: Date.now() });
  dr.log.unshift({ text: `🐣 Вылупился ${sp.name}!`, ts: Date.now() });
  return { ok: true, dragon: dr.dragons[dr.dragons.length - 1] };
}

/* Покормить: +XP, лимит кормлений в день */
function drFeed(s, dragonId, now) {
  const dr = drState(s);
  const d = dr.dragons.find(x => x.id === dragonId);
  if (!d) return { ok: false, why: "Дракон не найден" };
  if (d.stage >= 2) return { ok: false, why: "Уже взрослый — гордись им" };
  const key = (typeof cdDayKey === "function") ? cdDayKey(now) : String(Math.floor((now || Date.now()) / 86400000));
  if ((dr.fedDay[dragonId] || {}).day === key && (dr.fedDay[dragonId] || {}).n >= DR_FEED_PER_DAY) {
    return { ok: false, why: "Дракон накормлен до завтра" };
  }
  const sp = drById(d.species);
  const cost = sp.feed || { food: 150 };
  if (!canAfford(s, cost)) return { ok: false, why: "Не хватает еды" };
  payCost(s, cost);
  const rec = dr.fedDay[dragonId] || { day: key, n: 0 };
  if (rec.day !== key) { rec.day = key; rec.n = 0; }
  rec.n++;
  dr.fedDay[dragonId] = rec;
  d.xp += 20;
  let evolved = null;
  if (d.stage === 1 && d.xp >= DR_XP_TO_ADULT) { d.stage = 2; evolved = sp; }
  dr.log.unshift({ text: `🍖 ${sp.name} покормлен (${d.xp} XP)${evolved ? " · 🐉 ВЗРОСЛЫЙ!" : ""}`, ts: Date.now() });
  return { ok: true, xp: d.xp, evolved };
}

/* Воздушная поддержка: % к атке от взрослых драконов */
function drAirBonus(s) {
  const dr = drState(s);
  let atkPct = 0;
  for (const d of dr.dragons) {
    if (d.stage >= 2) {
      const sp = drById(d.species);
      if (sp && sp.bonus) atkPct += sp.bonus.atk || 0;
    }
  }
  return { atkPct: Math.min(atkPct, 0.35) };
}

/* Рендер логова */
function renderDragons(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const dr = drState(s);
  const eggList = Object.entries(dr.eggs).filter(([, n]) => n > 0);
  const bonus = drAirBonus(s);

  let html = `<div class="dr-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>🐲 Логово драконов</b><span class="head-note">воздушная поддержка: +${Math.round(bonus.atkPct * 100)}% ⚔️</span></div>
    ${featureBanner("dr_lair", "🐲 Логово драконов", "🐉")}

    ${eggList.length ? `<section class="panel"><div class="panel-head">🥚 Яйца</div>
      ${eggList.map(([spId, n]) => {
        const sp = drById(spId);
        return `<div class="dr-eggrow"><span class="dr-ico">${sp ? sp.icon : "🥚"}</span><b>${sp ? sp.name : spId}</b> ×${n}
          <button class="btn primary sm" data-drhatch="${spId}">🐣 Вылупить</button></div>`;
      }).join("")}
      <p class="muted">Яйца выпадают из рейдов, отражённых набегов и мирового босса.</p>
    </section>` : ""}

    <section class="panel">
      <div class="panel-head">🐉 Драконы (${dr.dragons.length}/${DRAGON_SPECIES.length})</div>
      ${dr.dragons.length ? dr.dragons.map(d => {
        const sp = drById(d.species);
        const stage = DR_STAGE_NAMES[d.stage] || "?";
        const fed = (dr.fedDay[d.id] || {}).n || 0;
        const feedsLeft = d.stage < 2 ? DR_FEED_PER_DAY - fed : 0;
        return `<div class="dr-card" style="--dc:${sp ? sp.color : "#888"}">
          <span class="dr-ico big">${sp ? artImg("drag_" + sp.id.replace(/^dr_/, ""), sp.icon) : "🐉"}</span>
          <div class="dr-info"><b>${sp ? sp.name : d.species}</b>
            <div class="muted">${stage} · XP ${d.xp}/${d.stage === 1 ? DR_XP_TO_ADULT : "∞"} · +${Math.round((sp && sp.bonus ? sp.bonus.atk : 0) * 100 * (d.stage >= 2 ? 1 : 0.3))}% ⚔️${d.stage >= 2 ? "" : " (частично)"}</div>
            ${d.stage < 2 ? `<button class="btn ghost sm" data-drfeed="${d.id}" ${feedsLeft > 0 ? "" : "disabled"}>🍖 Покормить (${feedsLeft}/3)</button>` : `<span class="dr-proud">👑 Грозен в бою</span>`}
          </div>
        </div>`;
      }).join("") : `<p class="empty">Логово пусто. Найди яйцо — вырасти дракона.</p>`}
    </section>

    ${dr.log.length ? `<section class="panel"><div class="panel-head">📜 Хроника логова</div>
      ${dr.log.slice(0, 6).map(e => `<div class="dr-logrow">${e.text}</div>`).join("")}
    </section>` : ""}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-drhatch]").forEach(b => b.onclick = () => {
    const r = drHatch(s, b.dataset.drhatch);
    if (!r.ok) { toast(r.why); return; }
    toast("🐣 Дракон вылупился!");
    render();
  });
  host.querySelectorAll("[data-drfeed]").forEach(b => b.onclick = () => {
    const r = drFeed(s, b.dataset.drfeed, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(r.evolved ? "🐉 Дракон вырос — воздушная поддержка усилена!" : `🍖 Покормлен (${r.xp} XP)`);
    render();
  });
}