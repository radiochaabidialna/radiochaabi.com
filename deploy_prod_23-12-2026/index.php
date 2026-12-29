<?php
declare(strict_types=1);
/**
 * index.php - Coquille SPA servie avec métadonnées SEO par route.
 *
 * v1.2 (16/11/2026)
 * - Aucun opérateur logique OU (double barre verticale) dans ce fichier.
 *   Toute condition a ete reecrite avec des blocs if separees ou des &&
 *   (evite les erreurs de copier-coller type "\vert").
 * - Cache APCu sur la coquille index.html (cle = md5 du fichier).
 * - OG/Twitter complets : og:type, twitter:card, article:published_time.
 * - Correctifs precedents conserves :
 *     a. 301 non-www -> www et HTTP -> HTTPS (blocs separees)
 *     b. detection stricte de l'hote + liste blanche locale
 *     c. fallback JSON-LD si #ld-page est absent
 *     d. canonical brute separee de la version echappee
 *     e. slugs encodes avec rawurlencode
 *     f. X-Robots-Tag noindex sur les vraies 404
 *     g. echappement de $dir dans les href reecrits
 */

/* Coquille : index.html lu a chaud, avec cache APCu si disponible */
$shellPath = __DIR__ . '/index.html';
if (!is_readable($shellPath)) {
    http_response_code(500);
    exit('coquille introuvable');
}

$shellCacheKey = 'rc_shell_' . md5_file($shellPath);
$shell = '';

if (function_exists('apcu_fetch')) {
    /* APCu disponible : cache memoire */
    $cached = apcu_fetch($shellCacheKey);
    if ($cached === false) {
        $shell = (string) file_get_contents($shellPath);
        apcu_store($shellCacheKey, $shell, 3600);
    } else {
        $shell = (string) $cached;
    }
} else {
    /* Fallback cache disque : /tmp d'abord, puis dossier local si echec */
    $cacheDir = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'rc_shell_cache';

    $cacheDirTempOK = true;
    if (!is_dir($cacheDir)) {
        $cacheDirTempOK = false;
    }
    if (!is_writable($cacheDir)) {
        $cacheDirTempOK = false;
    }
    if ($cacheDirTempOK === false) {
        $cacheDir = __DIR__ . DIRECTORY_SEPARATOR . 'cache_rc';
    }

    $cacheFile = $cacheDir . DIRECTORY_SEPARATOR . $shellCacheKey . '.tmp';

    if (is_file($cacheFile)) {
        $cached = (string) @file_get_contents($cacheFile);
        if ($cached !== '') {
            $shell = $cached;
        }
    }

    if ($shell === '') {
        $shell = (string) file_get_contents($shellPath);

        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0777, true);
        }
        if (is_dir($cacheDir) && is_writable($cacheDir)) {
            $tmp = $cacheFile . '.' . bin2hex(random_bytes(4)) . '.tmp';
            if (@file_put_contents($tmp, $shell, LOCK_EX) !== false) {
                @rename($tmp, $cacheFile);
            }
        }
    }
}

if ($shell === '') {
    $shell = (string) file_get_contents($shellPath);
}

/* Route courante (pathname, sous-dossier local deduit) */
$uri = (string) (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
$uri = rawurldecode($uri);
$appDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');

/* Garde-fou SAPI : chemin FILESYSTEM dans SCRIPT_NAME */
if ($appDir !== '') {
    if ($appDir[0] !== '/') {
        $appDir = '';
    } elseif (preg_match('#^[a-z]:#i', $appDir)) {
        $appDir = '';
    }
}
$route = $uri;
if ($appDir !== '' && stripos($route, $appDir) === 0) {
    $route = substr($route, strlen($appDir));
}
$route = '/' . ltrim($route, '/');
$route = '/' . trim(preg_replace('#/+#', '/', $route), '/');

/* Hote strict (pas de strpos laxiste) */
$host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? 'localhost'));
$isProd = in_array($host, ['radiochaabi.com', 'www.radiochaabi.com'], true);

/* Detection HTTPS (direct ou derriere proxy) */
$httpsPublic = false;
if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
    $httpsPublic = true;
}
if (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https') {
    $httpsPublic = true;
}

if ($isProd) {
    /* 1. non-www -> www : 301 permanent */
    if ($host !== 'www.radiochaabi.com') {
        http_response_code(301);
        header('Location: https://www.radiochaabi.com' . ($_SERVER['REQUEST_URI'] ?? '/'));
        exit;
    }
    /* 2. HTTP -> HTTPS : 301 permanent */
    if (!$httpsPublic) {
        http_response_code(301);
        header('Location: https://www.radiochaabi.com' . ($_SERVER['REQUEST_URI'] ?? '/'));
        exit;
    }
    $origin = 'https://www.radiochaabi.com';
    $dir = '';
} else {
    /* Liste blanche locale : jamais d'hote inconnu dans $origin */
    $localHosts = ['localhost', '127.0.0.1', '::1', 'radiochaabi.local'];
    if (!in_array($host, $localHosts, true)) {
        $host = 'localhost';
    }
    $origin = ($httpsPublic ? 'https' : 'http') . '://' . $host;
    $dir = $appDir; /* WAMP : conserve /sous-dossier/ */
}

/* Canonical : version brute (JSON-LD) + version echappee (HTML) */
function rcEncodePath(string $path): string
{
    /* Conserver le slash initial : les canoniques sont construites par
       concatenation ($origin . $basePath . $route). Sans lui on obtenait
       « http://localhostteste_deploie/projetartistes » en local, et
       « https://www.radiochaabi.comartistes » en production. */
    $lead = strncmp($path, '/', 1) === 0 ? '/' : '';
    return $lead . implode('/', array_map('rawurlencode', explode('/', trim($path, '/'))));
}
$basePath = '';
if ($dir !== '') {
    $basePath = rtrim(rcEncodePath($dir), '/');
}
$canonicalRaw = $origin . $basePath . ($route === '/' ? '/' : rcEncodePath($route));

/* Dedupliquement qacidates : canonique = /poemes/ */
$qacLists = [
    '/qacidates' => '',
    '/qacidates/glossaire' => 'glossaire',
    '/qacidates/interpretes' => 'interpretes',
    '/qacidates/auteurs' => 'auteurs',
    '/qacidates/themes' => 'themes',
];
$noindex = ($route === '/ma-radio' || $route === '/recherche');
if (preg_match('#^/qacidates/(interpretes|auteurs|themes)/[^/]+$#', $route)) {
    $noindex = true;
}
if (isset($qacLists[$route])) {
    $canonicalRaw = $origin . $basePath . '/poemes/' . $qacLists[$route];
} elseif (preg_match('#^/qacidates/([A-Za-z0-9][A-Za-z0-9_-]*)$#', $route, $mq)
         && !in_array($mq[1], ['interpretes', 'auteurs', 'themes', 'glossaire'], true)) {
    $canonicalRaw = $origin . $basePath . '/poemes/q/' . rawurlencode($mq[1]);
}
$canonical = htmlspecialchars($canonicalRaw, ENT_QUOTES);

/* Validation des routes (vraies 404) */
$STATIC_ROUTES = [
    '/', '/onair', '/chansons', '/top', '/artistes', '/emissions', '/interviews',
    '/qacidates', '/qacidates/interpretes', '/qacidates/auteurs',
    '/qacidates/themes', '/qacidates/glossaire', '/bouqalla', '/dedicaces',
    '/ma-radio', '/commentaires', '/contacts', '/recherche', '/infos',
];

$pdo = null;
try {
    require_once __DIR__ . '/config/bootstrap.php';
    $pdo = chaabi_pdo();
} catch (Throwable $e) {
    $pdo = null; /* hors ligne : coquille sans verification ni LD */
}

$notFound = false;
$fiche = null;   /* ['kind' => artiste|emission|qacidate, 'row' => ...] */
$isFiche = false;

if (in_array($route, $STATIC_ROUTES, true)) {
    /* route de liste / accueil : rien a verifier */
} elseif ($route === '/invites') {
    /* liste des invites : toujours valide */
} elseif (preg_match('#^/invites/([^/]+)$#', $route, $m)) {
    /* fiche invite : valide seulement si le nom existe en base (invite
       externe ou artiste), comme get_guest_complet. Sinon vraie 404
       noindex : une URL inventee ne doit pas etre indexee. BDD muette :
       on ne 404 pas. */
    if ($pdo) {
        $invNom = $m[1];
        try {
            $st = $pdo->prepare('SELECT 1 FROM emission_invites
                                 WHERE invite_externe_nom = ? OR invite_externe_nom_ar = ? OR invite_externe_nom_en = ?
                                 LIMIT 1');
            $st->execute([$invNom, $invNom, $invNom]);
            $invOk = (bool) $st->fetchColumn();
            if (!$invOk) {
                $stA = $pdo->prepare('SELECT 1 FROM artistes
                                      WHERE COALESCE(is_deleted, 0) = 0 AND (nom = ? OR nom_ar = ? OR nom_en = ?)
                                      LIMIT 1');
                $stA->execute([$invNom, $invNom, $invNom]);
                $invOk = (bool) $stA->fetchColumn();
            }
            if (!$invOk) {
                $notFound = true;
            }
        } catch (Throwable $e) {
            /* BDD muette : on ne 404 pas */
        }
    }
} elseif (preg_match('#^/qacidates/(interpretes|auteurs|themes)/[A-Za-z0-9_-]+$#', $route)) {
    /* facettes qacidate : valides par construction */
} elseif (preg_match('#^/artistes/(\d+)$#', $route, $m)) {
    $isFiche = true;
    if ($pdo) {
        try {
            $st = $pdo->prepare('SELECT id, nom, nom_ar, nom_en, bio, meta_description, image, thumbnail
                                 FROM artistes WHERE id = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1');
            $st->execute([(int)$m[1]]);
            $row = $st->fetch();
            if ($row) {
                $fiche = ['kind' => 'artiste', 'row' => $row];
            } else {
                $notFound = true;
            }
        } catch (Throwable $e) {
            /* BDD muette : on ne 404 pas */
        }
    }
} elseif (preg_match('#^/emissions/(\d+)$#', $route, $m)) {
    $isFiche = true;
    if ($pdo) {
        try {
            $st = $pdo->prepare('SELECT id, numero_emission, titre, titre_en, date_emission, duree,
                                        image, thumbnail, audio, description, description_en, meta_description
                                 FROM emissions WHERE id = ? LIMIT 1');
            $st->execute([(int)$m[1]]);
            $row = $st->fetch();
            if ($row) {
                $fiche = ['kind' => 'emission', 'row' => $row];
            } else {
                $notFound = true;
            }
        } catch (Throwable $e) {
            /* idem */
        }
    }
} elseif (preg_match('#^/qacidates/([A-Za-z0-9][A-Za-z0-9_-]*)$#', $route, $m)
         && !in_array($m[1], ['interpretes', 'auteurs', 'themes', 'glossaire'], true)) {
    $isFiche = true;
    if ($pdo) {
        try {
            $st = $pdo->prepare('SELECT id, slug, titre, titre_en, sous_titre, auteur, interprete,
                                        image, thumbnail, audio, duree, meta_description
                                 FROM qacidates WHERE slug = ? AND COALESCE(is_deleted, 0) = 0 LIMIT 1');
            $st->execute([$m[1]]);
            $row = $st->fetch();
            if ($row) {
                $fiche = ['kind' => 'qacidate', 'row' => $row];
            } else {
                $notFound = true;
            }
        } catch (Throwable $e) {
            /* idem */
        }
    }
} else {
    /* Tout le reste : vraie 404 */
    $notFound = true;
}

if ($notFound) {
    http_response_code(404);
    header('Content-Type: text/html; charset=UTF-8');
    header('Cache-Control: no-cache, must-revalidate');
    header('X-Robots-Tag: noindex, nofollow');
    /* Coquille 404 : titre, description et robots propres avant le routeur.
       Le JS affiche ensuite la page « introuvable » (renderNotFound). */
    $notFoundDesc = 'La page que vous cherchez n’existe pas ou a été déplacée.';
    $shell = preg_replace('/<title>[^<]*<\/title>/', '<title>Page introuvable — Radio Chaabi</title>', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta name="description" content=")[^"]*"/', '$1' . htmlspecialchars($notFoundDesc, ENT_QUOTES) . '"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta name="robots" content=")[^"]*"/', '$1noindex, follow"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta name="googlebot" content=")[^"]*"/', '$1noindex, follow"', $shell, 1) ?? $shell;
    echo $shell;
    exit;
}

/* 1. Canonical auto-referente + og:url */
$shell = preg_replace(
    '/<link rel="canonical" href="[^"]*"/',
    '<link rel="canonical" href="' . $canonical . '"',
    $shell,
    1
);
$shell = preg_replace(
    '/(<meta property="og:url" content=")[^"]*"/',
    '$1' . $canonical . '"',
    $shell,
    1
);

/* 1ter. noindex serveur pour /ma-radio, /recherche et facettes dupliquees */
if ($noindex) {
    header('X-Robots-Tag: noindex, follow');
    $shell = preg_replace(
        '/<meta name="robots" content="[^"]*"/',
        '<meta name="robots" content="noindex, follow"', $shell, 1
    ) ?? $shell;
    $shell = preg_replace(
        '/<meta name="googlebot" content="[^"]*"/',
        '<meta name="googlebot" content="noindex, follow"', $shell, 1
    ) ?? $shell;
}

/* 2. href="#/..." -> URL propre crawlable */
$dirAttr = htmlspecialchars($dir, ENT_QUOTES);
$shell = preg_replace_callback(
    '/href="#\/([^"]*)"/',
    static function (array $m) use ($dirAttr): string {
        $routePath = '/' . ltrim($m[1], '/');
        $attr = htmlspecialchars($routePath, ENT_QUOTES);
        return 'href="' . $dirAttr . $attr . '" data-route-path="' . $attr . '"';
    },
    $shell
);

/* 4. Enrichissement des fiches (serveur) */

/** URL absolue d'un media. */
function rcMediaUrl(string $origin, string $dir, ?string $path): ?string
{
    $path = trim((string)$path);
    if ($path === '') return null;
    if (preg_match('#^https?://#i', $path)) return $path;
    $enc = implode('/', array_map('rawurlencode', explode('/', ltrim($path, '/'))));
    return $origin . $dir . '/' . $enc;
}

/** 1:00:46 -> PT1H0M46S, 59:56 -> PT59M56S, 46 -> PT46S. */
function rcIsoDuration(?string $d): ?string
{
    $d = trim((string)$d);
    if ($d === '') {
        return null;
    }
    if (!preg_match('/^\d{1,3}(:\d{1,2}){0,2}$/', $d)) {
        return null;
    }
    $p = array_map('intval', explode(':', $d));
    if (count($p) === 3) {
        return sprintf('PT%dH%02dM%02dS', $p[0], $p[1], $p[2]);
    }
    if (count($p) === 2) {
        return sprintf('PT%dM%02dS', $p[0], $p[1]);
    }
    return 'PT' . $p[0] . 'S';
}

function rcClip(?string $s, int $n = 300): string
{
    $s = trim(preg_replace('/\s+/u', ' ', strip_tags((string)$s)));
    return function_exists('mb_substr') ? mb_substr($s, 0, $n) : substr($s, 0, $n);
}

$DEFAULT_IMG = $origin . $dir . '/media/og/og-default.jpg';

/* 3. Métadonnées des routes statiques (HTML brut, avant exécution du JS).
      Libellés FR identiques à seo.js / i18n.js pour éviter tout écart
      entre le HTML servi et ce que le routeur applique ensuite. Les fiches
      (artiste, émission, qacidate) gardent leur bloc dédié ci-dessous. */
/* Textes partagés par plusieurs routes : une seule définition à maintenir.
   Mêmes valeurs que qac_lead et emissions_lead dans i18n.js. */
$qacLead = 'Le fonds qacidate se parcourt aussi par interprète, par auteur, par thème et par mot — le texte compte autant que l’audio.';
$emissionsLead = 'Nos émissions hebdomadaires : histoire, rencontres et musique.';

$staticMeta = [
    '/'                      => ['Accueil', 'Chansons, émissions, interviews et qacidates du patrimoine chaâbi. Écoute en ligne.'],
    '/onair'                 => ['À l\'antenne', 'Direct, sélection du moment et auditeurs connectés.'],
    '/recherche'             => ['Rechercher', 'Entrez un titre, un artiste ou un poème : la recherche se lance pendant la frappe. Pour une émission par son numéro exact, tapez #9 (le # évite de confondre 9 avec 19).'],
    '/chansons'              => ['Chansons', 'Le répertoire chaâbi : écoutez les titres les plus demandés.'],
    '/top'                   => ['Top écoutes', 'Le classement des titres que nos auditeurs écoutent le plus.'],
    '/artistes'              => ['Artistes', 'Les voix du chaâbi algérien — portraits, répertoires et émissions.'],
    '/emissions'             => ['Émissions', $emissionsLead],
    '/interviews'            => ['Interviews', 'Paroles d’artistes, d’auteurs et de figures du chaâbi.'],
    '/qacidates'             => ['Qacidates', $qacLead],
    '/qacidates/interpretes' => ['Interprètes', $qacLead],
    '/qacidates/auteurs'     => ['Auteurs', $qacLead],
    '/qacidates/themes'      => ['Thèmes', $qacLead],
    '/qacidates/glossaire'   => ['Glossaire', $qacLead],
    '/bouqalla'              => ['Bouqalla', 'Une bouqalla par jour — arabe, phonétique, français et anglais.'],
    '/dedicaces'             => ['Dédicaces', 'Envoyez un mot, une pensée, une chanson à ceux que vous aimez.'],
    '/ma-radio'              => ['Ma radio', 'Vos favoris et vos écoutes récentes — conservés sur cet appareil.'],
    '/commentaires'          => ['Commentaires', 'Ce que les auditeurs disent de Radio Chaabi.'],
    '/contacts'              => ['Contact', 'Une question, une suggestion ? Écrivez-nous.'],
    '/infos'                 => ['Infos', 'Toutes les infos et les rendez-vous de Radio Chaabi, avec leur date.'],
];

$metaTitle = null;
$metaDesc = null;
if (!$isFiche) {
    if (isset($staticMeta[$route])) {
        $metaLabel = $staticMeta[$route][0];
        $metaDesc = $staticMeta[$route][1];
        $metaTitle = $metaLabel . ' — Radio Chaabi';
    } elseif ($route === '/invites' || preg_match('#^/invites/[^/]+$#', $route)) {
        $metaTitle = 'Émissions — Radio Chaabi';
        $metaDesc = $emissionsLead;
    } elseif (preg_match('#^/qacidates/(interpretes|auteurs|themes)/[^/]+$#', $route, $facetMatch)) {
        /* Facettes qacidate (noindex) : même libellé et même texte que la
           liste parente, comme le fait le routeur JS. */
        $facetLabels = ['interpretes' => 'Interprètes', 'auteurs' => 'Auteurs', 'themes' => 'Thèmes'];
        $metaTitle = $facetLabels[$facetMatch[1]] . ' — Radio Chaabi';
        $metaDesc = $qacLead;
    }
}

if ($metaTitle !== null && $metaDesc !== null) {
    $escTitle = htmlspecialchars($metaTitle, ENT_QUOTES);
    $escDesc = htmlspecialchars($metaDesc, ENT_QUOTES);
    $escImg = htmlspecialchars($DEFAULT_IMG, ENT_QUOTES);

    $shell = preg_replace_callback(
        '/<title>[^<]*<\/title>/',
        static function () use ($escTitle): string {
            return '<title>' . $escTitle . '</title>';
        },
        $shell,
        1
    ) ?? $shell;

    $metaPairs = [
        ['name', 'description', $escDesc],
        ['property', 'og:title', $escTitle],
        ['property', 'og:description', $escDesc],
        ['property', 'og:image', $escImg],
        ['property', 'og:type', 'website'],
        ['name', 'twitter:card', 'summary_large_image'],
        ['name', 'twitter:title', $escTitle],
        ['name', 'twitter:description', $escDesc],
        ['name', 'twitter:image', $escImg],
    ];
    foreach ($metaPairs as $pair) {
        $attr = $pair[0];
        $key = $pair[1];
        $value = $pair[2];
        $pattern = '/<meta ' . preg_quote($attr, '/') . '="' . preg_quote($key, '/') . '" content="[^"]*"\s*\/?>/';
        $tag = '<meta ' . $attr . '="' . $key . '" content="' . $value . '">';
        if (preg_match($pattern, $shell)) {
            $shell = preg_replace_callback(
                $pattern,
                static function () use ($tag): string {
                    return $tag;
                },
                $shell,
                1
            ) ?? $shell;
        } elseif (($pos = stripos($shell, '</head>')) !== false) {
            $shell = substr_replace($shell, '  ' . $tag . "\n", $pos, 0);
        }
    }

    /* JSON-LD de la route statique : WebPage + fil d'Ariane, pour remplacer
       le JSON-LD de l'accueil (WebSite / Organization / RadioStation).
       Même forme que renderJsonLd() dans seo.js, qui réécrit ensuite
       #ld-page avec la langue active. L'accueil garde son JSON-LD. */
    if ($route !== '/') {
        $bcItems = [
            ['@type' => 'ListItem', 'position' => 1, 'name' => 'Accueil', 'item' => $origin . $basePath . '/'],
        ];
        $segs = array_values(array_filter(explode('/', $route), static function (string $s): bool {
            return $s !== '';
        }));
        $segLabels = [
            'qacidates' => 'Qacidates',
            'interpretes' => 'Interprètes',
            'auteurs' => 'Auteurs',
            'themes' => 'Thèmes',
            'invites' => 'Émissions',
        ];
        $isFacetFiche = (bool) preg_match('#^/qacidates/(interpretes|auteurs|themes)/[^/]+$#', $route);
        $isInviteFiche = (bool) preg_match('#^/invites/[^/]+$#', $route);
        $acc = '';
        $lastIdx = count($segs) - 1;
        foreach ($segs as $i => $seg) {
            $acc .= '/' . $seg;
            if ($i === $lastIdx && ($isFacetFiche || $isInviteFiche)) {
                /* Dernier maillon = nom de la facette ou de l'invité. */
                $bcName = ucfirst(str_replace('-', ' ', $seg));
            } elseif ($i === $lastIdx) {
                $bcName = (string) preg_replace('/ — Radio Chaabi$/', '', $metaTitle);
            } elseif (isset($segLabels[$seg])) {
                $bcName = $segLabels[$seg];
            } else {
                $bcName = ucfirst(str_replace('-', ' ', $seg));
            }
            /* Le dernier maillon d'une page canonique (ex. /qacidates →
               /poemes/) pointe vers l'URL canonique, comme le JSON-LD. */
            $bcUrl = $origin . $basePath . rcEncodePath($acc);
            if ($i === $lastIdx && !$isFacetFiche && !$isInviteFiche) {
                $bcUrl = $canonicalRaw;
            }
            $bcItems[] = [
                '@type' => 'ListItem',
                'position' => $i + 2,
                'name' => $bcName,
                'item' => $bcUrl,
            ];
        }
        $ldStatic = [
            '@context' => 'https://schema.org',
            '@graph' => [
                [
                    '@type' => 'WebPage',
                    '@id' => $canonicalRaw . '#webpage',
                    'url' => $canonicalRaw,
                    'name' => $metaTitle,
                    'description' => $metaDesc,
                    'inLanguage' => 'fr',
                    'isPartOf' => ['@id' => $origin . $dir . '/#website'],
                    'primaryImageOfPage' => ['@type' => 'ImageObject', 'url' => $DEFAULT_IMG],
                ],
                ['@type' => 'BreadcrumbList', 'itemListElement' => $bcItems],
            ],
        ];
        $ldStaticJson = json_encode($ldStatic, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
        if ($ldStaticJson !== false) {
            $ldTag = '<script type="application/ld+json" id="ld-page">' . $ldStaticJson . '</script>';
            $ldPattern = '/<script type="application\\/ld\\+json" id="ld-page">[\\s\\S]*?<\\/script>/';
            if (preg_match($ldPattern, $shell)) {
                $shell = preg_replace_callback(
                    $ldPattern,
                    static function () use ($ldTag): string {
                        return $ldTag;
                    },
                    $shell,
                    1
                ) ?? $shell;
            } elseif (($pos = stripos($shell, '</head>')) !== false) {
                $shell = substr_replace($shell, $ldTag . "\n", $pos, 0);
            }
        }
    }
}

if ($isFiche && $fiche) {
    $row = $fiche['row'];
    $title = '';
    $desc = '';
    $img = $DEFAULT_IMG;
    $graphExtra = [];
    $ogType = 'website';
    $twitterCard = 'summary';
    $publishedTime = '';

    if ($fiche['kind'] === 'artiste') {
        $title = (string)($row['nom'] ?: 'Artiste');
        $desc = rcClip($row['meta_description'] ?: $row['bio'] ?: 'Artiste chaabi algerien');
        $img = rcMediaUrl($origin, $dir, $row['image'] ?: $row['thumbnail']) ?? $DEFAULT_IMG;
        $ogType = 'profile';
        $twitterCard = 'summary';
        $graphExtra[] = [
            '@type' => 'Person',
            '@id' => $canonicalRaw . '#person',
            'name' => $row['nom'],
            'alternateName' => array_values(array_filter([$row['nom_ar'] ?? '', $row['nom_en'] ?? ''])),
            'description' => $desc,
            'image' => $img,
            'url' => $canonicalRaw,
        ];
    } elseif ($fiche['kind'] === 'emission') {
        $num = (int)($row['numero_emission'] ?? 0);
        $base = trim((string)($row['titre'] ?: 'Emission'));
        $title = $num > 0 ? $base . ' - Emission n.' . $num : $base;
        $desc = rcClip($row['meta_description'] ?: $row['description_en'] ?: $row['description'] ?: 'Emission de chaabi archivee par Radio Chaabi.');
        $img = rcMediaUrl($origin, $dir, $row['image'] ?: $row['thumbnail']) ?? $DEFAULT_IMG;
        $audio = rcMediaUrl($origin, $dir, $row['audio']);
        $date = substr((string)($row['date_emission'] ?? ''), 0, 10);
        $dur = rcIsoDuration($row['duree'] ?? null);
        $serieId = $origin . '/emissions#podcast-series';
        $ogType = 'article';
        $twitterCard = 'summary_large_image';
        if ($date !== '') {
            $publishedTime = $date;
        }
        $graphExtra[] = [
            '@type' => 'PodcastSeries',
            '@id' => $serieId,
            'name' => 'Emissions Radio Chaabi',
            'description' => 'Archive des emissions de chaabi animees et produites par Radio Chaabi.',
            'url' => $origin . '/emissions',
        ];
        $ep = [
            '@type' => 'PodcastEpisode',
            '@id' => $canonicalRaw . '#episode',
            'name' => $title,
            'description' => $desc,
            'url' => $canonicalRaw,
            'partOf' => ['@id' => $serieId],
            'thumbnailUrl' => $img,
        ];
        if ($date !== '') $ep['datePublished'] = $date;
        if ($dur) $ep['duration'] = $dur;
        if ($audio) {
            $ep['contentUrl'] = $audio;
            $ep['associatedMedia'] = [
                '@type' => 'MediaObject',
                'contentUrl' => $audio,
                'encodingFormat' => 'audio/mpeg',
            ];
        }
        $graphExtra[] = $ep;
    } else { /* qacidate */
        $title = trim((string)($row['titre'] ?: 'Qacida'));
        $descSrc = trim((string)($row['meta_description'] ?? ''))
                ?: trim((string)($row['sous_titre_en'] ?? ''))
                ?: trim((string)($row['sous_titre'] ?? ''))
                ?: 'Qacida du patrimoine chaabi.';
        $desc = rcClip($descSrc);
        $img = rcMediaUrl($origin, $dir, $row['image'] ?: $row['thumbnail']) ?? $DEFAULT_IMG;
        $ogType = 'article';
        $twitterCard = 'summary_large_image';
        $poem = [
            '@type' => 'Poem',
            '@id' => $canonicalRaw . '#poem',
            'name' => $title,
            'description' => $desc,
            'url' => $canonicalRaw,
            'inLanguage' => 'ar',
            'image' => $img,
            'isPartOf' => ['@id' => $origin . $dir . '/#website'],
        ];
        if (!empty($row['auteur'])) {
            $poem['author'] = ['@type' => 'Person', 'name' => $row['auteur']];
        }
        if (!empty($row['interprete'])) {
            $poem['creator'] = ['@type' => 'Person', 'name' => $row['interprete']];
        }
        $audio = rcMediaUrl($origin, $dir, $row['audio']);
        if ($audio) {
            $poem['associatedMedia'] = [
                '@type' => 'MediaObject',
                'contentUrl' => $audio,
                'encodingFormat' => 'audio/mpeg',
            ];
        }
        $graphExtra[] = $poem;
    }

    /* Aperçus de partage (WhatsApp, Facebook…) : les images WebP ne sont pas
       prises en charge — on retombe sur la carte JPEG 1200×630. */
    if (stripos($img, '.webp') !== false) {
        $img = $DEFAULT_IMG;
    }

    /* Fil d'Ariane serveur */
    $bcItems = [
        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Accueil', 'item' => $origin . $dir . '/'],
        ['@type' => 'ListItem', 'position' => 2, 'name' => $title, 'item' => $canonicalRaw],
    ];

    $fullTitle = $title . ' — Radio Chaabi';
    $ld = [
        '@context' => 'https://schema.org',
        '@graph' => array_merge([
            [
                '@type' => 'WebPage',
                '@id' => $canonicalRaw . '#webpage',
                'url' => $canonicalRaw,
                'name' => $fullTitle,
                'description' => $desc,
                'inLanguage' => 'fr',
                'isPartOf' => ['@id' => $origin . $dir . '/#website'],
                'primaryImageOfPage' => ['@type' => 'ImageObject', 'url' => $img],
            ],
            ['@type' => 'BreadcrumbList', 'itemListElement' => $bcItems],
        ], $graphExtra),
    ];
    $ldJson = json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);

    if ($ldJson !== false) {
        /* Remplace #ld-page s'il existe, sinon insertion avant </head> */
        $jsonScript = '<script type="application/ld+json" id="ld-page">' . $ldJson . '</script>';
        $pattern = '/<script type="application\/ld\+json" id="ld-page">[\s\S]*?<\/script>/';
        if (preg_match($pattern, $shell)) {
            $shell = preg_replace($pattern, $jsonScript, $shell, 1);
        } elseif (($pos = strripos($shell, '</head>')) !== false) {
            $shell = substr_replace($shell, $jsonScript . "\n", $pos, 0);
        }
    }

    /* title, description, OG et Twitter */
    $t = htmlspecialchars($fullTitle, ENT_QUOTES);
    $d = htmlspecialchars($desc, ENT_QUOTES);
    $i = htmlspecialchars($img, ENT_QUOTES);
    $shell = preg_replace('/<title>[^<]*<\/title>/', '<title>' . $t . '</title>', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta name="description" content=")[^"]*"/', '$1' . $d . '"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta property="og:title" content=")[^"]*"/', '$1' . $t . '"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta property="og:description" content=")[^"]*"/', '$1' . $d . '"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta property="og:image" content=")[^"]*"/', '$1' . $i . '"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta name="twitter:title" content=")[^"]*"/', '$1' . $t . '"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta name="twitter:description" content=")[^"]*"/', '$1' . $d . '"', $shell, 1) ?? $shell;
    $shell = preg_replace('/(<meta name="twitter:image" content=")[^"]*"/', '$1' . $i . '"', $shell, 1) ?? $shell;
    if ($ogType !== '') {
        $shell = preg_replace(
            '/(<meta property="og:type" content=")[^"]*"/',
            '$1' . $ogType . '"',
            $shell, 1
        ) ?? $shell;
    }
    if ($twitterCard !== '') {
        $shell = preg_replace(
            '/(<meta name="twitter:card" content=")[^"]*"/',
            '$1' . $twitterCard . '"',
            $shell, 1
        ) ?? $shell;
    }
    if ($publishedTime !== '') {
        $pubPattern = '/(<meta property="article:published_time" content=")[^"]*"/';
        if (preg_match($pubPattern, $shell) === 1) {
            $shell = preg_replace($pubPattern, '$1' . $publishedTime . '"', $shell, 1) ?? $shell;
        } elseif (($pos = strripos($shell, '</head>')) !== false) {
            /* La coquille index.html n'a pas encore cette balise : on
               l'ajoute ici pour ne pas dépendre d'un fichier tiers. */
            $pubTag = '<meta property="article:published_time" content="'
                . htmlspecialchars($publishedTime, ENT_QUOTES) . '">' . "\n";
            $shell = substr_replace($shell, $pubTag, $pos, 0);
        }
    }
}

/* Sortie */
header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-cache, must-revalidate');
echo $shell;