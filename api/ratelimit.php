<?php
/**
 * Rate-limit par IP — version EXTRAIT de radiochaabi.php.
 * radiochaabi.php définit déjà rateLimitHit() ; ce fichier existe pour le
 * module qacidates_api.php qui minute son propre PDO et ne charge pas le
 * point d'entrée principal. Guard anti double-définition.
 *
 * Compteur fichier temporaire : 1 ligne par clé|IP (hashé), fenêtre glissante.
 * Suffisant pour l'anti-spam (pas un RBAC) ; ne casse jamais l'API si le
 * dossier temporaire est non inscriptible (retour « autorisé »).
 */

if (!function_exists('rateLimitHit')) {

    function rateLimitHit($key, $max, $windowSec) {
        $dir = sys_get_temp_dir() . '/chaabi_rl';
        if (!is_dir($dir)) @mkdir($dir, 0700, true);
        $ip = $_SERVER['REMOTE_ADDR'] ?? '0';
        $file = $dir . '/' . hash('sha256', $key . '|' . $ip) . '.json';
        $now = time();
        $data = ['t' => [], 'n' => 0];
        if (is_file($file)) {
            $raw = @file_get_contents($file);
            $j = $raw ? json_decode($raw, true) : null;
            if (is_array($j) && isset($j['t']) && is_array($j['t'])) $data = $j;
        }
        $data['t'] = array_values(array_filter($data['t'], function ($ts) use ($now, $windowSec) {
            return ($now - (int)$ts) < $windowSec;
        }));
        if (count($data['t']) >= $max) {
            return false;
        }
        $data['t'][] = $now;
        @file_put_contents($file, json_encode($data), LOCK_EX);
        return true;
    }
}
