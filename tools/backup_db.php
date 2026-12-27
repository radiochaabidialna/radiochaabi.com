<?php
/**
 * Sauvegarde automatique de la base Radio Chaabi — BASE LOCALE UNIQUEMENT.
 *
 * Ce script lit la base locale WAMP (localhost, webchaab_chaabi_music_trilingue_s)
 * et refuse toute autre base : la base de production n'est jamais touchée.
 *
 * À lancer par le Planificateur de tâches Windows, chaque nuit à 3 h :
 *   php tools/backup_db.php
 * Voir tools/SAUVEGARDE.md pour la notice complète (planification, restauration).
 *
 * Ce que fait le script :
 *   1. Dump complet de la base (mysqldump) + compression gzip.
 *   2. Vérification : fichier non vide, contient les tables et la fin du dump.
 *   3. Rotation dans le dossier local : 7 sauvegardes quotidiennes les plus
 *      récentes, puis 1 par semaine pendant 4 semaines ; le reste est supprimé.
 *   4. Copie hors site dans un dossier synchronisé (OneDrive par défaut),
 *      avec la même rotation. Possibilité de copie rclone si configurée.
 *   5. En cas d'échec : message clair, code de sortie 1, email d'alerte à
 *      l'admin (config/mail.local.php) si l'email est configuré.
 *
 * Options :
 *   --dir=DIR         dossier des sauvegardes locales (défaut : dossier
 *                     « backups_radiochaabi » À CÔTÉ du site, hors web)
 *   --offsite=DIR     dossier de copie hors site (défaut : OneDrive/Sauvegardes/RadioChaabi)
 *   --no-offsite      pas de copie hors site (essai seulement)
 *   --keep-daily=N    nombre de sauvegardes quotidiennes gardées (défaut 7)
 *   --keep-weekly=N   nombre de sauvegardes hebdomadaires gardées (défaut 4)
 *   --list            liste les sauvegardes locales et hors site, puis s'arrête
 *   --dry-run         montre ce qui serait fait (dump non réalisé, rien supprimé)
 *
 * Réglages persistants : copier config/backup.local.php.example en
 * config/backup.local.php (ignoré par Git) et adapter les chemins.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Ce script s'exécute uniquement en ligne de commande.\n");
}

require __DIR__ . '/../config/bootstrap.php';

$reel = dirname(__DIR__);
$parent = dirname($reel);
$oneDrive = getenv('OneDrive') ?: getenv('OneDriveConsumer') ?: '';

/* Réglages par défaut, écrasés par config/backup.local.php puis les options. */
$cfg = [
    'dir'          => $parent . DIRECTORY_SEPARATOR . 'backups_radiochaabi',
    'offsite'      => $oneDrive !== '' ? rtrim($oneDrive, '\\/') . DIRECTORY_SEPARATOR . 'Sauvegardes' . DIRECTORY_SEPARATOR . 'RadioChaabi' : '',
    'keep_daily'   => 7,
    'keep_weekly'  => 4,
    'mysqldump'    => '',
    'rclone_target' => '', // ex. « moncloud:RadioChaabi » si rclone est installé
];
$localFile = $reel . '/config/backup.local.php';
if (is_readable($localFile)) {
    $local = require $localFile;
    if (is_array($local)) $cfg = array_merge($cfg, $local);
}

$opt = ['list' => false, 'dry-run' => false, 'no-offsite' => false];
foreach (array_slice($argv, 1) as $arg) {
    if ($arg === '--list') { $opt['list'] = true; continue; }
    if ($arg === '--dry-run') { $opt['dry-run'] = true; continue; }
    if ($arg === '--no-offsite') { $opt['no-offsite'] = true; continue; }
    if (preg_match('/^--(dir|offsite|keep-daily|keep-weekly)=(.+)$/', $arg, $m)) {
        $map = ['dir' => 'dir', 'offsite' => 'offsite', 'keep-daily' => 'keep_daily', 'keep-weekly' => 'keep_weekly'];
        $cfg[$map[$m[1]]] = in_array($m[1], ['keep-daily', 'keep-weekly'], true) ? (int)$m[2] : $m[2];
        continue;
    }
    fwrite(STDERR, "Option inconnue : $arg\n");
    exit(2);
}
$backupDir = rtrim((string)$cfg['dir'], '\\/');
$offsiteDir = $opt['no-offsite'] ? '' : rtrim((string)$cfg['offsite'], '\\/');
$keepDaily = max(1, (int)$cfg['keep_daily']);
$keepWeekly = max(0, (int)$cfg['keep_weekly']);
const BACKUP_RE = '/^radiochaabi_.+_\d{8}-\d{6}\.sql\.gz$/';

/* ── Liste des sauvegardes ───────────────────────────────── */
if ($opt['list']) {
    foreach (['Local' => $backupDir, 'Hors site' => $offsiteDir] as $label => $dir) {
        echo "== $label : " . ($dir !== '' ? $dir : '(non configuré)') . "\n";
        if ($dir === '' || !is_dir($dir)) continue;
        foreach (glob($dir . '/radiochaabi_*.sql.gz') ?: [] as $f) {
            printf("  %s  %8.1f Ko\n", basename($f), filesize($f) / 1024);
        }
    }
    exit(0);
}

/* ── Outil mysqldump ─────────────────────────────────────── */
/** Liste des mysqldump à essayer, la version proche du serveur d'abord
    (WAMP installe parfois deux clients : le client doit parler
    l'authentification du serveur). */
function rc_mysqldump_candidates(string $configured, string $serverVersion): array
{
    $list = [];
    if ($configured !== '' && is_file($configured)) $list[] = $configured;
    $wampBin = dirname(__DIR__, 4) . '/bin/mysql';
    $found = glob($wampBin . '/*/bin/mysqldump.exe') ?: [];
    $mm = implode('.', array_slice(explode('.', $serverVersion), 0, 2));
    usort($found, static function ($a, $b) use ($mm) {
        $aMatch = strpos($a, 'mysql' . $mm) !== false ? 0 : 1;
        $bMatch = strpos($b, 'mysql' . $mm) !== false ? 0 : 1;
        return $aMatch <=> $bMatch ?: strnatcmp($b, $a);
    });
    foreach ($found as $f) $list[] = $f;
    foreach (['/usr/bin/mysqldump', '/usr/local/bin/mysqldump', '/usr/local/mysql/bin/mysqldump'] as $f) {
        if (is_file($f)) $list[] = $f;
    }
    return array_values(array_unique($list));
}

/** Lance un dump avec un mysqldump donné. Retourne [ok, sortieErreur]. */
function rc_run_dump(string $mysqldump, array $db, string $rawFile, int $timeout = 600): array
{
    $commonArgs = [
        '--host=' . $db['host'], '--user=' . $db['user'],
        '--single-transaction', '--quick', '--routines', '--triggers',
        '--default-character-set=utf8mb4', '--no-tablespaces', '--hex-blob',
    ];
    if (stripos(PHP_OS_FAMILY, 'Windows') !== false) {
        $winArg = static fn(string $a): string => '"' . str_replace('"', '\\"', $a) . '"';
        $args = array_merge($commonArgs, ['--result-file=' . $rawFile, (string)$db['name']]);
        $line = $winArg($mysqldump) . ' ' . implode(' ', array_map($winArg, $args));
        $desc = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
        putenv('MYSQL_PWD=' . $db['pass']);
        $proc = proc_open($line, $desc, $pipes);
        if (!is_resource($proc)) { putenv('MYSQL_PWD'); return [false, 'proc_open a échoué']; }
        fclose($pipes[0]);
        $stdout = stream_get_contents($pipes[1]);
        $stderr = stream_get_contents($pipes[2]);
        fclose($pipes[1]); fclose($pipes[2]);
        $code = proc_close($proc);
        putenv('MYSQL_PWD');
        return [$code === 0, trim((string)$stderr . ' ' . (string)$stdout)];
    }
    $args = array_map('escapeshellarg', array_merge($commonArgs, ['--result-file=' . $rawFile, (string)$db['name']]));
    $env = 'MYSQL_PWD=' . escapeshellarg((string)$db['pass']) . ' ';
    exec($env . escapeshellarg($mysqldump) . ' ' . implode(' ', $args) . ' 2>&1', $out, $code);
    return [$code === 0, trim(implode("\n", $out))];
}

function rc_fail(string $message): void
{
    echo "ÉCHEC : $message\n";
    if (chaabi_mail_configured()) {
        $html = '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e5e5e5;border-radius:10px;overflow:hidden">'
            . '<div style="background:#0d1117;color:#ff6b6b;padding:14px 18px;font-weight:bold">Sauvegarde Radio Chaabi — ÉCHEC</div>'
            . '<div style="padding:16px 18px;color:#333;font-size:14px;line-height:1.6">'
            . htmlspecialchars($message) . '<br><br>Vérifiez la base et le script <code>tools/backup_db.php</code>.'
            . '<br>Date : ' . date('d/m/Y à H:i:s') . '.</div></div>';
        $res = chaabi_send_admin_mail('[Radio Chaabi] ÉCHEC de la sauvegarde de la base', $html);
        echo !empty($res['ok']) ? "  Email d'alerte envoyé à l'admin.\n" : ('  Email non envoyé : ' . ($res['error'] ?? 'inconnu') . "\n");
    }
    exit(1);
}

/**
 * Rotation : garde les N plus récentes, puis 1 par semaine (semaine ISO) sur
 * les N dernières semaines, supprime le reste.
 * @return int nombre de fichiers supprimés
 */
function rc_rotate(string $dir, int $keepDaily, int $keepWeekly, bool $dryRun, array &$log): int
{
    $files = [];
    foreach (glob($dir . '/radiochaabi_*.sql.gz') ?: [] as $f) {
        if (preg_match(BACKUP_RE, basename($f))) $files[] = $f;
    }
    usort($files, static fn($a, $b) => strcmp(basename($b), basename($a))); // plus récent d'abord
    $deleted = 0;
    $weeks = [];
    foreach ($files as $i => $f) {
        if ($i < $keepDaily) continue; // quotidiennes gardées
        $stamp = preg_replace('/^.*_(\d{8})-\d{6}\.sql\.gz$/', '$1', basename($f));
        $d = DateTime::createFromFormat('Ymd', $stamp);
        $week = $d ? $d->format('o-W') : 'x';
        if (!isset($weeks[$week]) && count($weeks) < $keepWeekly) {
            $weeks[$week] = true; // première de la semaine : gardée
            continue;
        }
        $log[] = '  suppression ' . basename($f);
        if (!$dryRun) @unlink($f);
        $deleted++;
    }
    return $deleted;
}

echo '[' . date('Y-m-d H:i:s') . "] Sauvegarde de la base Radio Chaabi\n";

if ($opt['dry-run']) {
    echo "  (dry-run) Dossier local : $backupDir\n";
    echo "  (dry-run) Hors site : " . ($offsiteDir !== '' ? $offsiteDir : '(désactivé)') . "\n";
    $log = [];
    $n = is_dir($backupDir) ? rc_rotate($backupDir, $keepDaily, $keepWeekly, true, $log) : 0;
    echo "  (dry-run) Rotation locale : $n fichier(s) seraient supprimés\n";
    exit(0);
}

/* Base LOCALE uniquement : identifiants WAMP lus directement dans
   config/database.local.php, avec refus explicite de toute autre base
   (la base de production ne doit jamais être touchée par ce script). */
$db = require $reel . '/config/database.local.php';
if (!is_array($db) || ($db['name'] ?? '') !== 'webchaab_chaabi_music_trilingue_s' || ($db['host'] ?? '') !== 'localhost') {
    rc_fail("Sécurité : ce script sauvegarde uniquement la base locale (webchaab_chaabi_music_trilingue_s sur localhost). La base de production n'est jamais touchée.");
}

/* Version du serveur : pour choisir le client mysqldump assorti. */
$serverVersion = '';
try {
    $pdoVer = new PDO('mysql:host=' . $db['host'] . ';charset=utf8mb4', $db['user'], $db['pass']);
    $serverVersion = (string)$pdoVer->query('SELECT VERSION()')->fetchColumn();
} catch (Throwable $e) { /* on essaiera tous les clients */ }
$candidates = rc_mysqldump_candidates((string)$cfg['mysqldump'], $serverVersion);
if (!$candidates) rc_fail('mysqldump introuvable. Indiquez son chemin dans config/backup.local.php (clé « mysqldump »).');

if (!is_dir($backupDir) && !@mkdir($backupDir, 0775, true)) rc_fail("Impossible de créer le dossier local : $backupDir");

$safeDb = preg_replace('/[^a-zA-Z0-9_-]/', '_', (string)$db['name']);
$baseName = 'radiochaabi_' . $safeDb . '_' . date('Ymd-His');
$final = $backupDir . DIRECTORY_SEPARATOR . $baseName . '.sql.gz';
$rawFile = $final . '.sql';

/* ── 1. Dump + compression ───────────────────────────────── */
$dumpOk = false;
$lastErr = '';
$usedClient = '';
foreach ($candidates as $exe) {
    @unlink($rawFile);
    [$ok, $err] = rc_run_dump($exe, $db, $rawFile);
    if ($ok && is_file($rawFile) && filesize($rawFile) > 100) {
        $dumpOk = true; $usedClient = $exe;
        break;
    }
    $lastErr = $err !== '' ? $err : 'dump vide';
    /* Erreur d'authentification ou de version : on tente le client suivant. */
}
if (!$dumpOk) {
    @unlink($rawFile);
    rc_fail('mysqldump a échoué (' . basename($usedClient ?: (string)($candidates[0] ?? 'mysqldump')) . ') : ' . $lastErr);
}
echo '  Client : ' . $usedClient . "\n";
if (!is_file($rawFile) || filesize($rawFile) < 100) {
    @unlink($rawFile);
    rc_fail('Le dump SQL est vide ou introuvable.');
}

/* Vérification du contenu avant compression. */
$headTail = @file_get_contents($rawFile);
$hasTables = $headTail !== false && strpos($headTail, 'CREATE TABLE') !== false;
$hasEnd = $headTail !== false && strpos($headTail, 'Dump completed') !== false;
if (!$hasTables || !$hasEnd) {
    @unlink($rawFile);
    rc_fail('Dump incomplet (tables : ' . ($hasTables ? 'oui' : 'non') . ', fin du dump : ' . ($hasEnd ? 'oui' : 'non') . ').');
}

$in = @fopen($rawFile, 'rb');
$gz = @gzopen($final, 'wb9');
if (!$in || !$gz) { @unlink($rawFile); @unlink($final); rc_fail('Impossible de compresser le dump.'); }
while (!feof($in)) {
    $chunk = fread($in, 1 << 20);
    if ($chunk === false) break;
    gzwrite($gz, $chunk);
}
fclose($in); gzclose($gz);
$rawSize = filesize($rawFile);
@unlink($rawFile);

$gzSize = @filesize($final);
if (!$gzSize) { @unlink($final); rc_fail('Fichier compressé absent ou vide.'); }
/* Contrôle de lisibilité du gzip (les 10 premiers octets + décompression). */
$test = @gzopen($final, 'rb');
$ok = $test && gzread($test, 64) !== '';
if ($test) gzclose($test);
if (!$ok) { @unlink($final); rc_fail('Fichier gzip illisible.'); }

printf("  OK  %s (%.1f Mo → %.1f Mo compressé)\n", basename($final), $rawSize / 1048576, $gzSize / 1048576);

/* ── 2. Rotation locale ──────────────────────────────────── */
$log = [];
$rmLocal = rc_rotate($backupDir, $keepDaily, $keepWeekly, false, $log);
echo "  Rotation locale : $rmLocal ancienne(s) sauvegarde(s) supprimée(s) (gardé : $keepDaily quotidiennes + $keepWeekly hebdomadaires)\n";
foreach ($log as $l) echo $l . "\n";

/* ── 3. Copie hors site ──────────────────────────────────── */
if ($offsiteDir !== '') {
    if (!is_dir($offsiteDir) && !@mkdir($offsiteDir, 0775, true)) {
        rc_fail("Copie hors site impossible : dossier $offsiteDir non créable.");
    }
    $offFinal = $offsiteDir . DIRECTORY_SEPARATOR . basename($final);
    if (!@copy($final, $offFinal)) {
        rc_fail("Copie hors site impossible vers $offFinal.");
    }
    if (filesize($offFinal) !== $gzSize) {
        rc_fail('Copie hors site incomplète (taille différente).');
    }
    printf("  OK  copie hors site : %s (%.1f Mo)\n", $offFinal, filesize($offFinal) / 1048576);
    $log = [];
    $rmOff = rc_rotate($offsiteDir, $keepDaily, $keepWeekly, false, $log);
    echo "  Rotation hors site : $rmOff ancienne(s) sauvegarde(s) supprimée(s)\n";
    foreach ($log as $l) echo $l . "\n";
} else {
    echo "  Hors site : désactivé (--no-offsite ou « offsite » vide)\n";
}

/* ── 4. Copie rclone optionnelle ─────────────────────────── */
$target = trim((string)$cfg['rclone_target']);
if ($target !== '') {
    $which = stripos(PHP_OS_FAMILY, 'Windows') !== false ? 'where rclone 2>NUL' : 'command -v rclone 2>/dev/null';
    $rclone = trim(explode("\n", trim((string)shell_exec($which)))[0] ?? '');
    if ($rclone === '') {
        rc_fail('Copie rclone demandée mais l\'outil rclone est introuvable.');
    }
    exec('"' . $rclone . '" copy ' . escapeshellarg($final) . ' ' . escapeshellarg($target) . ' 2>&1', $outR, $codeR);
    if ($codeR !== 0) rc_fail('rclone a échoué : ' . implode(' ', $outR));
    echo "  OK  copie rclone vers $target\n";
}

echo "  Sauvegarde terminée.\n";
exit(0);
