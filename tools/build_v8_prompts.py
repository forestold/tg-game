#!/usr/bin/env python3
"""build_v8_prompts.py — собирает design/art_prompts_v8.json:
единый аниме-стиль для всех слотов арта (оригинальные персонажи/локации,
без копирования защищённых образов)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

CHAR = ("masterpiece anime illustration, cel shading, dark fantasy, dramatic rim lighting, "
        "highly detailed face, original character design, clean composition, no text, no watermark")
SCENE = ("anime background art, cel shading, epic dark fantasy, dramatic sky, atmospheric depth, "
         "painterly detail, no text, no watermark")
CRE = ("anime monster design, cel shading, dark fantasy creature, dramatic lighting, "
       "detailed scales and fur, original design, no text, no watermark")

FACTION = {
    "kageri": "shadow ninja clan, flowing purple chakra aura, fox-mask motifs, dark shinobi garb with long scarf, violet glowing eyes, night shadows",
    "eizen": "spirit blade warrior, crimson ancestral katana wreathed in spirit flames, red-orange soulfire, proud imperial stance, ember particles",
    "arkvel": "beast hunter, emerald aura, trophy armor with beast claw pendants, wild fur cloak, feral confident eyes, jungle hunter gear",
    "noktari": "ethereal mage, azure crystal aether magic, floating arcane runes, scholar robes woven with starlight, serene mystic gaze",
    "hikaris": "eternal dawn knight, golden holy light, sunburst emblem armor, radiant halo motifs, warm life-breath glow, noble bearing",
}
CAPITAL = {
    "kageri": "hidden shinobi capital in a misty valley, pagoda roofs with fox-mask spires, purple chakra lanterns",
    "eizen": "imperial capital of spirit blades, towers shaped like crossed katana, crimson spirit-fire braziers",
    "arkvel": "hunter guild capital in giant trees, rope bridges, trophy totems, emerald aura lamps",
    "noktari": "floating ethereal academy city, crystal spires, azure aether streams between buildings",
    "hikaris": "dawn citadel on a golden cliff, radiant sun temple, eternal sunrise halo over the city",
}
GEN_NAME = {
    "kageri": ["shadow clan jonin with fox half-mask", "kunoitsubaki elder woman, chakra blades on her back", "young shadow assassin, twin short blades, smoke cloak"],
    "eizen": ["spirit flame swordmaster, burning katana", "imperial blade sage with spirit-fire topknot", "duelist with two crimson soulfire blades"],
    "arkvel": ["great beast hunter with clawed gauntlets", "guild master in trophy-fur armor, boar skull helm", "young tracker with giant bow and beast companion"],
    "noktari": ["aether archmage with floating crystal grimoire", "ethereal enchantress, runes orbiting her hands", "star-scholar with azure crystal staff"],
    "hikaris": ["dawn paladin with sunburst shield", "light weaver priestess, golden halo crown", " templar commander in radiant gold armor"],
}
PETS = {
    "pet_wolf": "spectral wolf, purple chakra fur", "pet_falcon": "storm falcon, golden eyes",
    "pet_boar": "armored boar, tusked", "pet_owl": "moon owl, silver feathers",
    "pet_cat": "mystic cat, nine tails hint", "pet_horse": "wind horse, flowing mane",
    "pet_lion": "pride lion, golden mane", "pet_drake": "young drake, emerald scales",
    "pet_unicorn": "dawn unicorn, radiant horn", "pet_dragon": "anime dragon, violet-purple scales, chakra flames",
}
MONS = {
    "mon_wolf": "spectral shadow wolf with purple chakra flames, multiple glowing eyes",
    "mon_spider": "cursed weaver spider, extra arms, shadow-energy webs",
    "mon_golem": "ancient stone golem, glowing violet runes across its body",
    "mon_drake": "spirit drake, crimson soulfire breath, ember wings",
    "mon_wraith": "cursed wraith in tattered robes, green curse energy, hollow glowing eyes",
    "mon_kraken": "abyssal kraken, tentacles with glowing sucker runes, deep-sea horror",
}
CLASSES = {
    "cls_necromancer": "necromancer with green soul-flame, skeletal minions behind",
    "cls_tamer": "beast tamer with a young drake, hunter gear",
    "cls_chrono": "time mage, floating clock runes, azure energy",
    "cls_summoner": "summoner with a glowing summoning circle, spirit beast emerging",
    "cls_warlord": "warlord in heavy crimson armor, great axe, spirit flames",
    "cls_guardian": "guardian with tower shield and dawn emblem",
    "cls_alchemist": "alchemist with bubbling purple elixirs, crystal vials",
    "cls_shadow": "shadow assassin dissolving into smoke, twin blades",
}

def portrait(fid, gender):
    g = "young man" if gender == "m" else "young woman"
    return f"portrait bust of a {g}, {FACTION[fid]}, {CHAR}"

def general(fid, i):
    return f"portrait bust of {GEN_NAME[fid][i]}, {FACTION[fid]}, {CHAR}"

def hero(fid):
    if fid == "neutral":
        return f"portrait of a young traveler hero, simple dark cloak, warm determined eyes, soft light, {CHAR}"
    return f"portrait of the hero protagonist, {FACTION[fid]}, dynamic pose, {CHAR}"

def city(fid):
    return f"{CAPITAL[fid]}, wide view, {SCENE}"

def screens():
    return {
        "cover_main": f"epic anime key visual, five fantasy factions united against a dark fantasy threat, purple-crimson-emerald-azure-gold color accents, dramatic sky, {SCENE}",
        "map_world": f"anime fantasy world map illustration, five kingdom regions, mountains forests deserts seas, painterly, {SCENE}",
        "onb_1": f"anime style hero choosing between glowing faction crests, magical light, {SCENE}",
        "onb_2": f"anime style first castle at dawn, banner rising, hopeful atmosphere, {SCENE}",
        "ev_victory": f"anime victory scene, heroes under golden dawn light, triumphant, {SCENE}",
        "ev_defeat": f"anime defeat scene, lone hero kneeling in rain, moody blue tones, {SCENE}",
        "seas_banner": f"midnight season banner, full moon over dark fantasy castle, purple night sky, {SCENE}",
    }

def campaign():
    out = {}
    beats = [
        "dark forest ambush, first battle", "shadowy ninja duel on a bridge at night",
        "burning village, spirit flames", "hunt through a giant jungle", "ethereal academy at night",
        "desert storm caravan", "siege of a crystal tower", "curse spreading over a town",
        "dragon lair in volcanic caves", "alliance council under dawn sky", "final battle against the curse lord",
        "peace dawn over the united kingdoms",
    ]
    for i, b in enumerate(beats, 1):
        out[f"cmp{i:02d}"] = f"anime campaign illustration: {b}, dark fantasy, cinematic, {SCENE}"
    out["cmp2_banner"] = f"anime campaign chapter two banner, epic march of five factions, {SCENE}"
    return out

PROMPTS = []
def add(pid, prompt, size):
    PROMPTS.append({"id": pid, "prompt": prompt, "size": size})

# 1) Персонажи — самое заметное
for fid in FACTION:
    for g in ("m", "f"):
        add(f"port_{fid}_{g}", portrait(fid, g), [512, 680])
for fid in ("neutral", *FACTION):
    add(f"ren_{fid}", hero(fid), [640, 800])
for fid in FACTION:
    for i in range(3):
        add(f"gen_{fid}_{i+1}", general(fid, i), [512, 680])
# 2) Столицы и города
for fid in FACTION:
    add(f"cap_{fid}", f"{CAPITAL[fid]}, low-angle panorama, {SCENE}", [1024, 512])
    add(f"city_{fid}", city(fid), [768, 512])
# 3) Монстры
for mid, p in MONS.items():
    add(mid, f"{p}, {CRE}", [512, 512])
for did, p in {"dg_goblin": "goblin warrior with rusty blade, green skin, anime dungeon boss",
               "dg_orc": "orc chieftain with massive club, war paint, anime dungeon boss",
               "dg_wyvern": "wyvern beast, leathery wings, venom tail, anime dungeon boss",
               "dg_beacon": "mysterious beacon tower with cursed green flame on a cliff"}.items():
    add(did, f"{p}, {CRE}", [512, 512])
# 4) Экраны
for sid, p in screens().items():
    size = [1024, 576] if sid in ("cover_main", "map_world") else ([1024, 420] if sid == "seas_banner" else [768, 512])
    add(sid, p, size)
# 5) Питомцы
for pid, p in PETS.items():
    add(pid, f"adorable {p}, fantasy pet, full body, {CRE}", [384, 384])
# 6) Классы
for cid, p in CLASSES.items():
    add(cid, f"full body anime character, {p}, {CHAR}", [512, 512])
# 7) Кампания
for cid, p in campaign().items():
    add(cid, p, [1024, 342] if cid == "cmp2_banner" else [512, 320])
# 8) Гильдии, Gems, Ages, Fleet, Townhall, City-фичи, Expedition, Cards
GUILDS = {"gd_vanguard": "vanguard guild banner, crossed swords emblem, crimson",
          "gd_harvest": "harvest guild banner, wheat emblem, gold-green",
          "gd_arcane": "arcane guild banner, crystal eye emblem, azure",
          "gd_merchants": "merchants guild banner, coin scale emblem, amber",
          "gd_wardens": "wardens guild banner, tower shield emblem, violet"}
for gid, g in GUILDS.items():
    add(gid, f"{g}, anime guild crest illustration, {SCENE}", [512, 384])
GEMS = {"gem_ruby": "crimson ruby gem", "gem_sapphire": "azure sapphire gem", "gem_emerald": "emerald gem",
        "gem_amethyst": "purple amethyst gem", "gem_topaz": "golden topaz gem", "gem_diamond": "radiant diamond gem"}
for gid, g in GEMS.items():
    add(gid, f"{g}, glowing, dark fantasy item icon, anime style, centered, {CHAR}", [256, 256])
AGES = {"age_tribal": "tribal age, primitive settlements, bone totems, primitive anime fantasy",
        "age_feudal": "feudal age, castles and samurai-like warriors, anime fantasy",
        "age_magic": "magic age, floating towers, arcane energy, anime fantasy",
        "age_arcane": "arcane age, crystal technology, radiant aether civilization, anime fantasy"}
for aid, a in AGES.items():
    add(aid, f"{a}, wide panorama, {SCENE}", [768, 432])
FLEET = {"ship_sloop": "small fast sloop, anime fantasy ship", "ship_galleon": "grand galleon with rune sails",
         "ship_mystic": "mystic ship, floating crystal hull, azure glow", "cont_map": "naval campaign map, anime fantasy seas, islands and trade routes"}
for sid, s in FLEET.items():
    add(sid, f"{s}, {SCENE if sid == 'cont_map' else CRE}", [768, 512] if sid == "cont_map" else [512, 384])
TOWNHALLS = {"townhall_tribal": "tribal town hall, hide tents and totem", "townhall_feudal": "feudal town hall, wooden keep with banner",
             "townhall_magic": "magic town hall, floating rune roof", "townhall_arcane": "arcane town hall, crystal spire"}
for tid, t in TOWNHALLS.items():
    add(tid, f"{t} building, anime fantasy game building art, {SCENE}", [512, 384])
CITYF = {"city_wall": "fantasy city wall segment, anime game building", "city_tower": "watchtower, anime game building",
         "plot_grass": "grass building plot tile, anime game", "city_moat": "city moat with water, anime game",
         "city_gate": "city gate with portcullis, anime game building", "city_banner": "faction banner cloth, anime game item",
         "city_garden": "city garden, anime game building"}
for cid, c in CITYF.items():
    add(cid, f"{c}, {SCENE}", [384, 280])
EXP = {"exp_gate": "dark expedition gate, cursed archway", "exp_boss": "expedition boss, huge cursed guardian, anime monster",
       "exp_relief": "ancient relief wall, glowing runes"}
for eid, e in EXP.items():
    add(eid, f"{e}, {CRE if eid == 'exp_boss' else SCENE}", [512, 384])
CARDS = {"card_back": "tarot card back, dark fantasy crest, anime style, ornate", "card_pack": "sealed card pack, glowing runes, anime fantasy item"}
for cid, c in CARDS.items():
    add(cid, f"{c}, {CHAR}", [384, 540])
# 9) Баннеры фич (v7) — перегенерируем в едином стиле
FEAT = {"dr_lair": "dragon lair inside a volcanic cave, violet treasure glow", "wb_boss": "world boss colossus rising over a ruined city",
        "dip_hall": "diplomacy hall, round table with five faction crests", "spy_net": "spy network, shadow figures exchanging secrets on rooftops",
        "af_forge": "dwarven forge, molten metal sparks, rune anvil", "cd_defense": "castle defense, barricades and mage towers under siege",
        "tac_arena": "tactical arena, colosseum with magic barriers", "rp_raid": "raid party, heroes charging a dungeon gate",
        "nb_clan": "clan neighborhood, cozy fantasy houses with faction banners", "cmp2_banner": ""}
for fid_, f in FEAT.items():
    if not f:
        continue
    add(fid_, f"{f}, anime fantasy banner art, {SCENE}", [1024, 342])

out = ROOT / "design" / "art_prompts_v8.json"
out.write_text(json.dumps(PROMPTS, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"OK: {len(PROMPTS)} промптов -> {out}")