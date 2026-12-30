/* js/neighbors.js — v7.0 «Эпическое обновление» #5: Соседи и война кланов.
 * Соседние владыки (детерминированные AI-профили): визиты, подарки, благосклонность.
 * Кланный чат с эмодзи-реакциями. Сезонная война кланов за 5 точек-территорий
 * с ежедневным вкладом, таблицей и наградами в конце недели.
 * Чистая логика (nb*) тестируема headless.
 */

const NB_GIFT_COST = { food: 150, wood: 100, iron: 50 };
const NB_GIFT_COOLDOWN = 6 * 3600 * 1000;   // 6 часов на соседа
const NB_FAVOR_REWARD_AT = 5;               // благосклонность для награды
const NB_NAMES = ["Варик", "Дорн", "Эльдра", "Таргус", "Мирелла", "Коган", "Сельве", "Рукмар", "Астра", "Грим"];
const NB_TITLES = ["Сосед-владыка", "Барон пограничья", "Лорд укреплённых земель", "Хозяин цитадели", "Князь уделов"];
const NB_CHAT_NAMES = ["Капитан гарнизона", "Староста", "Торговый посланник", "Юная магистр", "Ветеран клана", "Знаменщик"];
const NB_CHAT_LINES = [
  ["🛡️", "Периметр в порядке, ночью держим караул у ворот."],
  ["🌾", "Урожай выше обычного — делюсь лишним с соседями."],
  ["⚔️", "Патрули отбили новую волну гоблинов. Флаг поднят."],
  ["🔮", "Академия подготовила зелья для отрядов."],
  ["💰", "Караван дошёл до столицы, пошли товары."],
  ["🏹", "Лучники отрабатывают на новой мишени."],
  ["🐉", "Где-то в горах заметили тень дракона… быть бдительными."],
  ["🍺", "Вечер у костра: кто с нами?"],
];
const NB_WAR_POINTS = ["kageri", "eizen", "hikaris", "arkvel", "noktari"];
const NB_WEEK = 7 * 86400000;

function nbWeekOf(now) { return Math.floor((now || Date.now()) / NB_WEEK); }
function nbDayOf(now) { return Math.floor((now || Date.now()) / 86400000); }

function nbState(s) {
  s.nb = s.nb || {
    gifts: {}, favor: {}, giftsReceived: {}, chat: [], reacted: {},
    war: { day: 0, score: 0, week: null },
  };
  s.nb.gifts = s.nb.gifts || {};
  s.nb.favor = s.nb.favor || {};
  return s.nb;
}

/* Детерминированный профиль соседа на этой неделе */
function nbProfile(s, i, now) {
  const week = nbWeekOf(now);
  const seed = hashId("nb:" + (s.user && s.user.id || 0) + ":" + week + ":" + i);
  const rnd = (n) => ((seed >> (n * 3)) ^ (seed * (n + 7))) >>> 0;
  const name = NB_NAMES[(seed >>> 4) % NB_NAMES.length];
  const title = NB_TITLES[(seed >>> 8) % NB_TITLES.length];
  const faction = FACTIONS[(seed >>> 12) % FACTIONS.length].id;
  const lvl = 2 + (seed >>> 16) % 8;
  const power = 500 + lvl * 260 + (seed % 900);
  return { id: "nb" + i, name, title, faction, lvl, power, seed };
}
function nbNeighbors(s, now) {
  const out = [];
  for (let i = 0; i < 5; i++) out.push(nbProfile(s, i, now));
  return out;
}

/* Подарки */
function nbCanGift(s, lordId, now) {
  const nb = nbState(s);
  const last = nb.gifts[lordId] || 0;
  const left = last + NB_GIFT_COOLDOWN - (now || Date.now());
  return { ok: left <= 0, left: Math.max(0, left) };
}
function nbCanAffordGift(s) {
  for (const k of Object.keys(NB_GIFT_COST)) if ((s.res[k] || 0) < NB_GIFT_COST[k]) return false;
  return true;
}
function nbSendGift(s, lordId, now) {
  const n = now || Date.now();
  const nb = nbState(s);
  if (!nbCanGift(s, lordId, n).ok) return { ok: false, why: "Сосед уже одарён — подождите" };
  if (!nbCanAffordGift(s)) return { ok: false, why: "Не хватает ресурсов для подарка" };
  for (const k of Object.keys(NB_GIFT_COST)) s.res[k] -= NB_GIFT_COST[k];
  nb.gifts[lordId] = n;
  nb.favor[lordId] = (nb.favor[lordId] || 0) + 1;
  // ответный подарок: шанс растёт с благосклонностью
  const favor = nb.favor[lordId];
  let got = null;
  if (Math.random() < 0.25 + favor * 0.1) {
    const kinds = ["food", "wood", "iron", "stone"];
    const k = kinds[(hashId(lordId + ":" + nbDayOf(n)) >>> 3) % 4];
    const amt = 80 + favor * 40;
    s.res[k] = (s.res[k] || 0) + amt;
    got = { res: k, amt };
  }
  // награда за благосклонность
  let bonus = null;
  if (favor >= NB_FAVOR_REWARD_AT && favor % NB_FAVOR_REWARD_AT === 0) {
    const gold = 300 + favor * 50;
    s.res.gold = (s.res.gold || 0) + gold;
    bonus = { gold };
  }
  return { ok: true, favor, got, bonus };
}

/* Визит: описание чужого замка (текстовая витрина) */
function nbVisit(s, lordId, now) {
  const p = nbProfile(s, parseInt(String(lordId).replace("nb", ""), 10) || 0, now);
  const f = factionById(p.faction);
  return {
    profile: p, factionName: f ? f.name : p.faction, color: f ? f.color : "#888",
    preview: [
      `🏰 Уровень замка: ${p.lvl}`,
      `⚔️ Сила владений: ${p.power}`,
      `🚩 Флаг: ${f ? f.name : "—"}`,
      `🛡️ Стены: ${p.lvl >= 6 ? "кремневые бастионы" : p.lvl >= 3 ? "каменная кладка" : "деревянный палисад"}`,
      `🌾 Хозяйка: ${p.lvl >= 5 ? "цветущие угодья" : "скромные ланы"}`,
    ],
    favor: nbState(s).favor[lordId] || 0,
  };
}

/* Кланный чат: детерминированные сообщения AI на сегодня + сообщения игрока */
function nbChatFeed(s, now) {
  const n = now || Date.now();
  const day = nbDayOf(n);
  const ai = [];
  const count = 3 + (day % 3);
  for (let i = 0; i < count; i++) {
    const seed = hashId("chat:" + day + ":" + i + ":" + (s.guild ? s.guild.id : "none"));
    const who = NB_CHAT_NAMES[(seed >>> 2) % NB_CHAT_NAMES.length];
    const line = NB_CHAT_LINES[(seed >>> 6) % NB_CHAT_LINES.length];
    ai.push({ id: "ai:" + day + ":" + i, who, icon: line[0], text: line[1], t: n - (count - i) * 900000, mine: false });
  }
  const mine = (nbState(s).chat || []).filter(m => m.day === day);
  return ai.concat(mine).sort((a, b) => a.t - b.t);
}
function nbPostChat(s, text, now) {
  const nb = nbState(s);
  if (!text || !text.trim()) return { ok: false, why: "Пустое сообщение" };
  if (text.length > 140) return { ok: false, why: "Слишком длинно (макс 140)" };
  const n = now || Date.now();
  nb.chat = (nb.chat || []).concat([{ id: "me:" + n, day: nbDayOf(n), who: "Вы", icon: "🫵", text: text.trim(), t: n, mine: true }]);
  if (nb.chat.length > 60) nb.chat = nb.chat.slice(-60);
  return { ok: true };
}
function nbReact(s, msgId, emoji) {
  const nb = nbState(s);
  nb.reacted = nb.reacted || {};
  const cur = nb.reacted[msgId];
  if (cur === emoji) { delete nb.reacted[msgId]; return { ok: true, reacted: null }; }
  nb.reacted[msgId] = emoji;
  return { ok: true, reacted: emoji };
}

/* ---------- Война кланов ---------- */
function nbWarPoints(now) {
  // детерминированное распределение точек по кланам на этой неделе
  const week = nbWeekOf(now);
  const pts = [];
  for (let i = 0; i < NB_WAR_POINTS.length; i++) {
    const seed = hashId("war:" + week + ":" + i);
    const g = GUILDS[(seed >>> 5) % GUILDS.length];
    pts.push({ id: NB_WAR_POINTS[i], guild: g.id, name: factionById(NB_WAR_POINTS[i]) ? factionById(NB_WAR_POINTS[i]).name : NB_WAR_POINTS[i] });
  }
  return pts;
}
function guildById(gid) { return (typeof GUILDS !== "undefined" ? GUILDS : []).find(g => g.id === gid) || null; }

/* Таблица кланов на неделю week; myScore — очки игрока за эту неделю */
function nbWarBoardAt(s, week, myScore) {
  const board = GUILDS.map(g => {
    const seed = hashId("warboard:" + week + ":" + g.id);
    const aiScore = 200 + (seed % 600) + nbDayOf(week * NB_WEEK) * (40 + (seed >>> 8) % 60);
    return { guild: g.id, name: g.name, icon: g.icon, color: g.color, score: aiScore, mine: false };
  });
  const gid = s.guild ? s.guild.id : "none";
  const g = s.guild ? guildById(s.guild.id) : null;
  board.push({ guild: gid, name: g ? g.name : "Ваш клан", icon: g ? g.icon : "🏰", color: "#22d3ee", score: myScore || 0, mine: true });
  board.sort((a, b) => b.score - a.score);
  return { week, board, myRank: board.findIndex(b => b.mine) + 1 };
}
function nbWarBoard(s, now) {
  const nb = nbState(s);
  const week = nbWeekOf(now);
  if (nb.war.week != null && nb.war.week !== week) { /* неделя Rolled over — очки уже оседают в settle */ }
  return nbWarBoardAt(s, week, nb.war.score || 0);
}

/* Ежедневный вклад: сила игрока * 0.02, раз в день */
function nbWarCanContribute(s, now) {
  const nb = nbState(s);
  return { ok: nb.war.day < nbDayOf(now || Date.now()) };
}
function nbWarContribute(s, now) {
  const n = now || Date.now();
  const nb = nbState(s);
  if (!s.guild) return { ok: false, why: "Вы не в клане — вступите, чтобы воевать" };
  if (nb.war.day >= nbDayOf(n)) return { ok: false, why: "Вклад уже сделан сегодня" };
  nb.war.day = nbDayOf(n);
  if (nb.war.week != null && nb.war.week !== nbWeekOf(n)) { nb.war.week = nbWeekOf(n); nb.war.score = 0; }
  const power = (typeof playerPower === "function") ? playerPower(s) : 500;
  const gain = Math.max(10, Math.round(power * 0.02));
  nb.war.score = (nb.war.score || 0) + gain;
  return { ok: true, gain };
}

/* Итоги недели: когда неделя сменилась — награда за завершённую, обнуление очков */
const NB_WAR_REWARDS = [
  { gold: 2500, res: { iron: 800 } },
  { gold: 1500, res: { iron: 400 } },
  { gold: 900, res: { wood: 300 } },
  { gold: 500, res: { food: 200 } },
  { gold: 300, res: { food: 100 } },
];
function nbWarSettle(s, now) {
  const n = now || Date.now();
  const nb = nbState(s);
  const week = nbWeekOf(n);
  if (nb.war.week == null) { nb.war.week = week; return { ok: false, why: "Неделя только началась" }; }
  if (nb.war.week === week) return { ok: false, why: "Неделя ещё идёт — вкладывайтесь ежедневно" };
  const doneWeek = nb.war.week;
  const { myRank } = nbWarBoardAt(s, doneWeek, nb.war.score || 0);
  let rw = null;
  if (s.guild && (nb.war.score || 0) > 0) {
    rw = NB_WAR_REWARDS[Math.min(NB_WAR_REWARDS.length - 1, myRank - 1)];
    s.res.gold = (s.res.gold || 0) + rw.gold;
    for (const k of Object.keys(rw.res)) s.res[k] = (s.res[k] || 0) + rw.res[k];
  }
  nb.war.week = week;
  nb.war.score = 0;
  nb.war.day = 0;
  return rw ? { ok: true, rank: myRank, gold: rw.gold, res: rw.res } : { ok: false, why: "Неделю завершено без очков" };
}

/* ================= UI: Соседи и война кланов ================= */

function renderNeighbors(body) {
  if (!body || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const nbs = nbNeighbors(s, now);
  const nb = nbState(s);

  let html = `<div class="nb-wrap">
    <div class="nb-title">👥 Соседи и клан</div>
    ${featureBanner("nb_clan", "👥 Соседи и клан", "👥")}

    <section class="panel"><div class="panel-head">🏰 Соседние владыки</div><div class="nb-list">`;
  for (const p of nbs) {
    const f = factionById(p.faction);
    const canG = nbCanGift(s, p.id, now);
    const afford = nbCanAffordGift(s);
    const favor = nb.favor[p.id] || 0;
    html += `<div class="nb-card" style="--fc:${f ? f.color : "#888"}">
      <div class="nb-ico">${f ? (f.energyIcon || "🏰") : "🏰"}</div>
      <div class="nb-info"><b>${p.name}</b> <small>${p.title}</small>
        <div class="muted">${f ? f.name : "?"} · ур. ${p.lvl} · сила ${p.power}</div>
        <div class="muted">Благосклонность: ${favor}${favor >= NB_FAVOR_REWARD_AT ? " 🎁" : ""}</div>
      </div>
      <div class="nb-acts">
        <button class="btn small ghost" data-nbvisit="${p.id}">🏰 Визит</button>
        <button class="btn small" data-nbgift="${p.id}" ${canG.ok && afford ? "" : "disabled"}>${canG.ok ? "🎁 Подарить" : "⏳ " + fmtTime(canG.left)}</button>
      </div>
    </div>`;
  }
  html += `</div><p class="muted nb-hint">Подарок: ${Object.entries(NB_GIFT_COST).map(([k, v]) => (RES_ICON[k] || "") + v).join(" ")}. Шанс ответного подарка растёт с благосклонностью; каждые ${NB_FAVOR_REWARD_AT} подарков — золото.</p></section>`;

  const feed = nbChatFeed(s, now);
  html += `<section class="panel"><div class="panel-head">💬 Кланный чат</div>
    <div class="nb-chat">${feed.map(m => `
      <div class="nb-msg ${m.mine ? "mine" : ""}">
        <span class="nb-msg-ico">${m.icon}</span>
        <div class="nb-msg-body"><b>${m.who}</b><div>${m.text}</div>
          <div class="nb-reacts">${["👍", "🔥", "⚔️", "😂"].map(e => `<button class="nb-react ${(nb.reacted || {})[m.id] === e ? "act" : ""}" data-nbreact="${m.id}|${e}">${e}</button>`).join("")}</div>
        </div>
      </div>`).join("")}
    </div>
    <div class="nb-chat-input">
      <input type="text" id="nb-chat-in" maxlength="140" placeholder="Написать клану…">
      <button class="btn small primary" data-nbpost="1">➤</button>
    </div>
  </section>`;

  const wb = nbWarBoard(s, now);
  const warPts = nbWarPoints(now);
  const canC = nbWarCanContribute(s, now);
  html += `<section class="panel"><div class="panel-head">⚔️ Война кланов</div>
    <p class="muted">Точки под контролем: ${warPts.map(p => { const g = guildById(p.guild); return `<span style="color:${g ? g.color : "#fff"}">${p.name}</span>`; }).join(", ")}. Ежедневный вклад = сила × 2%.</p>
    <button class="btn primary sm" data-nbwar="1" ${canC.ok ? "" : "disabled"}>${canC.ok ? "⚔️ Вклад в войну" : canC.why || "Недоступно"}</button>
    <div class="nb-warboard">
      ${wb.board.map((b, i) => `<div class="nb-wbrow ${b.mine ? "mine" : ""}">
        <span class="nb-wbpos">${i + 1}</span><span>${b.icon} ${b.name}</span><b>${b.score}</b>
      </div>`).join("")}
    </div>
    <p class="muted">Ваше место: №${wb.myRank}. Итоги недели — награда по месту.</p>
  </section>`;

  html += `</div>`;
  body.innerHTML = html;

  body.querySelectorAll("[data-nbvisit]").forEach(b => b.onclick = () => {
    nbShowVisit(nbVisit(s, b.dataset.nbvisit, now));
  });
  body.querySelectorAll("[data-nbgift]").forEach(b => b.onclick = () => {
    const r = nbSendGift(s, b.dataset.nbgift, now);
    if (!r.ok) { toast(r.why); return; }
    let msg = `🎁 Благосклонность: ${r.favor}`;
    if (r.got) msg += ` · ${(RES_ICON[r.got.res] || "")}+${r.got.amt} в ответ!`;
    if (r.bonus) msg += ` · 🎉 +${r.bonus.gold}💰 за благосклонность!`;
    toast(msg);
    render();
  });
  const input = body.querySelector("#nb-chat-in");
  const doPost = () => {
    const r = nbPostChat(s, input ? input.value : "", now);
    if (!r.ok) { toast(r.why); return; }
    render();
  };
  const postBtn = body.querySelector("[data-nbpost]");
  if (postBtn) postBtn.onclick = doPost;
  if (input) input.onkeydown = (e) => { if (e.key === "Enter") doPost(); };
  body.querySelectorAll("[data-nbreact]").forEach(b => b.onclick = () => {
    const parts = b.dataset.nbreact.split("|");
    nbReact(s, parts[0], parts[1]);
    render();
  });
  const warBtn = body.querySelector("[data-nbwar]");
  if (warBtn) warBtn.onclick = () => {
    const r = nbWarContribute(s, now);
    toast(r.ok ? `⚔️ +${r.gain} очков войну` : r.why);
    render();
  };
}

/* Витрина чужого замка — оверлей визита */
function nbShowVisit(v) {
  if (typeof document === "undefined") return;
  const ov = document.createElement("div");
  ov.className = "nb-visit-ov";
  ov.innerHTML = `<div class="nb-visit-box" style="--fc:${v.color}">
    <div class="nb-visit-head">🏰 ${v.profile.name} · ${v.profile.title}</div>
    <div class="nb-visit-prev">${v.preview.map(l => `<div>${l}</div>`).join("")}</div>
    <div class="muted">Благосклонность: ${v.favor}</div>
    <button class="btn primary sm" data-nbclose="1">Закрыть</button>
  </div>`;
  document.body.appendChild(ov);
  ov.querySelector("[data-nbclose]").onclick = () => ov.remove();
  ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
}

