#!/usr/bin/env bash
# Controle des URL de la prod apres recopie complete.
# Usage : bash controles_urls.sh [base] [--full]
#   base   : defaut https://www.radiochaabi.com
#   --full : teste aussi TOUS les fichiers media/ et media/t/ (3083 requetes)
# Le script verifie le code HTTP (200) ET le type MIME attendu.

BASE="${1:-https://www.radiochaabi.com}"
BASE="${BASE%/}"
FULL=0
for a in "$@"; do [ "$a" = "--full" ] && FULL=1; done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OK=0; KO=0

mime_ok() { # $1 = content-type recu, $2 = extension
  local ct; ct=$(printf '%s' "$1" | tr 'A-Z' 'a-z' | cut -d';' -f1 | tr -d ' ')
  case "$2" in
    css)  [[ "$ct" == "text/css" ]] ;;
    js)   [[ "$ct" == "text/javascript" || "$ct" == "application/javascript" || "$ct" == "application/x-javascript" ]] ;;
    woff2) [[ "$ct" == "font/woff2" ]] ;;
    svg)  [[ "$ct" == "image/svg+xml" ]] ;;
    png)  [[ "$ct" == "image/png" ]] ;;
    ico)  [[ "$ct" == "image/x-icon" || "$ct" == "image/vnd.microsoft.icon" ]] ;;
    webp) [[ "$ct" == "image/webp" ]] ;;
    jpg|jpeg) [[ "$ct" == "image/jpeg" ]] ;;
    mp3)  [[ "$ct" == "audio/mpeg" ]] ;;
    json) [[ "$ct" == "application/json" || "$ct" == "application/manifest+json" ]] ;;
    txt)  [[ "$ct" == "text/plain" ]] ;;
    xml)  [[ "$ct" == "application/xml" || "$ct" == "text/xml" ]] ;;
    rss)  [[ "$ct" == "application/rss+xml" ]] ;;
    html) [[ "$ct" == "text/html" ]] ;;
  esac
}

check() { # $1 = chemin URL (deja encode), $2 = extension attendue
  local url="$BASE$1" res code ct
  res=$(curl -s -o /dev/null -L --max-time 20 -w "%{http_code}|%{content_type}" "$url")
  code="${res%%|*}"; ct="${res#*|}"
  if [ "$code" = "200" ] && mime_ok "$ct" "$2"; then
    OK=$((OK+1)); printf 'OK   %-3s %-40s %s\n' "$code" "$ct" "$1"
  else
    KO=$((KO+1)); printf 'ECHEC %-3s %-40s %s\n' "$code" "$ct" "$1"
  fi
}

echo "=== 1. Pages, flux et en-tetes (base $BASE)"
for u in / /onair.html /histoire.html /offline.html /poemes/ /manifest.json /robots.txt; do
  ext=txt; [ "$u" = "/manifest.json" ] && ext=json
  case "$u" in *.html|/) ext=html;; esac
  check "$u" "$ext"
done
check /sitemap.xml xml
check /poemes/sitemap.xml xml
check /feed.xml rss
check /sw.js js
check /poemes/robots.txt txt
echo "--- En-tetes de la page d'accueil (CSP sans blob:, Cloudflare actif) :"
curl -sI -L --max-time 20 "$BASE/" | grep -iE "^HTTP/|^content-type:|^content-security-policy:|^server:|^cf-cache-status:" | sed 's/\r$//' | cut -c1-160
if curl -sI -L --max-time 20 "$BASE/" | grep -i "content-security-policy:" | grep -q "blob:"; then
  echo "ECHEC : la CSP contient encore blob:"; KO=$((KO+1))
else
  echo "OK   : aucun blob: dans la CSP"
fi

echo "=== 2. CSS, JS, polices, FontAwesome (lus depuis le dossier local)"
while IFS= read -r f; do
  rel="${f#$ROOT/}"; ext="${f##*.}"
  enc=$(printf '%s' "/$rel" | sed 's/ /%20/g')
  check "$enc" "$ext"
done < <(find "$ROOT/assets/css" "$ROOT/assets/js" "$ROOT/assets/fontawesome" -type f ! -name 'config-ori.js' | sort)
while IFS= read -r f; do
  rel="${f#$ROOT/}"
  enc=$(printf '%s' "/$rel" | sed 's/ /%20/g')
  check "$enc" woff2
done < <(find "$ROOT/assets/fonts" -type f -name '*.woff2' | sort)
for u in /assets/favicon.svg /assets/icon-180.png /assets/icon-192.png /assets/icon-512.png /favicon.svg /favicon.ico; do
  ext="${u##*.}"; check "$u" "$ext"
done
for u in /histoire.css /histoire.js /offline.css; do check "$u" "${u##*.}"; done

echo "=== 3. Assets du module poemes"
for u in /poemes/assets/app.css /poemes/assets/design-harmony.css \
         /poemes/assets/spa-qacidates-poetic.css /poemes/assets/spa-qacidates-pro.css \
         /poemes/assets/spa-qacidates.css; do check "$u" css; done
for u in /poemes/assets/app.js /poemes/assets/card-actions.js /poemes/assets/glossaire.js \
         /poemes/assets/lang-switch.js /poemes/assets/player-bridge.js; do check "$u" js; done
check /poemes/assets/favicon.svg svg
check /poemes/app.css css
check /poemes/app.js js

echo "=== 4. Images media/ (echantillons cles, espaces encodes en %20)"
for u in \
  /media/img_artistes/abdelhamid%20ababsa.webp \
  /media/img_artistes/Abderrahmane%20El-Kobbi.webp \
  /media/img_themes/amour-beaute.webp \
  /media/news_hero/artistes-1280.webp \
  /media/img_users/adam.webp \
  /media/img_qacidates/chouf-li-ayoubek-ya-rassi.webp; do check "$u" webp; done

echo "=== 5. Miniatures media/t/ (160 / 320 / 640)"
for u in \
  /media/t/img_artistes/abdelhamid%20ababsa.webp-160.webp \
  /media/t/img_artistes/abdelhamid%20ababsa.webp-320.webp \
  /media/t/img_artistes/abdelhamid%20ababsa.webp-640.webp \
  /media/t/img_themes/amour-beaute.webp-160.webp \
  /media/t/img_themes/amour-beaute.webp-320.webp \
  /media/t/img_themes/amour-beaute.webp-640.webp; do check "$u" webp; done

echo "=== 6. Fichiers music/ (inchanges, non recopies)"
check /music/images/podcast-cover.jpg jpg
check /music/img_hero/casbah_port_1920x640.jpg jpg
check "/music/audio_chaabi/abdelhamid%20ababsa-hizia.mp3" mp3

if [ "$FULL" = "1" ]; then
  echo "=== 7. TOUS les fichiers media/ et media/t/ (sans media/w)"
  while IFS= read -r f; do
    rel="${f#$ROOT/}"
    enc=$(printf '%s' "/$rel" | sed 's/ /%20/g')
    check "$enc" "${f##*.}"
  done < <(find "$ROOT/media" -type f ! -path "$ROOT/media/w/*" ! -name '.htaccess' | sort)
fi

echo "=============================================="
echo "RESULTAT : $OK OK, $KO ECHEC(S)"
[ "$KO" = "0" ]
