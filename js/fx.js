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

/* v6.9: выпад атакующего и отброс защищающегося.
   atkSel — элемент атакующего, defSel — защищающегося; направление определяется
   тем, кто из них в .cb-enemy (враг справа → бьёт влево, герой — вправо). */
function fxLunge(host, atkSel, defSel) {
  if (!host || typeof host.querySelector !== "function") return;
  host = fxLive(host);
  const anim = (el, cls, off) => {
    el.classList.remove("fx-lunge-r", "fx-lunge-l", "fx-hitback-r", "fx-hitback-l");
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), off || 430);
  };
  const a = host.querySelector(atkSel), d = host.querySelector(defSel);
  if (a) {
    const enemyAtk = !!a.closest(".cb-enemy");
    anim(a, enemyAtk ? "fx-lunge-l" : "fx-lunge-r");
  }
  if (d) {
    const enemyDef = !!d.closest(".cb-enemy");
    anim(d, enemyDef ? "fx-hitback-r" : "fx-hitback-l");
  }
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
    fxLunge(host, genPortrait, enemyPortrait); // v6.9: герой выпадает, врага отбрасывает
    if (opts.crit) fxShake(host.querySelector(".cb-arena"));
  }
  // Урон/лечение героя
  const dHp = (d.gen ? d.gen.hp : 0) - (before.ghp || 0);
  if (dHp < 0 && d.gen && d.gen.hp > 0) {
    fxFloat(host, genPortrait, String(dHp), "hurt");
    fxFlash(host, genPortrait);
    fxLunge(host, enemyPortrait, genPortrait); // v6.9: враг выпадает, героя отбрасывает
  } else if (dHp > 0) {
    fxFloat(host, genPortrait, "+" + dHp, "heal");
  }
  // Магия: частицы вокруг врага (или героя при лечении)
  if (opts.magic) {
    const sel = opts.magicTarget === "gen" ? genPortrait : enemyPortrait;
    fxBurst(host, sel, opts.magicChars, opts.magicN);
  }
}

/* v6.9: «набегание» чисел ресурсов — не прыгают, а плавно докручиваются.
   Реестр последних значений по data-rk; первый показ и скачок >90% — без анимации.
   Все элементы с одним key показывают одно значение — анимируются согласованно. */
const fxLastVals = {};
function fxCountups(root) {
  if (typeof document === "undefined") return;
  const scope = (root && typeof root.querySelectorAll === "function") ? root : document;
  const groups = {};
  scope.querySelectorAll("[data-rk]").forEach(el => {
    (groups[el.dataset.rk] = groups[el.dataset.rk] || []).push(el);
  });
  for (const key in groups) {
    const els = groups[key];
    const m0 = els[0].textContent.match(/-?\d+/);
    if (!m0) continue;
    const val = parseInt(m0[0], 10);
    const last = fxLastVals[key];
    fxLastVals[key] = val;
    if (last === undefined || last === val || Math.abs(val - last) > Math.abs(val) * 0.9) continue;
    const t0 = (typeof performance !== "undefined" ? performance.now() : Date.now()), dur = 380;
    els.forEach(el => {
      const txt = el.textContent;
      const m = txt.match(/-?\d+/);
      if (!m) return;
      const pre = txt.slice(0, m.index), post = txt.slice(m.index + m[0].length);
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 2);
        el.textContent = pre + Math.round(last + (val - last) * e) + post;
        if (p < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
}

/* v6.9: лёгкие частицы при нажатии на кнопки (тактильный фидбэк). */
function fxInitButtons() {
  if (typeof document === "undefined") return;
  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest(".btn, .tw-btn, .chip, .tabbar button") : null;
    if (!btn || btn.disabled) return;
    for (let i = 0; i < 5; i++) {
      const p = document.createElement("span");
      p.className = "fx-btnpart";
      const ang = (Math.PI * 2 * i) / 5 + Math.random();
      p.style.left = e.clientX + "px";
      p.style.top = e.clientY + "px";
      p.style.setProperty("--dx", Math.cos(ang) * (16 + Math.random() * 14) + "px");
      p.style.setProperty("--dy", (Math.sin(ang) * (16 + Math.random() * 14) - 8) + "px");
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 640);
    }
  }, { passive: true });
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fxInitButtons);
  else fxInitButtons();
}