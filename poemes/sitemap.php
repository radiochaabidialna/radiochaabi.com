<?php
/**
 * SITEMAP XML du module (généré à la volée, lecture seule).
 * URL : /poemes/sitemap.xml
 */
declare(strict_types=1);
require_once __DIR__ . '/_core.php';

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: no-cache, must-revalidate');

/* 14/10 : base HTTPS www en prod comme partout (le sitemap envoyé à Google
   ne doit JAMAIS contenir http:// ou une URL sans www qui 301-redirecte). */
$base = (stripos($_SERVER['HTTP_HOST'] ?? '', 'radiochaabi.com') !== false)
    ? 'https://www.radiochaabi.com'
    : 'http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
$f    = get_facets();
$list = get_liste(['sort' => 'recent']);

/* lastmod réel des pages statiques : date de dernière modif du fichier source. */
function sm_file_lm(string ...$paths): ?string {
    $max = null;
    foreach ($paths as $rel) {
        $file = __DIR__ . '/' . $rel;
        if (!is_file($file)) { continue; }
        $t = filemtime($file);
        if ($t !== false && ($max === null || $t > $max)) { $max = $t; }
    }
    return $max !== null ? date('Y-m-d', $max) : null;
}
$lmIndex      = sm_file_lm('index.php');
$lmInterp     = sm_file_lm('interpretes.php');
$lmThemes     = sm_file_lm('themes.php');
$lmGlossaire  = sm_file_lm('glossaire.php');
$lmAPropos    = sm_file_lm('apropos.php');
$lmAuteurs    = sm_file_lm('auteurs.php');

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc><?= h($base . page_url()) ?></loc><?php if ($lmIndex !== null): ?><lastmod><?= h($lmIndex) ?></lastmod><?php endif; ?></url>
  <url><loc><?= h($base . page_url('interpretes')) ?></loc><?php if ($lmInterp !== null): ?><lastmod><?= h($lmInterp) ?></lastmod><?php endif; ?></url>
  <url><loc><?= h($base . page_url('themes')) ?></loc><?php if ($lmThemes !== null): ?><lastmod><?= h($lmThemes) ?></lastmod><?php endif; ?></url>
  <url><loc><?= h($base . page_url('glossaire')) ?></loc><?php if ($lmGlossaire !== null): ?><lastmod><?= h($lmGlossaire) ?></lastmod><?php endif; ?></url>
  <url><loc><?= h($base . page_url('apropos')) ?></loc><?php if ($lmAPropos !== null): ?><lastmod><?= h($lmAPropos) ?></lastmod><?php endif; ?></url>
<?php foreach ($list as $r): ?>
  <url>
    <loc><?= h($base . page_url('q/' . rawurlencode($r['slug']))) ?></loc>
    <?php if (!empty($r['created_at'])): ?><lastmod><?= h(substr((string) $r['created_at'], 0, 10)) ?></lastmod><?php endif; ?>
  </url>
<?php endforeach; ?>
<?php foreach ($f['interpretes'] as $i): ?>
  <url><loc><?= h($base . page_url('interprete/' . rawurlencode($i['nom']))) ?></loc></url>
<?php endforeach; ?>
<?php foreach ($f['themes'] as $t): ?>
  <!-- 26/10 : il n'existe pas de page /poemes/theme/<nom> (aucune règle
       .htaccess, pas de theme.php) — ces URLs tombaient dans la coquille
       SPA : bruit de crawl + « détecté-non indexé ». Le filtre par thème
       vit sur la liste index.php?theme=…, dont la canonical est le self
       (list_url conserve le paramètre). -->
  <url><loc><?= h($base . page_url() . '?theme=' . rawurlencode((string) $t['nom'])) ?></loc><?php if ($lmIndex !== null): ?><lastmod><?= h($lmIndex) ?></lastmod><?php endif; ?></url>
<?php endforeach; ?>
<?php if (!empty($f['auteurs'])): ?>
  <url><loc><?= h($base . page_url('auteurs')) ?></loc><?php if ($lmAuteurs !== null): ?><lastmod><?= h($lmAuteurs) ?></lastmod><?php endif; ?></url>
<?php foreach ($f['auteurs'] as $a): ?>
  <url><loc><?= h($base . page_url('auteur/' . rawurlencode($a['nom']))) ?></loc></url>
<?php endforeach; ?>
<?php endif; ?>
</urlset>
