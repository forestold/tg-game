/* js/campaign2.js — v7.0 «Эпическое обновление» #6: Кампания — комиксы и слава.
 * Для каждой миссии: комикс-завязка из 3 панелей (детерминированно из lore),
 * эпилог после победы, система славы с титулами.
 * Чистая логика (cmp*) тестируема headless; оверлей — для браузера.
 */

const CMP_FAME_TITLES = [
  [0, "Безымянный"], [30, "Подающий надежды"], [80, "Рыцарь"], [180, "Барон"],
  [350, "Граф войны"], [600, "Паладин"], [1000, "Герой эпохи"], [1800, "Легенда Пяти Земель"],
];

function cmpMission(mi) {
  return (typeof CAMPAIGN !== "undefined" && CAMPAIGN[mi]) ? CAMPAIGN[mi] : null;
}

/* Комикс-завязка миссии: 3 панели {icon, caption, cls} */
function cmpComic(mi) {
  const m = cmpMission(mi);
  if (!m) return [];
  const sentences = String(m.lore || "").split(/[.!?…]+/).map(x => x.trim()).filter(Boolean);
  const p1 = sentences[0] || "Тихая жизнь закончилась.";
  const p2 = sentences[1] || "Но враг уже у ворот.";
  const scenes = ["🌅", "🏰", "⚔️"];
  return [
    { icon: scenes[0], caption: `${m.icon} ${p1}.`, cls: "cmp-panel-1" },
    { icon: m.boss ? m.boss.icon : "👺", caption: `${m.boss ? m.boss.name : "Враг"} преграждает путь! ${p2}`, cls: "cmp-panel-2" },
    { icon: scenes[2], caption: `Время клинка. ${m.name} начинается.`, cls: "cmp-panel-3" },
  ];
}

/* Эпилог после победы: 2 строки */
function cmpVictory(mi) {
  const m = cmpMission(mi);
  if (!m) return [];
  const next = (typeof CAMPAIGN !== "undefined") ? CAMPAIGN[mi + 1] : null;
  return [
    `🏆 ${m.boss ? m.boss.name : "Враг"} повержен! ${m.name} остаётся в твоей истории.`,
    next ? `⚔️ Впереди — «${next.name}». ${next.lore ? String(next.lore).split(/[.!?…]+/)[0] : ""}…` : "👑 Кампания пройдена. Ты — легенда Пяти Земель!",
  ];
}

/* Хук победы: слава + запись (вызывается из campaignComplete) */
function cmpOnComplete(s, mi) {
  s.campaign = s.campaign || { done: [] };
  s.campaign.fame = (s.campaign.fame || 0) + 10 * (mi + 1);
  s.campaign.lastVictory = mi;
  return { ok: true, fame: s.campaign.fame };
}

function cmpFameTitle(fame) {
  let t = CMP_FAME_TITLES[0][1];
  for (const [need, name] of CMP_FAME_TITLES) if ((fame || 0) >= need) t = name;
  return t;
}
function cmpFame(s) {
  const fame = (s && s.campaign && s.campaign.fame) || 0;
  let idx = 0;
  for (let i = 0; i < CMP_FAME_TITLES.length; i++) if (fame >= CMP_FAME_TITLES[i][0]) idx = i;
  const next = CMP_FAME_TITLES[idx + 1] || null;
  return { fame, title: cmpFameTitle(fame), next: next ? { need: next[0], name: next[1] } : null };
}

/* ---------- Оверлей комикса (браузер) ---------- */
function cmpComicOverlay(mi, onDone) {
  if (typeof document === "undefined") return;
  const panels = cmpComic(mi);
  if (!panels.length) return;
  const m = cmpMission(mi);
  let i = 0;
  const ov = document.createElement("div");
  ov.className = "cmp-overlay";
  const draw = () => {
    const p = panels[i];
    ov.innerHTML = `<div class="cmp-box">
      <div class="cmp-head">🎬 ${m ? m.icon + " " + m.name : "Завязка"} · панель ${i + 1}/${panels.length}</div>
      <div class="cmp-scene ${p.cls}"><span class="cmp-ico">${p.icon}</span><p>${p.caption}</p></div>
      <div class="cmp-row">
        <button class="tw-btn ghost" data-cmp="prev" ${i === 0 ? "disabled" : ""}>← Назад</button>
        ${i < panels.length - 1
          ? `<button class="tw-btn" data-cmp="next">Дальше →</button>`
          : `<button class="tw-btn" data-cmp="close">✕ Закрыть</button>`}
      </div>
    </div>`;
    ov.querySelectorAll("[data-cmp]").forEach(b => b.onclick = () => {
      const a = b.getAttribute("data-cmp");
      if (a === "next") { i++; draw(); }
      else if (a === "prev") { if (i > 0) { i--; draw(); } }
      else { ov.remove(); if (onDone) onDone(); }
    });
  };
  draw();
  document.body.appendChild(ov);
}