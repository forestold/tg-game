/* fx.js — визуальные эффекты боёв: вылетающие числа урона/лечения,
   вспышки портретов, тряска экрана, магические частицы.
   Чистый DOM-слой: ничего не знает о логике боя, только анимирует.
   Загружается ПЕРЕД ui.js. */

/* Всплывающее число/текст над элементом sel внутри host. */
/* Если host отсоединён от DOM (render() пересобрал экран после действия),
   резолвим живой .screen — иначе эффекты рисуются в «призрачный» узел. */
function fxLive(el) {
  if (typeof document === "undefined") return el;
  if (el && el.isConnected) return el;
  return document.querySelector(".screen") || document.getElementById("app") || document.body;
}

function fxFloat(host, sel, text, cls) {
  if (!host) return;
  host = fxLive(host);
  const t = host.querySelector(sel);
  if (!t) return;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  const r = t.getBoundingClientRect(), hr = host.getBoundingClientRect();
  const s = document.createElement("span");
  s.className = "fx-float " + (cls || "");
  s.textContent = text;
  s.style.left = (r.left - hr.left + r.width / 2) + "px";
  s.style.top = (r.top - hr.top + r.height * 0.25) + "px";
  host.appendChild(s);
  setTimeout(() => s.remove(), 1100);
}

/* Короткая вспышка (белый блик) на элементе. */
function fxFlash(host, sel, ms) {
  if (!host) return;
  host = fxLive(host);
  const t = host.querySelector(sel);
  if (!t) return;
  t.classList.add("fx-flash");
  setTimeout(() => t.classList.remove("fx-flash"), ms || 380);
}

/* Тряска контейнера (криты, мощные удары). */
function fxShake(el, ms) {
  if (!el) return;
  el.classList.remove("fx-shake");
  void el.offsetWidth; // перезапуск анимации
  el.classList.add("fx-shake");
  setTimeout(() => el.classList.remove("fx-shake"), ms || 450);
}

/* Магические частицы вокруг элемента (заклинания/умения). */
function fxBurst(host, sel, chars, n) {
  if (!host) return;
  host = fxLive(host);
  const t = host.querySelector(sel);
  if (!t) return;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  const r = t.getBoundingClientRect(), hr = host.getBoundingClientRect();
  const cx = r.left - hr.left + r.width / 2, cy = r.top - hr.top + r.height / 2;
  const list = chars || ["✦", "✧", "⋆", "✨"];
  for (let i = 0; i < (n || 7); i++) {
    const p = document.createElement("span");
    p.className = "fx-part";
    p.textContent = list[i % list.length];
    const ang = (Math.PI * 2 * i) / (n || 7) + Math.random() * 0.7;
    const dist = 26 + Math.random() * 30;
    p.style.left = cx + "px";
    p.style.top = cy + "px";
    p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
    p.style.setProperty("--dy", Math.sin(ang) * dist + "px");
    p.style.animationDelay = (i * 0.03) + "s";
    host.appendChild(p);
    setTimeout(() => p.remove(), 950);
  }
}

/* Главный хук боя: compare до/после действия героя.
   before = { ehp, ghp }; после render() показывает эффекты на новом DOM. */
function fxCombat(host, before, opts) {
  opts = opts || {};
  const d = (typeof S !== "undefined") ? S.dungeon : null;
  if (!d) return;
  host = fxLive(host);
  const enemyPortrait = ".cb-enemy .cb-portrait";
  const genPortrait = ".cb-gen .cb-portrait";

  // Урон по врагу
  const dmgToEnemy = Math.max(0, (before.ehp || 0) - (d.enemy ? d.enemy.hp : 0));
  if (dmgToEnemy > 0 && d.enemy && d.enemy.hp > 0) {
    fxFloat(host, enemyPortrait, "-" + dmgToEnemy, opts.crit ? "crit" : "");
    fxFlash(host, enemyPortrait);
    if (opts.crit) fxShake(host.querySelector(".cb-arena"));
  }
  // Урон/лечение героя
  const dHp = (d.gen ? d.gen.hp : 0) - (before.ghp || 0);
  if (dHp < 0 && d.gen && d.gen.hp > 0) {
    fxFloat(host, genPortrait, String(dHp), "hurt");
    fxFlash(host, genPortrait);
  } else if (dHp > 0) {
    fxFloat(host, genPortrait, "+" + dHp, "heal");
  }
  // Магия: частицы вокруг врага (или героя при лечении)
  if (opts.magic) {
    const sel = opts.magicTarget === "gen" ? genPortrait : enemyPortrait;
    fxBurst(host, sel, opts.magicChars, opts.magicN);
  }
}