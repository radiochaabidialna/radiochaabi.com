<?php
declare(strict_types=1);
/**
 * podcast-feed.php — Flux RSS Podcast (RSS 2.0 + namespace iTunes) des émissions.
 *
 * POURQUOI : depuis la fermeture de Google Podcasts (1er janvier 2025),
 * l'affichage « podcast » dans la Search passe par l'enregistrement de
 * l'émission sur une plateforme tierce (Apple Podcasts, Spotify, Amazon
 * Music…). Toutes lisent ce même fichier : c'est le billet d'entrée unique,
 * et le lien <link rel="alternate"> de la coquille le fait découvrir
 * automatiquement aux agrégateurs qui crawlent le site.
 *
 * URL publique : https://www.radiochaabi.com/feed.xml
 * (règle .htaccess : « RewriteRule ^feed\.xml$ podcast-feed.php [L] »).
 * Généré à chaud depuis la BDD — aucun fichier à maintenir, jamais périmé.
 */

header('Content-Type: application/rss+xml; charset=UTF-8');
header('Cache-Control: public, max-age=3600');
header('X-Robots-Tag: noindex, follow', true);

require_once __DIR__ . '/config/bootstrap.php';
$pdo = chaabi_pdo();

/* ── Origine absolue : www explicite en prod, URL locale sinon ── */
$host   = strtolower((string) ($_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? 'localhost'));
$isProd = strpos($host, 'radiochaabi.com') !== false;
if ($isProd) {
    $origin = 'https://www.radiochaabi.com';
    $dir    = '';
} else {
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $origin = $scheme . '://' . $host;
    $appDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    if ($appDir !== '' && ($appDir[0] !== '/' || preg_match('#^[a-z]:#i', $appDir))) $appDir = '';
    $dir = $appDir;
}

/** URL absolue d'un média, segments encodés (les MP3 portent des espaces !). */
function feedMediaUrl(string $origin, string $dir, ?string $path): ?string
{
    $path = trim((string) $path);
    if ($path === '') return null;
    if (preg_match('#^https?://#i', $path)) return $path;
    $enc = implode('/', array_map('rawurlencode', explode('/', ltrim($path, '/'))));
    return $origin . $dir . '/' . $enc;
}

function feedEsc(?string $s): string
{
    return htmlspecialchars(trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', (string) $s)), ENT_QUOTES, 'UTF-8');
}

/** Titre d'épisode : titre réel + numéro explicite si absent du titre. */
function feedTitle(array $r): string
{
    $t   = trim((string) ($r['titre'] ?: $r['titre_fr'] ?: ''));
    $num = $r['numero_emission'] !== null && $r['numero_emission'] !== '' ? (int) $r['numero_emission'] : null;
    if ($num !== null && ($t === '' || !preg_match('/\b' . $num . '\b/u', $t))) {
        $t = $t === '' ? "Émission n°{$num}" : "{$t} — N°{$num}";
    }
    return $t !== '' ? $t : 'Émission Radio Chaabi';
}

$stmt = $pdo->query(
    "SELECT id, numero_emission, titre, titre_fr, description, description_fr, meta_description,
            audio, image, thumbnail, duree, date_emission, published_at
     FROM emissions
     WHERE status = 'published' AND audio IS NOT NULL AND audio <> ''
     ORDER BY COALESCE(date_emission, published_at) DESC
     LIMIT 100"
);
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

$siteUrl    = $origin . $dir . '/';
$seriesUrl  = $origin . $dir . '/emissions';
$coverUrl   = feedMediaUrl($origin, $dir, '/music/images/podcast-cover.jpg'); // 1400x1400 JPEG (norme Apple)
$now        = gmdate('r');

$OUT = [];
$OUT[] = '<?xml version="1.0" encoding="UTF-8"?>';
$OUT[] = '<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">';
$OUT[] = '<channel>';
$OUT[] = '  <title>Radio Chaabi — Émissions</title>';
$OUT[] = '  <link>' . feedEsc($seriesUrl) . '</link>';
$OUT[] = '  <atom:link href="' . feedEsc($origin . $dir . '/feed.xml') . '" rel="self" type="application/rss+xml" />';
$OUT[] = "  <description>Archive des émissions chaâbi de Radio Chaabi : entretien avec les maâlem, qacidates, hawzi et patrimoine musical algérien. Chaque semaine, la réécoute intégrale de l'enregistrement. Alger, Chaabi Dialna.</description>";
$OUT[] = '  <language>fr</language>';
$OUT[] = '  <copyright>© 2026 Radio Chaabi — Chaabi Dialna</copyright>';
$OUT[] = '  <managingEditor>contact@radiochaabi.com (Radio Chaabi)</managingEditor>';
$OUT[] = '  <webMaster>contact@radiochaabi.com (Radio Chaabi)</webMaster>';
$OUT[] = '  <pubDate>' . $now . '</pubDate>';
$OUT[] = '  <lastBuildDate>' . $now . '</lastBuildDate>';
$OUT[] = '  <docs>https://podcast-rss-schema.org/</docs>';
$OUT[] = '  <generator>radiochaabi.com — podcast-feed.php</generator>';
$OUT[] = '  <itunes:author>Radio Chaabi</itunes:author>';
$OUT[] = "  <itunes:summary>Le chaâbi algérien vivant : émissions d'archive animées par Mahfoud, invités maâlem, poésies qacidate et musique populaire. Nouvel épisode chaque semaine.</itunes:summary>";
$OUT[] = '  <itunes:explicit>false</itunes:explicit>';
$OUT[] = '  <itunes:type>episodic</itunes:type>';
$OUT[] = '  <itunes:category text="Music" />';
$OUT[] = '  <itunes:image href="' . feedEsc($coverUrl) . '" />';

foreach ($rows as $r) {
    $epUrl   = $origin . $dir . '/emissions/' . (int) $r['id'];
    $audio   = feedMediaUrl($origin, $dir, $r['audio']);
    if (!$audio) continue;

    /* RFC 2822 (GMT) à partir de date_emission, sinon published_at, sinon maintenant. */
    $ts = 0;
    foreach (['date_emission', 'published_at'] as $f) {
        if (!empty($r[$f])) { $t = strtotime((string) $r[$f]); if ($t) { $ts = $t; break; } }
    }
    $pub = $ts ? gmdate('r', $ts) : $now;

    $img = null;
    foreach (['image', 'thumbnail'] as $f) {
        if (!empty($r[$f])) { $img = feedMediaUrl($origin, $dir, $r[$f]); if ($img) break; }
    }
    $img = $img ?: $coverUrl;

    $descSrc = trim((string) ($r['meta_description'] ?: $r['description_fr'] ?: $r['description'] ?: ''));
    $desc    = mb_substr(feedEsc($descSrc !== '' ? $descSrc : feedTitle($r) . ' — émission chaâbi de Radio Chaabi.'), 0, 3000);

    /* Longueur du fichier pour l'enclosure (informative ; si inaccessible, on omet). */
    $len   = 0;
    $local = __DIR__ . '/' . ltrim(preg_replace('#^https?://[^/]+#i', '', (string) $r['audio']), '/');
    $local = str_replace('/', DIRECTORY_SEPARATOR, rawurldecode($local));
    if (is_file($local)) $len = (int) filesize($local);

    $OUT[] = '  <item>';
    $OUT[] = '    <title>' . feedEsc(feedTitle($r)) . '</title>';
    $OUT[] = '    <description>' . $desc . '</description>';
    $OUT[] = '    <link>' . feedEsc($epUrl) . '</link>';
    $OUT[] = '    <guid isPermaLink="true">' . feedEsc($epUrl) . '</guid>';
    $OUT[] = '    <pubDate>' . $pub . '</pubDate>';
    $OUT[] = '    <itunes:title>' . feedEsc(feedTitle($r)) . '</itunes:title>';
    $OUT[] = '    <itunes:summary>' . $desc . '</itunes:summary>';
    $OUT[] = '    <itunes:author>Radio Chaabi</itunes:author>';
    $OUT[] = '    <itunes:episodeType>full</itunes:episodeType>';
    if ($r['numero_emission'] !== null && $r['numero_emission'] !== '') {
        $OUT[] = '    <itunes:episode>' . (int) $r['numero_emission'] . '</itunes:episode>';
    }
    $OUT[] = '    <itunes:image href="' . feedEsc($img) . '" />';
    if (!empty($r['duree'])) $OUT[] = '    <itunes:duration>' . feedEsc((string) $r['duree']) . '</itunes:duration>';
    $OUT[] = '    <itunes:explicit>false</itunes:explicit>';
    $OUT[] = '    <enclosure url="' . feedEsc($audio) . '"'
           . ($len ? ' length="' . $len . '"' : '')
           . ' type="audio/mpeg" />';
    $OUT[] = '  </item>';
}

$OUT[] = '</channel>';
$OUT[] = '</rss>';
echo implode("\n", $OUT);
