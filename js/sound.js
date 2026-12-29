/* sound.js — процедурный звук на WebAudio: НИ одного аудиофайла,
   все звуки синтезируются осцилляторами и шумовыми буферами.
   Загружается сразу после telegram.js. Без AudioContext (headless,
   старые браузеры) все функции — тихий no-op. Громкость и вкл/выкл
   живут в S.sound (по умолчанию true). */

const Snd = (() => {
  let ctx = null, master = null, amb = null;

  const AC = () => {
    if (typeof AudioContext !== "undefined") return AudioContext;
    if (typeof webkitAudioContext !== "undefined") return webkitAudioContext;
    return null;
  };

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended" && ctx.resume) { try { ctx.resume(); } catch (e) {} }
      return true;
    }
    const A = AC();
    if (!A) return false;
    try {
      ctx = new A();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; return false; }
    return true;
  }

  function enabled() {
    try {
      if (typeof S === "undefined" || !S) return true;
      return S.sound !== false;
    } catch (e) { return true; }
  }

  /* Один осциллятор с огибающей. o: {f, f2, dur, type, vol, delay, curve} */
  function tone(o) {
    if (!enabled() || !ensure()) return;
    try {
      const t0 = ctx.currentTime + (o.delay || 0);
      const dur = o.dur || 0.15;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(Math.max(1, o.f || 440), t0);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol == null ? 0.15 : o.vol), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(master);
      osc.start(t0); osc.stop(t0 + dur + 0.06);
    } catch (e) {}
  }

  /* Шумовой всплеск (удары, звон металла). o: {dur, vol, freq, q, delay, type} */
  function noise(o) {
    if (!enabled() || !ensure()) return;
    try {
      const t0 = ctx.currentTime + (o.delay || 0);
      const dur = o.dur || 0.1;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = o.type || "bandpass";
      flt.frequency.setValueAtTime(o.freq || 1200, t0);
      if (o.f2) flt.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t0 + dur);
      flt.Q.value = o.q == null ? 1.2 : o.q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(o.vol == null ? 0.2 : o.vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt); flt.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  /* Тонкая полоса-свип (портал). o: {f1, f2, dur, vol, type} */
  function sweep(o) {
    if (!enabled() || !ensure()) return;
    try {
      const t0 = ctx.currentTime + (o.delay || 0);
      const dur = o.dur || 0.5;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(Math.max(1, o.f1 || 200), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2 || 1200), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(o.vol == null ? 0.09 : o.vol, t0 + dur * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(master);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
    } catch (e) {}
  }

  /* Основы эмбиента по расам (низкий гул + медленное дыхание). */
  const RACE_ROOT = { kageri: 110, eizen: 146.83, arkvel: 98, noktari: 87.31, hikaris: 130.81 };

  function ambientStop() {
    if (!amb) return;
    try {
      const t = ctx.currentTime;
      amb.gain.gain.setValueAtTime(amb.gain.gain.value, t);
      amb.gain.gain.linearRampToValueAtTime(0.0001, t + 0.8);
      const nodes = amb.nodes;
      setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); }, 900);
    } catch (e) {}
    amb = null;
  }

  function ambientStart(fid) {
    if (!enabled() || !ensure()) return;
    ambientStop();
    try {
      const root = RACE_ROOT[fid] || 110;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.016, ctx.currentTime + 2.5);
      g.connect(master);
      const o1 = ctx.createOscillator(); o1.type = "sine"; o1.frequency.value = root;
      const o2 = ctx.createOscillator(); o2.type = "triangle"; o2.frequency.value = root * 1.005;
      const o3 = ctx.createOscillator(); o3.type = "sine"; o3.frequency.value = root * 1.5;
      const g3 = ctx.createGain(); g3.gain.value = 0.35;
      /* медленное «дыхание» громкости */
      const lfo = ctx.createOscillator(); lfo.type = "sine"; lfo.frequency.value = 0.08;
      const lfoG = ctx.createGain(); lfoG.gain.value = 0.006;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      o1.connect(g); o2.connect(g); o3.connect(g3); g3.connect(g);
      [o1, o2, o3, lfo].forEach(n => n.start());
      amb = { gain: g, nodes: [o1, o2, o3, lfo] };
    } catch (e) {}
  }

  return {
    ensure, enabled,
    /* --- UI --- */
    click()   { tone({ f: 880, f2: 620, dur: 0.05, type: "triangle", vol: 0.05 }); },
    /* --- бой --- */
    hit()     { noise({ freq: 950, f2: 400, dur: 0.09, vol: 0.22 }); tone({ f: 190, f2: 90, dur: 0.1, type: "sawtooth", vol: 0.1 }); },
    crit()    { noise({ freq: 2100, f2: 500, dur: 0.14, vol: 0.26, q: 0.8 }); tone({ f: 1250, f2: 280, dur: 0.24, type: "square", vol: 0.09, delay: 0.02 }); },
    hurt()    { tone({ f: 320, f2: 110, dur: 0.2, type: "sawtooth", vol: 0.13 }); noise({ freq: 300, dur: 0.12, vol: 0.1 }); },
    heal()    { tone({ f: 523, f2: 880, dur: 0.28, type: "sine", vol: 0.1 }); tone({ f: 659, dur: 0.2, type: "sine", vol: 0.06, delay: 0.08 }); },
    sting()   { tone({ f: 110, f2: 42, dur: 0.5, type: "sawtooth", vol: 0.18 }); noise({ freq: 1600, f2: 200, dur: 0.3, vol: 0.14, delay: 0.03 }); },
    /* --- события --- */
    coin()    { tone({ f: 1318, dur: 0.07, type: "square", vol: 0.06 }); tone({ f: 1760, dur: 0.13, type: "square", vol: 0.06, delay: 0.06 }); },
    chest()   { noise({ freq: 220, f2: 90, dur: 0.25, vol: 0.14, q: 2 }); tone({ f: 784, dur: 0.1, type: "triangle", vol: 0.08, delay: 0.12 }); tone({ f: 1046, dur: 0.16, type: "triangle", vol: 0.08, delay: 0.22 }); },
    build()   { noise({ freq: 160, f2: 70, dur: 0.18, vol: 0.2, q: 1.5 }); tone({ f: 140, f2: 80, dur: 0.14, type: "square", vol: 0.07, delay: 0.04 }); },
    levelup() { [523, 659, 784, 1046].forEach((f, i) => tone({ f, dur: 0.14, type: "triangle", vol: 0.11, delay: i * 0.09 })); },
    win()     { [392, 523, 659, 784].forEach((f, i) => tone({ f, dur: 0.22, type: "triangle", vol: 0.1, delay: i * 0.11 })); tone({ f: 1046, dur: 0.4, type: "sine", vol: 0.07, delay: 0.44 }); },
    lose()    { [440, 349, 262].forEach((f, i) => tone({ f, dur: 0.3, type: "sine", vol: 0.09, delay: i * 0.18 })); },
    discover(){ [1046, 1318, 1568].forEach((f, i) => tone({ f, dur: 0.1, type: "triangle", vol: 0.06, delay: i * 0.07 })); },
    portal()  { sweep({ f1: 180, f2: 1400, dur: 0.55, vol: 0.08 }); noise({ freq: 600, f2: 2400, dur: 0.5, vol: 0.05, delay: 0.05 }); },
    gate()    { noise({ freq: 130, f2: 55, dur: 0.45, vol: 0.2, q: 1.2 }); tone({ f: 90, f2: 55, dur: 0.4, type: "square", vol: 0.08, delay: 0.05 }); },
    /* --- управление --- */
    toggle() {
      try {
        if (typeof S === "undefined" || !S) return true;
        S.sound = !(S.sound !== false);
        if (S.sound) { if (ctx) ambientStart(S.faction); }
        else ambientStop();
        return S.sound;
      } catch (e) { return true; }
    },
    ambientStart, ambientStop,
  };
})();

/* Разблокировка звука по первому жесту пользователя (требование браузеров
   и Telegram WebApp) + запуск расового эмбиента. */
if (typeof document !== "undefined" && document.addEventListener) {
  const sndUnlock = () => {
    document.removeEventListener("pointerdown", sndUnlock);
    document.removeEventListener("click", sndUnlock);
    try {
      if (Snd.ensure() && Snd.enabled()) {
        const fid = (typeof S !== "undefined" && S) ? S.faction : null;
        Snd.ambientStart(fid);
      }
    } catch (e) {}
  };
  document.addEventListener("pointerdown", sndUnlock);
  document.addEventListener("click", sndUnlock);
}