/* js/duels.js — v7.2 #5: Дуэли.
   Вызов rival-замков на личную дуэль: генерал против генерала + поддержка
   армий. Победа = трофеи (валюта Военного совета и магазина снарядов) + золото
   + рейтинг. 3 дуэли в день; трофеи тратятся в council.js и mounts.js. */

const DUEL_RIVALS = [
  { id: "dl_kael", name: "Кайл Багровый Клинок", icon: "🗡️", faction: "eizen", lvlOff: 0 },
  { id: "dl_mira", name: "Мира Лунный Шёпот", icon: "🌙", faction: "noktari", lvlOff: 1 },
  { id: "dl_thrall", name: "Тралл Гранитная Воля", icon: "🪨", faction: "hikaris", lvlOff: 2 },
  { id: "dl_yuki", name: "Юки Тихий Снег", icon: "❄️", faction: "kageri", lvlOff: 3 },
  { id: "dl_grom", name: "Гром Молот Небес", icon: "🔨", faction: "arkvel", lvlOff: 4 },
];

const DUELS_PER_DAY = 3;
const DUEL_RATING_TIERS = [
  { at: 0, name: "Медаль «Новобранец»", icon: "🥉" },
  { at: 100, name: "Медаль «Дуэлянт»", icon: "🥈" },
  { at: 300, name: "Медаль «Мастер клинка»", icon: "🥇" },
  { at: 700, name: "Медаль «Легенда арены»", icon: "👑" },
];

function dlDayKey(now) {
  const d = new Date(now || Date.now());
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function dlState(s) {
  if (!s.dl) s.dl = { day: "", used: 0, trophies: 0, rating: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, log: [] };
  return s.dl;
}

function duelsTrophies(s) { return dlState(s).trophies || 0; }
function duelsAddTrophies(s, n) { const d = dlState(s); d.trophies = (d.trophies || 0) + n; }
function duelsSpendTrophies(s, n) { const d = dlState(s); d.trophies = Math.max(0, (d.trophies || 0) - n); }

function dlRatingTier(rating) {
  let t = DUEL_RATING_TIERS[0];
  for (const tier of DUEL_RATING_TIERS) if (rating >= tier.at) t = tier;
  return t;
}

/* Мета rival-замка: масштабируется по уровню игрока */
function dlRivalMeta(s, rivalId) {
  const r = DUEL_RIVALS.find(x => x.id === rivalId);
  if (!r) return null;
  const myLvl = (typeof playerLevel === "function") ? playerLevel(s) : 1;
  const lvl = Math.max(1, myLvl + r.lvlOff);
  const f = (typeof factionById === "function") ? factionById(r.faction) : null;
  return {
    id: r.id, name: r.name, icon: r.icon, factionId: r.faction,
    factionName: f ? f.name : r.faction,
    lvl,
    hp: Math.round(100 + lvl * 26),
    atk: Math.round(16 + lvl * 4.2),
    def: Math.round(10 + lvl * 2.8),
    garrison: Math.round(6 + lvl * 2),
    power: Math.round((16 + lvl * 4.2) * 0.55 + (6 + lvl * 2) * 9),
  };
}

/* Сила армии игрока (упрощённо, как в cdDefenseStats без стен) */
function dlArmyPower(s) {
  let atk = 0, hp = 0;
  for (const [uid, n] of Object.entries(s.army || {})) {
    const u = (typeof unitDef === "function") ? unitDef(uid) : null;
    if (!u || !n) continue;
    atk += u.atk * n * 0.7;
    hp += (u.def * 10 + u.cap * 20) * n * 0.5;
  }
  return { atk: Math.round(atk), hp: Math.round(hp) };
}

function dlCanDuel(s, now) {
  now = now || Date.now();
  const d = dlState(s);
  if (dlDayKey(now) !== d.day) return { ok: true };
  if (d.used >= DUELS_PER_DAY) return { ok: false, why: `Лимит дуэлей на сегодня: ${DUELS_PER_DAY}` };
  return { ok: true };
}

/* Дуэль: генерал + армия игрока против rival-замка. Поштучные раунды. */
function dlChallenge(s, rivalId, now) {
  now = now || Date.now();
  const rival = dlRivalMeta(s, rivalId);
  if (!rival) return { ok: false, why: "Соперник не найден" };
  const can = dlCanDuel(s, now);
  if (!can.ok) return { ok: false, why: can.why };
  const d = dlState(s);
  const day = dlDayKey(now);
  if (day !== d.day) { d.day = day; d.used = 0; }
  d.used += 1;

  // игрок: активный генерал (или лучший по атаке) + армия
  let g = (typeof activeGeneral === "function") ? activeGeneral(s) : null;
  if (!g && (s.generals || []).length && typeof generalCombatStats === "function") {
    let bi = 0, ba = -1;
    s.generals.forEach((gg, i) => { const st = generalCombatStats(s, gg); if (st.atk > ba) { ba = st.atk; bi = i; } });
    g = s.generals[bi];
  }
  const gs = (g && typeof generalCombatStats === "function") ? generalCombatStats(s, g) : { maxHp: 120, atk: 20, def: 12 };
  const army = dlArmyPower(s);
  let myHp = gs.maxHp * 1.5 + army.hp;
  let myAtk = gs.atk * 1.3 + army.atk * 0.5;
  let myDef = gs.def + army.atk * 0.1;

  let eHp = rival.hp * 1.4 + rival.garrison * 14;
  const eAtk = rival.atk * 1.1 + rival.power * 0.2;
  const eDef = rival.def * 0.8;

  const rounds = [];
  let guard = 0;
  while (myHp > 0 && eHp > 0 && guard++ < 60) {
    // ход игрока
    const dmg1 = Math.max(1, Math.round(myAtk * (0.9 + Math.random() * 0.2) - eDef * 0.5));
    eHp -= dmg1;
    rounds.push({ side: "my", dmg: dmg1 });
    if (eHp <= 0) break;
    // ответный ход
    const dmg2 = Math.max(1, Math.round(eAtk * (0.9 + Math.random() * 0.2) - myDef * 0.5));
    myHp -= dmg2;
    rounds.push({ side: "enemy", dmg: dmg2 });
  }
  const won = eHp <= 0 && myHp > 0;

  let trophies = 0, gold = 0, ratingDelta = 0;
  if (won) {
    trophies = 10 + rival.lvl * 3 + Math.min(15, d.streak * 2);
    gold = 120 + rival.lvl * 40;
    ratingDelta = 18 + rival.lvl * 2;
    d.wins += 1;
    d.streak += 1;
    if (d.streak > d.bestStreak) d.bestStreak = d.streak;
    addRes(s, "gold", gold);
    // катание оседланного снаряда
    if (typeof mntRide === "function") {
      const equipped = (mntState(s).equipped || {});
      for (const mid of Object.values(equipped)) mntRide(s, mid);
    }
  } else {
    d.losses += 1;
    d.streak = 0;
    ratingDelta = -6;
    gold = 25; // утешительные
    addRes(s, "gold", gold);
  }
  d.trophies += won ? trophies : 0;
  d.rating = Math.max(0, d.rating + ratingDelta);
  d.log.unshift({ day, rival: rival.name, won, trophies, ratingDelta, ts: now });
  if (d.log.length > 20) d.log.length = 20;

  return { ok: true, won, rival, trophies, gold, ratingDelta, rounds: rounds.length, myHp: Math.max(0, Math.round(myHp)), eHp: Math.max(0, Math.round(eHp)) };
}

/* Рендер */
function renderDuels(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const d = dlState(s);
  const dayFresh = dlDayKey(now) === d.day;
  const used = dayFresh ? d.used : 0;
  const tier = dlRatingTier(d.rating);

  let html = `<div class="dl-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>⚔️ Дуэли</b><span class="head-note">🏆 ${d.trophies} · рейтинг ${d.rating}</span></div>
    <div class="scene-art">${sceneArtSVG("duels")}<div class="scene-title">⚔️ Арена Пяти Клинков</div></div>

    <section class="panel">
      <div class="panel-head">${tier.icon} ${tier.name}</div>
      <p class="muted">Победы: ${d.wins} · Поражения: ${d.losses} · Серия: ${d.streak} (рекорд ${d.bestStreak}) · Дуэлей сегодня: ${used}/${DUELS_PER_DAY}</p>
      <p class="muted">Трофеи тратятся в 📯 Военном совете и 🐎 магазине снарядов.</p>
    </section>

    <section class="panel">
      <div class="panel-head">🗡️ Соперники</div>
      ${DUEL_RIVALS.map(r => {
        const meta = dlRivalMeta(s, r.id);
        const disabled = used >= DUELS_PER_DAY;
        return `<div class="dl-row">
          <div class="dl-info"><b>${r.icon} ${r.name}</b>
            <div class="muted">${meta.factionName} · ур.${meta.lvl} · ❤️${meta.hp} ⚔️${meta.atk} 🛡️${meta.def} · гарнизон ${meta.garrison}</div></div>
          <button class="btn primary sm" data-dlchallenge="${r.id}" ${disabled ? "disabled" : ""}>⚔️ Вызвать</button>
        </div>`;
      }).join("")}
    </section>

    ${d.log.length ? `<section class="panel"><div class="panel-head">📜 Хроника дуэлей</div>
      ${d.log.slice(0, 7).map(e => `<div class="dl-logrow">${e.won ? "🏆" : "💀"} ${e.rival}: ${e.won ? `+${e.trophies}🏆 +${e.gold}💰` : `−${Math.abs(e.ratingDelta)} рейтинга`}</div>`).join("")}
    </section>` : ""}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-dlchallenge]").forEach(b => b.onclick = () => {
    const r = dlChallenge(s, b.dataset.dlchallenge, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(r.won
      ? `🏆 Победа над ${r.rival.name}! +${r.trophies}🏆 +${r.gold}💰`
      : `💀 Поражение от ${r.rival.name}. Трофеи не начислены.`);
    render();
  });
}