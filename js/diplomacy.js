/* js/diplomacy.js — v7.1 #6: Дипломатия фракций.
   Репутация с пятью фракциями (−100..100): дары в посольстве (+),
   торговые караваны (при дружелюбии — выгодный обмен), пассивный дрейф к нулю.
   Высокая репутация даёт наёмников для обороны замка. */

const DIP_GIFT_COST = 150;        // золота за дар
const DIP_GIFT_REP = 6;           // репутация за дар
const DIP_TRADE_MIN_REP = 20;     // порог для каравана
const DIP_TRADE_COST = 300;       // золота за караван
const DIP_MERC_AT_REP = 40;       // порог наёмников

function dipState(s) {
  if (!s.dip) s.dip = { stand: {}, giftDay: "", tradeDay: "", log: [] };
  for (const f of (typeof FACTIONS !== "undefined" ? FACTIONS : [])) {
    if (s.dip.stand[f.id] == null) s.dip.stand[f.id] = 0;
  }
  return s.dip;
}

function dipStand(s, factionId) {
  const d = dipState(s);
  return d.stand[factionId] || 0;
}

/* Дар фракции (раз в день на фракцию) */
function dipSendGift(s, factionId, now) {
  now = now || Date.now();
  const d = dipState(s);
  if (!factionById(factionId)) return { ok: false, why: "Фракция не найдена" };
  const key = (typeof cdDayKey === "function") ? cdDayKey(now) : String(Math.floor(now / 86400000));
  if (d.giftDay === key) return { ok: false, why: "Посольство уже навестило сегодня — жди завтра" };
  if ((s.res.gold || 0) < DIP_GIFT_COST) return { ok: false, why: `Нужно 💰${DIP_GIFT_COST}` };
  payRes(s, "gold", DIP_GIFT_COST);
  d.giftDay = key;
  const before = dipStand(s, factionId);
  d.stand[factionId] = Math.min(100, before + DIP_GIFT_REP);
  d.log.unshift({ text: `🎁 Дар фракции ${factionById(factionId).name}: репутация ${before} → ${d.stand[factionId]}`, ts: now });
  return { ok: true, rep: d.stand[factionId] };
}

/* Торговый караван: при репутации ≥ порога — выгодный обмен золота в ресурсы */
function dipTrade(s, factionId, now) {
  now = now || Date.now();
  const d = dipState(s);
  if (!factionById(factionId)) return { ok: false, why: "Фракция не найдена" };
  const key = (typeof cdDayKey === "function") ? cdDayKey(now) : String(Math.floor(now / 86400000));
  if (d.tradeDay === key) return { ok: false, why: "Караван уже был сегодня" };
  const rep = dipStand(s, factionId);
  if (rep < DIP_TRADE_MIN_REP) return { ok: false, why: `Нужна репутация ≥ ${DIP_TRADE_MIN_REP} (сейчас ${rep})` };
  if (!canAfford(s, { gold: DIP_TRADE_COST })) return { ok: false, why: `Нужно 💰${DIP_TRADE_COST}` };
  payRes(s, "gold", DIP_TRADE_COST);
  d.tradeDay = key;
  // курс зависит от репутации: чем выше, тем больше ресурсов за золото
  const rate = 1 + rep / 100; // 1.2..2.0
  const loot = {
    wood: Math.round(120 * rate), stone: Math.round(100 * rate),
    iron: Math.round(70 * rate), food: Math.round(140 * rate),
  };
  for (const [r, n] of Object.entries(loot)) addRes(s, r, n);
  d.log.unshift({ text: `🐫 Караван ${factionById(factionId).name}: 💰${DIP_TRADE_COST} → ${Object.entries(loot).map(([r, n]) => `${RES_ICON[r] || r}${n}`).join(" ")}`, ts: now });
  return { ok: true, loot, rate: Math.round(rate * 100) / 100 };
}

/* Дрейф репутации к нулю: −1 в сутки (детерминирован по дням) */
function dipDecay(s, now) {
  now = now || Date.now();
  const d = dipState(s);
  const day = Math.floor(now / 86400000);
  if (!d.lastDecayDay) d.lastDecayDay = day - 1;
  while (d.lastDecayDay < day) {
    d.lastDecayDay++;
    for (const f of Object.keys(d.stand)) {
      if (d.stand[f] > 0) d.stand[f] = Math.max(0, d.stand[f] - 1);
      else if (d.stand[f] < 0) d.stand[f] = Math.min(0, d.stand[f] + 1);
    }
  }
}

/* Наёмники для обороны: сумма репутаций ≥ порога */
function dipMercenaries(s) {
  dipDecay(s);
  const d = dipState(s);
  let total = 0, best = null;
  for (const [fid, rep] of Object.entries(d.stand)) {
    if (rep >= DIP_MERC_AT_REP) total += rep;
    if (!best || rep > best.rep) best = { fid, rep };
  }
  if (total < DIP_MERC_AT_REP) return { atk: 0, def: 0, active: false };
  return {
    atk: Math.round(total * 0.5),
    def: Math.round(total * 0.3),
    active: true,
    ally: best ? (factionById(best.fid) || {}).name : null,
  };
}

/* Рендер */
function renderDiplomacy(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  dipDecay(s, now);
  const d = dipState(s);
  const merc = dipMercenaries(s);

  let html = `<div class="dip-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>⚖️ Дипломатия</b><span class="head-note">${merc.active ? `🛡️ наёмники: ⚔️+${merc.atk} 🛡️+${merc.def}` : "наёмников нет"}</span></div>
    ${featureBanner("dip_hall", "⚖️ Дипломатия", "🤝")}

    <section class="panel">
      <div class="panel-head">🏛️ Пять земель</div>
      ${FACTIONS.map(f => {
        const rep = dipStand(s, f.id);
        const barPct = Math.round((rep + 100) / 2); // -100..100 → 0..100
        const tone = rep >= DIP_MERC_AT_REP ? "ally" : rep <= -20 ? "enemy" : "neutral";
        return `<div class="dip-row ${tone}">
          <span class="dip-ico">${f.energyIcon || "🏰"}</span>
          <div class="dip-info"><b>${f.name}</b>
            <div class="dip-bar"><div class="dip-fill" style="width:${barPct}%"></div></div>
            <div class="muted">репутация: ${rep}${rep >= DIP_MERC_AT_REP ? " · 🤝 союз" : rep <= -20 ? " · ⚔️ вражда" : ""}</div>
          </div>
          <div class="dip-actions">
            <button class="btn ghost sm" data-dipgift="${f.id}" ${d.giftDay === (typeof cdDayKey === "function" ? cdDayKey(now) : "") ? "disabled" : ""}>🎁 Дар 💰${DIP_GIFT_COST}</button>
            <button class="btn ghost sm" data-diptrade="${f.id}" ${rep >= DIP_TRADE_MIN_REP && d.tradeDay === (typeof cdDayKey === "function" ? cdDayKey(now) : "") ? "disabled" : ""} ${rep >= DIP_TRADE_MIN_REP ? "" : "disabled"}>🐫 Караван 💰${DIP_TRADE_COST}</button>
          </div>
        </div>`;
      }).join("")}
      <p class="muted">Дар: +${DIP_GIFT_REP} репутации раз в день. Караван: при репутации ≥ ${DIP_TRADE_MIN_REP} обмен 💰${DIP_TRADE_COST} в ресурсы с множителем до ×2. Репутация медленно тает (−1/сутки). При репутации ≥ ${DIP_MERC_AT_REP} союзные фракции шлют наёмников на оборону замка.</p>
    </section>

    ${d.log.length ? `<section class="panel"><div class="panel-head">📜 Дипломатическая почта</div>
      ${d.log.slice(0, 7).map(e => `<div class="dip-logrow">${e.text}</div>`).join("")}
    </section>` : ""}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-dipgift]").forEach(b => b.onclick = () => {
    const r = dipSendGift(s, b.dataset.dipgift, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`🎁 Репутация: ${r.rep}`);
    render();
  });
  host.querySelectorAll("[data-diptrade]").forEach(b => b.onclick = () => {
    const r = dipTrade(s, b.dataset.diptrade, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`🐫 Караван (×${r.rate}): +${Object.values(r.loot).reduce((a, c) => a + c, 0)} ресурсов`);
    render();
  });
}