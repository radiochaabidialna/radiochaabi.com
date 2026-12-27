<?php
/**
 * sitemap.php — Sitemap DYNAMIQUE complet
 *
 * Pourquoi : le sitemap.xml statique ne liste que la coquille (~10 URLs).
 * Celui-ci énumère TOUTES les fiches indexables :
 *   /artistes/:id, /emissions/:id, /invites/:nom + les pages de coquille.
 *
 * 26/10 — DÉDUPLIQUEMENT : toute la famille /qacidates* est RETIRÉE de ce
 * sitemap. Ces pages existent en double (SPA /qacidates/… et version SSR
 * /poemes/…), et la version « chez elle » est /poemes/ (contenu rendu
 * côté serveur, JSON-LD complet, canonical propre) : elle est déjà envoyée
 * via /poemes/sitemap.xml. Envoyer les deux variantes = fabriquer ~150
 * doublons que Google classe en « Détectées, actuellement non indexées ».
 * Le SPA canonicalise désormais ses pages qacidate vers /poemes/ (router.js).
 * /ma-radio (bibliothèque personnelle, identique à chaque visiteur) sort
 * aussi du sitemap et passe en noindex.
 *
 * Domaine : auto-commuté. En prod (HTTP_HOST radiochaabi.com) → https://www.radiochaabi.com
 *           En local (WAMP) → http://localhost/radiochaabi_v4 (jamais indexé, pratique pour tests).
 *
 * Règle .htaccess associée : RewriteRule ^sitemap\.xml$ sitemap.php [L]
 * (posée AVANT le test « fichier réel -f » ; le sitemap.xml statique est retiré).
 */
declare(strict_types=1);

/* BDD indisponible : sitemap minimal de secours (routes statiques seules)
   plutôt qu'une erreur 500 sur /sitemap.xml. */
$pdo = null;
try {
    require_once __DIR__ . '/config/bootstrap.php';
    $pdo = chaabi_pdo();
} catch (Throwable $e) {
    $pdo = null;
}

/* ── URL de base ── */
$isProd = false;
foreach ([ $_SERVER['HTTP_HOST'] ?? '', $_SERVER['SERVER_NAME'] ?? '' ] as $h) {
    if (stripos((string) $h, 'radiochaabi.com') !== false) { $isProd = true; break; }
}
if ($isProd) {
    $base = 'https://www.radiochaabi.com';
} else {
    /* Local (WAMP) : on déduit le préfixe réel de l'URL (sous-dossiers
       compris) au lieu d'un chemin codé en dur qui périme au 1er renommage. */
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host   = $_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? 'localhost';
    $dir    = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    $base   = $scheme . '://' . $host . $dir;
}

/* lastmod : format W3C court accepté par Google (YYYY-MM-DD), NULL toléré. */
function lm(?string $d): ?string { return $d !== null && $d !== '' ? substr($d, 0, 10) : null; }

/* lastmod réel d'une page statique : date de dernière modif de son fichier
   source (le plus récent s'il y en a plusieurs). NULL si aucun n'existe. */
function lm_file(string ...$paths): ?string {
    $max = null;
    foreach ($paths as $rel) {
        $f = __DIR__ . '/' . $rel;
        if (!is_file($f)) { continue; }
        $t = filemtime($f);
        if ($t !== false && ($max === null || $t > $max)) { $max = $t; }
    }
    return $max !== null ? date('Y-m-d', $max) : null;
}

/* slugify : mm logique que admin/_api.php (source unique côté front). */
function slugify($s) {
    $s = function_exists('mb_strtolower')
        ? mb_strtolower((string)$s, 'UTF-8')
        : strtolower((string)$s);
    $s = trim($s);
    $map = ['à'=>'a','á'=>'a','â'=>'a','ä'=>'a','ã'=>'a','å'=>'a','æ'=>'ae','ç'=>'c','è'=>'e','é'=>'e','ê'=>'e','ë'=>'e','ì'=>'i','í'=>'i','î'=>'i','ï'=>'i','ñ'=>'n','ò'=>'o','ó'=>'o','ô'=>'o','ö'=>'o','õ'=>'o','ø'=>'o','ù'=>'u','ú'=>'u','û'=>'u','ü'=>'u','ý'=>'y','ÿ'=>'y','œ'=>'oe','ğ'=>'g','ş'=>'s','ı'=>'i','đ'=>'d','č'=>'c','š'=>'s','ž'=>'z'];
    $s = strtr($s, $map);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim($s, '-') ?: 'item';
}

/* ── Collecte de toutes les URLs ── */
$urls = []; // [path, lastmod|null]

/* Pages statiques : chaque route pointe vers le fichier qui porte son contenu
   (vue SPA ou page HTML autonome). Le lastmod est sa date de modif réelle. */
$staticSources = [
    '/'              => ['assets/js/views-home.js'],
    '/onair'         => ['onair.html', 'assets/js/views-home.js'],
    '/chansons'      => ['assets/js/views-lists.js'],
    '/top'           => ['assets/js/views-home.js'],
    '/artistes'      => ['assets/js/views-lists.js'],
    '/emissions'     => ['assets/js/views-lists.js'],
    '/interviews'    => ['assets/js/views-lists.js'],
    '/bouqalla'      => ['assets/js/views-home.js'],
    '/dedicaces'     => ['assets/js/views-home.js'],
    '/commentaires'  => ['assets/js/views-home.js'],
    '/infos'         => ['assets/js/views-home.js', 'infos-barre.json'],
    '/contacts'      => ['assets/js/views-home.js'],
    '/histoire.html' => ['histoire.html'],
];
foreach ($staticSources as $p => $srcs) {
    $urls[] = [$p, lm_file(...$srcs)];
}

/* Les fiches dynamiques ne sont émises que si la BDD est joignable. */
if ($pdo instanceof \PDO) {

/* Artistes : une fiche par artiste (id) — lastmod = création connue. */
foreach ($pdo->query('SELECT id, created_at FROM artistes ORDER BY id') as $r) {
    $urls[] = ['/artistes/' . (int)$r['id'], lm($r['created_at'] ?? null)];
}

/* Émissions : une fiche par émission (id) — lastmod = dernière modif. */
foreach ($pdo->query(
    'SELECT id, COALESCE(date_modification, date_creation, published_at) AS lm
       FROM emissions ORDER BY id'
) as $r) {
    $urls[] = ['/emissions/' . (int)$r['id'], lm($r['lm'] ?? null)];
}

/* Qacidates : VOLONTAIREMENT absent de ce sitemap — voir l'en-tête du
   fichier. L'univers des poèmes est déclaré dans /poemes/sitemap.xml. */

/* Invités externes des émissions → /invites/:nom (le routeur prend le nom brut URL-encodé) */
foreach ($pdo->query(
    "SELECT DISTINCT invite_externe_nom FROM emission_invites WHERE invite_externe_nom <> ''"
) as $r) {
    $urls[] = ['/invites/' . rawurlencode((string)$r['invite_externe_nom']), null];
}

} /* fin du bloc BDD disponible */

/* ── Sortie XML ── */
header('Content-Type: application/xml; charset=UTF-8');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
foreach ($urls as [$path, $lastmod]) {
    $loc = htmlspecialchars($base . $path, ENT_XML1);
    $lm  = $lastmod !== null ? '<lastmod>' . htmlspecialchars($lastmod, ENT_XML1) . '</lastmod>' : '';
    echo "  <url><loc>{$loc}</loc>{$lm}</url>\n";
}
echo '</urlset>';
