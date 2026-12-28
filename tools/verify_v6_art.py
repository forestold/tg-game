#!/usr/bin/env python3
"""Верификация v6 артов: наличие, размер, валидный WebP."""
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V6 = [
    ("ages", ["age_tribal", "age_feudal", "age_magic", "age_arcane"]),
    ("fleet", ["ship_sloop", "ship_galleon", "ship_mystic", "cont_map"]),
    ("classes", ["cls_necromancer", "cls_tamer", "cls_chrono", "cls_summoner",
                 "cls_warlord", "cls_guardian", "cls_alchemist", "cls_shadow"]),
    ("expedition", ["exp_gate", "exp_boss", "exp_relief"]),
    ("cards", ["card_back", "card_pack"]),
    ("city", ["city_wall", "city_tower"]),
]

def is_webp(path):
    with open(path, "rb") as f:
        head = f.read(12)
    if head[:4] != b"RIFF" or head[8:12] != b"WEBP":
        return False
    try:
        from PIL import Image
        Image.open(path).verify()
        return True
    except ImportError:
        return True  # без PIL — только magic-байты

ok = fail = 0
for cat, ids in V6:
    for i in ids:
        p = os.path.join(BASE, "assets", "art", cat, i + ".webp")
        if not os.path.isfile(p):
            print(f"MISSING {cat}/{i}")
            fail += 1
            continue
        size = os.path.getsize(p)
        if size <= 5000 or not is_webp(p):
            print(f"BAD     {cat}/{i} size={size}")
            fail += 1
        else:
            ok += 1
print(f"\nИТОГО: ok={ok} fail={fail}")
sys.exit(1 if fail else 0)