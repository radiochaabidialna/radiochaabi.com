<?php
/**
 * Génère un script SQL de mise à jour des chemins d'images pour la prod.
 *
 * Compare une base « ancienne » (dump prod importé dans une base temporaire,
 * ex. chaabi_prod_old_tmp) et la base locale migrée (chaabi_pdo()), puis écrit
 * des UPDATE ciblés id par id :
 *
 *   UPDATE `artistes` SET `image` = 'media/img_artistes/x.webp'
 *     WHERE `id` = 12 AND `image` = '/music/img_artistes/x.jpg';
 *
 * Usage (ligne de commande uniquement) :
 *   php tools/export_media_paths_sql.php <base_ancienne> <fichier.sql>
 *   php tools/export_media_paths_sql.php chaabi_prod_old_tmp tools/prod_media_paths.sql
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Ligne de commande uniquement.\n");
}

require __DIR__ . '/../config/bootstrap.php';

$oldDb = $argv[1] ?? '';
$outFile = $argv[2] ?? '';
if ($oldDb === '' || $outFile === '') {
    fwrite(STDERR, "Usage : php tools/export_media_paths_sql.php <base_ancienne> <fichier.sql>\n");
    exit(1);
}
if (!preg_match('/^[A-Za-z0-9_]+$/', $oldDb)) {
    fwrite(STDERR, "Nom de base invalide.\n");
    exit(1);
}

$pdo = chaabi_pdo();
$old = new PDO(
    sprintf('mysql:host=%s;dbname=%s;charset=%s', chaabi_db_config()['host'], $oldDb, chaabi_db_config()['charset']),
    chaabi_db_config()['user'],
    chaabi_db_config()['pass'],
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
);

/* Tables exclues : copies de sauvegarde internes. */
$exclude = '/^(.+_backup.*|.+_avant.*)$/';

$cols = ['image', 'thumbnail', 'invite_externe_image'];
$ph = implode(',', array_fill(0, count($cols), '?'));

$st = $old->prepare(
    "SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND COLUMN_NAME IN ($ph)
     ORDER BY TABLE_NAME, COLUMN_NAME"
);
$st->execute(array_merge([$oldDb], $cols));
$targets = [];
foreach ($st->fetchAll() as $r) {
    $t = (string) $r['TABLE_NAME'];
    if (preg_match($exclude, $t)) continue;
    $targets[] = [$t, (string) $r['COLUMN_NAME']];
}

$updates = [];
$unmatchedNew = [];
$missingInOld = [];
$stats = [];

foreach ($targets as [$table, $col]) {
    // La table doit exister dans la base locale.
    $check = $pdo->prepare("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?");
    $check->execute([$table]);
    if (!(int) $check->fetchColumn()) continue;

    $oldRows = $old->query("SELECT id, `$col` AS v FROM `$table` WHERE `$col` IS NOT NULL AND `$col` <> ''")->fetchAll(PDO::FETCH_KEY_PAIR);
    $newRows = $pdo->query("SELECT id, `$col` AS v FROM `$table` WHERE `$col` IS NOT NULL AND `$col` <> ''")->fetchAll(PDO::FETCH_KEY_PAIR);

    foreach ($newRows as $id => $new) {
        if (!array_key_exists($id, $oldRows)) {
            $missingInOld[] = "$table.$col#$id ($new)";
            continue;
        }
        $prev = (string) $oldRows[$id];
        if ($prev === (string) $new) continue;
        if (!str_starts_with((string) $new, 'media/')) {
            $unmatchedNew[] = "$table.$col#$id : $prev → $new";
            continue;
        }
        $updates[] = [$table, $col, (int) $id, $prev, (string) $new];
        $stats["$table.$col"] = ($stats["$table.$col"] ?? 0) + 1;
    }
}

/* Écriture du fichier SQL */
$now = date('Y-m-d H:i');
$sql = [];
$sql[] = "-- Mise à jour des chemins d'images : music/ (ou chemin nu) -> media/*.webp";
$sql[] = "-- Généré le $now depuis la base locale migrée.";
$sql[] = "-- Base source (dump prod) : $oldDb";
$sql[] = "--";
$sql[] = "-- À importer sur la base de production (phpMyAdmin ou mysql) :";
$sql[] = "--   1) Faire une sauvegarde de la base prod.";
$sql[] = "--   2) Copier les dossiers media/ (images WebP) et media/t/ (miniatures) sur le serveur.";
$sql[] = "--   3) Importer ce fichier.";
$sql[] = "--";
$sql[] = "-- Chaque UPDATE est ciblé par id et vérifie l'ancienne valeur.";
$sql[] = "-- Les audios (music/audio_*) ne sont pas modifiés.";
$sql[] = '';
$sql[] = "SET NAMES utf8mb4;";
$sql[] = "START TRANSACTION;";
$sql[] = '';

$lastTable = '';
foreach ($updates as [$table, $col, $id, $prev, $new]) {
    $key = "$table.$col";
    if ($key !== $lastTable) {
        $sql[] = '';
        $sql[] = "-- $key";
        $lastTable = $key;
    }
    $sql[] = sprintf(
        "UPDATE `%s` SET `%s` = %s WHERE `id` = %d AND `%s` = %s;",
        $table,
        $col,
        $pdo->quote($new),
        $id,
        $col,
        $pdo->quote($prev)
    );
}

$sql[] = '';
$sql[] = "COMMIT;";
$sql[] = '';
$sql[] = '-- Contrôle : doit renvoyer 0 ligne pour chaque colonne.';
$sql[] = '-- SELECT COUNT(*) FROM `artistes` WHERE `image` NOT LIKE \'media/%\';';
$sql[] = '';

file_put_contents($outFile, implode("\n", $sql));

echo "Fichier écrit : $outFile\n";
echo 'UPDATE à exécuter : ' . count($updates) . "\n";
foreach ($stats as $k => $n) echo "  $k : $n\n";
if ($missingInOld) {
    echo "Lignes locales absentes du dump prod (ignorées) : " . count($missingInOld) . "\n";
    foreach (array_slice($missingInOld, 0, 10) as $m) echo "  ! $m\n";
}
if ($unmatchedNew) {
    echo "Chemins non media/ (ignorés) : " . count($unmatchedNew) . "\n";
    foreach (array_slice($unmatchedNew, 0, 10) as $m) echo "  ! $m\n";
}
