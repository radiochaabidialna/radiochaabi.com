#!/usr/bin/env python3
"""cards_thumbs.py — miniatures WebP pour les cartes du site.

Génère, pour chaque image des dossiers médias, 3 variantes WebP légères
(160 / 320 / 640 px de large) dans media/t/ :

  media/img_artistes/abdelhamid ababsa.webp  →  media/t/img_artistes/abdelhamid ababsa.webp-320.webp
  media/img_qacidates/<slug>.webp            →  media/t/img_qacidates/<slug>.webp-320.webp

Le nom de sortie garde le chemin et le nom d'origine : le JS retrouve la
miniature sans table de correspondance (voir assets/js/thumbs.js).

usage : python tools/cards_thumbs.py [--force]
"""
import sys
import pathlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "media" / "t"
FORCE = "--force" in sys.argv
WIDTHS = [160, 320, 640]
QUALITY = 72

# Toutes les images du site sont dans media/img_* (uploads, qacidates, thèmes).
SRC_DIRS = sorted(p for p in (ROOT / "media").iterdir() if p.is_dir() and p.name.startswith("img_"))
EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}


def job(entry):
    src, clean = entry
    made = skipped = 0
    try:
        src_mtime = src.stat().st_mtime
        im = None
        for w in WIDTHS:
            out = OUT / clean.parent / f"{clean.name}-{w}.webp"
            if not FORCE and out.is_file() and out.stat().st_mtime >= src_mtime:
                skipped += 1
                continue
            if im is None:
                im = Image.open(src)
                if im.mode == "P" and "transparency" in im.info:
                    im = im.convert("RGBA")
                elif im.mode in ("RGBA", "LA"):
                    im = im.convert("RGBA")
                else:
                    im = im.convert("RGB")
            out.parent.mkdir(parents=True, exist_ok=True)
            if w >= im.width:
                r = im
            else:
                h = max(1, round(im.height * w / im.width))
                r = im.resize((w, h), Image.LANCZOS)
            r.save(out, "WEBP", quality=QUALITY, method=4)
            made += 1
    except Exception as e:  # image illisible : on continue
        return (src, 0, 0, str(e))
    return (src, made, skipped, None)


def main():
    files = []
    for d in SRC_DIRS:
        if not d.is_dir():
            continue
        for p in sorted(d.iterdir()):
            if p.is_file() and p.suffix.lower() in EXTS:
                rel = p.relative_to(ROOT).as_posix()
                clean = rel.split("/", 1)[1] if rel.startswith(("music/", "media/")) else rel
                files.append((p, pathlib.Path(clean)))

    print(f"Sources : {len(files)} images | sortie : {OUT.relative_to(ROOT)}")
    made = skipped = errors = 0
    errs = []
    with ThreadPoolExecutor(max_workers=4) as ex:
        for src, m, s, err in ex.map(job, files):
            made += m
            skipped += s
            if err:
                errors += 1
                errs.append((src, err))
    print(f"Miniatures écrites : {made} | déjà à jour : {skipped} | erreurs : {errors}")
    for src, err in errs[:10]:
        print(f"  ERREUR {src.relative_to(ROOT)} : {err}")
    total = sum(f.stat().st_size for f in OUT.rglob("*.webp")) if OUT.is_dir() else 0
    print(f"Poids total de media/t : {total / 1024 / 1024:.1f} Mo")


if __name__ == "__main__":
    main()
