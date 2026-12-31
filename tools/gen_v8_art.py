#!/usr/bin/env python3
"""gen_v8_art.py — аниме-рестайл всего арта через Pollinations.ai (flux-anime).

Промпты: design/art_prompts_v8.json (133 шт, size=[w,h]).
Выход:  assets/art/<cat>/<id>.webp (категории как в js/art-manifest.js).
Возобновляемость: существующие файлы >5000 байт пропускаются (--force — переген).
Сид детерминирован на id — перезапуск даёт те же картинки.

Режимы:
  python tools/gen_v8_art.py --dry-run
  python tools/gen_v8_art.py                     # все отсутствующие
  python tools/gen_v8_art.py --only cap_kageri,port_kageri_f
  python tools/gen_v8_art.py --only gem_ruby,gem_sapphire --force
"""
import argparse
import hashlib
import io
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PROMPTS = ROOT / "design" / "art_prompts_v8.json"
ART_DIR = ROOT / "assets" / "art"
BASE = "https://image.pollinations.ai/prompt/"

MODEL = "flux-anime"
RATE_LIMIT_WAIT = 50  # сек между запросами (лимит pollinations free)

# id -> папка (синхронно с js/art-manifest.js + ART_DIR_OVERRIDE)
OVERRIDES = {
    "city_wall": "city", "city_tower": "city", "city_moat": "city", "city_gate": "city",
    "city_banner": "city", "city_garden": "city", "plot_grass": "city", "cont_map": "fleet",
    "cmp2_banner": "campaign",
}
FEATURE_IDS = {"dr_lair", "wb_boss", "dip_hall", "spy_net", "af_forge",
               "cd_defense", "tac_arena", "rp_raid", "nb_clan"}


def category(pid: str) -> str:
    if pid in OVERRIDES:
        return OVERRIDES[pid]
    if pid in FEATURE_IDS:
        return "features"
    if pid.startswith("cap_"):
        return "capitals"
    if pid.startswith("port_"):
        return "portraits"
    if pid.startswith("gen_"):
        return "generals"
    if pid.startswith("ren_"):
        return "hero"
    if pid.startswith("mon_"):
        return "creatures"
    if pid.startswith("dg_"):
        return "dungeons"
    if pid.startswith("city_"):
        return "cities"
    if pid.startswith("pet_"):
        return "pets"
    if pid.startswith("gd_"):
        return "guilds"
    if pid.startswith("gem_"):
        return "gems"
    if pid.startswith("cmp"):
        return "campaign"
    if pid.startswith("age_"):
        return "ages"
    if pid.startswith("ship_"):
        return "fleet"
    if pid.startswith("cls_"):
        return "classes"
    if pid.startswith("exp_"):
        return "expedition"
    if pid.startswith("card_"):
        return "cards"
    if pid.startswith("townhall_"):
        return "townhall"
    if pid.startswith(("map_", "cover_", "onb_", "ev_", "seas_")):
        return "screens"
    if pid.startswith("wild_"):
        return "wild"
    if pid.startswith("unit_"):
        return "units"
    if pid.startswith("sc_"):
        return "scenes"
    if pid.startswith("ban_"):
        return "banners"
    if pid.startswith("build_"):
        return "buildings"
    if pid.startswith("drag_"):
        return "dragons"
    if pid.startswith("artf_"):
        return "artifacts"
    raise ValueError(f"неизвестный id: {pid}")


def seed_for(pid: str) -> int:
    return int(hashlib.md5(pid.encode()).hexdigest()[:8], 16) % 100000


def fetch_image(prompt: str, width: int, height: int, seed: int,
                timeout: int = 240, retries: int = 4) -> bytes:
    url = BASE + urllib.parse.quote(prompt)
    params = urllib.parse.urlencode({
        "width": width, "height": height, "model": MODEL,
        "nologo": "true", "seed": seed, "enhance": "false",
    })
    req = urllib.request.Request(f"{url}?{params}",
                                 headers={"User-Agent": "Mozilla/5.0 (tg-game art gen v8)"})
    last = None
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (429, 502, 503, 504) and attempt < retries - 1:
                wait = RATE_LIMIT_WAIT * (attempt + 1)
                print(f"    HTTP {e.code}, retry через {wait}с...", flush=True)
                time.sleep(wait)
                continue
            raise
    if last is not None:
        raise last
    raise RuntimeError("fetch_image: неизвестная ошибка")


def to_webp(data: bytes, width: int, height: int) -> bytes:
    img = Image.open(io.BytesIO(data)).convert("RGB")
    # ВСЕГДА обрезаем нижние 12% кадра — watermark pollinations начинается с ~90% высоты
    w0, h0 = img.size
    img = img.crop((0, 0, w0, max(1, int(h0 * 0.88))))
    if img.size != (width, height):
        img = img.resize((width, height), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=85, method=6)
    return buf.getvalue()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="id через запятую")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--prompts", default=None, help="JSON с промптами (по умолчанию v8)")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    prompts_path = Path(args.prompts) if args.prompts else PROMPTS
    prompts = json.loads(prompts_path.read_text(encoding="utf-8"))
    only = set(args.only.split(",")) if args.only else None

    jobs = []
    for item in prompts:
        pid = item["id"]
        if only and pid not in only:
            continue
        cat = category(pid)
        out = ART_DIR / cat / f"{pid}.webp"
        if out.exists() and out.stat().st_size > 5000 and not args.force:
            continue
        w, h = item["size"]
        jobs.append((pid, cat, item["prompt"], int(w), int(h), seed_for(pid), out))

    if args.dry_run:
        print(f"BUDGET: {len(jobs)} картинок")
        for pid, cat, _, w, h, _, out in jobs:
            print(f"  {pid} ({w}x{h}) -> assets/art/{cat}/{out.name}")
        return

    if not jobs:
        print("Нечего генерировать — всё на месте.")
        return

    ok = fail = 0
    for i, (pid, cat, prompt, w, h, seed, out) in enumerate(jobs):
        try:
            print(f"[{i+1}/{len(jobs)}] {pid} ({w}x{h} seed={seed})...", flush=True)
            data = fetch_image(prompt, w, h, seed)
            if len(data) < 2000 or data[:3] != b"\xff\xd8\xff":
                raise RuntimeError(f"подозрительный ответ: {len(data)} байт")
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(to_webp(data, w, h))
            ok += 1
            print(f"    OK -> {out.relative_to(ROOT)} ({out.stat().st_size} байт)", flush=True)
        except Exception as e:
            fail += 1
            print(f"    FAIL {pid}: {e}", flush=True)
        if i < len(jobs) - 1:
            time.sleep(RATE_LIMIT_WAIT)

    print(f"\nИТОГО: {ok} ок, {fail} провалов")


if __name__ == "__main__":
    main()