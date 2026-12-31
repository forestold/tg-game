#!/usr/bin/env python3
"""verify_v8_art.py — проверка всех сгенерированных артов:
существование, размер, отсутствие watermark-пикселей внизу, читаемость."""
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PROMPTS = ROOT / "design" / "art_prompts_v8.json"
sys.path.insert(0, str(ROOT / "tools"))
from gen_v8_art import category, ART_DIR  # noqa: E402


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--prompts", default=None, help="JSON с промптами (по умолчанию v8)")
    args = ap.parse_args()
    prompts_path = Path(args.prompts) if args.prompts else PROMPTS
    prompts = json.loads(prompts_path.read_text(encoding="utf-8"))
    ok = missing = bad_size = watermark = 0
    problems = []
    for item in prompts:
        pid = item["id"]
        w, h = item["size"]
        f = ART_DIR / category(pid) / f"{pid}.webp"
        if not f.exists() or f.stat().st_size < 2000:
            missing += 1
            problems.append(f"MISSING {pid}")
            continue
        try:
            im = Image.open(f)
            im.load()
        except Exception as e:
            bad_size += 1
            problems.append(f"UNREADABLE {pid}: {e}")
            continue
        if abs(im.size[0] - w) > 2 or abs(im.size[1] - h) > 2:
            bad_size += 1
            problems.append(f"SIZE {pid}: {im.size} != {(w, h)}")
        # watermark-проверка: белый текст pollinations живёт в ПРАВОМ нижнем углу.
        # Ложные срабатывания на светлом арте отсекаем условием «угол тёмный».
        g = im.convert("L")
        gw, gh = g.size
        corner = g.crop((int(gw * 0.5), int(gh * 0.92), gw, gh))
        hist = corner.histogram()
        white = sum(hist[241:])          # почти чистый белый — текст watermark
        mean = sum(i * c for i, c in enumerate(hist)) / (corner.size[0] * corner.size[1])
        if white > 40 and mean < 180:    # белый текст НА тёмном фоне
            watermark += 1
            problems.append(f"WATERMARK {pid}: {white} white px, mean={mean:.0f}")
        else:
            ok += 1
    print(f"ИТОГО: {ok} ок | missing={missing} bad_size={bad_size} watermark={watermark}")
    for p in problems:
        print(" ", p)
    return 1 if (missing or bad_size or watermark) else 0


if __name__ == "__main__":
    sys.exit(main())