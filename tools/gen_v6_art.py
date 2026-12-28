#!/usr/bin/env python3
"""gen_v6_art.py — генерация арта v6 (эпохи/флот/классы/экспедиция/карты/город)
через Pollinations.ai (Classic API — бесплатно, без ключа).

Промпты: design/art_prompts_v6.json (23 шт, размер в поле "size").
Выход:  assets/art/<category>/<id>.webp (пути совпадают с js/art-manifest.js).

Режимы:
  python tools/gen_v6_art.py --dry-run
  python tools/gen_v6_art.py            # все отсутствующие
  python tools/gen_v6_art.py --only id1,id2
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
PROMPTS = ROOT / "design" / "art_prompts_v6.json"
ART_DIR = ROOT / "assets" / "art"
BASE = "https://image.pollinations.ai/prompt/"

# префикс id -> папка (совпадает с js/art-manifest.js ART_CATEGORIES v6)
CATEGORIES = {
    "age": "ages",
    "ship": "fleet", "cont": "fleet",
    "cls": "classes",
    "exp": "expedition",
    "card": "cards",
    "city": "city",
    "townhall": "townhall",
    "plot": "city",
}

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
        img = img.resize((width, height), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=85, method=6)
    return buf.getvalue()


def category_of(pid: str):
    return CATEGORIES.get(pid.split("_")[0])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="id через запятую")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    prompts = json.loads(PROMPTS.read_text(encoding="utf-8"))
    only = set(args.only.split(",")) if args.only else None

    jobs = []
    for item in prompts:
        pid = item["id"]
        if only and pid not in only:
            continue
        cat = category_of(pid)
        if not cat:
            print(f"SKIP {pid}: неизвестная категория")
            continue
        out = ART_DIR / cat / f"{pid}.webp"
        if out.exists() and out.stat().st_size > 5000 and not args.force:
            continue  # возобновляемость
        jobs.append((pid, cat, item["prompt"], int(item.get("size", 512)), out))

    if args.dry_run:
        print(f"BUDGET: {len(jobs)} картинок")
        for pid, cat, _, size, out in jobs:
            print(f"  {pid} ({size}) -> assets/art/{cat}/{out.name}")
        return

    if not jobs:
        print("Нечего генерировать — всё на месте.")
        return

    ok = fail = 0
    for i, (pid, cat, prompt, size, out) in enumerate(jobs):
        w = h = size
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
