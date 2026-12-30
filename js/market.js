/* js/market.js — v7.2 #3: Рынок.
   Ежедневные цены на ресурсы колеблются детерминированно (сид = день).
   Купи дёшево — продай дорого; комиссия 10% (Военный совет может её снизить).
   Лимит 12 сделок в день, история цен и стрелки ▲▼. */

const MKT_RES = ["food", "wood", "stone", "iron"];
const MKT_BASE = { food: 2, wood: 3, stone: 3, iron: 5 };
const MKT_FEE = 0.10;
const MKT_TRADE_LIMIT = 12;

function mkDayIndex(now) { return Math.floor((now || Date.now()) / 86400000); }

/* Локальный mulberry32 */
function mkRand(seed) {
  let t = seed + 0x6D2B79F5;
  return function () {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mkState(s) {
  if (!s.mkt) s.mkt = { day: -1, trades: 0, log: [] };
  return s.mkt;
}

/* Цена ресурса сегодня */
function mkPrice(s, res, now) {
  now = now || Date.now();
  const day = mkDayIndex(now);
  const m = mkState(s);
  if (m.day === day && m.price && m.price[res]) return m.price[res];
  const rand = mkRand(hashId("mkt:" + day + ":" + res));
  const price = {};
  for (const r of MKT_RES) {
    price[r] = Math.max(1, Math.round(MKT_BASE[r] * (0.65 + rand() * 0.7)));
  }
  m.day = day;
  m.prev = m.price || null;
  m.price = price;
  m.trades = 0;
  return price[res];
}

function mkFee(s) {
  let fee = MKT_FEE;
  if (typeof councilTradeDiscount === "function") fee = Math.max(0, fee - councilTradeDiscount(s));
  return fee;
}

function mkQuote(s, now) {
  now = now || Date.now();
  const m = mkState(s);
  mkPrice(s, "food", now); // инициализация цен на сегодня
  const out = {};
  for (const r of MKT_RES) {
    const price = m.price[r];
    const prev = m.prev ? m.prev[r] : null;
    out[r] = { price, prev, delta: prev == null ? 0 : price - prev };
  }
  return out;
}

function mkBuy(s, res, amount, now) {
  now = now || Date.now();
  amount = amount || 1;
  if (MKT_RES.indexOf(res) < 0) return { ok: false, why: "Неизвестный ресурс" };
  const m = mkState(s);
  if (m.trades >= MKT_TRADE_LIMIT) return { ok: false, why: `Лимит сделок на сегодня: ${MKT_TRADE_LIMIT}` };
  const price = mkPrice(s, res, now);
  const cost = Math.ceil(amount * price * (1 + mkFee(s)));
  if (!canAfford(s, { gold: cost })) return { ok: false, why: "Не хватает золота" };
  payCost(s, { gold: cost });
  addRes(s, res, amount);
  m.trades += 1;
  m.log.unshift({ ts: now, kind: "buy", res, amount, gold: cost });
  if (m.log.length > 20) m.log.length = 20;
  return { ok: true, amount, gold: cost, price };
}

function mkSell(s, res, amount, now) {
  now = now || Date.now();
  amount = amount || 1;
  if (MKT_RES.indexOf(res) < 0) return { ok: false, why: "Неизвестный ресурс" };
  const m = mkState(s);
  if (m.trades >= MKT_TRADE_LIMIT) return { ok: false, why: `Лимит сделок на сегодня: ${MKT_TRADE_LIMIT}` };
  const have = (s.res || {})[res] || 0;
  if (have < amount) return { ok: false, why: "Недостаточно ресурса" };
  const price = mkPrice(s, res, now);
  const gold = Math.floor(amount * price * (1 - mkFee(s)));
  payRes(s, res, amount);
  addRes(s, "gold", gold);
  m.trades += 1;
  m.log.unshift({ ts: now, kind: "sell", res, amount, gold });
  if (m.log.length > 20) m.log.length = 20;
  return { ok: true, amount, gold, price };
}

/* Рендер */
function renderMarket(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const m = mkState(s);
  const quote = mkQuote(s, now);
  const fee = mkFee(s);

  let html = `<div class="mkt-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>🏦 Рынок</b><span class="head-note">сделок: ${m.trades}/${MKT_TRADE_LIMIT}</span></div>
    <div class="scene-art">${sceneArtSVG("market")}<div class="scene-title">🏦 Торговая площадь Зари</div></div>

    <section class="panel">
      <div class="panel-head">📊 Цены дня</div>
      <p class="muted">Комиссия ${Math.round(fee * 100)}%${fee < MKT_FEE ? " (снижена Военным советом)" : ""}. Цены обновляются каждый день.</p>
      ${MKT_RES.map(r => {
        const q = quote[r];
        const arrow = q.delta > 0 ? "▲" : q.delta < 0 ? "▼" : "•";
        const cls = q.delta > 0 ? "up" : q.delta < 0 ? "down" : "";
        const have = (s.res || {})[r] || 0;
        return `<div class="mkt-row">
          <span class="mkt-ico">${RES_ICON[r] || r}</span>
          <div class="mkt-info"><b>${r}</b><div class="muted">в запасе: ${have} · ${arrow} <span class="mkt-${cls}">${q.price} 💰</span>${q.prev != null ? ` (было ${q.prev})` : ""}</div></div>
          <div class="mkt-actions">
            <button class="btn ghost sm" data-mktbuy="${r}" data-n="10">Купить ×10</button>
            <button class="btn ghost sm" data-mktsell="${r}" data-n="10" ${have >= 10 ? "" : "disabled"}>Продать ×10</button>
          </div>
        </div>`;
      }).join("")}
    </section>

    ${m.log.length ? `<section class="panel"><div class="panel-head">📜 История сделок</div>
      ${m.log.slice(0, 8).map(e => `<div class="mkt-logrow">${e.kind === "buy" ? "🛒" : "💵"} ${e.res} ×${e.amount} — ${e.kind === "buy" ? "−" : "+"}${e.gold}💰</div>`).join("")}
    </section>` : ""}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-mktbuy]").forEach(b => b.onclick = () => {
    const r = mkBuy(s, b.dataset.mktbuy, parseInt(b.dataset.n, 10) || 1, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`🛒 Куплено ${r.amount} ${b.dataset.mktbuy} за ${r.gold}💰`);
    render();
  });
  host.querySelectorAll("[data-mktsell]").forEach(b => b.onclick = () => {
    const r = mkSell(s, b.dataset.mktsell, parseInt(b.dataset.n, 10) || 1, Date.now());
    if (!r.ok) { toast(r.why); return; }
    toast(`💵 Продано ${r.amount} ${b.dataset.mktsell} за ${r.gold}💰`);
    render();
  });
}