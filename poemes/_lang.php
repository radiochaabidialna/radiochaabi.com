<?php
/**
 * Langue FR | AR | EN — module poemes
 * BDD qacidates :
 *   titre, titre_ar, titre_en
 *   refrain_fr, refrain_ar, refrain_en
 * sections :
 *   label_fr/ar/en, contenu_fr/ar/en (contenu_* peut être JSON [{type,texte}])
 */
declare(strict_types=1);

function qac_lang(): string
{
    static $done = false;
    static $lang = 'fr';
    if ($done) {
        return $lang;
    }
    $done = true;

    $raw = '';
    if (isset($_GET['lang']) && is_string($_GET['lang']) && $_GET['lang'] !== '') {
        $raw = $_GET['lang'];
    } elseif (!empty($_COOKIE['chaabi_lang'])) {
        $raw = (string) $_COOKIE['chaabi_lang'];
    }
    $raw = strtolower(substr(trim($raw), 0, 2));
    if (!in_array($raw, ['fr', 'ar', 'en'], true)) {
        $raw = 'fr';
    }
    $lang = $raw;

    if (!headers_sent()) {
        setcookie('chaabi_lang', $lang, [
            'expires'  => time() + 365 * 86400,
            'path'     => '/',
            'secure'   => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
    }
    $_COOKIE['chaabi_lang'] = $lang;
    return $lang;
}

function qac_is_rtl(): bool
{
    return qac_lang() === 'ar';
}

/** URL courante avec ?lang=xx (garde les autres params). */
function qac_lang_url(string $lang): string
{
    $lang = in_array($lang, ['fr', 'ar', 'en'], true) ? $lang : 'fr';
    $uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
    $parts = parse_url($uri);
    $path = $parts['path'] ?? '/';
    $query = [];
    if (!empty($parts['query'])) {
        parse_str($parts['query'], $query);
    }
    $query['lang'] = $lang;
    return $path . '?' . http_build_query($query);
}

/**
 * Champ localisé.
 * FR : titre (colonne de base) puis titre_fr
 * EN : titre_en puis titre
 * AR : titre_ar puis titre
 */
function qac_pick(array $row, string $base, ?string $forceLang = null): string
{
    $lang = $forceLang ?? qac_lang();
    if ($lang === 'en') {
        $keys = [$base . '_en', $base . '_fr', $base, $base . '_ar'];
    } elseif ($lang === 'ar') {
        $keys = [$base . '_ar', $base, $base . '_fr', $base . '_en'];
    } else {
        $keys = [$base, $base . '_fr', $base . '_en', $base . '_ar'];
    }
    foreach ($keys as $k) {
        if (!array_key_exists($k, $row) || $row[$k] === null) {
            continue;
        }
        $v = trim((string) $row[$k]);
        if ($v !== '') {
            return $v;
        }
    }
    return '';
}

function qac_ui(string $key): string
{
    static $ui = [
        'fr' => [
            'catalog' => 'Catalogue', 'interpretes' => 'Interprètes', 'auteurs' => 'Auteurs',
            'themes' => 'Thèmes', 'glossaire' => 'Glossaire', 'radio' => '← Radio',
            'search' => 'Rechercher', 'reset' => 'Réinitialiser',
            'sort_az' => 'Titre A–Z', 'sort_recent' => 'Plus récents', 'sort_views' => 'Plus vues',
            'audio_only' => 'Audio seulement', 'listen' => 'Écouter', 'share' => 'Partager',
            'all_themes' => 'Tous les thèmes', 'all_interp' => 'Tous les interprètes',
            'all_auteurs' => 'Tous les auteurs', 'theme' => 'Thème', 'interprete' => 'Interprète',
            'auteur' => 'Auteur', 'sort' => 'Tri',
        ],
        'ar' => [
            'catalog' => 'الكتالوج', 'interpretes' => 'المؤدون', 'auteurs' => 'الشعراء',
            'themes' => 'المواضيع', 'glossaire' => 'المعجم', 'radio' => '← الراديو',
            'search' => 'بحث', 'reset' => 'إعادة',
            'sort_az' => 'العنوان', 'sort_recent' => 'الأحدث', 'sort_views' => 'مشاهدات',
            'audio_only' => 'صوت فقط', 'listen' => 'استمع', 'share' => 'مشاركة',
            'all_themes' => 'كل المواضيع', 'all_interp' => 'كل المؤدين',
            'all_auteurs' => 'كل الشعراء', 'theme' => 'موضوع', 'interprete' => 'مؤدي',
            'auteur' => 'شاعر', 'sort' => 'ترتيب',
        ],
        'en' => [
            'catalog' => 'Catalog', 'interpretes' => 'Performers', 'auteurs' => 'Authors',
            'themes' => 'Themes', 'glossaire' => 'Glossary', 'radio' => '← Radio',
            'search' => 'Search', 'reset' => 'Reset',
            'sort_az' => 'Title A–Z', 'sort_recent' => 'Most recent', 'sort_views' => 'Most viewed',
            'audio_only' => 'Audio only', 'listen' => 'Listen', 'share' => 'Share',
            'all_themes' => 'All themes', 'all_interp' => 'All performers',
            'all_auteurs' => 'All authors', 'theme' => 'Theme', 'interprete' => 'Performer',
            'auteur' => 'Author', 'sort' => 'Sort',
        ],
    ];
    $lang = qac_lang();
    return $ui[$lang][$key] ?? $ui['fr'][$key] ?? $key;
}
