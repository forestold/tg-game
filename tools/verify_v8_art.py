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
    prompts = json.loads(PROMPTS.read_text(encoding="utf-8"))
    ok = missing = bad_size = watermark = 0
    problems = []
    for item in prompts:
        pid = item["id"]
        w, h = item["size"]
        f = ART_DIR / category(pid) / f"{pid}.webp"
        if not f.exists() or f.stat().st_size < 5000:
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
        # watermark-проверка: белые пиксели в нижних 8%
        g = im.convert("L")
        gw, gh = g.size
        bottom = g.crop((0, int(gh * 0.92), gw, gh))
        hist = bottom.histogram()  # 256 уровней серого
        bright = sum(hist[211:])   # пикселей ярче 210
        if bright > 30:
            watermark += 1
            problems.append(f"WATERMARK {pid}: {bright} bright px")
        else:
            ok += 1
    print(f"ИТОГО: {ok} ок | missing={missing} bad_size={bad_size} watermark={watermark}")
    for p in problems:
        print(" ", p)
    return 1 if (missing or bad_size or watermark) else 0


if __name__ == "__main__":
    sys.exit(main())