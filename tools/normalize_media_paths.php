<?php
/**
 * Retire le « / » de tête des chemins médias en base.
 *
 * Avant : « /music/img_artistes/x.jpg », « /media/img_qacidates/y.webp ».
 * Après  : « music/img_artistes/x.jpg »,  « media/img_qacidates/y.webp ».
 *
 * Les chemins restent distincts :
 *   - img_qacidates/…        = manuscrits (dossier racine du site)
 *   - media/img_qacidates/…  = images des qacidates
 *
 * Utilisation (ligne de commande uniquement) :
 *   php tools/normalize_media_paths.php --dry-run   (aucune écriture)
 *   php tools/normalize_media_paths.php             (écriture, transaction)
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Ce script s'exécute uniquement en ligne de commande.\n");
}

require __DIR__ . '/../config/bootstrap.php';

$dryRun = in_array('--dry-run', $argv, true);

$cols = ['image', 'thumbnail', 'audio'];

try {
    $pdo = chaabi_pdo();
} catch (Throwable $e) {
    fwrite(STDERR, 'Connexion base impossible : ' . $e->getMessage() . "\n");
    exit(1);
}

$db = chaabi_db_config()['name'];

/* Colonnes médias réellement présentes dans la base courante. */
$st = $pdo->prepare(
    "SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME IN ('image','thumbnail','audio')
     ORDER BY TABLE_NAME, COLUMN_NAME"
);
$st->execute();
$targets = [];
foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
    $targets[] = preg_replace('/[^A-Za-z0-9_]/', '', (string) $r['TABLE_NAME']) . '.' . $r['COLUMN_NAME'];
}

if (!$targets) {
    echo "Aucune colonne média trouvée dans {$db}.\n";
    exit(0);
}

$updates = [];
foreach ($targets as $t) {
    [$table, $col] = explode('.', $t, 2);
    $rows = $pdo->query("SELECT id, `{$col}` AS v FROM `{$table}` WHERE `{$col}` LIKE '/%'")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as $r) {
        $new = ltrim((string) $r['v'], '/');
        if ($new === '') continue;
        $updates[] = ['table' => $table, 'col' => $col, 'id' => (int) $r['id'], 'old' => (string) $r['v'], 'new' => $new];
    }
}

echo ($dryRun ? 'SIMULATION (aucune écriture)' : 'NORMALISATION') . "\n";
echo "Base : {$db}\n";
echo 'Colonnes analysées : ' . count($targets) . ' | chemins à corriger : ' . count($updates) . "\n";
foreach (array_slice($updates, 0, 10) as $u) {
    echo "  {$u['table']}.{$u['col']} #{$u['id']} : {$u['old']} → {$u['new']}\n";
}
if (count($updates) > 10) {
    echo '  … et ' . (count($updates) - 10) . " autre(s)\n";
}

if ($dryRun || !$updates) {
    exit(0);
}

$pdo->beginTransaction();
try {
    $done = 0;
    foreach ($updates as $u) {
        $sql = "UPDATE `{$u['table']}` SET `{$u['col']}` = ? WHERE id = ? AND `{$u['col']}` = ?";
        $q = $pdo->prepare($sql);
        $q->execute([$u['new'], $u['id'], $u['old']]);
        $done += $q->rowCount();
    }
    $pdo->commit();
    echo "Terminé : {$done} ligne(s) mise(s) à jour.\n";
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fwrite(STDERR, 'Échec, aucune écriture : ' . $e->getMessage() . "\n");
    exit(1);
}
