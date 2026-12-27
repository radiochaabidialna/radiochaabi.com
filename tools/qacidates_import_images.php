<?php
/**
 * Importe en base l'image des qacidates créée par tools/qacidates_media_images.py.
 *
 * Le script place dans le champ `image` de la table `qacidates` le chemin
 * « media/img_qacidates/<slug>.webp » pour chaque qacidate publiée dont
 * le fichier existe sur le disque. Par défaut, il ne touche PAS aux
 * qacidates qui ont déjà une image en base.
 *
 * À exécuter sur le serveur qui porte la base ET le dossier
 * media/img_qacidates/ (copier d'abord les fichiers WebP sur ce serveur).
 *
 * Usage (ligne de commande) :
 *   php tools/qacidates_import_images.php --dry-run   # montre sans écrire
 *   php tools/qacidates_import_images.php             # écrit en base
 *   php tools/qacidates_import_images.php --force     # réécrit aussi les images existantes
 *
 * Le script est sans effet sur les qacidates qui ont déjà une image en base,
 * sauf avec --force. Tout est écrit dans une transaction : en cas d'erreur,
 * aucune ligne n'est modifiée.
 *
 * Options :
 *   --dry-run   affiche ce qui serait fait, sans modifier la base
 *   --force     remplace aussi une image déjà renseignée (si le fichier existe)
 *   --dir=...   dossier des images (défaut : media/img_qacidates)
 *   --all       inclut aussi les qacidates non publiées ou supprimées
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Ce script s'exécute uniquement en ligne de commande.\n");
}

require __DIR__ . '/../config/bootstrap.php';

$dryRun = in_array('--dry-run', $argv, true);
$force = in_array('--force', $argv, true);
$all = in_array('--all', $argv, true);
$baseDir = __DIR__ . '/..';
$imgRel = 'media/img_qacidates';
foreach ($argv as $arg) {
    if (str_starts_with($arg, '--dir=')) {
        $imgRel = trim(substr($arg, 6), "/\\");
    }
}
$imgDir = $baseDir . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $imgRel);

if (!is_dir($imgDir)) {
    fwrite(STDERR, "Dossier introuvable : {$imgDir}\n");
    exit(1);
}

/** Même nettoyage que qacidate_media_image() et qacMediaImage(). */
function qac_import_slug(?string $slug): ?string
{
    $s = trim((string) $slug);
    if ($s === '') {
        return null;
    }
    $s = (string) preg_replace('/[^A-Za-z0-9._-]/', '-', $s);
    return ($s === '' || $s === '.' || $s === '..') ? null : $s;
}

try {
    $pdo = chaabi_pdo();
} catch (Throwable $e) {
    fwrite(STDERR, "Connexion base impossible : " . $e->getMessage() . "\n");
    exit(1);
}

$sql = 'SELECT id, slug, status, is_deleted, image FROM qacidates ORDER BY id';
$rows = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);

$stats = ['lues' => count($rows), 'a_mettre' => 0, 'deja_ok' => 0, 'avec_image' => 0, 'sans_fichier' => 0];
$updates = [];
$sansFichier = [];

foreach ($rows as $row) {
    $isPublished = strtolower((string) ($row['status'] ?? '')) === 'published'
        && (string) ($row['is_deleted'] ?? '0') === '0';
    if (!$all && !$isPublished) {
        continue;
    }

    $slug = qac_import_slug($row['slug'] ?? null);
    if ($slug === null) {
        $stats['sans_fichier']++;
        continue;
    }

    $file = $imgDir . DIRECTORY_SEPARATOR . $slug . '.webp';
    if (!is_file($file)) {
        if (trim((string) ($row['image'] ?? '')) === '') {
            $stats['sans_fichier']++;
            $sansFichier[] = (string) $row['slug'];
        }
        continue;
    }

    $target = $imgRel . '/' . $slug . '.webp';
    $current = trim((string) ($row['image'] ?? ''));

    if ($current === $target) {
        $stats['deja_ok']++;
        continue;
    }
    if ($current !== '' && !$force) {
        $stats['avec_image']++;
        continue;
    }

    $updates[] = ['id' => (int) $row['id'], 'slug' => (string) $row['slug'], 'image' => $target, 'ancienne' => $current];
    $stats['a_mettre']++;
}

echo ($dryRun ? "SIMULATION (aucune écriture)" : "IMPORT") . "\n";
echo "Base : " . chaabi_db_config()['name'] . " | dossier : {$imgRel}\n";
echo "Qacidates lues : {$stats['lues']} | à mettre à jour : {$stats['a_mettre']} | déjà à jour : {$stats['deja_ok']}"
    . " | image existante conservée : {$stats['avec_image']} | sans fichier : {$stats['sans_fichier']}\n";

foreach ($updates as $u) {
    $old = $u['ancienne'] === '' ? '(vide)' : $u['ancienne'];
    echo "  #{$u['id']} {$u['slug']} : {$old} -> {$u['image']}\n";
}
if ($sansFichier) {
    echo "Sans fichier dans {$imgRel}/ (ignorées) : " . implode(', ', $sansFichier) . "\n";
}

if ($dryRun || !$updates) {
    echo $dryRun ? "Aucune modification effectuée.\n" : "Rien à faire.\n";
    exit(0);
}

$stmt = $pdo->prepare('UPDATE qacidates SET image = ? WHERE id = ?');
$done = 0;
try {
    $pdo->beginTransaction();
    foreach ($updates as $u) {
        $stmt->execute([$u['image'], $u['id']]);
        $done += $stmt->rowCount();
    }
    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "Échec de l'import, aucune ligne modifiée : " . $e->getMessage() . "\n");
    exit(1);
}

echo "Terminé : {$done} qacidate(s) mise(s) à jour.\n";
exit(0);
