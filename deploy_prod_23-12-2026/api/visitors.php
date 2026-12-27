<?php
/**
 * Compteur visiteurs — version performante
 * - hit : écriture minimale + lock court
 * - stats : lecture seule, 200 public (pas de 403)
 * - sessions nettoyées / plafond pour limiter la taille du JSON
 */
declare(strict_types=1);

/* Secrets de production (wc-secrets.php au-dessus de la racine du site). */
require_once dirname(__DIR__) . '/config/secrets.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Content-Type-Options: nosniff');

/* Réponse rapide OPTIONS */
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$file = dirname(__DIR__) . '/data/visitors.json';
$dir  = dirname($file);
if (!is_dir($dir)) {
    @mkdir($dir, 0755, true);
}

function vs_defaults(): array {
    return [
        'total' => 0,
        'today' => 0,
        'today_date' => date('Y-m-d'),
        'unique_total' => 0,
        'seen' => [], // sid => last_day Y-m-d (compact)
    ];
}

function vs_load(string $file): array {
    if (!is_file($file)) {
        return vs_defaults();
    }
    $raw = @file_get_contents($file);
    if ($raw === false || $raw === '') {
        return vs_defaults();
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        return vs_defaults();
    }
    $out = vs_defaults();
    $out['total'] = (int) ($data['total'] ?? 0);
    $out['today'] = (int) ($data['today'] ?? 0);
    $out['today_date'] = (string) ($data['today_date'] ?? date('Y-m-d'));
    $out['unique_total'] = (int) ($data['unique_total'] ?? 0);
    /* Compat ancien format sessions → seen */
    if (!empty($data['seen']) && is_array($data['seen'])) {
        $out['seen'] = $data['seen'];
    } elseif (!empty($data['sessions']) && is_array($data['sessions'])) {
        foreach ($data['sessions'] as $k => $ts) {
            if (strpos((string) $k, '_') !== false) {
                continue; // dayKey ancien
            }
            $out['seen'][(string) $k] = is_numeric($ts) ? date('Y-m-d', (int) $ts) : date('Y-m-d');
        }
    }
    return $out;
}

function vs_prune(array &$data): void {
    if (empty($data['seen']) || !is_array($data['seen'])) {
        $data['seen'] = [];
        return;
    }
    /* garder max 5000 ids — les plus récents (par date string) */
    if (count($data['seen']) > 5000) {
        arsort($data['seen']);
        $data['seen'] = array_slice($data['seen'], 0, 4000, true);
    }
}

function vs_save(string $file, array $data): void {
    vs_prune($data);
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return;
    }
    $tmp = $file . '.tmp.' . getmypid();
    if (@file_put_contents($tmp, $json, LOCK_EX) !== false) {
        @rename($tmp, $file);
    }
}

function vs_is_admin(): bool {
    if (session_status() !== PHP_SESSION_ACTIVE) {
        @session_start();
    }
    return !empty($_SESSION['admin_id']);
}

$action = isset($_GET['action']) ? (string) $_GET['action'] : 'hit';

/* ── HIT : léger ── */
if ($action === 'hit') {
    /* anti double-hit même seconde via cookie court optionnel côté serveur */
    $sid = isset($_COOKIE['chaabi_vid']) ? (string) $_COOKIE['chaabi_vid'] : '';
    if ($sid === '' || !preg_match('/^[a-f0-9]{16,64}$/', $sid)) {
        try {
            $sid = bin2hex(random_bytes(16));
        } catch (Throwable $e) {
            $sid = bin2hex(pack('H*', md5(uniqid((string) mt_rand(), true))));
        }
        @setcookie('chaabi_vid', $sid, [
            'expires' => time() + 86400 * 400,
            'path' => '/',
            'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    $fp = @fopen($file, 'c+');
    if ($fp === false) {
        echo json_encode(['ok' => true, 'tracked' => false]);
        exit;
    }

    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        echo json_encode(['ok' => true, 'tracked' => false]);
        exit;
    }

    $raw = stream_get_contents($fp);
    $data = ($raw !== false && $raw !== '') ? json_decode($raw, true) : null;
    if (!is_array($data)) {
        $data = vs_defaults();
    } else {
        $base = vs_defaults();
        $data = array_merge($base, [
            'total' => (int) ($data['total'] ?? 0),
            'today' => (int) ($data['today'] ?? 0),
            'today_date' => (string) ($data['today_date'] ?? date('Y-m-d')),
            'unique_total' => (int) ($data['unique_total'] ?? 0),
            'seen' => is_array($data['seen'] ?? null) ? $data['seen'] : [],
        ]);
    }

    $today = date('Y-m-d');
    if (($data['today_date'] ?? '') !== $today) {
        $data['today'] = 0;
        $data['today_date'] = $today;
    }

    $lastDay = isset($data['seen'][$sid]) ? (string) $data['seen'][$sid] : '';
    $isNewUnique = ($lastDay === '');
    $isNewToday = ($lastDay !== $today);

    $data['total'] = (int) $data['total'] + 1;
    if ($isNewToday) {
        $data['today'] = (int) $data['today'] + 1;
    }
    if ($isNewUnique) {
        $data['unique_total'] = (int) $data['unique_total'] + 1;
    }
    $data['seen'][$sid] = $today;

    vs_prune($data);
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, $json !== false ? $json : '{}');
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    echo json_encode(['ok' => true, 'tracked' => true]);
    exit;
}

/* ── STATS : lecture seule ── */
if ($action === 'stats') {
    /* Clé lue en priorité depuis l'en-tête X-Stats-Key (absente des logs URL
       et du Referer). Compatibilité temporaire : l'ancien client
       assets/js/footer.js envoie encore ?key= en query string. */
    $key = isset($_SERVER['HTTP_X_STATS_KEY']) ? (string) $_SERVER['HTTP_X_STATS_KEY'] : '';
    if ($key === '' && isset($_GET['key'])) {
        $key = (string) $_GET['key'];
    }
    $allowKey = '';
    $local = dirname(__DIR__) . '/config/visitors.local.php';
    if (is_file($local)) {
        $cfg = include $local;
        if (is_array($cfg) && !empty($cfg['stats_key'])) {
            $allowKey = (string) $cfg['stats_key'];
        }
    }

    $allowed = vs_is_admin() || ($allowKey !== '' && hash_equals($allowKey, $key));

    if (!$allowed) {
        /* 200 + cache court navigateur : évite spam réseau */
        header('Cache-Control: private, max-age=60');
        echo json_encode(['ok' => false, 'admin' => false, 'public' => true]);
        exit;
    }

    $data = vs_load($file);
    $today = date('Y-m-d');
    if (($data['today_date'] ?? '') !== $today) {
        $data['today'] = 0;
    }

    header('Cache-Control: private, max-age=15');
    echo json_encode([
        'ok' => true,
        'admin' => true,
        'total' => (int) ($data['total'] ?? 0),
        'today' => (int) ($data['today'] ?? 0),
        'unique_total' => (int) ($data['unique_total'] ?? 0),
        'date' => $data['today_date'] ?? $today,
    ]);
    exit;
}

http_response_code(400);
echo json_encode(['ok' => false, 'error' => 'bad_action']);
