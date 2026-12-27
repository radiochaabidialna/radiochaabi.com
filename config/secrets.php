<?php
/**
 * Charge les secrets de production depuis wc-secrets.php placé AU-DESSUS
 * du dossier public du site (ex. /home/user/wc-secrets.php quand le site
 * est dans /home/user/public_html). Jamais dans le dossier public.
 *
 * Chaque clé est copiée dans l'environnement (putenv + $_ENV + $_SERVER)
 * seulement si elle n'y est pas déjà : un secret déjà posé par le serveur
 * reste prioritaire.
 *
 * Les deux formats de clés sont acceptés :
 *   CHAABI_DB_PASS / CHAABI_SMTP_PASS…   et   WC_DB_PASS / WC_SMTP_PASS…
 *
 * En local (localhost, 127.0.0.1, WAMP), le fichier est ignoré : les
 * fichiers config/*.local.php gardent leurs réglages de développement.
 */
declare(strict_types=1);

/* Accès direct par HTTP refusé. */
if (PHP_SAPI !== 'cli'
    && isset($_SERVER['SCRIPT_FILENAME'])
    && realpath((string) $_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    http_response_code(403);
    exit('Forbidden');
}

(static function (): void {
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? ''));
    $host = (string) preg_replace('/:\d+$/', '', $host);
    $isLocalHost = $host === ''
        || $host === 'localhost'
        || $host === '127.0.0.1'
        || $host === '::1'
        || $host === '[::1]'
        || str_ends_with($host, '.local')
        || str_ends_with($host, '.test');
    /* CLI sous Windows (WAMP) = développement local. */
    $isLocalCli = $host === '' && PHP_OS_FAMILY === 'Windows';
    if ($isLocalHost || $isLocalCli) {
        return;
    }

    /* Un niveau au-dessus de la racine du site (racine = dossier de config/..). */
    $root = dirname(__DIR__);
    $candidates = [
        dirname($root) . '/wc-secrets.php',   // /home/user/wc-secrets.php
        $root . '/wc-secrets.php',            // repli si le site n'est pas dans public_html
    ];
    $file = '';
    foreach ($candidates as $c) {
        if (is_readable($c)) {
            $file = $c;
            break;
        }
    }
    if ($file === '') {
        return;
    }

    $cfg = require $file;
    if (!is_array($cfg)) {
        return;
    }

    /* Alias anciens (WC_*) → noms attendus par l'application. */
    $alias = [
        'WC_DB_HOST'   => 'CHAABI_DB_HOST',
        'WC_DB_NAME'   => 'CHAABI_DB_NAME',
        'WC_DB_USER'   => 'CHAABI_DB_USER',
        'WC_DB_PASS'   => 'CHAABI_DB_PASS',
        'WC_SMTP_PASS' => 'CHAABI_SMTP_PASS',
    ];

    foreach ($cfg as $key => $value) {
        if (!is_string($key) || !is_string($value) || trim($value) === '') {
            continue;
        }
        $name = $alias[$key] ?? $key;
        if (!preg_match('/^[A-Z][A-Z0-9_]*$/', $name)) {
            continue;
        }
        $current = getenv($name);
        if ($current !== false && $current !== '') {
            continue;
        }
        putenv($name . '=' . $value);
        $_ENV[$name] = $value;
        $_SERVER[$name] = $value;
    }
})();
