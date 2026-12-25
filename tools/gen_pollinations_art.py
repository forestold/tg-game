#!/usr/bin/env python3
"""Генератор арта через Pollinations.ai (Classic API — бесплатно, без ключа).

Аналог tools/gen_cloudflare_art.py, но без лимитов Neurons.
Лимит Classic API: 1 запрос / 45 сек на IP — между картинками спим 50 сек.

Использование:
  python tools/gen_pollinations_art.py                 # все отсутствующие
  python tools/gen_pollinations_art.py --only ren_kageri,ev_defeat
  python tools/gen_pollinations_art.py --force         # перегенерировать всё

Формат: assets/art/<category>/<id>.webp (как в js/art-manifest.js).
Промпты: design/art_prompts_en.json.
"""
import argparse
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROMPTS = ROOT / "design" / "art_prompts_en.json"
ART_DIR = ROOT / "assets" / "art"
BASE = "https://image.pollinations.ai/prompt/"

CATEGORIES = {
    "cap": "capitals", "port": "portraits", "gen": "generals", "ren": "hero",
    "mon": "creatures", "dg": "dungeons", "city": "cities",
    "map": "screens", "cover": "screens", "onb": "screens", "ev": "screens",
}

MODEL = "flux-anime"
WIDTH, HEIGHT = 1024, 1024
SEED = 42
RATE_LIMIT_WAIT = 50  # сек между запросами (лимит 1/45с)


def fetch_image(prompt: str, timeout: int = 180) -> bytes:
    url = BASE + urllib.parse.quote(prompt)
    params = urllib.parse.urlencode({
        "width": WIDTH, "height": HEIGHT, "model": MODEL,
        "nologo": "true", "seed": SEED, "enhance": "false",
    })
    req = urllib.request.Request(f"{url}?{params}",
                                 headers={"User-Agent": "Mozilla/5.0 (tg-game art gen)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def to_webp(data: bytes) -> bytes:
    from PIL import Image
    img = Image.open(io.BytesIO(data)).convert("RGB")
    img = img.resize((WIDTH, HEIGHT), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=85, method=6)
    return buf.getvalue()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="id через запятую")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    prompts = json.loads(PROMPTS.read_text(encoding="utf-8"))
    only = set(args.only.split(",")) if args.only else None

    jobs = []
    for item in prompts:
        pid = item["id"]
        if only and pid not in only:
            continue
        cat = CATEGORIES.get(pid.split("_")[0])
        if not cat:
            print(f"SKIP {pid}: неизвестная категория")
            continue
        out = ART_DIR / cat / f"{pid}.webp"
        if out.exists() and not args.force:
            print(f"SKIP {pid}: уже есть ({out.stat().st_size} байт)")
            continue
        jobs.append((pid, item["prompt"], out))

    if not jobs:
        print("Нечего генерировать.")
        return 0

    ok = fail = 0
    for i, (pid, prompt, out) in enumerate(jobs):
        if i > 0:
            print(f"    пауза {RATE_LIMIT_WAIT}с (rate limit Pollinations)...")
            time.sleep(RATE_LIMIT_WAIT)
        print(f"[{i+1}/{len(jobs)}] {pid} ...", flush=True)
        for attempt in range(3):
            try:
                raw = fetch_image(prompt)
                webp = to_webp(raw)
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(webp)
                print(f"    OK -> {out.relative_to(ROOT)} ({len(webp)} байт)")
                ok += 1
                break
            except Exception as e:
                print(f"    ошибка {type(e).__name__}: {str(e)[:120]} — retry через 15с")
                time.sleep(15)
        else:
            print(f"    FAIL: {pid}")
            fail += 1

    print(f"\nИтого: {ok} ок, {fail} ошибок.")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())