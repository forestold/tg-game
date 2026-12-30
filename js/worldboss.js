/* js/worldboss.js — v7.1 #5: Мировой босс.
   Общий пул HP на карте: босс ротация раз в сутки, урон наносят атаки игрока
   (энергия + генерал + армия). Пороговые награды за личный вклад; добивание —
   трофеи + шанс яйца дракона. Респавн через 24 часа после смерти. */

const WBOSSES = [
  { id: "wb_devourer", name: "Пожиратель миров", icon: "👹", hp: 5000, desc: "Челюсти шире горизонта." },
  { id: "wb_titan", name: "Ледяной титан", icon: "🧊", hp: 6500, desc: "Дыхание — зимняя стужа." },
  { id: "wb_leviathan", name: "Песчаный левиафан", icon: "🐛", hp: 8000, desc: "Под песками он спал века." },
  { id: "wb_whisperer", name: "Шёпот бездны", icon: "🌀", hp: 9500, desc: "Не смотри в его глаза." },
];

/* Пороги личного урона → награды (по убыванию важности) */
const WB_TIERS = [
  { at: 200, name: "Бронзовый вклад", loot: { gold: 150, res: { food: 200 } } },
  { at: 600, name: "Серебряный вклад", loot: { gold: 400, res: { iron: 250 } } },
  { at: 1500, name: "Золотой вклад", loot: { gold: 900, res: { stone: 400, wood: 400 } } },
  { at: 3000, name: "Легендарный вклад", loot: { gold: 2000, res: { iron: 800, stone: 800 } } },
];

const WB_ENERGY_COST = 20;
const WB_RESPAWN_MS = 24 * 3600 * 1000;

function wbDayIndex(now) { return Math.floor((now || Date.now()) / 86400000); }

function wbState(s) {
  if (!s.wb) s.wb = { bossIdx: -1, hpLeft: 0, myDmg: 0, claimedTier: 0, killedDay: -1, respawnAt: 0, attacks: 0, log: [] };
  return s.wb;
}

/* Текущий босс (создаёт/ротация при необходимости) */
function wbCurrent(s, now) {
  now = now || Date.now();
  const wb = wbState(s);
  if (wb.respawnAt && now < wb.respawnAt) return null; // между боссами
  const dead = wb.bossIdx >= 0 && wb.hpLeft <= 0;
  if (wb.bossIdx < 0 || dead) {
    // новый босс: ротация по номеру дня
    const day = wbDayIndex(now);
    wb.bossIdx = day % WBOSSES.length;
    wb.hpLeft = WBOSSES[wb.bossIdx].hp;
    wb.myDmg = 0;
    wb.claimedTier = 0;
    wb.killedDay = -1;
    wb.log.unshift({ text: `🌋 Появился ${WBOSSES[wb.bossIdx].name}!`, ts: now });
  }
  return WBOSSES[wb.bossIdx];
}

function wbDamageOf(s) {
  const g = (typeof activeGeneral === "function") ? activeGeneral(s) : null;
  let base = 30;
  if (g && typeof generalCombatStats === "function") base += generalCombatStats(s, g).atk * 2;
  // армия
  let armyAtk = 0;
  for (const [uid, n] of Object.entries(s.army || {})) {
    const u = unitDef(uid);
    if (u && n) armyAtk += u.atk * n * 0.3;
  }
  base += Math.min(armyAtk, 400);
  // воздушная поддержка драконов
  if (typeof drAirBonus === "function") base = Math.round(base * (1 + drAirBonus(s).atkPct));
  return Math.round(base);
}

/* Атака по боссу (тратит энергию) */
function wbAttack(s, now) {
  now = now || Date.now();
  const wb = wbState(s);
  const boss = wbCurrent(s, now);
  if (!boss) return { ok: false, why: "Босс пока не пришёл — жди респавна" };
  if ((s.energy || 0) < WB_ENERGY_COST) return { ok: false, why: `Нужно ⚡${WB_ENERGY_COST} энергии` };
  s.energy -= WB_ENERGY_COST;
  s.lastEnergy = now;
  const dmgRoll = rnd(hashId("wb:" + boss.id + ":" + wb.attacks + ":" + Math.floor(now / 30000)));
  const dmg = Math.round(wbDamageOf(s) * (0.85 + dmgRoll * 0.3));
  wb.hpLeft = Math.max(0, wb.hpLeft - dmg);
  wb.myDmg += dmg;
  wb.attacks++;
  const killed = wb.hpLeft <= 0;
  if (killed) {
    wb.killedDay = wbDayIndex(now);
    wb.respawnAt = now + WB_RESPAWN_MS;
    wb.log.unshift({ text: `☠️ ${boss.name} повержен!`, ts: now });
  } else {
    wb.log.unshift({ text: `⚔️ Урон ${boss.name}: −${dmg} (осталось ${wb.hpLeft})`, ts: now });
  }
  return { ok: true, dmg, hpLeft: wb.hpLeft, killed, boss };
}

/* Награды за порог личного урона (работает и после смерти босса, до респавна) */
function wbTierClaim(s, now) {
  now = now || Date.now();
  const wb = wbState(s);
  if (wb.bossIdx < 0 || !WBOSSES[wb.bossIdx]) return { ok: false, why: "Босс не активен" };
  if (wb.hpLeft > 0) return { ok: false, why: "Босс ещё жив — добейте его, чтобы получить вклад" };
  let tierIdx = -1;
  for (let i = wb.claimedTier; i < WB_TIERS.length; i++) {
    if (wb.myDmg >= WB_TIERS[i].at) tierIdx = i;
  }
  if (tierIdx < 0) return { ok: false, why: wb.myDmg > 0 ? "Вклад уже получен" : "Ты не нанёс урона" };
  const tier = WB_TIERS[tierIdx];
  wb.claimedTier = tierIdx + 1;
  addRes(s, "gold", tier.loot.gold);
  for (const [r, n] of Object.entries(tier.loot.res)) addRes(s, r, n);
  // шанс яйца дракона за добивание/большой вклад
  let egg = null;
  if (typeof drGrantEgg === "function" && (wb.myDmg >= tier.at || rnd(hashId("wbegg:" + WBOSSES[wb.bossIdx].id + ":" + wbDayIndex(now))) < 0.35)) {
    egg = drGrantEgg(s, "worldboss");
  }
  return { ok: true, tier, loot: tier.loot, egg };
}

/* Рендер */
function renderWorldBoss(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const wb = wbState(s);
  const boss = wbCurrent(s, now);

  let html = `<div class="wb-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>🌋 Мировой босс</b><span class="head-note">атак: ${wb.attacks}</span></div>
    ${featureBanner("wb_boss", "🌋 Мировой босс", "👹")}`;

  if (!boss) {
    const dead = wb.bossIdx >= 0 && wb.hpLeft <= 0 && wb.claimedTier < WB_TIERS.length;
    const left = wb.respawnAt ? Math.ceil((wb.respawnAt - now) / 3600000) : 0;
    html += dead
      ? `<section class="panel"><div class="panel-head">☠️ Босс повержен</div>
        <p class="empty">Твой вклад: <b>${wb.myDmg}</b> урона. Забери награду — следующий босс выйдет через ~${left} ч.</p>
        <button class="btn primary" data-wbclaim="1">🎁 Забрать вклад</button></section>`
      : `<section class="panel"><p class="empty">⏳ Затишье. Следующий босс выйдет через ~${left} ч.</p></section>`;
  } else {
    const total = boss.hp;
    const pct = Math.round((wb.hpLeft / total) * 100);
    html += `<section class="panel">
      <div class="panel-head">${boss.icon} ${boss.name}</div>
      <p class="muted">${boss.desc} Пул HP: ${total}.</p>
      <div class="wb-hpbar"><div class="wb-hpfill" style="width:${pct}%"></div><span>${wb.hpLeft} / ${total} (${pct}%)</span></div>
      <div class="wb-my">Твой вклад: <b>${wb.myDmg}</b> урона · урон за атаку ~${wbDamageOf(s)} · цена ⚡${WB_ENERGY_COST} (⚡${s.energy || 0})</div>
      <button class="btn primary" data-wbattack="1" ${(s.energy || 0) >= WB_ENERGY_COST ? "" : "disabled"}>⚔️ Атаковать</button>
      ${wb.hpLeft <= 0 ? `<button class="btn primary" data-wbclaim="1">🎁 Забрать вклад (${wb.myDmg} урона)</button>` : ""}
    </section>

    <section class="panel">
      <div class="panel-head">🎖️ Пороги вклада</div>
      ${WB_TIERS.map(t => `<div class="wb-tier ${wb.myDmg >= t.at ? "reached" : ""}">
        ${wb.myDmg >= t.at ? "✅" : "🔒"} <b>${t.name}</b> — ${t.at} урона: 💰${t.loot.gold}${Object.entries(t.loot.res).map(([r, n]) => ` ${RES_ICON[r] || r}${n}`).join("")}
      </div>`).join("")}
    </section>`;
  }

  if (wb.log.length) {
    html += `<section class="panel"><div class="panel-head">📜 Боевая хроника</div>
      ${wb.log.slice(0, 8).map(e => `<div class="wb-logrow">${e.text}</div>`).join("")}
    </section>`;
  }
  html += `</div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  const atk = host.querySelector("[data-wbattack]");
  if (atk) atk.onclick = () => {
    const r = wbAttack(s, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(r.killed ? `☠️ ${r.boss.name} повержен! Забери вклад!` : `⚔️ −${r.dmg} HP боссу (осталось ${r.hpLeft})`);
    render();
  };
  const claim = host.querySelector("[data-wbclaim]");
  if (claim) claim.onclick = () => {
    const r = wbTierClaim(s, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`🎁 ${r.tier.name}: +${r.loot.gold}💰${r.egg ? " · 🥚 яйцо дракона!" : ""}`);
    render();
  };
}