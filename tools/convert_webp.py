#!/usr/bin/env python3
# convert_webp.py — convertit les grosses images de l'accueil en WebP redimensionnées.
# usage : python tools/convert_webp.py <racine_du_site>
import sys
import pathlib
from PIL import Image

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent)
FILES = [
    "music/img_emissions/emissions-3-1.png",
    "music/img_emissions/emissions.png",
    "music/img_chaabi/hassen_elkaoune.png",
]
WIDTHS = [320, 480, 640]
QUALITY = 78

total_before = 0
total_after = 0
for rel in FILES:
    src = ROOT / rel
    im = Image.open(src).convert("RGB")
    total_before += src.stat().st_size
    for w in WIDTHS:
        if w > im.width:
            continue
        h = round(im.height * w / im.width)
        out = src.with_name(f"{src.stem}-{w}.webp")
        im.resize((w, h), Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
        total_after += out.stat().st_size
        print(f"{out.relative_to(ROOT)}   {out.stat().st_size/1024:.0f} Ko")

print(f"\nAvant : {total_before/1024:.0f} Ko | Toutes variantes WebP : {total_after/1024:.0f} Ko")
