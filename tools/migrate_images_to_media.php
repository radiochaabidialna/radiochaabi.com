<?php
/**
 * Migre les images uploadées de music/img_* vers media/img_* en WebP,
 * puis met à jour les chemins correspondants en base.
 *
 *   music/img_artistes/photo.png  →  media/img_artistes/photo.webp
 *
 * Les audios et les images statiques (logos, héros, thèmes) ne bougent pas.
 * Les fichiers d'origine dans music/ sont conservés (aucune suppression).
 *
 * Usage (ligne de commande uniquement) :
 *   php tools/migrate_images_to_media.php --dry-run   (aucune écriture)
 *   php tools/migrate_images_to_media.php             (conversion + base)
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Ce script s'exécute uniquement en ligne de commande.\n");
}

require __DIR__ . '/../config/bootstrap.php';

$dryRun = in_array('--dry-run', $argv, true);
$root = dirname(__DIR__);
$maxWidth = 1600;
$quality = 82;

try {
    $pdo = chaabi_pdo();
} catch (Throwable $e) {
    fwrite(STDERR, 'Connexion base impossible : ' . $e->getMessage() . "\n");
    exit(1);
}

/* ── 1) Trouver toutes les colonnes image qui contiennent music/img_% ── */
$st = $pdo->prepare(
    "SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND COLUMN_NAME IN ('image','thumbnail','invite_externe_image')
     ORDER BY TABLE_NAME, COLUMN_NAME"
);
$st->execute();
$targets = [];
foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
    $t = preg_replace('/[^A-Za-z0-9_]/', '', (string) $r['TABLE_NAME']);
    $targets[] = [$t, (string) $r['COLUMN_NAME']];
}

$oldPaths = [];
foreach ($targets as [$table, $col]) {
    $q = $pdo->query("SELECT DISTINCT `$col` v FROM `$table`
        WHERE `$col` LIKE 'music/img\\_%' OR `$col` LIKE '%/img\\_%' OR `$col` LIKE 'img\\_%'");
    foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $v) {
        $oldPaths[(string) $v] = true;
    }
}
$oldPaths = array_keys($oldPaths);
sort($oldPaths);

if (!$oldPaths) {
    echo "Aucun chemin music/img_* en base. Rien à faire.\n";
    exit(0);
}

/* ── 2) Convertir chaque image vers media/<dossier>/<nom>.webp ── */
function load_image(string $file)
{
    $info = @getimagesize($file);
    if (!$info) return null;
    $im = match ($info[2] ?? 0) {
        IMAGETYPE_JPEG => @imagecreatefromjpeg($file),
        IMAGETYPE_PNG  => @imagecreatefrompng($file),
        IMAGETYPE_GIF  => @imagecreatefromgif($file),
        IMAGETYPE_WEBP => @imagecreatefromwebp($file),
        default        => null,
    };
    return $im ?: null;
}

function to_truecolor($im, int $type)
{
    if ($type === IMAGETYPE_JPEG) return $im;
    $w = imagesx($im);
    $h = imagesy($im);
    $out = imagecreatetruecolor($w, $h);
    imagealphablending($out, false);
    imagesavealpha($out, true);
    imagefilledrectangle($out, 0, 0, $w, $h, imagecolorallocatealpha($out, 0, 0, 0, 127));
    imagecopy($out, $im, 0, 0, 0, 0, $w, $h);
    imagedestroy($im);
    return $out;
}

$map = [];        // old => new
$usedTargets = []; // target => old
$converted = 0;
$reused = 0;
$missing = [];

foreach ($oldPaths as $old) {
    if (str_starts_with($old, 'media/')) continue;
    /* Accepte « music/img_… », « img_… » et les vieux chemins absolus
       « /…/media/img_… » : on garde le suffixe img_<dossier>/<fichier>. */
    if (!preg_match('#(?:^|/)(img_[A-Za-z0-9_\-]+/[^/]+)$#', str_replace('\\', '/', $old), $mm)) {
        $missing[] = $old . ' (dossier hors img_*)';
        continue;
    }
    $base = $mm[1];
    $dir = str_replace('\\', '/', dirname($base));
    $stem = (string) pathinfo($base, PATHINFO_FILENAME);
    $src = $root . '/music/' . $base;

    $name = $stem;
    $n = 1;
    while (isset($usedTargets["$dir/$name.webp"])) {
        $name = $stem . '-' . (++$n);
    }
    $rel = "media/$dir/$name.webp";
    $dest = $root . '/' . $rel;

    if (is_file($dest)) {
        $reused++;
    } elseif (!is_file($src)) {
        $missing[] = $old . ' (source absente)';
        continue;
    } else {
        if ($dryRun) {
            $converted++;
        } else {
            if (!is_dir(dirname($dest)) && !mkdir(dirname($dest), 0755, true) && !is_dir(dirname($dest))) {
                $missing[] = $old . ' (création dossier impossible)';
                continue;
            }
            $info = @getimagesize($src);
            $im = load_image($src);
            if (!$info || !$im) {
                $missing[] = $old . ' (image illisible)';
                continue;
            }
            $im = to_truecolor($im, (int) $info[2]);
            $w = imagesx($im);
            $h = imagesy($im);
            if ($w > $maxWidth) {
                $nh = (int) round($h * ($maxWidth / $w));
                $rs = imagecreatetruecolor($maxWidth, $nh);
                imagealphablending($rs, false);
                imagesavealpha($rs, true);
                imagefilledrectangle($rs, 0, 0, $maxWidth, $nh, imagecolorallocatealpha($rs, 0, 0, 0, 127));
                imagecopyresampled($rs, $im, 0, 0, 0, 0, $maxWidth, $nh, $w, $h);
                imagedestroy($im);
                $im = $rs;
            }
            $ok = imagewebp($im, $dest, $quality);
            imagedestroy($im);
            if (!$ok || !is_file($dest)) {
                $missing[] = $old . ' (conversion WebP échouée)';
                continue;
            }
            $converted++;
        }
    }

    $usedTargets["$dir/$name.webp"] = $old;
    $map[$old] = $rel;
}

echo 'Images distinctes : ' . count($oldPaths) . "\n";
echo "Converties : $converted | déjà présentes dans media : $reused";
if (!$dryRun) echo ' | ignorées : ' . count($missing);
echo "\n";
foreach (array_slice($missing, 0, 10) as $m) echo "  ! $m\n";

if ($dryRun) {
    foreach (array_slice($map, 0, 8, true) as $o => $n) echo "  $o → $n\n";
    echo "(simulation : aucune écriture)\n";
    exit(0);
}

/* ── 3) Mettre à jour la base (transaction) ── */
$updated = 0;
try {
    $pdo->beginTransaction();
    foreach ($targets as [$table, $col]) {
        $up = $pdo->prepare("UPDATE `$table` SET `$col` = ? WHERE `$col` = ?");
        foreach ($map as $old => $new) {
            $up->execute([$new, $old]);
            $updated += $up->rowCount();
        }
    }
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fwrite(STDERR, 'Échec mise à jour base : ' . $e->getMessage() . "\n");
    exit(1);
}

echo "Lignes mises à jour en base : $updated\n";
