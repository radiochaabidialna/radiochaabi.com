#!/usr/bin/env python3
"""Ajoute une image par qacidate sans photo dans media/img_qacidates/.

Source : le dump SQL de la base (webchaab_chaabi_music_trilingue_s.sql).
Aucune écriture en base : le script lit les INSERT de la table `qacidates`,
retient les qacidates publiées dont le champ `image` est vide, puis copie
le visuel de leur thème (media/img_themes/<theme>.webp) vers
media/img_qacidates/<slug>.webp.

Le site sert ensuite /media/img_qacidates/<slug>.webp en priorité (avant
le visuel générique du thème). Pour remplacer une image par une création
sur mesure, il suffit d'écraser le fichier du même nom.

Usage :
    python tools/qacidates_media_images.py
    python tools/qacidates_media_images.py --dry-run
    python tools/qacidates_media_images.py --force
"""
from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DUMP = ROOT / "webchaab_chaabi_music_trilingue_s.sql"
SRC_DIR = ROOT / "media" / "img_themes"
OUT_DIR = ROOT / "media" / "img_qacidates"

# Doit rester aligné avec poemes/_core.php (qac_theme_slug).
THEME_VISUALS = [
    "amour-beaute", "spirituel-louange", "amour-souffrance", "sagesse-morale",
    "separation-nostalgie", "soufisme-ziyara", "ruse-amour", "patriotisme",
    "voyages-mer", "eveil-repentir", "classique-arabo-andalou", "bacchique-convivialite",
]
DEFAULT_VISUAL = "qacida"

_TRANSLIT = {
    "à": "a", "á": "a", "â": "a", "ä": "a", "ã": "a", "å": "a", "æ": "ae",
    "À": "a", "Á": "a", "Â": "a", "Ä": "a", "Ã": "a", "Å": "a", "Æ": "ae",
    "ç": "c", "Ç": "c",
    "è": "e", "é": "e", "ê": "e", "ë": "e", "È": "e", "É": "e", "Ê": "e", "Ë": "e",
    "ì": "i", "í": "i", "î": "i", "ï": "i", "Ì": "i", "Í": "i", "Î": "i", "Ï": "i",
    "ñ": "n", "Ñ": "n",
    "ò": "o", "ó": "o", "ô": "o", "ö": "o", "õ": "o", "ø": "o",
    "Ò": "o", "Ó": "o", "Ô": "o", "Ö": "o", "Õ": "o", "Ø": "o",
    "ù": "u", "ú": "u", "û": "u", "ü": "u", "Ù": "u", "Ú": "u", "Û": "u", "Ü": "u",
    "ý": "y", "ÿ": "y", "Ý": "y",
    "œ": "oe", "Œ": "oe", "&": " ",
}


def theme_slug(theme: str | None) -> str:
    s = (theme or "").translate(str.maketrans(_TRANSLIT)).lower()
    out = []
    dash = False
    for ch in s:
        if ch.isascii() and ch.isalnum():
            out.append(ch)
            dash = False
        elif not dash and out:
            out.append("-")
            dash = True
    slug = "".join(out).strip("-")
    return slug if slug in THEME_VISUALS else DEFAULT_VISUAL


def file_slug(slug: str) -> str:
    """Même nettoyage que qacidate_media_image() côté PHP."""
    safe = "".join(c if (c.isascii() and (c.isalnum() or c in "._-")) else "-" for c in slug.strip())
    return safe


def split_statements(sql: str):
    """Découpe le dump en instructions SQL (gère chaînes, commentaires)."""
    buf = []
    i, n = 0, len(sql)
    in_str = False
    while i < n:
        ch = sql[i]
        if in_str:
            buf.append(ch)
            if ch == "\\" and i + 1 < n:
                buf.append(sql[i + 1])
                i += 2
                continue
            if ch == "'":
                if i + 1 < n and sql[i + 1] == "'":
                    buf.append("'")
                    i += 2
                    continue
                in_str = False
            i += 1
            continue
        if ch == "'":
            in_str = True
            buf.append(ch)
            i += 1
            continue
        if ch == "-" and sql.startswith("--", i):
            nl = sql.find("\n", i)
            i = n if nl == -1 else nl + 1
            continue
        if ch == ";":
            yield "".join(buf)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    if "".join(buf).strip():
        yield "".join(buf)


def parse_values(text: str):
    """Lit les tuples VALUES (a, 'b', NULL, ...) et renvoie des listes de valeurs."""
    rows = []
    i, n = 0, len(text)
    while i < n:
        if text[i] != "(":
            i += 1
            continue
        i += 1
        row = []
        while i < n:
            while i < n and text[i] in " \t\r\n":
                i += 1
            if i < n and text[i] == "'":
                i += 1
                chars = []
                while i < n:
                    ch = text[i]
                    if ch == "\\" and i + 1 < n:
                        nxt = text[i + 1]
                        chars.append({"n": "\n", "r": "\r", "t": "\t", "0": "\0"}.get(nxt, nxt))
                        i += 2
                        continue
                    if ch == "'":
                        if i + 1 < n and text[i + 1] == "'":
                            chars.append("'")
                            i += 2
                            continue
                        i += 1
                        break
                    chars.append(ch)
                    i += 1
                row.append("".join(chars))
            else:
                start = i
                while i < n and text[i] not in ",)":
                    i += 1
                raw = text[start:i].strip()
                row.append(None if raw.upper() == "NULL" else raw)
            while i < n and text[i] in " \t\r\n":
                i += 1
            if i < n and text[i] == ",":
                i += 1
                continue
            if i < n and text[i] == ")":
                i += 1
                break
        rows.append(row)
    return rows


def extract_qacidates(dump_path: Path):
    sql = dump_path.read_text(encoding="utf-8", errors="replace")
    rows = []
    for stmt in split_statements(sql):
        head = stmt.lstrip()
        if not head.upper().startswith("INSERT INTO `QACIDATES`"):
            continue
        pos_vals = head.upper().find(" VALUES")
        if pos_vals == -1:
            continue
        cols_part = head[:pos_vals]
        lpar, rpar = cols_part.find("("), cols_part.rfind(")")
        cols = [c.strip().strip("`") for c in cols_part[lpar + 1:rpar].split(",")]
        values = parse_values(head[pos_vals + len(" VALUES"):])
        for vals in values:
            if len(vals) != len(cols):
                continue
            rows.append(dict(zip(cols, vals)))
    return rows


def main() -> int:
    ap = argparse.ArgumentParser(description="Images des qacidates sans photo dans media/img_qacidates/")
    ap.add_argument("--dump", default=str(DEFAULT_DUMP), help="chemin du dump SQL")
    ap.add_argument("--src-dir", default=str(SRC_DIR), help="dossier des visuels de thème")
    ap.add_argument("--out-dir", default=str(OUT_DIR), help="dossier de sortie")
    ap.add_argument("--force", action="store_true", help="écrase les images déjà présentes")
    ap.add_argument("--dry-run", action="store_true", help="affiche sans écrire")
    args = ap.parse_args()

    dump_path = Path(args.dump)
    src_dir = Path(args.src_dir)
    out_dir = Path(args.out_dir)

    if not dump_path.is_file():
        print(f"Dump introuvable : {dump_path}", file=sys.stderr)
        return 1
    if not src_dir.is_dir():
        print(f"Dossier de visuels introuvable : {src_dir}", file=sys.stderr)
        return 1

    rows = extract_qacidates(dump_path)
    published = [
        r for r in rows
        if str(r.get("status") or "").lower() == "published"
        and str(r.get("is_deleted") or "0") in ("0", "", "None")
    ]
    todo = [r for r in published if not str(r.get("image") or "").strip() and str(r.get("slug") or "").strip()]

    print(f"Dump : {dump_path.name}")
    print(f"Qacidates lues : {len(rows)} | publiées : {len(published)} | sans image : {len(todo)}")

    created = skipped = 0
    missing_src = []
    by_theme: dict[str, int] = {}

    if not args.dry_run:
        out_dir.mkdir(parents=True, exist_ok=True)

    for r in todo:
        slug = file_slug(str(r["slug"]))
        if not slug or slug in (".", ".."):
            continue
        tslug = theme_slug(r.get("theme"))
        src = src_dir / f"{tslug}.webp"
        dst = out_dir / f"{slug}.webp"
        if not src.is_file():
            missing_src.append(f"{tslug} (pour {slug})")
            continue
        if dst.exists() and not args.force:
            skipped += 1
            by_theme[tslug] = by_theme.get(tslug, 0) + 1
            continue
        if not args.dry_run:
            shutil.copyfile(src, dst)
        created += 1
        by_theme[tslug] = by_theme.get(tslug, 0) + 1

    print(f"{'À créer' if args.dry_run else 'Créées'} : {created} | déjà présentes (ignorées) : {skipped}")
    for t, c in sorted(by_theme.items(), key=lambda kv: (-kv[1], kv[0])):
        print(f"  {t:<26} {c}")
    if missing_src:
        print("Visuels de thème manquants : " + ", ".join(missing_src), file=sys.stderr)
    print(f"Dossier : {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
