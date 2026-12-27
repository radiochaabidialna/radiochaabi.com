<?php
/**
 * CORS en liste blanche — partagé par toutes les API (radiochaabi.php,
 * qacidates_api.php). Défini ici ET requis par bootstrap.php : un seul
 * code source de vérité (guard anti double-définition).
 *
 * Production : radiochaabi.com + www.radiochaabi.com seulement.
 * Développement : localhost / 127.0.0.1 (tout port, WAMP).
 * Une origine tierce ne reçoit AUCUN en-tête Access-Control-Allow-Origin :
 * le navigateur bloque la lecture de la réponse. Sans en-tête Origin
 * (curl, serveur-à-serveur) on ne pose rien : CORS n'est qu'une
 * politique de navigateur, la lecture non-navigateur n'est pas concernée.
 */

if (!function_exists('chaabi_cors')) {

    function chaabi_cors(): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if ($origin === '') {
            return;
        }
        $host = strtolower(parse_url($origin, PHP_URL_HOST) ?: '');
        if ($host === '') {
            return; // origine malformée : pas d'en-tête
        }
        $allowed = $host === 'localhost' || $host === '127.0.0.1' || $host === '[::1]'
            || $host === 'radiochaabi.com' || $host === 'www.radiochaabi.com';
        if ($allowed) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
        }
    }
}
