<?php
/**
 * Automatise la tenue de « infos-barre.json » (barre d'infos + page /infos).
 *
 * Ce que fait le script :
 *   1. nettoie les données : dates valides triées, champs texte gardés
 *      (fr, ar, en, image), entrée sans « fr » retirée ;
 *   2. range les médias : chaque champ « image » qui pointe vers un fichier
 *      hors de « media/img_infos/ » est converti en WebP (720 px max) et
 *      déposé dans « media/img_infos/ » ; le chemin est réécrit ;
 *   3. met « maj » à la date du jour seulement si le contenu a changé.
 *
 * Dépôt des nouvelles images : dossier « infos_medias/ » à la racine
 * (ou une URL http/https dans le champ « image »).
 *
 * Utilisation (ligne de commande uniquement) :
 *   php tools/infos_barre.php                 écrit si nécessaire
 *   php tools/infos_barre.php --check         simulation (code 1 si à jour non)
 *   php tools/infos_barre.php --sync-miroir   copie aussi vers deploy_prod_23-12-2026/
 *   php tools/infos_barre.php --help
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Ce script s'exécute uniquement en ligne de commande.\n");
}

const ROOT = __DIR__ . '/..';
const JSON_FILE = ROOT . '/infos-barre.json';
const MEDIA_REL = 'media/img_infos';
const MEDIA_DIR = ROOT . '/' . MEDIA_REL;
const DROP_DIR = ROOT . '/infos_medias';
const MIRROR_DIR = ROOT . '/deploy_prod_23-12-2026';
const CHAMPS = ['fr', 'ar', 'en', 'image'];

$args = array_slice($argv, 1);
if (in_array('--help', $args, true) || in_array('-h', $args, true)) {
    echo "Utilisation : php tools/infos_barre.php [--check] [--sync-miroir]\n";
    echo "  --check        simulation, aucune écriture (code 1 si des changements sont à faire)\n";
    echo "  --sync-miroir  copie le JSON et les médias vers deploy_prod_23-12-2026/\n";
    exit(0);
}
$dry = in_array('--check', $args, true);
$mirror = in_array('--sync-miroir', $args, true);

/* Contexte partagé : fichiers déplacés et avertissements. */
$ctx = ['moved' => [], 'warn' => []];

/* ── Lecture ───────────────────────────────────────────────────────── */
if (!is_file(JSON_FILE)) {
    fwrite(STDERR, "Fichier introuvable : infos-barre.json\n");
    exit(1);
}
$brut = file_get_contents(JSON_FILE);
$raw = json_decode((string) $brut, true);
if (!is_array($raw)) {
    fwrite(STDERR, "infos-barre.json illisible (JSON invalide).\n");
    exit(1);
}

$origParDate = is_array($raw['parDate'] ?? null) ? $raw['parDate'] : [];
$origToujours = is_array($raw['toujours'] ?? null) ? $raw['toujours'] : [];
$origMaj = is_string($raw['maj'] ?? null) ? $raw['maj'] : '';

/* ── Nettoyage ─────────────────────────────────────────────────────── */
function rc_clean_entry(array $e, array &$ctx, bool $dry): ?array
{
    $out = [];
    foreach (CHAMPS as $k) {
        if (!isset($e[$k]) || !is_string($e[$k])) {
            continue;
        }
        $v = trim($e[$k]);
        if ($v === '') {
            continue;
        }
        $out[$k] = $k === 'image' ? rc_place_media($v, $ctx, $dry) : $v;
    }
    return isset($out['fr']) ? $out : null;
}

function rc_slug(string $path): string
{
    $s = strtolower(pathinfo($path, PATHINFO_FILENAME));
    if (function_exists('iconv')) {
        $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
        if ($t !== false) {
            $s = $t;
        }
    }
    $s = trim((string) preg_replace('/[^a-z0-9]+/', '-', $s), '-');
    return $s !== '' ? $s : 'info';
}

function rc_basename(string $path): string
{
    return basename(str_replace('\\', '/', $path));
}

/** Range une image dans media/img_infos/ et rend le nouveau chemin. */
function rc_place_media(string $value, array &$ctx, bool $dry): string
{
    if (preg_match('#^(https?:|data:)#i', $value)) {
        return $value;
    }
    $rel = (string) preg_replace('#^(\./|/)+#', '', str_replace('\\', '/', $value));
    if (str_contains($rel, '..')) {
        return $value;
    }
    $name = rc_basename($rel);

    /* Déjà dans le bon dossier (et fichier présent) : on garde. */
    if (str_starts_with($rel, MEDIA_REL . '/') && is_file(ROOT . '/' . $rel)) {
        return MEDIA_REL . '/' . rc_basename($rel);
    }

    /* Recherche : chemin du site, puis dossier de dépôt, puis media/img_infos. */
    $src = '';
    $fromDrop = false;
    if (is_file(ROOT . '/' . $rel)) {
        $src = ROOT . '/' . $rel;
    } elseif (is_file(DROP_DIR . '/' . $name)) {
        $src = DROP_DIR . '/' . $name;
        $fromDrop = true;
    } elseif (is_file(MEDIA_DIR . '/' . $name)) {
        return MEDIA_REL . '/' . $name;
    }
    if ($src === '') {
        $ctx['warn'][] = "image introuvable : « {$value} » (chemin laissé tel quel)";
        return $value;
    }

    /* Conversion WebP ; repli sur une copie si l'image n'est pas lisible. */
    $slug = rc_slug($name);
    $destName = $slug . '.webp';
    $dest = MEDIA_DIR . '/' . $destName;
    $ok = rc_convert_webp($src, $dest, $dry);
    if (!$ok) {
        $destName = preg_replace('/[^A-Za-z0-9._-]+/', '-', $name) ?: 'info.webp';
        $dest = MEDIA_DIR . '/' . $destName;
        if (!$dry) {
            if (!is_dir(MEDIA_DIR) && !mkdir(MEDIA_DIR, 0775, true)) {
                $ctx['warn'][] = "dossier media/img_infos/ impossible à créer";
                return $value;
            }
            if (!@copy($src, $dest)) {
                $ctx['warn'][] = "copie impossible : {$value}";
                return $value;
            }
        }
        $ctx['warn'][] = "image non convertible en WebP, copiée telle quelle : {$value}";
    }

    if (!$dry && $fromDrop) {
        @unlink($src);
    }
    $from = $fromDrop ? 'infos_medias/' . $name : $rel;
    $ctx['moved'][] = "{$from} → " . MEDIA_REL . "/{$destName}";
    return MEDIA_REL . '/' . $destName;
}

/** Convertit une image en WebP (720 px max, qualité 82) vers $dest. */
function rc_convert_webp(string $src, string $dest, bool $dry): bool
{
    $bytes = @file_get_contents($src);
    if ($bytes === false || $bytes === '') {
        return false;
    }
    $im = @imagecreatefromstring($bytes);
    if (!$im) {
        return false;
    }
    $im = rc_exif_rotate($im, $src);
    $w = imagesx($im);
    $h = imagesy($im);
    $scale = min(1.0, 720 / $w, 720 / $h);
    $nw = max(1, (int) round($w * $scale));
    $nh = max(1, (int) round($h * $scale));
    $out = imagecreatetruecolor($nw, $nh);
    imagealphablending($out, false);
    imagesavealpha($out, true);
    $transparent = imagecolorallocatealpha($out, 0, 0, 0, 127);
    imagefilledrectangle($out, 0, 0, $nw, $nh, $transparent);
    imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
    imagedestroy($im);
    if ($dry) {
        imagedestroy($out);
        return true;
    }
    if (!is_dir(MEDIA_DIR) && !mkdir(MEDIA_DIR, 0775, true)) {
        imagedestroy($out);
        return false;
    }
    /* Écrit dans un fichier temporaire : on ne remplace que si les octets changent. */
    $tmp = $dest . '.tmp';
    $ok = @imagewebp($out, $tmp, 82);
    imagedestroy($out);
    if (!$ok || !is_file($tmp)) {
        @unlink($tmp);
        return false;
    }
    if (is_file($dest) && md5_file($tmp) === md5_file($dest)) {
        @unlink($tmp);
        return true;
    }
    return @rename($tmp, $dest);
}

/** Redresse une photo JPEG selon son EXIF (orientations 2 à 8). */
function rc_exif_rotate($im, string $src)
{
    $ext = strtolower(pathinfo($src, PATHINFO_EXTENSION));
    if (!in_array($ext, ['jpg', 'jpeg'], true) || !function_exists('exif_read_data')) {
        return $im;
    }
    $exif = @exif_read_data($src);
    $o = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;
    if ($o <= 1 || $o > 8) {
        return $im;
    }
    if (in_array($o, [2, 4, 5, 7], true)) {
        imageflip($im, $o === 2 || $o === 4 ? IMG_FLIP_HORIZONTAL : IMG_FLIP_VERTICAL);
    }
    $angle = [3 => 180, 6 => -90, 8 => 90][$o] ?? 0;
    if ($angle !== 0) {
        $rot = imagerotate($im, $angle, 0);
        if ($rot) {
            imagedestroy($im);
            return $rot;
        }
    }
    return $im;
}

$parDate = [];
foreach ($origParDate as $date => $liste) {
    $date = (string) $date;
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !is_array($liste)) {
        $ctx['warn'][] = "date ignorée : « {$date} »";
        continue;
    }
    [$y, $m, $d] = array_map('intval', explode('-', $date));
    if (!checkdate($m, $d, $y)) {
        $ctx['warn'][] = "date invalide ignorée : « {$date} »";
        continue;
    }
    $items = [];
    foreach ($liste as $e) {
        if (!is_array($e)) {
            continue;
        }
        $clean = rc_clean_entry($e, $ctx, $dry);
        if ($clean !== null) {
            $items[] = $clean;
        }
    }
    if ($items) {
        $parDate[$date] = $items;
    }
}
ksort($parDate, SORT_STRING);

$toujours = [];
foreach ($origToujours as $e) {
    if (!is_array($e)) {
        continue;
    }
    $clean = rc_clean_entry($e, $ctx, $dry);
    if ($clean !== null) {
        $toujours[] = $clean;
    }
}

/* ── Comparaison et écriture ──────────────────────────────────────── */
$contenu = ['parDate' => $parDate];
if ($toujours || array_key_exists('toujours', $raw)) {
    $contenu['toujours'] = $toujours;
}
$origContenu = ['parDate' => $origParDate];
if (array_key_exists('toujours', $raw)) {
    $origContenu['toujours'] = $origToujours;
}

$change = $contenu !== $origContenu;
$maj = $change || $origMaj === '' ? date('Y-m-d') : $origMaj;
$data = ['maj' => $maj] + $contenu;

$json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
/* Même indentation que le fichier actuel : 2 espaces (JSON_PRETTY_PRINT en met 4). */
$json = (string) preg_replace_callback(
    '/^( +)/m',
    static fn(array $m): string => str_repeat(' ', intdiv(strlen($m[1]), 2)),
    (string) $json
);
$json .= "\n";

/* Dossier de dépôt avec sa notice, créé au premier lancement réel. */
if (!$dry && !is_dir(DROP_DIR)) {
    @mkdir(DROP_DIR, 0775, true);
    @file_put_contents(
        DROP_DIR . '/LISEZ-MOI.txt',
        "Dossier de dépôt des images d'infos Radio Chaabi.\n\n"
        . "1. Déposez ici la photo (jpg, png ou webp).\n"
        . "2. Dans infos-barre.json, mettez le nom du fichier dans le champ « image »\n"
        . "   de l'info concernée (exemple : \"image\": \"ma-photo.jpg\").\n"
        . "3. Lancez : php tools/infos_barre.php\n\n"
        . "Le script convertit la photo en WebP (720 px max) dans media/img_infos/,\n"
        . "réécrit le chemin dans infos-barre.json et retire la photo de ce dossier.\n"
    );
}

$nbDates = count($parDate);
$nbInfos = 0;
foreach ($parDate as $l) {
    $nbInfos += count($l);
}
$nbInfos += count($toujours);

echo "Dates : {$nbDates} · infos : {$nbInfos}\n";
foreach ($ctx['moved'] as $l) {
    echo "  • {$l}\n";
}
foreach ($ctx['warn'] as $w) {
    echo "  ⚠ {$w}\n";
}

if ($dry) {
    if ($change) {
        echo "Changements à faire : infos-barre.json serait réécrit (maj {$maj}).\n";
        exit(1);
    }
    echo "aucun changement\n";
    exit(0);
}

if ($change) {
    if (@file_put_contents(JSON_FILE, $json) === false) {
        fwrite(STDERR, "Écriture impossible : infos-barre.json\n");
        exit(1);
    }
    echo "infos-barre.json mis à jour (maj {$maj}).\n";
} else {
    echo "aucun changement\n";
}

/* ── Copie vers le miroir de déploiement ──────────────────────────── */
if ($mirror && is_dir(MIRROR_DIR)) {
    $copies = 0;
    $mjson = MIRROR_DIR . '/infos-barre.json';
    if (!is_file($mjson) || md5_file($mjson) !== md5_file(JSON_FILE)) {
        if (@copy(JSON_FILE, $mjson)) {
            $copies++;
        }
    }
    /* Tous les médias référencés par le JSON, pas seulement ceux de ce passage. */
    $imgs = [];
    array_walk_recursive($contenu, static function ($v, $k) use (&$imgs): void {
        if ($k === 'image' && is_string($v) && str_starts_with($v, MEDIA_REL . '/')) {
            $imgs[basename($v)] = true;
        }
    });
    $mdir = MIRROR_DIR . '/' . MEDIA_REL;
    foreach (array_keys($imgs) as $f) {
        $src = MEDIA_DIR . '/' . $f;
        if (!is_file($src)) {
            continue;
        }
        if (is_file($mdir . '/' . $f) && md5_file($mdir . '/' . $f) === md5_file($src)) {
            continue;
        }
        if (!is_dir($mdir) && !mkdir($mdir, 0775, true)) {
            echo "  ⚠ miroir : dossier {$mdir} impossible à créer\n";
            break;
        }
        if (@copy($src, $mdir . '/' . $f)) {
            $copies++;
        }
    }
    echo "miroir : {$copies} fichier(s) copié(s).\n";
}
exit(0);
