<?php
declare(strict_types=1);
/**
 * tools/build_css_bundle.php — Construit assets/css/site.css.
 *
 * Regroupe les feuilles CSS bloquantes du premier rendu (index.html et
 * onair.html) en un seul fichier, dans l'ordre de cascade exact.
 * fonts-ar.css n'est PAS inclus : i18n.js le charge à la demande, seulement
 * quand la langue active est l'arabe.
 * theme-maquettes.css n'est PAS inclus non plus : theme-boot.js (et app.js au
 * changement de thème) le charge seulement pour Casbah et Alger la Blanche.
 *
 * Ordre à conserver. Les chemins url('../fonts/…') restent valides car
 * site.css vit dans assets/css/.
 *
 * Usage : php tools/build_css_bundle.php
 */
$root = dirname(__DIR__);
$files = [
    'assets/css/tokens.css',
    'assets/css/base.css',
    'assets/css/layout.css',
    'assets/css/components.css',
    'assets/css/player-skin.css',
    'assets/css/theme-vertige.css',
];

$out = "/* Radio Chaabi — bundle CSS du premier rendu.\n"
     . "   Fichier GÉNÉRÉ par tools/build_css_bundle.php : ne pas éditer à la main.\n"
     . "   Ordre : " . implode(' → ', array_map('basename', $files)) . "\n"
     . "   fonts-ar.css est chargé séparément par i18n.js (arabe uniquement). */\n";

foreach ($files as $rel) {
    $path = $root . '/' . $rel;
    $src = file_get_contents($path);
    if ($src === false) {
        fwrite(STDERR, "Lecture impossible : $rel\n");
        exit(1);
    }
    $out .= "\n/* ===== $rel ===== */\n" . rtrim($src) . "\n";
}

$dest = $root . '/assets/css/site.css';
if (file_put_contents($dest, $out) === false) {
    fwrite(STDERR, "Écriture impossible : assets/css/site.css\n");
    exit(1);
}
echo 'assets/css/site.css : ' . filesize($dest) . " octets\n";
