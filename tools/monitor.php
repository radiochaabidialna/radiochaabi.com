<?php
/**
 * Surveillance automatique du site Radio Chaabi : API + flux radio.
 *
 * À lancer par cron / Planificateur de tâches (toutes les 5 minutes) :
 *   php tools/monitor.php
 *
 * Ce que fait le script :
 *   1. Interroge l'API du site (get_live_bar, puis stats des qacidates).
 *   2. Teste le flux radio (URL lue dans la réponse get_live_bar, champ
 *      radio.stream_url), en téléchargeant seulement les premiers octets.
 *   3. En cas de panne : envoie UN email d'alerte à l'adresse admin
 *      (config/mail.local.php → « email »), puis un rappel toutes les
 *      6 heures tant que la panne dure.
 *   4. Au retour à la normale : envoie un email « rétabli ».
 *   L'état est gardé dans tools/.monitor-state.json (ignoré par Git).
 *
 * Options :
 *   --url=BASE        URL du site à surveiller (défaut https://www.radiochaabi.com/)
 *   --stream=URL      URL du flux radio (sinon celle de l'API)
 *   --dry-run         affiche le résultat, n'envoie aucun email, n'écrit rien
 *   --cooldown=MIN    minutes entre deux rappels pendant une panne (défaut 360)
 *   --timeout=SEC     délai max par vérification en secondes (défaut 15)
 *   --state=FILE      fichier d'état (défaut tools/.monitor-state.json)
 *   --test-mail       envoie l'email de test habituel du site et s'arrête
 *
 * Code de sortie : 0 = tout va bien, 1 = panne détectée, 2 = erreur de config.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Ce script s'exécute uniquement en ligne de commande.\n");
}

require __DIR__ . '/../config/bootstrap.php';

/* ── Options ─────────────────────────────────────────────── */
$opt = [
    'url'      => 'https://www.radiochaabi.com/',
    'stream'   => '',
    'dry-run'  => false,
    'cooldown' => 360,
    'timeout'  => 15,
    'state'    => __DIR__ . '/.monitor-state.json',
    'test-mail' => false,
];
foreach (array_slice($argv, 1) as $arg) {
    if ($arg === '--dry-run') { $opt['dry-run'] = true; continue; }
    if ($arg === '--test-mail') { $opt['test-mail'] = true; continue; }
    if (preg_match('/^--(url|stream|cooldown|timeout|state)=(.*)$/', $arg, $m)) {
        $opt[$m[1]] = $m[2];
        continue;
    }
    fwrite(STDERR, "Option inconnue : $arg\n");
    exit(2);
}
$base = rtrim((string)$opt['url'], '/') . '/';
$cooldownSec = max(0, (int)$opt['cooldown']) * 60;
$timeout = max(3, (int)$opt['timeout']);

if ($opt['test-mail']) {
    $res = chaabi_send_test_mail();
    echo !empty($res['ok']) ? "Email de test envoyé.\n" : ('Échec : ' . ($res['error'] ?? 'inconnu') . "\n");
    exit(!empty($res['ok']) ? 0 : 2);
}

if (!function_exists('curl_init')) {
    fwrite(STDERR, "ERREUR : l'extension PHP curl est nécessaire.\n");
    exit(2);
}

/* ── Outils HTTP ─────────────────────────────────────────── */
/** Requête HTTP GET simple. Renvoie [code, corps, erreur]. */
function rc_http_get(string $url, int $timeout, int $maxBytes = 400000): array
{
    $ch = curl_init($url);
    $body = '';
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS      => 3,
        CURLOPT_CONNECTTIMEOUT => min(8, $timeout),
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_USERAGENT      => 'RadioChaabi-Monitor/1.0',
        CURLOPT_HTTPHEADER     => ['Cache-Control: no-cache'],
        CURLOPT_WRITEFUNCTION  => function ($ch, $chunk) use (&$body, $maxBytes) {
            $body .= substr($chunk, 0, max(0, $maxBytes - strlen($body)));
            return strlen($body) >= $maxBytes ? 0 : strlen($chunk); // coupe au plafond
        },
    ]);
    curl_exec($ch);
    $errno = curl_errno($ch);
    /* Erreur 23 (écriture coupée) quand on a atteint le plafond : normal. */
    $err = ($errno && $errno !== 23) ? curl_error($ch) : '';
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return [$code, $body, $err];
}

/** Teste le flux audio : code 200/206 et premiers octets reçus. */
function rc_check_stream(string $url, int $timeout): array
{
    $ch = curl_init($url);
    $bytes = 0;
    $ctype = '';
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => false,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS      => 3,
        CURLOPT_CONNECTTIMEOUT => min(8, $timeout),
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_USERAGENT      => 'RadioChaabi-Monitor/1.0',
        CURLOPT_HTTPHEADER     => ['Icy-MetaData: 0', 'Range: bytes=0-4095'],
        CURLOPT_WRITEFUNCTION  => function ($ch, $chunk) use (&$bytes) {
            $bytes += strlen($chunk);
            return 0; // on coupe dès le premier paquet reçu
        },
    ]);
    curl_exec($ch);
    $errno = curl_errno($ch);
    $err = $errno ? curl_error($ch) : '';
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $ctype = strtolower((string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE));
    curl_close($ch);

    /* Erreur 0 ou 23 (CURLE_WRITE_ERROR) = coupure volontaire après les
       premiers octets : c'est le comportement attendu pour un flux. */
    if ($errno && !in_array($errno, [0, 23], true)) {
        return [false, 'Flux injoignable (' . $err . ')'];
    }
    if (!in_array($code, [200, 206], true)) {
        return [false, 'Flux : code HTTP ' . $code];
    }
    if ($bytes < 1) {
        return [false, 'Flux : aucun octet reçu'];
    }
    $audioOk = $ctype === '' || preg_match('#^(audio/|application/ogg|application/octet-stream|video/)#i', $ctype);
    if (!$audioOk) {
        return [false, 'Flux : type de contenu inattendu (' . $ctype . ')'];
    }
    return [true, 'OK (' . $bytes . ' octets lus' . ($ctype ? ', ' . $ctype : '') . ')'];
}

/* ── Vérifications ───────────────────────────────────────── */
$checks = []; // nom => [ok, message]

/* 1. API : barre « En ce moment » (get_live_bar). */
$liveUrl = $base . 'api/radiochaabi.php?action=get_live_bar&minutes=5';
[$code, $body, $err] = rc_http_get($liveUrl, $timeout);
$liveJson = null;
if ($err !== '') {
    $checks['api_live'] = [false, 'API get_live_bar injoignable (' . $err . ')'];
} elseif ($code !== 200) {
    $checks['api_live'] = [false, 'API get_live_bar : code HTTP ' . $code];
} else {
    $liveJson = json_decode($body, true);
    if (!is_array($liveJson) || !array_key_exists('data', $liveJson) || !array_key_exists('radio', $liveJson)) {
        $checks['api_live'] = [false, 'API get_live_bar : réponse inattendue (JSON invalide ou champs manquants)'];
    } else {
        $checks['api_live'] = [true, 'OK'];
    }
}

/* 2. API : statistiques des qacidates (base trilingue, autre script). */
$qacUrl = $base . 'api/qacidates_api.php?action=stats';
[$code, $body, $err] = rc_http_get($qacUrl, $timeout);
if ($err !== '') {
    $checks['api_qacidates'] = [false, 'API qacidates injoignable (' . $err . ')'];
} elseif ($code !== 200) {
    $checks['api_qacidates'] = [false, 'API qacidates : code HTTP ' . $code];
} else {
    $j = json_decode($body, true);
    $checks['api_qacidates'] = (is_array($j) && !empty($j['ok']) && isset($j['qacidates']))
        ? [true, 'OK']
        : [false, 'API qacidates : réponse inattendue'];
}

/* 3. Flux radio : URL de l'API, ou --stream= si fourni. */
$streamUrl = trim((string)$opt['stream']);
if ($streamUrl === '' && is_array($liveJson) && is_array($liveJson['radio'] ?? null)) {
    $streamUrl = trim((string)($liveJson['radio']['stream_url'] ?? ''));
}
if ($streamUrl === '') {
    $checks['flux'] = [false, 'Flux : URL introuvable (absente de l\'API et --stream= non fourni)'];
} else {
    /* URL relative (« /music/... » ou « music/... ») → complétée par le site. */
    if (!preg_match('#^https?://#i', $streamUrl)) {
        $streamUrl = $base . ltrim($streamUrl, '/');
    }
    /* Les noms de fichiers du catalogue contiennent des espaces : encodés
       en %20, sinon curl refuse l'URL. */
    $streamUrl = str_replace(' ', '%20', $streamUrl);
    [$ok, $msg] = rc_check_stream($streamUrl, $timeout);
    $checks['flux'] = [$ok, $msg];
}

$allOk = true;
foreach ($checks as [$ok, ]) { if (!$ok) { $allOk = false; break; } }

$labels = [
    'api_live'      => 'API — barre « En ce moment » (get_live_bar)',
    'api_qacidates' => 'API — qacidates (stats)',
    'flux'          => 'Flux radio',
];

/* ── Affichage console ───────────────────────────────────── */
echo '[' . date('Y-m-d H:i:s') . '] Surveillance Radio Chaabi — ' . $base . "\n";
foreach ($checks as $name => [$ok, $msg]) {
    echo ($ok ? '  OK  ' : '  KO  ') . ($labels[$name] ?? $name) . ' : ' . $msg . "\n";
}
if ($streamUrl !== '') {
    echo '  Flux testé : ' . $streamUrl . "\n";
}

/* ── État + emails ───────────────────────────────────────── */
$stateFile = (string)$opt['state'];
$state = ['down' => false, 'since' => null, 'last_alert' => 0, 'last_ok' => 0, 'last_error' => ''];
if (is_readable($stateFile)) {
    $saved = json_decode((string)@file_get_contents($stateFile), true);
    if (is_array($saved)) $state = array_merge($state, $saved);
}
$now = time();
$wasDown = !empty($state['down']);
$subject = '';
$html = '';
$mailResult = null;

$detailsHtml = '';
foreach ($checks as $name => [$ok, $msg]) {
    $detailsHtml .= '<tr><td style="padding:4px 8px;border-bottom:1px solid #eee">' . htmlspecialchars($labels[$name] ?? $name)
        . '</td><td style="padding:4px 8px;border-bottom:1px solid #eee;color:' . ($ok ? '#1a7f37' : '#c62828') . '">'
        . ($ok ? 'OK' : 'PANNE') . ' — ' . htmlspecialchars($msg) . '</td></tr>';
}
$wrap = function (string $title, string $color, string $intro) use ($detailsHtml, $base) {
    return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:auto;border:1px solid #e5e5e5;border-radius:10px;overflow:hidden">'
        . '<div style="background:#0d1117;color:' . $color . ';padding:14px 18px;font-size:15px;font-weight:bold">' . htmlspecialchars($title) . '</div>'
        . '<div style="padding:16px 18px;color:#333;font-size:14px;line-height:1.6">' . $intro
        . '<table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:13px">' . $detailsHtml . '</table>'
        . '<p style="margin-top:12px;color:#666;font-size:12px">Site surveillé : ' . htmlspecialchars($base)
        . '<br>Vérifié le ' . date('d/m/Y à H:i:s') . ' (heure du serveur qui exécute la surveillance).</p>'
        . '</div></div>';
};

if (!$allOk) {
    $errors = [];
    foreach ($checks as $name => [$ok, $msg]) { if (!$ok) $errors[] = ($labels[$name] ?? $name) . ' : ' . $msg; }
    $state['last_error'] = implode(' | ', $errors);
    $needAlert = !$wasDown || ($now - (int)$state['last_alert']) >= $cooldownSec;
    if (!$wasDown) $state['since'] = date('c');
    if ($needAlert) {
        $subject = ($wasDown ? '[Radio Chaabi] ALERTE (toujours en panne) : ' : '[Radio Chaabi] ALERTE : ') .
            ($checks['flux'][0] ? 'API en panne' : ($checks['api_live'][0] && $checks['api_qacidates'][0] ? 'flux radio injoignable' : 'site ou flux injoignable'));
        $html = $wrap('Alerte — Radio Chaabi', '#ff6b6b',
            'Une anomalie a été détectée sur le site.<br><b>Détail :</b> ' . htmlspecialchars($state['last_error']) . '<br>');
    }
    $state['down'] = true;
    /* last_alert sera mis à jour seulement après un envoi réussi (plus bas) :
       si l'email échoue, la tentative est refaite au passage suivant. */
} else {
    if ($wasDown) {
        $subject = '[Radio Chaabi] Surveillance : site rétabli';
        $html = $wrap('Site rétabli — Radio Chaabi', '#3fb950',
            'Le site et le flux radio répondent de nouveau normalement.'
            . ($state['since'] ? '<br>Panne commencée le ' . date('d/m/Y à H:i', strtotime((string)$state['since'])) . '.' : '') . '<br>');
    }
    $state['down'] = false;
    $state['since'] = null;
    $state['last_error'] = '';
    $state['last_ok'] = $now;
}

if ($opt['dry-run']) {
    if ($subject !== '') echo "  (dry-run) Email qui aurait été envoyé : $subject\n";
    else echo "  (dry-run) Aucun email à envoyer.\n";
    exit($allOk ? 0 : 1);
}

if ($subject !== '') {
    $mailResult = chaabi_send_admin_mail($subject, $html);
    if (!empty($mailResult['ok'])) {
        echo "  Email envoyé : $subject\n";
        if (!$allOk) $state['last_alert'] = $now;
    } else {
        echo "  ÉCHEC de l'email (« $subject ») : " . ($mailResult['error'] ?? 'inconnu') . "\n";
        /* Envoi raté : last_alert garde son ancienne valeur, la tentative
           sera refaite au prochain passage. */
    }
}

@file_put_contents($stateFile, json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n", LOCK_EX);

exit($allOk ? 0 : 1);
