# assets/art — генеративный арт игры

Сюда кладутся картинки, сгенерированные из `design/art_prompts.json` (GigaChat/Kandinsky).

## Соглашение по путям
`assets/art/<category>/<id>.webp`

Категории (по префиксу id):
- `capitals/`   — cap_*   (5) фоны столиц
- `portraits/`  — port_*  (10) портреты игрока м/ж
- `generals/`   — gen_*   (15) генералы
- `hero/`       — ren_*   (6) Рэн
- `creatures/`  — mon_*   (6) существа бестиария
- `dungeons/`   — dg_*    (4) входы в подземелья
- `cities/`     — city_*  (5) виды городов
- `screens/`    — map_world, cover_main, onb_1, onb_2, ev_victory, ev_defeat

Формат: **.webp** (если пришлёте .png/.jpg — конвертируются автоматически).
Полный список id и путей: `js/art-manifest.js` (`ART`).
Если картинки нет — игра показывает векторный SVG-арт (assets.js), ничего не ломается.

## V6 (эпохи, флот, классы, Бездна, колода)
- `ages/`      — age_tribal, age_feudal, age_magic, age_arcane (баннеры эпох, 1024)
- `fleet/`     — ship_sloop, ship_galleon, ship_mystic (корабли), cont_map (карта)
- `classes/`   — cls_necromancer, cls_tamer, cls_chrono, cls_summoner, cls_warlord, cls_guardian, cls_alchemist, cls_shadow (портреты классов)
- `expedition/`— exp_gate, exp_boss, exp_relief (баннеры Бездны)
- `cards/`     — card_back, card_pack (рубка/упаковка карт)
- `city/`      — city_wall, city_tower (застройка города)

Промпты: design/art_prompts_v6.json · Генератор: tools/gen_v6_art.py
