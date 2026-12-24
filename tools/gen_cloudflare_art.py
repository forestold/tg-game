#!/usr/bin/env python3
"""
gen_cloudflare_art.py — генерация игрового арта через Cloudflare Workers AI (FLUX.1 [schnell]).

Читает  design/art_prompts_en.json (57 англ. промптов с аниме-якорями),
кладёт WebP в  assets/art/<category>/<id>.webp  (путь жёстко задан в js/art-manifest.js).

Креды берутся из .env (или переменных окружения):
    CF_ACCOUNT_ID=***
    CF_API_TOKEN=***   (права: Workers AI → Edit / Read)

Бесплатный лимит Cloudflare: 10 000 Neurons/день.
FLUX.1 schnell 1024×1024: 4 шага ≈ 172.8 Neurons/картинку → 57 шт ≈ 9 850 (влезает в день).

Запуск:
  python tools/gen_cloudflare_art.py --dry-run     # что будет генерироваться, без запросов
  python tools/gen_cloudflare_art.py --test        # 1 тестовая картинка (проверка кредов)
  python tools/gen_cloudflare_art.py               # сгенерировать все отсутствующие
  python tools/gen_cloudflare_art.py --force       # перегенерировать всё (перезаписать)
  python tools/gen_cloudflare_art.py --steps 6     # больше шагов = выше качество (но дороже Neurons)
  python tools/gen_cloudflare_art.py --only cap_kageri,port_kageri_m
"""
import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PROMPTS_FILE = ROOT / "design" / "art_prompts_en.json"
ENV_FILE = ROOT / ".env"
ART_DIR = ROOT / "assets" / "art"

MODEL = "@cf/black-forest-labs/flux-1-schnell"

# префикс id -> папка (совпадает с js/art-manifest.js ART_CATEGORIES)
CAT = {
    "cap": "capitals", "port": "portraits", "gen": "generals", "ren": "hero",
    "mon": "creatures", "dg": "dungeons", "city": "cities",
    "map": "screens", "cover": "screens", "onb": "screens", "ev": "screens",
}


def load_env():
    env = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def api_url(account_id):
    return f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{MODEL}"


def generate(prompt, token, account_id, steps, seed=None, guidance=None, retries=5):
    """Возвращает bytes с JPEG. Повторяет при 429/5xx."""
    url = api_url(account_id)
    # FLUX.1 schnell принимает только prompt + steps — seed/guidance API отвергает (400)
    body = {"prompt": prompt, "steps": steps}
    data = json.dumps(body).encode("utf-8")
    last_err = None
    for attempt in range(retries):
        req = urllib.request.Request(
            url, data=data, method="POST",
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                resp = json.loads(r.read().decode("utf-8"))
            if not resp.get("success", False):
                raise RuntimeError(f"API success=false: {resp.get('errors')}")
            img_b64 = resp["result"]["image"]
            return base64.b64decode(img_b64)
        except urllib.error.HTTPError as e:
            errbody = e.read().decode("utf-8", errors="replace")
            last_err = f"HTTP {e.code}: {errbody[:300]}"
            if e.code in (429, 500, 502, 503, 520, 521, 522, 524) and attempt < retries - 1:
                wait = 6 * (attempt + 1)
                print(f"    {last_err[:160]} — retry через {wait}s", flush=True)
                time.sleep(wait)
                continue
            raise RuntimeError(last_err)
        except Exception as e:  # сеть/таймаут
            last_err = str(e)
            if attempt < retries - 1:
                wait = 6 * (attempt + 1)
                print(f"    сетевая ошибка {last_err[:120]} — retry через {wait}s", flush=True)
                time.sleep(wait)
                continue
            raise RuntimeError(last_err)
    raise RuntimeError(last_err or "unknown")


def save_webp(jpeg_bytes, out_path, quality=90):
    img = Image.open(BytesIO(jpeg_bytes)).convert("RGB")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, "WEBP", quality=quality, method=6)
    return img.size


def main():
    ap = argparse.ArgumentParser(description="Генерация арта через Cloudflare Workers AI (FLUX.1 schnell)")
    ap.add_argument("--dry-run", action="store_true", help="показать план, без запросов")
    ap.add_argument("--test", action="store_true", help="сгенерировать только 1 картинку (проверка кредов)")
    ap.add_argument("--force", action="store_true", help="перегенерировать даже существующие")
    ap.add_argument("--steps", type=int, default=4, help="число шагов FLUX (4 = вписывается в бесплатный лимит/день)")
    ap.add_argument("--guidance", type=float, default=None, help="guidance (опционально)")
    ap.add_argument("--only", type=str, default=None, help="список id через запятую")
    ap.add_argument("--quality", type=int, default=90, help="качество WebP")
    args = ap.parse_args()

    # .cf_creds — приоритетный источник кредов: env-переменные могут быть
    # испорчены редракцией терминала (секреты в командах обрезает),
    # поэтому локальный файл важнее env
    creds_file = ROOT / ".cf_creds"
    token = account = None
    if creds_file.exists():
        try:
            data = json.loads(creds_file.read_text(encoding="utf-8"))
            token = data.get("api_token")
            account = data.get("account_id")
        except Exception as e:
            print(f"[warn] не прочитал .cf_creds: {e}")
    if not token or not account:
        env = load_env()
        token = token or os.environ.get("CF_API_TOKEN") or env.get("CF_API_TOKEN")
        account = account or os.environ.get("CF_ACCOUNT_ID") or env.get("CF_ACCOUNT_ID")

    prompts = json.loads(PROMPTS_FILE.read_text(encoding="utf-8"))
    only = set(x.strip() for x in args.only.split(",")) if args.only else None

    todo = []
    for p in prompts:
        pid = p["id"]
        if only and pid not in only:
            continue
        cat = CAT[pid.split("_")[0]]
        out = ART_DIR / cat / f"{pid}.webp"
        if out.exists() and not args.force and not args.test:
            continue
        todo.append((pid, cat, p["prompt"], out))

    if args.test:
        todo = todo[:1]

    print(f"Модель: {MODEL}")
    print(f"Шагов: {args.steps}  (~{4*(4.8+9.6*args.steps):.0f} Neurons/картинку)")
    print(f"К генерации: {len(todo)}\n")

    if args.dry_run:
        for pid, cat, pr, out in todo:
            print(f"  [{pid}] -> {out.relative_to(ROOT).as_posix()}")
            print(f"      {pr[:100]}...")
        return 0

    if not token or not account:
        print("ОШИБКА: нет CF_API_TOKEN / CF_ACCOUNT_ID.")
        print("Добавь в .env:\n  CF_ACCOUNT_ID=***\n  CF_API_TOKEN=***")
        return 2

    ok = fail = 0
    neurons_est = 0
    for i, (pid, cat, pr, out) in enumerate(todo, 1):
        rel = out.relative_to(ROOT).as_posix()
        print(f"[{i}/{len(todo)}] {pid} ...", flush=True)
        try:
            jpeg = generate(pr, token, account, args.steps, seed=1000 + i, guidance=args.guidance)
            size = save_webp(jpeg, out, quality=args.quality)
            n = 4 * (4.8 + 9.6 * args.steps)
            neurons_est += n
            print(f"    OK {size[0]}x{size[1]}  ~{n:.0f} neurons  -> {rel}", flush=True)
            ok += 1
        except Exception as e:
            print(f"    FAIL: {e}", flush=True)
            fail += 1
        time.sleep(2)  # пауза между запросами (rate limit)

    print(f"\nИтого: {ok} ок, {fail} ошибок. ~{neurons_est:.0f} Neurons израсходовано (лимит 10000/день).")
    if fail:
        print("Повтори запуск — уже готовые будут пропущены (или --force для полной перегенерации).")
    return 0 if fail == 0 else 1


if __name__ == "__main__":
    sys.exit(main())