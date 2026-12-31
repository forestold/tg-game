#!/usr/bin/env python3
"""build_v9_prompts.py — генерит design/art_prompts_v9.json (батч v9, 78 артов):
  - 23 × wild_*   (512×512)  — бестиарий: дикая нежить/зверь (сейчас эмодзи)
  - 1  × dg_void  (512×512)  — последний данж
  - 43 × unit_*   (512×512)  — карточки юнитов + модалка найма
  - 6  × sc_*     (1024×342) — баннеры экранов фич (рыбалка/алхимия/...)
  - 5  × ban_*    (1024×342) — баннеры служебных экранов (исследования/зал/...)
Стили — как в v8 (pollinations, anime)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "design" / "art_prompts_v9.json"

# ── стили v8 ──────────────────────────────────────────────────────────────
ST_UNIT = ("masterpiece anime illustration, cel shading, dark fantasy, "
           "dramatic rim lighting, highly detailed face, original character "
           "design, clean composition, no text, no watermark")
ST_MON = ("anime monster design, cel shading, dark fantasy creature, "
          "dramatic lighting, detailed scales and fur, original design, "
          "no text, no watermark")
ST_SCENE = ("masterpiece anime illustration, cel shading, wide panoramic "
            "composition, rich atmospheric lighting, highly detailed, "
            "no text, no watermark")

# ── юниты: тема фракции + класс + флейвор ────────────────────────────────
FACTION_THEME = {
    "kageri":  "shadow ninja clan warrior, dark shinobi garb with flowing scarf, purple chakra aura, seal-tag motifs",
    "eizen":   "spirit sword clan warrior, white-and-blue soulfire robes, spectral blade motifs, pale spirit flames",
    "arkvel":  "forest hunter guild ranger, green-and-gold leather armor, bow, nature aura motifs",
    "noktari": "aether scholar mage, blue-violet starlit robes, floating crystals, constellation motifs",
    "hikaris": "dawn monk order fighter, orange-gold monk robes, sun disc motifs, radiant breathing aura",
}

UNITS = [
    # kageri — теневые клановцы
    ("kageri_u1",  "young shadow ninja fighter with scarf and kunai blades"),
    ("kageri_u2",  "masked shadow scout crouching with smoke bombs"),
    ("kageri_u3",  "ninja throwing glowing fuinjutsu seal tags like shuriken"),
    ("kageri_u4",  "chakra elemental fighter with swirling element around fists"),
    ("kageri_u5",  "night assassin with twin blades and tattered hood"),
    ("kageri_u6",  "beast summoner with ninja hound companion"),
    ("kageri_u7",  "barrier master with glowing seal barrier circle"),
    ("kageri_u8",  "shadow commander jonin with tattered cloak and kalashnikov-like stance"),
    # eizen — духи-мечники
    ("eizen_u1",   "spirit infantryman with soul blade and white haori"),
    ("eizen_u2",   "guardian spirit swordsman in heavy white robes"),
    ("eizen_u3",   "soul archer drawing a spectral light bow"),
    ("eizen_u4",   "spirit duelist with elegant slender blade"),
    ("eizen_u5",   "released warrior with bursting bankai-like soul aura"),
    ("eizen_u6",   "ghost rider mounted on spectral horse"),
    ("eizen_u7",   "seal keeper with floating soul scrolls"),
    ("eizen_u8",   "giant spirit blade avatar warrior with glowing eyes"),
    # arkvel — лесные охотники
    ("arkvel_u1",  "hunter apprentice with short bow and leather gear"),
    ("arkvel_u2",  "tracker scout reading aura traces in the forest"),
    ("arkvel_u3",  "guild archer in green-gold with longbow"),
    ("arkvel_u4",  "aura master with swirling green aura energy"),
    ("arkvel_u5",  "beast trapper with rope traps and captured beast"),
    ("arkvel_u6",  "veteran hunter with scar and trophy gear"),
    ("arkvel_u7",  "beast tamer with tamed wolf companion"),
    ("arkvel_u8",  "great hunter with legendary beast trophy cloak"),
    # noktari — искатели эфира
    ("noktari_u1", "aether apprentice with small crystal light in hands"),
    ("noktari_u2", "barrier weaver with crystal lattice shield"),
    ("noktari_u3", "crystal guardian with crystal tower shield"),
    ("noktari_u4", "rift seeker with glowing portal fragments"),
    ("noktari_u5", "stargazer with floating star map"),
    ("noktari_u6", "gate keeper with giant crystal gate behind"),
    ("noktari_u7", "aether magister with orbiting floating crystals"),
    ("noktari_u8", "Archont of Nuara with crown of stars"),
    # hikaris — монахи рассвета
    ("hikaris_u1", "battle monk with sun-orange robes and staff"),
    ("hikaris_u2", "martial master in perfect fighting stance"),
    ("hikaris_u3", "dawn bladesman with sunrise-glowing sword"),
    ("hikaris_u4", "dawn archer with arrows of light"),
    ("hikaris_u5", "breath keeper monk with radiant sun halo"),
    ("hikaris_u6", "daybreak cavalry monk riding a mount"),
    ("hikaris_u7", "master of eternal motion with afterimage trails"),
    ("hikaris_u8", "Grandmaster Akira with blazing sun aura"),
    # нейтральные
    ("militia",    "village militia fighter with pitchfork and simple armor"),
    ("scout",      "scout with light cloak and map, binoculars"),
    ("transport",  "supply wagon team with mule and crates, quartermaster"),
]

# ── дикие монстры бестиария ──────────────────────────────────────────────
WILD = [
    ("goblin_scav",  "goblin scavenger with rusty dagger, tattered loincloth, sewer goblin"),
    ("plague_rat",   "giant plague rat with matted fur, glowing red eyes, disease sores"),
    ("kodama",       "kodama tree spirit with glowing white face, mossy body, forest guardian"),
    ("kappa",        "kappa water imp with turtle shell, beak, water pot on head"),
    ("tanuki",       "tanuki trickster shapeshifter with leaf on head, round belly, mischievous grin"),
    ("bone_archer",  "skeleton archer with bone bow, tattered remnants, undead archer"),
    ("mantis",       "giant mantis warrior with scythe arms, insect carapace"),
    ("raiju",        "thunder beast with lightning-fur, crackling electric mane"),
    ("yuki_onna",    "yuki-onna snow woman with white kimono, ice breath, frozen hair"),
    ("cyclops",      "one-eyed cyclops blacksmith with massive hammer, forge flames"),
    ("orc_war",      "orc warlord with heavy armor, war trophies, green skin"),
    ("minotaur",     "minotaur with battle axe, labyrinth horns, muscular build"),
    ("medusa",       "medusa with snake hair, misty veil, petrifying gaze"),
    ("salamander",   "magma salamander with lava skin, molten cracks, fire creature"),
    ("bone_dragon_w","bone dragon with skeletal wings, purple soulfire, undead wyrm"),
    ("tengu",        "tengu warrior with long nose, feather fan, mountain hermit"),
    ("hydra",        "hydra with multiple serpent heads, regenerating necks, swamp horror"),
    ("kraken_spawn", "kraken spawn with runed tentacles, deep-sea horror"),
    ("lich",         "lich archmage with phylactery, necrotic robes, undead sorcerer"),
    ("abyss_demon",  "abyss demon with horns, shadow wings, void flames"),
    ("blood_vampire","blood moon vampire with crimson noble coat, fangs, moonlight"),
    ("phoenix",      "crimson phoenix with rebirth flames, fiery plumage, immortal bird"),
    ("fallen_angel", "fallen angel with broken black wings, flame sword, exile from heaven"),
]

# ── сцены экранов фич (1024×342) ─────────────────────────────────────────
SCENES = [
    ("sc_fishing",  "tranquil mirror lake at dawn, lone fisherman on wooden pier, misty mountains, perfect reflection"),
    ("sc_alchemy",  "alchemy laboratory interior with five glowing auras, potion shelves, crystals, bubbling cauldron, warm candlelight"),
    ("sc_market",   "bustling fantasy market square at dawn, stalls with colorful awnings, banners, merchants, travelers"),
    ("sc_mounts",   "fantasy stable with celestial mounts, winged horses and wolves, glowing runes, golden light"),
    ("sc_duels",    "dueling arena of five blades, sandy colosseum, faction banners, sunset sky"),
    ("sc_council",  "war council tent interior, strategy map on table, generals around, candlelight, war scrolls"),
]

# ── баннеры служебных экранов (1024×342) ─────────────────────────────────
BANNERS = [
    ("ban_research", "arcane research laboratory, floating crystals, spellbooks, magical apparatus, purple light"),
    ("ban_hall",     "hall of legendary relics, glowing artifacts on pedestals, golden light, grand columns"),
    ("ban_quests",   "quest board with scrolls and notices, adventurer tavern interior, morning light"),
    ("ban_events",   "fantasy festival celebration, lanterns, fireworks, festive banners, crowd"),
    ("ban_raids",    "war army marching to battle, raid banners, dust, determined soldiers"),
]


def main():
    entries = []
    for uid, desc in UNITS:
        fid = uid.split("_")[0] if not uid.islower() or "_" in uid else None
        theme = FACTION_THEME.get(uid.split("_u")[0] if "_u" in uid else "", "")
        prompt = f"{theme}, {desc}, {ST_UNIT}" if theme else f"{desc}, {ST_UNIT}"
        entries.append({"id": f"unit_{uid}", "prompt": prompt, "size": [512, 512]})
    for mid, desc in WILD:
        entries.append({"id": f"wild_{mid}", "prompt": f"{desc}, {ST_MON}", "size": [512, 512]})
    entries.append({"id": "dg_void", "prompt": f"void king's throne room, dark cosmic throne, purple void energy, floating crystals, {ST_MON}", "size": [512, 512]})
    for sid, desc in SCENES:
        entries.append({"id": sid, "prompt": f"{desc}, {ST_SCENE}", "size": [1024, 342]})
    for bid, desc in BANNERS:
        entries.append({"id": bid, "prompt": f"{desc}, {ST_SCENE}", "size": [1024, 342]})

    OUT.write_text(json.dumps(entries, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"OK: {len(entries)} промптов -> {OUT.relative_to(ROOT)}")
    # sanity: id уникальны, префиксы совпадают с category()
    ids = [e["id"] for e in entries]
    assert len(ids) == len(set(ids)), "дубли id!"
    print("префиксы:", sorted({i.split('_')[0] for i in ids}))


if __name__ == "__main__":
    main()