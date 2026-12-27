<?php
/**
 * MODELE — a copier sur le serveur SOUS LE NOM wc-secrets.php,
 * UN NIVEAU AU-DESSUS du dossier public du site :
 *   site dans /home/user/public_html  ->  /home/user/wc-secrets.php
 * Ne JAMAIS le mettre dans public_html.
 *
 * Le fichier wc-secrets.php du dossier reel/ contient des valeurs de test
 * (root/root) : ne pas le deployer tel quel. Remplacer par les vrais
 * identifiants de la prod.
 *
 * Lu par config/secrets.php (ignore en local). Les noms WC_* sont aussi
 * acceptes (WC_DB_PASS, WC_SMTP_PASS...).
 */
if (PHP_SAPI !== 'cli'
    && isset($_SERVER['SCRIPT_FILENAME'])
    && realpath((string) $_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    http_response_code(403);
    exit('Forbidden');
}

return [
    // BDD prod : nom et utilisateur sont deja bons dans config/database.local.php.
    // Seul le mot de passe est obligatoire ici.
    'CHAABI_DB_HOST'   => 'localhost',
    'CHAABI_DB_NAME'   => 'webchaab_chaabi_music_trilingue',
    'CHAABI_DB_USER'   => 'webchaab_chaabi_music_trilingue',
    'CHAABI_DB_PASS'   => 'MOT-DE-PASSE-BDD-PROD',

    // Emails (SMTP no-reply@radiochaabi.com, hote da-1.de.hostns.io:587).
    'CHAABI_SMTP_PASS' => 'MOT-DE-PASSE-BOITE-NO-REPLY',

    // Optionnels.
    'CHAABI_STATS_KEY'     => '',
    'CHAABI_IMPORT_SECRET' => '',
];
