/* telegram.js — обёртка над Telegram Web App API. Глобальная: TG.
   SDK подключается с async (не блокирует отрисовку игры при медленном
   telegram.org); если он приехал позже — init() перечитывает webapp и
   донастраивает тему/кнопку «назад»/cloudStorage. */
const TG = (() => {
  let webapp = window.Telegram?.WebApp;
  let inited = false;
  const isBrowser = () => !webapp;

  const init = () => {
    webapp = window.Telegram?.WebApp || webapp;
    if (!webapp) { console.warn("[TG] браузерный режим"); return; }
    if (inited) return;
    inited = true;
    webapp.ready();
    webapp.expand();
    const applyTheme = () => {
      const tp = webapp.themeParams || {};
      const root = document.documentElement;
      Object.entries({
        "--tg-theme-bg-color": tp.bg_color,
        "--tg-theme-text-color": tp.text_color,
        "--tg-theme-hint-color": tp.hint_color,
        "--tg-theme-link-color": tp.link_color,
        "--tg-theme-button-color": tp.button_color,
        "--tg-theme-button-text-color": tp.button_text_color,
        "--tg-theme-secondary-bg-color": tp.secondary_bg_color,
      }).forEach(([k, v]) => v && root.style.setProperty(k, v));
    };
    applyTheme();
    /* Guard: onThemeChanged/BackButton есть не во всех версиях SDK WebView */
    if (typeof webapp.onThemeChanged === "function") webapp.onThemeChanged(applyTheme);
    if (webapp.BackButton && typeof webapp.BackButton.onClick === "function") {
      webapp.BackButton.onClick(() => { if (window.appBack) window.appBack(); else webapp.close(); });
    }
  };

  const haptic = (type = "light") => {
    const h = webapp?.HapticFeedback;
    if (!h) return;
    if (["light", "medium", "heavy", "rigid", "soft"].includes(type)) h.impactOccurred(type);
    else h.notificationOccurred(type);
  };

  const user = () => webapp?.initDataUnsafe?.user || null;

  const cloudSave = (key, value) => {
    const cs = webapp?.CloudStorage;
    if (!cs) return Promise.resolve();
    return new Promise((res, rej) =>
      cs.setItem(key, JSON.stringify(value), (err) => err ? rej(err) : res()));
  };

  const cloudLoad = (key) => {
    const cs = webapp?.CloudStorage;
    if (!cs) return Promise.resolve(null);
    return new Promise((res) =>
      cs.getItem(key, (v) => res(v ? JSON.parse(v) : null)));
  };

  return { get webapp() { return webapp; }, isBrowser, init, haptic, user, cloudSave, cloudLoad };
})();

TG.init();
/* Если SDK (async) ещё не загрузился — ловим его появление до 5 секунд
   и доинициализируем, чтобы тема/BackButton/cloudStorage заработали. */
if (!window.Telegram?.WebApp) {
  const tgCatchUpStart = Date.now();
  const tgCatchUp = setInterval(() => {
    if (window.Telegram?.WebApp) { clearInterval(tgCatchUp); TG.init(); }
    else if (Date.now() - tgCatchUpStart > 5000) clearInterval(tgCatchUp);
  }, 100);
}