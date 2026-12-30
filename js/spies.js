/* js/spies.js — v7.1 #4: Шпионаж.
   Шпионы к соседним владыкам: кража ресурсов, разведка (раскрыть оборону),
   диверсия (снизить благосклонность цели). Шанс успеха зависит от уровня шпиона
   и силы цели; провал — поимка (кулдаун + потеря благосклонности). */

const SP_COOLDOWN_OK = 4 * 3600 * 1000;   // 4 часа между миссиями
const SP_COOLDOWN_CAUGHT = 8 * 3600 * 1000; // 8 часов после провала
const SP_XP_PER_LEVEL = 50;
const SP_MAX_LEVEL = 10;

const SP_KINDS = {
  steal: { name: "Кража ресурсов", icon: "💰", desc: "Шпион похищает часть ресурсов цели" },
  intel: { name: "Разведка", icon: "🔍", desc: "Раскрывает оборону и слабости владыки" },
  sabotage: { name: "Диверсия", icon: "💣", desc: "Диверсант сажает благосклонность цели к вам" },
};

function spState(s) {
  if (!s.sp) s.sp = { level: 1, xp: 0, cooldownUntil: 0, caught: 0, done: 0, intel: {}, log: [] };
  if (!s.sp.intel) s.sp.intel = {};
  return s.sp;
}

function spCanSend(s, now) {
  const sp = spState(s);
  if ((now || Date.now()) < sp.cooldownUntil) {
    const left = Math.ceil((sp.cooldownUntil - now) / 3600000);
    return { ok: false, why: `Шпионы в отлучке — ещё ${left} ч.` };
  }
  return { ok: true };
}

function spChance(s, target, kind) {
  const sp = spState(s);
  // базовый шанс: 55% + разница уровней; диверсия сложнее
  let base = 0.55 + (sp.level - (target.lvl || 1)) * 0.07;
  if (kind === "sabotage") base -= 0.1;
  if (kind === "intel") base += 0.1;
  return Math.max(0.15, Math.min(0.9, base));
}

function spSend(s, nbId, kind, now) {
  now = now || Date.now();
  const chk = spCanSend(s, now);
  if (!chk.ok) return chk;
  if (!SP_KINDS[kind]) return { ok: false, why: "Неизвестная миссия" };
  const sp = spState(s);
  const nbs = (typeof nbNeighbors === "function") ? nbNeighbors(s, now) : [];
  const target = nbs.find(p => p.id === nbId);
  if (!target) return { ok: false, why: "Сосед не найден" };

  const nb = (typeof nbState === "function") ? nbState(s) : { favor: {} };
  const chance = spChance(s, target, kind);
  // детерминированный бросок от времени и цели
  const roll = rnd(hashId("sp:" + nbId + ":" + kind + ":" + Math.floor(now / 60000)));
  const success = roll < chance;
  sp.cooldownUntil = now + SP_COOLDOWN_OK;
  sp.xp += 10;
  sp.done++;
  while (sp.level < SP_MAX_LEVEL && sp.xp >= sp.level * SP_XP_PER_LEVEL) sp.xp -= sp.level * SP_XP_PER_LEVEL, sp.level++;

  let result = { ok: true, success, kind, target: target.name, chance: Math.round(chance * 100) };
  if (success) {
    if (kind === "steal") {
      const amt = { wood: 0, stone: 0, iron: 0, food: 0 };
      const base = 60 + target.power * 0.05 + sp.level * 25;
      for (const r of Object.keys(amt)) amt[r] = Math.round(base * (0.7 + rnd(hashId("spamt:" + nbId + ":" + r + ":" + Math.floor(now / 60000))) * 0.6));
      for (const [r, n] of Object.entries(amt)) addRes(s, r, n);
      result.loot = amt;
    } else if (kind === "intel") {
      sp.intel[nbId] = {
        garrison: Math.round(target.power * 0.4),
        weakness: ["медленная пехота", "слабая кавалерия", "тонкие стены", "нет резервов", "пьяный гарнизон"][hashId("w:" + nbId) % 5],
        at: now,
      };
      result.intel = sp.intel[nbId];
    } else if (kind === "sabotage") {
      nb.favor[nbId] = Math.max(-10, (nb.favor[nbId] || 0) - 3);
      result.favor = nb.favor[nbId];
    }
    sp.log.unshift({ text: `✅ ${SP_KINDS[kind].icon} ${SP_KINDS[kind].name} → ${target.name} — успех`, ts: now });
  } else {
    sp.caught++;
    sp.cooldownUntil = now + SP_COOLDOWN_CAUGHT;
    nb.favor[nbId] = Math.max(-10, (nb.favor[nbId] || 0) - 2);
    sp.log.unshift({ text: `🚨 Шпион поимка! ${target.name} в ярости (благосклонность ${nb.favor[nbId]})`, ts: now });
    result.caught = true;
  }
  return result;
}

/* Рендер: экран шпионажа */
function renderSpies(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const sp = spState(s);
  const nbs = (typeof nbNeighbors === "function") ? nbNeighbors(s, now) : [];
  const chk = spCanSend(s, now);

  let html = `<div class="sp-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>🕵️ Шпионская сеть</b><span class="head-note">ур.${sp.level} · миссий: ${sp.done} · провалов: ${sp.caught}</span></div>
    ${featureBanner("spy_net", "🕵️ Шпионская сеть", "🕵️")}

    <section class="panel">
      <div class="panel-head">🎯 Шпиона</div>
      <p class="muted">Уровень ${sp.level}/${SP_MAX_LEVEL} · XP ${sp.xp}/${sp.level * SP_XP_PER_LEVEL} · шанс успеха растёт с уровнем и падает с уровнем цели.</p>
      ${chk.ok ? "" : `<p class="empty">⏳ ${chk.why}</p>`}
    </section>

    <section class="panel">
      <div class="panel-head">🏰 Цели</div>
      ${nbs.map(p => {
        const chance = spChance(s, p, "steal");
        const intel = sp.intel[p.id];
        return `<div class="sp-target">
          <div class="sp-tinfo"><b>${p.name}</b> <small>${p.title}</small>
            <div class="muted">сила ${p.power} · ур. ${p.lvl} · шанс кражи ~${Math.round(chance * 100)}%</div>
            ${intel ? `<div class="muted">🔍 Гарнизон ~${intel.garrison} · слабость: ${intel.weakness}</div>` : ""}
          </div>
          <div class="sp-actions">
            <button class="btn ghost sm" data-spsend="${p.id}:steal" ${chk.ok ? "" : "disabled"}>💰 Красть</button>
            <button class="btn ghost sm" data-spsend="${p.id}:intel" ${chk.ok ? "" : "disabled"}>🔍 Разведка</button>
            <button class="btn ghost sm" data-spsend="${p.id}:sabotage" ${chk.ok ? "" : "disabled"}>💣 Диверсия</button>
          </div>
        </div>`;
      }).join("")}
    </section>

    ${sp.log.length ? `<section class="panel"><div class="panel-head">📜 Досье</div>
      ${sp.log.slice(0, 8).map(e => `<div class="sp-logrow">${e.text}</div>`).join("")}
    </section>` : ""}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-spsend]").forEach(b => b.onclick = () => {
    const [id, kind] = b.dataset.spsend.split(":");
    const r = spSend(s, id, kind, Date.now());
    if (!r.ok) { toast(r.why); return; }
    if (r.success) {
      if (kind === "steal") toast(`💰 Шпион успешен: +${Object.values(r.loot).reduce((a, b) => a + b, 0)} ресурсов`);
      else if (kind === "intel") toast("🔍 Разведка проведена — данные в досье");
      else toast(`💣 Диверсия удалась: благосклонность ${r.target} → ${r.favor}`);
    } else toast(`🚨 Провал! ${r.target} поймал шпиона`);
    render();
  });
}