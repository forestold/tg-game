#!/usr/bin/env python3
"""gen_v5_art.py — генерация арта v5 (питомцы/гильдии/гемы/кампания/сезон)
через Pollinations.ai (Classic API — бесплатно, без ключа).

Промпты: design/art_prompts_v5.json (34 шт).
Выход:  assets/art/<category>/<id>.webp (пути совпадают с js/art-manifest.js).

Режимы:
  python tools/gen_v5_art.py --dry-run          # что генерировать, без запросов
  python tools/gen_v5_art.py --test             # 1 картинка (проверка пайплайна)
  python tools/gen_v5_art.py                    # все отсутствующие
  python tools/gen_v5_art.py --force            # перегенерировать всё
  python tools/gen_v5_art.py --only pet_wolf,gem_ruby

Лимит Pollinations Classic: 1 запрос / 45 сек на IP — спим 50 сек между картинками.
Скрипт возобновляемый: существующие валидные webp пропускаются.
"""
import argparse
import io
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PROMPTS = ROOT / "design" / "art_prompts_v5.json"
ART_DIR = ROOT / "assets" / "art"
BASE = "https://image.pollinations.ai/prompt/"

# префикс id -> папка (совпадает с js/art-manifest.js ART_CATEGORIES)
CATEGORIES = {
    "pet": "pets", "gd": "guilds", "gem": "gems",
    "cmp": "campaign", "seas": "screens",
}
SMALL = {"pet", "gd", "gem"}  # иконки — 512, сцены — 1024

MODEL = "flux-anime"
SEED = 42
RATE_LIMIT_WAIT = 50  # сек между запросами (лимит 1/45с)


def fetch_image(prompt: str, width: int, height: int, timeout: int = 180, retries: int = 4) -> bytes:
    url = BASE + urllib.parse.quote(prompt)
    params = urllib.parse.urlencode({
        "width": width, "height": height, "model": MODEL,
        "nologo": "true", "seed": SEED, "enhance": "false",
    })
    req = urllib.request.Request(f"{url}?{params}",
                                 headers={"User-Agent": "Mozilla/5.0 (tg-game art gen)"})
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
    if img.size != (width, height):
        img = img.resize((width, height), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=85, method=6)
    return buf.getvalue()


def category_of(pid: str):
    if pid.startswith("cmp"):
        return "campaign"
    return CATEGORIES.get(pid.split("_")[0])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="id через запятую")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--test", action="store_true")
    args = ap.parse_args()

    prompts = json.loads(PROMPTS.read_text(encoding="utf-8"))
    only = set(args.only.split(",")) if args.only else None

    jobs = []
    for item in prompts:
        pid = item["id"]
        if only and pid not in only:
            continue
        if args.test and jobs:
            continue
        cat = category_of(pid)
        if not cat:
            print(f"SKIP {pid}: неизвестная категория")
            continue
        out = ART_DIR / cat / f"{pid}.webp"
        if out.exists() and out.stat().st_size > 5000 and not args.force:
            continue  # возобновляемость
        jobs.append((pid, cat, item["prompt"], out))

    if args.dry_run:
        print(f"BUDGET: {len(jobs)} картинок")
        for pid, cat, _, out in jobs:
            print(f"  {pid} -> assets/art/{cat}/{out.name}")
        return

    if not jobs:
        print("Нечего генерировать — всё на месте.")
        return

    ok = fail = 0
    for i, (pid, cat, prompt, out) in enumerate(jobs):
        # pet/gd/gem = иконки 512, cmp/seas = сцены 1024
        if pid.startswith("cmp") or pid.startswith("seas"):
            w = h = 1024
        else:
            w = h = 512
        try:
            print(f"[{i+1}/{len(jobs)}] {pid} ({w}x{h})...", flush=True)
            data = fetch_image(prompt, w, h)
            if len(data) < 2000 or data[:3] != b"\xff\xd8\xff":
                raise RuntimeError(f"подозрительный ответ: {len(data)} байт")
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(to_webp(data, w, h))
            ok += 1
            print(f"    OK {out.stat().st_size} байт", flush=True)
        except Exception as e:
            fail += 1
            print(f"    FAIL {pid}: {type(e).__name__}: {str(e)[:150]}", flush=True)
        if i < len(jobs) - 1:
            time.sleep(RATE_LIMIT_WAIT)

    print(f"\nИТОГО: ok={ok} fail={fail}")
    sys.exit(1 if fail and ok == 0 else 0)


if __name__ == "__main__":
    main()
