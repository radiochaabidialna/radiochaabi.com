<?php
/**
 * API Qacidates — depuis le 10/10/2026 : base trilingue unique (config/qacidates.local.php)
 * ?action=list|get|stats
 */
declare(strict_types=1);

while (ob_get_level()) { ob_end_clean(); }
ini_set('display_errors', '0');
error_reporting(E_ALL);

/* CORS liste blanche : la fonction chaabi_cors() vit dans config/bootstrap.php
   (partagée avec l'API principale). On ne require PAS tout le bootstrap ici
   (ce module minute son propre PDO sur une BDD séparée), seulement le fichier
   de définition. */
require_once dirname(__DIR__) . '/config/cors.php';
/* Secrets de production (wc-secrets.php au-dessus de la racine du site). */
require_once dirname(__DIR__) . '/config/secrets.php';

header('Content-Type: application/json; charset=UTF-8');
chaabi_cors(); // liste blanche radiochaabi.com + localhost
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function readJsonBody(): object {
    $raw = file_get_contents('php://input') ?: '';
    $data = json_decode($raw);
    return is_object($data) ? $data : (object)[];
}

function out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function cfg(): array {
    $file = dirname(__DIR__) . '/config/qacidates.local.php';
    $local = is_readable($file) ? (require $file) : [];
    if (!is_array($local)) $local = [];
    return [
        'host' => getenv('CHAABI_QACID_DB_HOST') ?: ($local['host'] ?? 'localhost'),
        'name' => getenv('CHAABI_QACID_DB_NAME') ?: ($local['name'] ?? 'webchaab_chaabi_music_trilingue_s'),
        'user' => getenv('CHAABI_QACID_DB_USER') ?: ($local['user'] ?? 'root'),
        'pass' => getenv('CHAABI_QACID_DB_PASS') ?: ($local['pass'] ?? 'root'),
        'charset' => $local['charset'] ?? 'utf8mb4',
    ];
}

function pdo(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $c = cfg();
    try {
        $pdo = new PDO(
            sprintf('mysql:host=%s;dbname=%s;charset=%s', $c['host'], $c['name'], $c['charset']),
            $c['user'],
            $c['pass'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    } catch (PDOException $e) {
        error_log('[qacidates_api] ' . $e->getMessage());
        out([
            'error' => 'Connexion BDD qacidates échouée',
            'hint' => 'Vérifie config/qacidates.local.php et le nom de la base',
            'db' => $c['name'],
        ], 503);
    }
    return $pdo;
}


/** Corrige chemins images artistes connus (404 localhost) */
function fixMediaPath(?string $path): ?string {
    if ($path === null || $path === '') return $path;
        $map = [
        // → slugs RÉELS base fusionnée (dump new)
        'yaelqadi' => 'qadi',
        'el-qadi' => 'qadi',
        'ya-el-qadi' => 'qadi',
        'ezinefassi' => 'fes',
        'ezine-el-fassi' => 'fes',
        'zine-el-fassi' => 'fes',
        'haramtoubik' => 'haramtou',
        'haramtobik' => 'haramtou',
        'haramtou-bik' => 'haramtou',
        'elfarq' => 'elfraq',
        'el-farq' => 'elfraq',
        'el_frak' => 'elfraq',
        'bahr-toufane' => 'bahrtoufane',
        'bahr_toufane' => 'bahrtoufane',
        'hadjou' => 'hadjoulafkar',
        'hadjou_lafkar' => 'hadjoulafkar',
        'salihoumoumek' => 'saali',
        'sali-houmoumek' => 'saali',
        'koomtara' => 'qomtara',
        'koom-tara' => 'qomtara',
        'wahadghouziel' => 'ghouziel',
        'wahad' => 'ghouziel',
        'wahadghouz' => 'ghouziel',
        'djemaa' => 'eldjemaa',
        'youm-el-djemaa' => 'youmeldjema',
        'mal-watni' => 'malwatni',
        'koulou_lahim' => 'koulou',
    ];
    $base = basename(str_replace('\\', '/', $path));
    if (isset($map[$path])) return $map[$path];
    if (isset($map[$base])) {
        $dir = rtrim(str_replace('\\', '/', dirname($path)), '.');
        if ($dir === '' || $dir === '/') return 'media/img_artistes/' . $map[$base];
        return ltrim(rtrim($dir, '/'), '/') . '/' . $map[$base];
    }
    // insensible à la casse pour hsissen
    if (stripos($base, 'hsissen') !== false && stripos($base, 'cheikh') === false) {
        return 'media/img_artistes/cheikh hsissen.webp';
    }
    return $path;
}

/** Image dédiée d'une qacidate dans media/img_qacidates/<slug>.webp
    (générée par tools/qacidates_media_images.py). */
function qacMediaImage(?string $slug): ?string {
    $s = trim((string) $slug);
    if ($s === '') return null;
    $s = (string) preg_replace('/[^A-Za-z0-9._-]/', '-', $s);
    if ($s === '' || $s === '.' || $s === '..') return null;
    $rel = 'media/img_qacidates/' . $s . '.webp';
    return is_file(dirname(__DIR__) . '/' . $rel) ? $rel : null;
}

/** Visuel de repli par thème (affichage seulement, aucune écriture en base).
    Renvoie un chemin relatif « media/img_themes/<slug>.webp » ou null. */
function qacThemeImage(?string $theme): ?string {
    static $known = [
        'amour-beaute', 'spirituel-louange', 'amour-souffrance', 'sagesse-morale',
        'separation-nostalgie', 'soufisme-ziyara', 'ruse-amour', 'patriotisme',
        'voyages-mer', 'eveil-repentir', 'classique-arabo-andalou', 'bacchique-convivialite',
    ];
    $s = strtr((string) $theme, [
        'à'=>'a','á'=>'a','â'=>'a','ä'=>'a','ã'=>'a','å'=>'a','æ'=>'ae',
        'À'=>'a','Á'=>'a','Â'=>'a','Ä'=>'a','Ã'=>'a','Å'=>'a','Æ'=>'ae',
        'ç'=>'c','Ç'=>'c',
        'è'=>'e','é'=>'e','ê'=>'e','ë'=>'e','È'=>'e','É'=>'e','Ê'=>'e','Ë'=>'e',
        'ì'=>'i','í'=>'i','î'=>'i','ï'=>'i','Ì'=>'i','Í'=>'i','Î'=>'i','Ï'=>'i',
        'ñ'=>'n','Ñ'=>'n',
        'ò'=>'o','ó'=>'o','ô'=>'o','ö'=>'o','õ'=>'o','ø'=>'o','Ò'=>'o','Ó'=>'o','Ô'=>'o','Ö'=>'o','Õ'=>'o','Ø'=>'o',
        'ù'=>'u','ú'=>'u','û'=>'u','ü'=>'u','Ù'=>'u','Ú'=>'u','Û'=>'u','Ü'=>'u',
        'ý'=>'y','ÿ'=>'y','Ý'=>'y',
        'œ'=>'oe','Œ'=>'oe','&'=>' ',
    ]);
    $s = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower($s)), '-');
    $slug = in_array($s, $known, true) ? $s : 'qacida';
    $root = dirname(__DIR__);
    if (is_file($root . '/media/img_themes/' . $slug . '.webp')) {
        return 'media/img_themes/' . $slug . '.webp';
    }
    return is_file($root . '/media/img_themes/qacida.webp') ? 'media/img_themes/qacida.webp' : null;
}


/** Alias de slugs (navigation / anciens liens) → slug BDD réel */

/** Unifie les libellés interprète (même personne) */

function resolveSlug(string $slug): string {
    $slug = preg_replace('/[^a-z0-9\-_]/', '', strtolower($slug));
    $map = [
        'yaelqadi' => 'qadi',
        'el-qadi' => 'qadi',
        'ezinefassi' => 'fes',
        'ezine-el-fassi' => 'fes',
        'haramtoubik' => 'haramtou',
        'haramtobik' => 'haramtou',
        'haramtou-bik' => 'haramtou',
        'elfarq' => 'elfraq',
        'el-farq' => 'elfraq',
        'bahr-toufane' => 'bahrtoufane',
        'bahr_toufane' => 'bahrtoufane',
        'hadjou' => 'hadjoulafkar',
        'salihoumoumek' => 'saali',
        'koomtara' => 'qomtara',
        'wahadghouziel' => 'ghouziel',
        'wahad' => 'ghouziel',
        'djemaa' => 'eldjemaa',
        'mal-watni' => 'malwatni',
    ];
    return $map[$slug] ?? $slug;
}

function slugCandidates(string $slug): array {
    $base = resolveSlug($slug);
    $alts = [
        'haramtou' => ['haramtoubik', 'haramtobik'],
        'haramtoubik' => ['haramtou'],
        'fes' => ['ezinefassi'],
        'ezinefassi' => ['fes'],
        'qadi' => ['yaelqadi'],
        'yaelqadi' => ['qadi'],
        'elfraq' => ['elfarq'],
        'elfarq' => ['elfraq'],
        'bahrtoufane' => ['bahr-toufane'],
        'ghouziel' => ['wahadghouziel'],
        'saali' => ['salihoumoumek'],
        'qomtara' => ['koomtara'],
    ];
    $c = [$base, $slug];
    foreach (array_merge($alts[$base] ?? [], $alts[$slug] ?? []) as $a) {
        $c[] = $a;
    }
    $out = [];
    foreach ($c as $s) {
        $s = preg_replace('/[^a-z0-9\-_]/', '', strtolower((string)$s));
        if ($s !== '' && !in_array($s, $out, true)) $out[] = $s;
    }
    return $out;
}

function normalizeInterprete(?string $name): string {
    $n = trim((string)$name);
    if ($n === '') return '';
    $l = mb_strtolower($n, 'UTF-8');
    $l = str_replace(["'", "'", "`", "´", "ʼ", "’"], "'", $l);
    $l = str_replace(['î', 'í', 'ī'], 'i', $l);

    // Duo Ezzahi & Anka → Amar Ezzahi
    if (preg_match('/ezzahi/u', $l) && preg_match('/anka|anqa|العنقى/u', $l)) {
        return 'Amar Ezzahi';
    }
    if (preg_match('/ezzahi|الزاهي/u', $l)) {
        return 'Amar Ezzahi';
    }
    if (preg_match('/anka|anqa|العنقى|el-?anqa/u', $l)) {
        return 'Cheikh El Hadj El Anka';
    }
    if (preg_match('/rizeq|rizek|مريزق|mrize/u', $l)) {
        return "El Hadj M'rizeq";
    }
    if (preg_match('/guerou|قروابي|hachemi guerou/u', $l)) {
        return 'El Hachemi Guerouabi';
    }
    if (preg_match('/doumaz|دوماز/u', $l)) return 'Reda Doumaz';
    if (preg_match('/hsissen|sissen/u', $l)) return 'Cheikh Hsissen';
    if (preg_match('/mahfoud|محفوظ/u', $l)) return 'El Hadj Mahfoud';
    return $n;
}

function tableExists(PDO $pdo, string $name): bool {
    $name = preg_replace('/[^a-zA-Z0-9_]/', '', $name);
    if ($name === '') return false;
    try {
        $st = $pdo->query('SHOW TABLES LIKE ' . $pdo->quote($name));
        return $st && (bool)$st->fetchColumn();
    } catch (Throwable $e) {
        return false;
    }
}

/** Vérifie que les colonnes données existent dans la table (noms nettoyés). */
function hasColumns(PDO $pdo, string $table, array $columns): bool {
    $table = preg_replace('/[^a-zA-Z0-9_]/', '', $table);
    try {
        $st = $pdo->query('SHOW COLUMNS FROM `' . $table . '`');
        $existing = $st ? $st->fetchAll(PDO::FETCH_COLUMN) : [];
        foreach ($columns as $c) {
            if (!in_array(preg_replace('/[^a-zA-Z0-9_]/', '', $c), $existing, true)) return false;
        }
        return true;
    } catch (Throwable $e) {
        return false;
    }
}

/** Décode contenu_fr (JSON tableau de blocs) même si double-encodé ou indenté */
function parseJsonField($v) {
    if (is_array($v)) return $v;
    if (!is_string($v) || $v === '') return null;
    $t = trim($v);
    $t = preg_replace('/^\xEF\xBB\xBF/', '', $t);
    if ($t === '') return null;

    for ($i = 0; $i < 3; $i++) {
        $first = $t[0] ?? '';
        if ($first !== '[' && $first !== '{' && $first !== '"') {
            return null;
        }
        $d = json_decode($t, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            // tentative : enlever retours / espaces bizarres entre tokens
            $t2 = preg_replace('/\r\n|\r/', "\n", $t);
            $d = json_decode($t2, true);
            if (json_last_error() !== JSON_ERROR_NONE) return null;
        }
        if (is_string($d)) {
            $t = trim($d);
            continue;
        }
        return $d;
    }
    return null;
}


/** Normalise champ images BDD : ["path"] ou [{"src":"...","alt":"..."}] → liste de chemins */
function normalizeImagesField($raw): array {
    if (is_array($raw)) {
        $parsed = $raw;
    } else {
        $s = is_string($raw) ? trim($raw) : '';
        // JSON parfois double-échappé : [{\"src\":\"..."\}]
        if ($s !== '' && strpos($s, '\\"') !== false) {
            $s2 = stripcslashes($s);
            $try = json_decode($s2, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($try)) {
                $parsed = $try;
            } else {
                $parsed = parseJsonField($s);
            }
        } else {
            $parsed = parseJsonField($s);
        }
    }
    if (!is_array($parsed)) {
        if (is_string($raw) && trim((string)$raw) !== '' && trim((string)$raw)[0] !== '[') {
            return [trim((string)$raw)];
        }
        return [];
    }
    $out = [];
    foreach ($parsed as $item) {
        if (is_string($item) && $item !== '') {
            $out[] = $item;
        } elseif (is_array($item)) {
            $src = $item['src'] ?? $item['url'] ?? $item['path'] ?? '';
            if (is_string($src) && $src !== '') {
                $out[] = $src;
            }
        }
    }
    return $out;
}

function flattenFrBlocks($parsed): string {
    if (is_string($parsed)) return $parsed;
    if (!is_array($parsed)) return '';
    $out = [];
    foreach ($parsed as $b) {
        if (is_string($b)) {
            $out[] = $b;
            continue;
        }
        if (!is_array($b)) continue;
        $txt = (string)($b['texte'] ?? $b['text'] ?? '');
        if ($txt !== '') $out[] = $txt;
    }
    return implode("\n\n", $out);
}

/**
 * Découvre les images manuscrites sur disque (img_qacidates/{folder}/)
 * Comme models/Qacidate.php::discoverImages — ne renvoie QUE les fichiers existants.
 */
function discoverManuscriptImages(string $folder, int $numero, string $slug = ''): array {
    $folder = trim($folder, "/ ");
    $slug = trim($slug, "/ ");
    $n = max(1, $numero);

    $alias = [
        'eldjemaa' => 'djemaa',
        'youmeldjema' => 'youmeldjema',
        'elfraq' => 'elfarq',
        'ezinefassi' => 'fes',
        'hadjoulafkar' => 'hadjou',
        'haramtoubik' => 'haramtou',
        'yaelqadi' => 'qadi',
        'salihoumoumek' => 'saali',
        'koomtara' => 'qomtara',
        'wahadelghouziel' => 'ghouziel',
        'malwatni' => 'malwatni',
    ];
    $dirs = [];
    foreach ([$folder, $slug, $alias[$folder] ?? null, $alias[$slug] ?? null] as $d) {
        if ($d && !in_array($d, $dirs, true)) {
            $dirs[] = $d;
        }
    }
    if (!$dirs) {
        return [];
    }

    // Racine projet (api/ → parent)
    $root = realpath(dirname(__DIR__));
    if ($root === false) {
        $root = dirname(__DIR__);
    }
    $diskBase = $root . DIRECTORY_SEPARATOR . 'img_qacidates';

    $extensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    // préfixes réels observés dans img_qacidates/ (+ nom du dossier)
    $prefixes = [
        '', // 1.jpg
        // noms de dossiers courants
        'adrouni', 'aoucha', 'chema', 'dif', 'eldjemaa', 'elahii', 'elfraq',
        'ezarka', 'fes', 'ghouziel', 'hadjou', 'harez', 'haremtbik',
        'ikma', 'kahoua', 'kifech', 'lahim', 'lahman', 'lahmam', 'maknas',
        'qadi', 'sobhane', 'watni', 'yanass', 'talaha', 'img', 'manuscrit',
        'manuscript', 'qacida', 'sec', 's',
    ];
    // ajouter chaque nom de dossier comme préfixe
    foreach ($dirs as $d) {
        if ($d !== '' && !in_array($d, $prefixes, true)) {
            $prefixes[] = $d;
        }
    }

    $found = [];
    foreach ($dirs as $dir) {
        $dirPath = $diskBase . DIRECTORY_SEPARATOR . $dir;
        if (!is_dir($dirPath)) {
            continue;
        }
        foreach ($prefixes as $prefix) {
            foreach ($extensions as $ext) {
                // prefix + numero  ET  prefix_numero
                $candidates = [];
                if ($prefix === '') {
                    $candidates[] = $n . '.' . $ext;
                } else {
                    $candidates[] = $prefix . $n . '.' . $ext;
                    $candidates[] = $prefix . '_' . $n . '.' . $ext;
                }
                foreach ($candidates as $filename) {
                    $diskPath = $dirPath . DIRECTORY_SEPARATOR . $filename;
                    if (is_file($diskPath)) {
                        $web = 'img_qacidates/' . $dir . '/' . $filename;
                        if (!in_array($web, $found, true)) {
                            $found[] = $web;
                        }
                    }
                }
            }
        }
        // Fallback : fichiers triés du dossier (1er = partie 1, etc.)
        if (!$found) {
            $files = [];
            foreach (scandir($dirPath) ?: [] as $f) {
                if ($f === '.' || $f === '..') continue;
                if (!preg_match('/\.(jpe?g|png|gif|webp)$/i', $f)) continue;
                $files[] = $f;
            }
            natcasesort($files);
            $files = array_values($files);
            if (isset($files[$n - 1])) {
                $found[] = 'img_qacidates/' . $dir . '/' . $files[$n - 1];
            }
        }
    }
    return $found;
}

/** @deprecated alias */
function defaultManuscriptImages(string $folder, int $numero, string $slug = ''): array {
    return discoverManuscriptImages($folder, $numero, $slug);
}

/**
 * Normalise une section pour le front.
 * RÈGLE SIMPLE (2026-10) : les contenus sont stockés EN TEXTE BRUT dans la BDD
 * (migration one-shot : JSON → texte, séparé par ligne vide entre les blocs,
 * ♪ devant les refrains). Plus de décodage JSON à chaque requête ; plus de
 * `contenu_*_parsed`. Garde-focons conservés : si une saisie future repasse
 * au format JSON [{"type":...,"texte":...}], on l'aplaniit à la volée au lieu
 * d'afficher les crochets au visiteur.
 */
function flattenRawContent(string $raw): string {
    $txt = trim($raw);
    if ($txt === '' || $txt[0] !== '[') return $txt;
    $parsed = parseJsonField($txt);
    if (!is_array($parsed)) return $txt;
    return flattenFrBlocks(array_map(
        fn ($b) => is_string($b) ? ['type' => 'normal', 'texte' => $b]
            : ['type' => (string)($b['type'] ?? 'normal'), 'texte' => (string)($b['texte'] ?? $b['text'] ?? '')],
        $parsed
    ));
}

function normalizeSection(array $sec, string $imgFolder = '', string $slug = ''): array {
    $txt = flattenRawContent((string)($sec['contenu_fr'] ?? ''));
    $sec['contenu_fr_text'] = $txt;
    $sec['contenu_fr_parsed'] = [['type' => 'normal', 'texte' => $txt]];
    unset($sec['contenu_fr']); // ne jamais renvoyer le JSON brut

    /* Version ANGLAISE : même règle texte brut (garde-fou JSON si saisie future). */
    $rawEn = (string)($sec['contenu_en'] ?? '');
    if (trim($rawEn) !== '') {
        $txtEn = flattenRawContent($rawEn);
        $sec['contenu_en_text'] = $txtEn;
        $sec['contenu_en_parsed'] = [['type' => 'normal', 'texte' => $txtEn]];
    }
    unset($sec['contenu_en']); // comme pour le français : jamais le JSON brut

    /**
     * RÈGLE SIMPLE Radio Chaabi :
     * - contenu_ar (texte arabe) présent → le TEXTE est le feuillet arabe ; le
     *   scan n'est donc pas le feuillet, mais il reste joint à part
     *   (`manuscripts`) et le lecteur peut le déplier : c'est la source
     *   complète, et certaines transcriptions sont amputées.
     * - contenu_ar vide → images dans img_qacidates/{folder}/ uniquement
     * - web_path HTML n'est PAS utilisé pour le contenu (BDD + img_qacidates)
     */

    /* Version ARABE : même règle texte brut. Le front lit `contenu_ar`
       brut (views.js → chantHTML) : on y met le TEXTE (jamais les crochets).
       Garde-fou : au cas où une saisie future repasserait au JSON. */
    $rawAr = (string)($sec['contenu_ar'] ?? '');
    if (trim($rawAr) !== '') {
        $txtAr = flattenRawContent($rawAr);
        $sec['contenu_ar'] = $txtAr;
        $sec['contenu_ar_text'] = $txtAr;
        $sec['contenu_ar_parsed'] = [['type' => 'normal', 'texte' => $txtAr]];
    }

    $ar = trim((string)($sec['contenu_ar'] ?? ''));
    $num = (int)($sec['numero'] ?? 1);

    // Manuscrits déclarés en base, validés sur disque (zéro 404).
    $root = realpath(dirname(__DIR__)) ?: dirname(__DIR__);
    $valid = [];
    foreach (normalizeImagesField($sec['images'] ?? '') as $src) {
        if (!is_string($src) || $src === '') continue;
        $src = str_replace('\\', '/', trim($src));
        // chemin relatif projet
        $rel = ltrim($src, '/');
        if (strpos($rel, 'new_radiochaabi/') === 0) {
            $rel = substr($rel, strlen('new_radiochaabi/'));
        }
        $disk = $root . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
        if (is_file($disk)) {
            $valid[] = $rel;
        }
    }

    if ($ar !== '') {
        // Texte AR présent → jamais le feuillet « manuscrit », mais le scan
        // reste accessible en complément (liste STRICTEMENT issue de la base :
        // pas de découverte disque, pour ne pas rattacher un scan étranger).
        $sec['images'] = [];
        $sec['ar_is_image'] = false;
        $sec['manuscripts'] = array_values(array_unique($valid));
        return $sec;
    }

    // Pas de texte AR → manuscrits EXISTANTS seulement (zéro 404)
    if (count($valid) === 0) {
        $valid = discoverManuscriptImages($imgFolder, $num, $slug);
    }

    $sec['images'] = array_values(array_unique($valid));
    $sec['ar_is_image'] = count($sec['images']) > 0;
    return $sec;
}

/* ══════════════════════════════════════════════════════════════
   Facettes : interprètes, auteurs, thèmes, glossaire.
   Les qacidates sont peu nombreux (99) : on les charge une fois et on
   agrège en PHP — cela permet d'utiliser normalizeInterprete(), qui
   fusionne les graphies d'un même interprète (duo Ezzahi & Anka…).
   ══════════════════════════════════════════════════════════════ */

/** Correspondance explicite interprète (qacidates) → artiste (base bilingue). */
const QAC_INTERPRETES_MAP = [
    "Cheikh El Hadj M'Hamed El Anka" => 'Elhadj el anka',
    'El Hachemi Guerouâbi' => 'El Hachemi Guerouabi',
    'Amar Ezzahi' => 'Amar ezzahi',
    "El Hadj M'rizeq" => 'Elhadj mrizek',
    'Reda Doumaz' => 'Reda doumaz',
    'El Hadj Mahfoud' => 'El Hadj Mahfoud',
    'Cheikh Hsissen' => 'Cheikh hsissen',
];

/** Valeur sentinelle : facette des qacidates sans interprète / auteur / thème. */
const QAC_FACET_NONE = 'aucun';

/** Graphies équivalentes d'auteurs (clé = graphie affichée). */
const QAC_AUTEURS_ALIAS = [
    'Mustapha Toumi' => 'Moçtefa Tûmi',
];

/** Portrait imposé pour un auteur (la source automatique peut viser un fichier absent). */
const QAC_AUTEURS_PHOTO = [
    "El Hadj M'Hamed El Anka" => 'media/img_artistes/el_hadj el anka_5.webp',
];

/**
 * Slug d'URL stable à partir d'un nom propre.
 * Translittération explicite (et non iconv//TRANSLIT, dont le résultat dépend
 * de la locale) : le client JS doit obtenir exactement le même slug, sinon un
 * lien « auteur → fiche » pointe dans le vide.
 */
function slugify(string $s): string {
    $s = trim($s);
    if ($s === '') return '';
    static $map = [
        'à'=>'a','á'=>'a','â'=>'a','ã'=>'a','ä'=>'a','å'=>'a','ā'=>'a',
        'è'=>'e','é'=>'e','ê'=>'e','ë'=>'e','ē'=>'e',
        'ì'=>'i','í'=>'i','î'=>'i','ï'=>'i','ī'=>'i',
        'ò'=>'o','ó'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ø'=>'o',
        'ù'=>'u','ú'=>'u','û'=>'u','ü'=>'u','ū'=>'u',
        'ç'=>'c','ñ'=>'n','ý'=>'y','ÿ'=>'y','ß'=>'ss','æ'=>'ae','œ'=>'oe',
        '’'=>"'",'‘'=>"'",'`'=>"'",'´'=>"'",'ʼ'=>"'",'–'=>'-','—'=>'-',
    ];
    $s = mb_strtolower($s, 'UTF-8');
    $s = strtr($s, $map);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
    return trim($s, '-');
}

/** Normalise un nom pour comparaison (minuscules, sans accent, sans civilité). */
function normNom(string $s): string {
    $s = mb_strtolower($s, 'UTF-8');
    $s = strtr($s, [
        'à'=>'a','á'=>'a','â'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e',
        'î'=>'i','ï'=>'i','í'=>'i','ô'=>'o','ö'=>'o','ó'=>'o','û'=>'u','ù'=>'u',
        'ü'=>'u','ú'=>'u','ç'=>'c','ñ'=>'n','’'=>"'",'‘'=>"'",'–'=>'-','—'=>'-',
    ]);
    $s = preg_replace('/[^a-z0-9]+/u', ' ', $s) ?? '';
    $noise = ['cheikh','chikh','cheik','elhadj','hadj','mhamed','mohamed','mohammed','mohand','sid','sidi'];
    $out = [];
    foreach (explode(' ', trim($s)) as $tok) {
        if ($tok !== '' && !in_array($tok, $noise, true)) $out[] = $tok;
    }
    return implode(' ', $out);
}

/** Score de ressemblance entre deux noms (0-100). */
function matchScore(string $a, string $b): float {
    $na = normNom($a);
    $nb = normNom($b);
    if ($na === '' || $nb === '') return 0.0;
    if ($na === $nb) return 100.0;
    similar_text($na, $nb, $pct);
    return (float)$pct;
}

/** Une biographie est-elle exploitable ? (écarte les « À compléter ») */
function bioUtile(?string $bio): bool {
    $b = trim((string)$bio);
    if (mb_strlen($b) < 40) return false;
    if (mb_stripos($b, 'compléter') !== false) return false;
    if (mb_stripos($b, 'a completer') !== false) return false;
    return true;
}

/** Notices locales d'auteurs (poètes du melhoun) : « v2/data » puis « poemes/data ».
    Lecture seule : le fichier reste la propriété du module poèmes de la v1. */
function noticesLocales(): array {
    static $cache = null;
    if ($cache !== null) return $cache;
    $cache = [];
    $files = [
        dirname(__DIR__) . '/data/notices_auteurs.php',
        dirname(__DIR__, 2) . '/poemes/data/notices_auteurs.php',
    ];
    foreach ($files as $f) {
        if (!is_readable($f)) continue;
        $rows = include $f;
        if (is_array($rows) && $rows) { $cache = $rows; break; }
    }
    return $cache;
}

/** Notice → texte brut. Le v1 acceptait du HTML et du gras Markdown ; la v2
    échappe tout ce qu'elle affiche, donc on nettoie à la sortie de l'API. */
function noticeTxt(?string $t): ?string {
    $s = trim((string)$t);
    if ($s === '') return null;
    $s = preg_replace('/\*\*(.+?)\*\*/su', '$1', $s) ?? $s;
    $s = strip_tags($s);
    $s = str_replace("\r\n", "\n", $s);
    return trim($s) === '' ? null : trim($s);
}

/**
 * Base contenant la table `biographies` (55 notices : interprètes et poètes).
 * Les noms de bases diffèrent entre le local (`webchaabi`) et la production
 * (`webchaab_*`) : on les découvre au lieu de les figer dans le code.
 */
function biographiesPdo(): ?PDO {
    static $pdo = null;
    static $done = false;
    if ($done) return $pdo;
    $done = true;
    $q = cfg();
    $candidates = [];
    $env = getenv('CHAABI_BIO_DB_NAME');
    if ($env) $candidates[] = (string)$env;
    $localFile = dirname(__DIR__) . '/config/database.local.php';
    $local = is_readable($localFile) ? (include $localFile) : [];
    if (is_array($local) && !empty($local['name_bio'])) $candidates[] = (string)$local['name_bio'];
    try {
        $server = new PDO(
            sprintf('mysql:host=%s;charset=%s', $q['host'], $q['charset']),
            $q['user'],
            $q['pass'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
        );
        $found = $server->query("SELECT TABLE_SCHEMA FROM information_schema.TABLES WHERE TABLE_NAME = 'biographies'")
            ->fetchAll(PDO::FETCH_COLUMN);
        /* Priorité aux bases dont le nom évoque « webchaabi ». */
        usort($found, static function ($a, $b) {
            return (stripos((string)$b, 'webchaab') === 0 ? 1 : 0) - (stripos((string)$a, 'webchaab') === 0 ? 1 : 0);
        });
        foreach ($found as $db) $candidates[] = (string)$db;
    } catch (Throwable $e) {
        error_log('[qacidates_api] découverte de la table biographies : ' . $e->getMessage());
    }
    foreach (array_unique($candidates) as $db) {
        try {
            $try = new PDO(
                sprintf('mysql:host=%s;dbname=%s;charset=%s', $q['host'], $db, $q['charset']),
                $q['user'],
                $q['pass'],
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
            );
            $try->query('SELECT 1 FROM biographies LIMIT 1');
            $pdo = $try;
            break;
        } catch (Throwable $e) { /* base suivante */ }
    }
    return $pdo;
}

/** Deux noms désignent-ils la même personne ? (premier ET dernier jeton communs)
    Le repli biographique est une recherche floue : sans ce garde-fou,
    « Cheikh Mohamed Ben Saïd » héritait de la notice de « Hassen Saïd ». */
function memeIdentite(string $a, string $b): bool {
    $ta = array_values(array_filter(explode(' ', normNom($a))));
    $tb = array_values(array_filter(explode(' ', normNom($b))));
    if (!$ta || !$tb) return false;
    return $ta[0] === $tb[0] && $ta[count($ta) - 1] === $tb[count($tb) - 1];
}

/** Repli biographique de la v1 : `webchaabi.biographies` (recherche floue). */
function biographiesNotice(string $nom): array {
    $empty = ['bio' => null, 'photo' => null, 'source' => null];
    $pdo = biographiesPdo();
    if (!$pdo) return $empty;
    try {
        $rows = $pdo->query('SELECT artiste, biographie, photo FROM biographies')->fetchAll();
    } catch (Throwable $e) {
        return $empty;
    }
    $best = null;
    $bestScore = 0.0;
    foreach ($rows as $r) {
        if (!bioUtile($r['biographie'] ?? null)) continue;
        $s = matchScore($nom, (string)$r['artiste']);
        if ($s < 65.0 || $s < $bestScore) continue;
        /* En dessous de 88 %, une ressemblance globale ne prouve rien : on
           exige le même prénom et le même nom de famille. */
        if ($s < 88.0 && !memeIdentite($nom, (string)$r['artiste'])) continue;
        $best = $r;
        $bestScore = $s;
    }
    if (!$best) return $empty;
    return [
        'bio' => noticeTxt($best['biographie'] ?? null),
        'photo' => trim((string)($best['photo'] ?? '')) ?: null,
        'source' => 'webchaabi.biographies',
    ];
}

/** Colonnes exposées pour une qacidate dans les listes. */
function qacCols(): string {
    return 'id, slug, titre, titre_ar, titre_en, sous_titre, sous_titre_ar, sous_titre_en, auteur, auteur_ar, interprete, interprete_ar, theme, genre, image, thumbnail, audio, duree, views, likes, status, published_at, img_folder';
}

/** Toutes les qacidates publiées, chemin média corrigé. */
function allQacidates(PDO $pdo): array {
    $sql = 'SELECT ' . qacCols() . " FROM qacidates WHERE status='published' AND is_deleted=0 ORDER BY id ASC";
    $rows = $pdo->query($sql)->fetchAll();
    foreach ($rows as &$r) {
        if (!empty($r['interprete'])) $r['interprete'] = normalizeInterprete((string)$r['interprete']);
        $r['artiste'] = $r['interprete'] ?? '';
        $r['artiste_ar'] = $r['interprete_ar'] ?? '';
        $r['image'] = fixMediaPath($r['image'] ?? null);
        $r['thumbnail'] = fixMediaPath($r['thumbnail'] ?? null);
        $r['theme_image'] = qacMediaImage($r['slug'] ?? null) ?? qacThemeImage($r['theme'] ?? null);
    }
    unset($r);
    return $rows;
}

/** Connexion à la base bilingue (biographies d'auteurs et d'artistes). */
function v7pdo(): ?PDO {
    static $pdo = null;
    static $done = false;
    if ($done) return $pdo;
    $done = true;
    $file = dirname(__DIR__) . '/config/database.local.php';
    $local = is_readable($file) ? (include $file) : [];
    if (!is_array($local)) $local = [];
    $q = cfg();
    $name = (string)($local['name'] ?? 'webchaab_chaabi_music_trilingue_s');
    try {
        $pdo = new PDO(
            sprintf('mysql:host=%s;dbname=%s;charset=%s', $q['host'], $name, $q['charset']),
            $q['user'],
            $q['pass'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
        );
    } catch (Throwable $e) {
        error_log('[qacidates_api] base bilingue indisponible : ' . $e->getMessage());
        $pdo = null;
    }
    return $pdo;
}

/** Notice d'un interprète : bio + portrait, si l'artiste existe côté bilingue. */
function interpreteNotice(string $nom): array {
    $target = QAC_INTERPRETES_MAP[$nom] ?? null;
    $pdo = v7pdo();
    if ($pdo) {
        try {
            $rows = $pdo->query('SELECT id, nom, nom_ar, bio, bio_fr, bio_en, bio_ar, image, slug FROM artistes WHERE is_deleted = 0')->fetchAll();
            $best = null;
            $bestScore = 0.0;
            foreach ($rows as $r) {
                if ($target !== null && (string)$r['nom'] === $target) {
                    return [
                        'bio' => $r['bio'], 'bio_fr' => $r['bio_fr'], 'bio_en' => $r['bio_en'], 'bio_ar' => $r['bio_ar'], 'nom_ar' => $r['nom_ar'],
                        'image' => $r['image'], 'artiste_id' => (int)$r['id'], 'artiste_slug' => $r['slug'],
                        'source' => 'chaabi_music_trilingue_v3.artistes',
                    ];
                }
                $s = matchScore($nom, (string)$r['nom']);
                if ($s > $bestScore) { $bestScore = $s; $best = $r; }
            }
            if ($best && $bestScore >= 72 && bioUtile($best['bio'] ?? null)) {
                return [
                    'bio' => $best['bio'], 'bio_fr' => $best['bio_fr'], 'bio_en' => $best['bio_en'], 'bio_ar' => $best['bio_ar'], 'nom_ar' => $best['nom_ar'],
                    'image' => $best['image'], 'artiste_id' => (int)$best['id'], 'artiste_slug' => $best['slug'],
                    'source' => 'chaabi_music_trilingue_v3.artistes',
                ];
            }
        } catch (Throwable $e) {
            error_log('[qacidates_api] notice interprète : ' . $e->getMessage());
        }
        /* Un interprète peut n'avoir de notice que dans `biographies` :
           même repli que pour les auteurs, sinon la fiche reste muette. */
        $web = biographiesNotice($nom);
        if ($web['bio'] !== null) {
            return [
                'bio' => $web['bio'], 'bio_fr' => $web['bio'], 'bio_en' => null, 'bio_ar' => null, 'nom_ar' => null,
                'image' => null, 'artiste_id' => null, 'artiste_slug' => null,
                'source' => $web['source'],
            ];
        }
    }
    return ['bio' => null, 'bio_fr' => null, 'bio_en' => null, 'bio_ar' => null, 'nom_ar' => null, 'image' => null, 'artiste_id' => null, 'artiste_slug' => null, 'source' => null];
}

/**
 * Notice d'un auteur, par ordre de confiance (même cascade que la v1) :
 *   1) `chaabi_music_trilingue_v3.auteurs` (notices bilingues/trilingues)
 *   2) `data/notices_auteurs.php` (notices rédigées, 8 poètes)
 *   3) `webchaabi.biographies` (repli, recherche floue)
 * Une notice vide n'arrête plus la cascade : c'est ce qui affichait
 * « Notice biographique non disponible » alors que la bio existait plus loin.
 */
function auteurNotice(string $nom): array {
    $empty = ['bio' => null, 'bio_fr' => null, 'bio_en' => null, 'bio_ar' => null, 'nom_ar' => null, 'slug' => null, 'siecle' => null, 'region' => null, 'vers' => null, 'source' => null];
    $alias = QAC_AUTEURS_ALIAS[$nom] ?? null;
    $pdo = v7pdo();
    if ($pdo) {
        try {
            $rows = $pdo->query('SELECT id, nom, nom_ar, bio, bio_fr, bio_en, bio_ar, slug FROM auteurs WHERE is_deleted = 0')->fetchAll();
            $best = null;
            $bestScore = 0.0;
            foreach ($rows as $r) {
                $same = (string)$r['nom'] === $nom || ($alias !== null && (string)$r['nom'] === $alias);
                if ($same && (bioUtile($r['bio'] ?? null) || bioUtile($r['bio_ar'] ?? null))) {
                    return [
                        'bio' => $r['bio'], 'bio_fr' => $r['bio_fr'], 'bio_en' => $r['bio_en'], 'bio_ar' => $r['bio_ar'], 'nom_ar' => $r['nom_ar'],
                        'slug' => $r['slug'], 'siecle' => null, 'region' => null, 'vers' => null,
                        'source' => 'chaabi_music_trilingue_v3.auteurs',
                    ];
                }
                $s = matchScore($nom, (string)$r['nom']);
                if ($s > $bestScore) { $bestScore = $s; $best = $r; }
            }
            if ($best && $bestScore >= 80 && (bioUtile($best['bio'] ?? null) || bioUtile($best['bio_ar'] ?? null))) {
                return [
                    'bio' => $best['bio'], 'bio_fr' => $best['bio_fr'], 'bio_en' => $best['bio_en'], 'bio_ar' => $best['bio_ar'], 'nom_ar' => $best['nom_ar'],
                    'slug' => $best['slug'], 'siecle' => null, 'region' => null, 'vers' => null,
                    'source' => 'chaabi_music_trilingue_v3.auteurs',
                ];
            }
        } catch (Throwable $e) {
            error_log('[qacidates_api] notice auteur : ' . $e->getMessage());
        }
    }

    /* 2) notices locales : documents fournis, rédigés poète par poète. */
    $notices = noticesLocales();
    if ($notices) {
        $best = null;
        $bestScore = 0.0;
        foreach ($notices as $key => $notice) {
            if (!is_array($notice)) continue;
            if ((string)$key === $nom || ($alias !== null && (string)$key === $alias)) { $best = $notice; $bestScore = 100.0; break; }
            $s = matchScore($nom, (string)$key);
            if ($s > $bestScore) { $bestScore = $s; $best = $notice; }
        }
        if (is_array($best) && $bestScore >= 80) {
            $fr = noticeTxt($best['bio_fr'] ?? null);
            $ar = noticeTxt($best['bio_ar'] ?? null);
            if (bioUtile($fr) || bioUtile($ar)) {
                return [
                    'bio' => $fr, 'bio_fr' => $fr, 'bio_en' => null, 'bio_ar' => $ar, 'nom_ar' => $best['nom_ar'] ?? null, 'slug' => null,
                    'siecle' => $best['siecle'] ?? null, 'region' => $best['region'] ?? null,
                    'vers' => $best['vers'] ?? null,
                    'source' => 'notices_auteurs.php',
                ];
            }
        }
    }

    /* 3) repli commun avec les interprètes : `webchaabi.biographies`. */
    $web = biographiesNotice($nom);
    if ($web['bio'] !== null) {
        $empty['bio'] = $web['bio'];
        $empty['source'] = $web['source'];
    }
    return $empty;
}

/** Agrège les facettes (interprètes, auteurs, thèmes) à partir des qacidates. */
function buildFacets(array $rows): array {
    $inter = [];
    $aut = [];
    $themes = [];
    $sansInter = 0;
    $sansAut = 0;
    $sansTheme = 0;
    foreach ($rows as $r) {
        $in = trim((string)($r['interprete'] ?? ''));
        if ($in === '') {
            $sansInter++;
        } else {
            if (!isset($inter[$in])) {
                $inter[$in] = ['nom' => $in, 'nom_ar' => trim((string)($r['interprete_ar'] ?? '')), 'count' => 0, 'slug' => slugify($in), 'image' => null];
            }
            $inter[$in]['count']++;
            if (!$inter[$in]['image'] && !empty($r['image'])) $inter[$in]['image'] = $r['image'];
            if ($inter[$in]['nom_ar'] === '' && !empty($r['interprete_ar'])) $inter[$in]['nom_ar'] = trim((string)$r['interprete_ar']);
        }

        $au = trim((string)($r['auteur'] ?? ''));
        if ($au === '') {
            $sansAut++;
        } else {
            if (!isset($aut[$au])) {
                $aut[$au] = ['nom' => $au, 'nom_ar' => trim((string)($r['auteur_ar'] ?? '')), 'count' => 0, 'slug' => slugify($au)];
            }
            $aut[$au]['count']++;
            if ($aut[$au]['nom_ar'] === '' && !empty($r['auteur_ar'])) $aut[$au]['nom_ar'] = trim((string)$r['auteur_ar']);
        }

        $th = trim((string)($r['theme'] ?? ''));
        if ($th === '') {
            $sansTheme++;
        } else {
            if (!isset($themes[$th])) $themes[$th] = ['nom' => $th, 'count' => 0, 'slug' => slugify($th)];
            $themes[$th]['count']++;
        }
    }
    $cmp = static function (array $a, array $b): int {
        return $b['count'] <=> $a['count'] ?: strcmp($a['nom'], $b['nom']);
    };
    usort($inter, $cmp);
    usort($aut, $cmp);
    usort($themes, $cmp);
    return [
        'interpretes' => $inter,
        'auteurs' => $aut,
        'themes' => $themes,
        'sans_interprete' => $sansInter,
        'sans_auteur' => $sansAut,
        'sans_theme' => $sansTheme,
    ];
}

$action = $_GET['action'] ?? 'list';

try {
    $pdo = pdo();

    if (!tableExists($pdo, 'qacidates')) {
        out(['error' => 'Table qacidates absente', 'db' => cfg()['name']], 501);
    }

    switch ($action) {
        case 'stats':
            $total = (int)$pdo->query("SELECT COUNT(*) FROM qacidates WHERE status='published' AND is_deleted=0")->fetchColumn();
            $sec = 0;
            $withSec = 0;
            if (tableExists($pdo, 'qacidate_sections')) {
                $sec = (int)$pdo->query('SELECT COUNT(*) FROM qacidate_sections')->fetchColumn();
                $withSec = (int)$pdo->query('SELECT COUNT(DISTINCT s.qacidate_id) FROM qacidate_sections s JOIN qacidates q ON q.id = s.qacidate_id WHERE q.is_deleted = 0')->fetchColumn();
            }
            out([
                'ok' => true,
                'db' => cfg()['name'],
                'qacidates' => $total,
                'sections' => $sec,
                'qacidates_with_sections' => $withSec,
            ]);
            break;

        case 'list':
            $page = max(1, (int)($_GET['page'] ?? 1));
            $limit = min(100, max(1, (int)($_GET['limit'] ?? 100)));
            $offset = ($page - 1) * $limit;
            $q = trim((string)($_GET['q'] ?? ''));
            $where = "status = 'published' AND is_deleted = 0";
            $params = [];
            /* Recherche ($q) : faite en PHP après lecture, pour accepter
               l'arabe et le latin indifféremment et les fautes de frappe
               (« gueroubi », « قروابي », « العنقة »). */
            $hasQ = ($q !== '');
            $sorts = [
                'recent'  => 'published_at DESC, id DESC',
                'popular' => 'views DESC, likes DESC, id DESC',
                'alpha'   => 'titre COLLATE utf8mb4_unicode_ci ASC, id ASC',
            ];
            $sortKey = (string)($_GET['sort'] ?? 'recent');
            $orderSql = $sorts[$sortKey] ?? $sorts['recent'];
            if ($sortKey === 'recent') {
                /* Qacidates : les grands maîtres du chaabi d'abord, en
                   alternance (une qacidate de chaque maître, puis la
                   suivante…) : El Anka, Guerouabi, Amar Ezzahi, puis les
                   autres interprètes (les plus vues d'abord). */
                $rang = "CASE
                    WHEN interprete LIKE '%El Anka%' OR interprete LIKE '%Elanka%' THEN 1
                    WHEN interprete LIKE '%Guerou%' THEN 2
                    WHEN interprete LIKE '%Ezzahi%' THEN 3
                    WHEN interprete LIKE '%Harrachi%' THEN 4
                    WHEN interprete LIKE '%Messaoudi%' THEN 5
                    WHEN interprete LIKE '%Ankis%' THEN 6
                    WHEN interprete IS NULL OR interprete = '' THEN 9
                    ELSE 7 END";
                /* grp 0 = maîtres (rangs 1 à 6), grp 1 = autres interprètes. */
                $orderSql = "CASE WHEN ($rang) <= 6 THEN 0 ELSE 1 END, "
                          . "CASE WHEN ($rang) <= 6 THEN ROW_NUMBER() OVER (PARTITION BY interprete ORDER BY views DESC, id DESC) ELSE 0 END, "
                          . "$rang, views DESC, published_at DESC, id DESC";
            }
            /* Filtre par interprète : le nom affiché est normalisé en PHP
               (normalizeInterprete), le filtre s'applique donc APRÈS
               normalisation — le fonds est petit (dizaines de poèmes), on
               charge les lignes correspondant à la recherche puis on coupe. */
            $interprete = trim((string)($_GET['interprete'] ?? ''));
            $sql = "SELECT id, slug, titre, titre_ar, titre_en, sous_titre, sous_titre_ar, sous_titre_en,
                           auteur, auteur_ar, interprete, interprete_ar,
                           theme, genre, image, thumbnail, audio, duree,
                           views, likes, status, published_at, img_folder
                    FROM qacidates WHERE $where ORDER BY $orderSql" . ($interprete === '' && !$hasQ ? " LIMIT $offset, $limit" : '');
            $st = $pdo->prepare($sql);
            $st->execute($params);
            $rows = $st->fetchAll();
            foreach ($rows as &$r) {
                if (!empty($r['interprete'])) {
                    $r['interprete'] = normalizeInterprete((string)$r['interprete']);
                }
                $r['artiste'] = $r['interprete'] ?? '';
                $r['artiste_ar'] = $r['interprete_ar'] ?? '';
                $r['image'] = fixMediaPath($r['image'] ?? null);
                $r['thumbnail'] = fixMediaPath($r['thumbnail'] ?? null);
                $r['theme_image'] = qacMediaImage($r['slug'] ?? null) ?? qacThemeImage($r['theme'] ?? null);
            }
            unset($r);
            if ($hasQ) {
                require_once __DIR__ . '/../config/search.php';
                $rows = array_values(array_filter($rows, static function ($r) use ($q) {
                    return chaabi_search_match($q, [
                        $r['titre'] ?? '', $r['titre_ar'] ?? '', $r['titre_en'] ?? '',
                        $r['sous_titre'] ?? '', $r['sous_titre_ar'] ?? '',
                        $r['interprete'] ?? '', $r['interprete_ar'] ?? '',
                        $r['auteur'] ?? '', $r['auteur_ar'] ?? '',
                        $r['slug'] ?? '', $r['theme'] ?? '',
                    ]);
                }));
            }
            if ($interprete !== '') {
                $all = $rows;
                $rows = array_values(array_filter($all, static function ($r) use ($interprete) {
                    return strcasecmp((string)($r['interprete'] ?? ''), $interprete) === 0;
                }));
                $total = count($rows);
                $rows = array_slice($rows, $offset, $limit);
            } elseif ($hasQ) {
                $total = count($rows);
                $rows = array_slice($rows, $offset, $limit);
            } else {
                $stc = $pdo->prepare("SELECT COUNT(*) FROM qacidates WHERE $where");
                $stc->execute($params);
                $total = (int)$stc->fetchColumn();
            }
            out([
                'ok' => true,
                'available' => true,
                'source' => 'database',
                'schema' => 'v2',
                'db' => cfg()['name'],
                'data' => $rows,
                'total' => $total,
                'page' => $page,
                'limit' => $limit,
            ]);
            break;

        case 'get':
            $id = (int)($_GET['id'] ?? 0);
            $rawSlug = (string)($_GET['slug'] ?? '');
            $slug = preg_replace('/[^a-z0-9\-_]/', '', strtolower($rawSlug));
            if ($id <= 0 && $slug === '') {
                out(['error' => 'id ou slug requis'], 400);
            }

            $row = null;
            if ($id > 0) {
                $st = $pdo->prepare("SELECT * FROM qacidates WHERE id = ? AND is_deleted=0 LIMIT 1");
                $st->execute([$id]);
                $row = $st->fetch() ?: null;
            } else {
                $candidates = slugCandidates($slug);
                foreach ($candidates as $cand) {
                    $st = $pdo->prepare("SELECT * FROM qacidates WHERE slug = ? AND is_deleted=0 LIMIT 1");
                    $st->execute([$cand]);
                    $row = $st->fetch() ?: null;
                    if ($row) {
                        $slug = $cand;
                        break;
                    }
                }
                // dernier recours : LIKE
                if (!$row) {
                    $st = $pdo->prepare("SELECT * FROM qacidates WHERE slug LIKE ? AND is_deleted=0 LIMIT 5");
                    $st->execute(['%' . $slug . '%']);
                    $hits = $st->fetchAll();
                    if (count($hits) === 1) {
                        $row = $hits[0];
                    }
                }
            }

            if (!$row) {
                out(['error' => 'Qacidate introuvable', 'slug' => $slug, 'tried' => isset($candidates) ? $candidates : [], 'hint' => 'Vérifie le slug dans la table qacidates'], 404);
            }

            $row['artiste'] = $row['interprete'] ?? '';
            $row['artiste_ar'] = $row['interprete_ar'] ?? '';
            $row['image'] = fixMediaPath($row['image'] ?? null);
            $row['thumbnail'] = fixMediaPath($row['thumbnail'] ?? null);
            $row['theme_image'] = qacMediaImage($row['slug'] ?? null) ?? qacThemeImage($row['theme'] ?? null);
            $qid = (int)$row['id'];

            $sections = [];
            if (tableExists($pdo, 'qacidate_sections')) {
                $st = $pdo->prepare(
                    'SELECT id, numero, label_fr, label_ar, label_en, contenu_fr, contenu_ar, contenu_en, images, ordre
                     FROM qacidate_sections WHERE qacidate_id = ?
                     ORDER BY COALESCE(NULLIF(ordre,0), numero), numero, id'
                );
                $st->execute([$qid]);
                $sections = $st->fetchAll();
                if (!empty($row['interprete'])) { $row['interprete'] = normalizeInterprete((string)$row['interprete']); }
            $row['artiste'] = $row['interprete'] ?? '';
            $folder = (string)($row['img_folder'] ?? '');
                if ($folder === '' && !empty($row['slug'])) {
                    // fallback slug → dossier qacid/
                    $folder = (string)$row['slug'];
                }
                $slug = (string)($row['slug'] ?? '');
                foreach ($sections as $i => $sec) {
                    $sections[$i] = normalizeSection($sec, $folder, $slug);
                }
            }
            $row['sections'] = $sections;

            $row['facts'] = [];
            if (tableExists($pdo, 'qacidate_facts')) {
                $st = $pdo->prepare('SELECT * FROM qacidate_facts WHERE qacidate_id = ? ORDER BY ordre ASC, id ASC');
                $st->execute([$qid]);
                $row['facts'] = $st->fetchAll();
            }
            $row['noms'] = [];
            if (tableExists($pdo, 'qacidate_noms')) {
                $st = $pdo->prepare('SELECT * FROM qacidate_noms WHERE qacidate_id = ? ORDER BY ordre ASC, id ASC');
                $st->execute([$qid]);
                $row['noms'] = $st->fetchAll();
            }
            $row['navigation'] = null;
            if (tableExists($pdo, 'qacidate_navigation')) {
                $st = $pdo->prepare('SELECT * FROM qacidate_navigation WHERE qacidate_id = ? LIMIT 1');
                $st->execute([$qid]);
                $row['navigation'] = $st->fetch() ?: null;
            }

            
            if (is_array($row['navigation'])) {
                if (!empty($row['navigation']['prev_slug'])) {
                    $row['navigation']['prev_slug'] = resolveSlug((string)$row['navigation']['prev_slug']);
                }
                if (!empty($row['navigation']['next_slug'])) {
                    $row['navigation']['next_slug'] = resolveSlug((string)$row['navigation']['next_slug']);
                }
            }

            $row['ok'] = true;
            $row['available'] = true;
            $row['source'] = 'database';
            $row['schema'] = 'v2';
            $row['db'] = cfg()['name'];
            out($row);
            break;

        case 'like':
            /* Rate-limit IP : un like est un clic humain, jamais une boucle.
               30 par 10 min par IP ; au-delà, 429. rateLimitHit() vit dans
               radiochaabi.php (même dossier api/) — on la require si absente
               pour ne pas dépendre du point d'entrée principal. */
            if (!function_exists('rateLimitHit')) {
                require_once __DIR__ . '/ratelimit.php';
            }
            if (!rateLimitHit('write_qacida_like', 30, 600)) {
                http_response_code(429);
                out(['error' => 'Trop de requêtes — réessayez plus tard'], 429);
            }
            $data = readJsonBody();
            $id = (int)($data->id ?? $_GET['id'] ?? 0);
            if ($id <= 0) {
                out(['error' => 'id requis'], 400);
            }
            try {
                $pdo->prepare('UPDATE qacidates SET likes = COALESCE(likes, 0) + 1 WHERE id = ? AND is_deleted = 0')
                    ->execute([$id]);
                $st = $pdo->prepare('SELECT likes FROM qacidates WHERE id = ? LIMIT 1');
                $st->execute([$id]);
                $likes = (int)$st->fetchColumn();
                out(['success' => true, 'likes' => $likes, 'count' => $likes]);
            } catch (Throwable $e) {
                error_log('[qacidates_api] like: ' . $e->getMessage());
                out(['error' => 'Like impossible'], 500);
            }
            break;

        case 'track_view':
            /* Rate-limit IP : la vue est dédupliquée côté front par session,
               mais un attaquant peut boucler. 120/10 min par IP. */
            if (!function_exists('rateLimitHit')) {
                require_once __DIR__ . '/ratelimit.php';
            }
            if (!rateLimitHit('write_qacida_view', 120, 600)) {
                http_response_code(429);
                out(['error' => 'Trop de requêtes — réessayez plus tard'], 429);
            }
            $data = readJsonBody();
            $id = (int)($data->id ?? $_GET['id'] ?? 0);
            if ($id <= 0) {
                out(['error' => 'id requis'], 400);
            }
            // anti-spam simple via cookie session
            if (session_status() !== PHP_SESSION_ACTIVE) {
                @session_start();
            }
            $vk = 'qview_' . $id;
            if (!empty($_SESSION[$vk]) && (time() - (int)$_SESSION[$vk]) < 1800) {
                $st = $pdo->prepare('SELECT views FROM qacidates WHERE id = ? LIMIT 1');
                $st->execute([$id]);
                out(['success' => true, 'views' => (int)$st->fetchColumn(), 'deduped' => true]);
            }
            try {
                $pdo->prepare('UPDATE qacidates SET views = COALESCE(views, 0) + 1 WHERE id = ? AND is_deleted = 0')
                    ->execute([$id]);
                $_SESSION[$vk] = time();
                $st = $pdo->prepare('SELECT views FROM qacidates WHERE id = ? LIMIT 1');
                $st->execute([$id]);
                out(['success' => true, 'views' => (int)$st->fetchColumn()]);
            } catch (Throwable $e) {
                error_log('[qacidates_api] track_view: ' . $e->getMessage());
                out(['error' => 'Vue impossible'], 500);
            }
            break;

        case 'facets': {
            $rows = allQacidates($pdo);
            $f = buildFacets($rows);
            $gloss = 0;
            if (tableExists($pdo, 'glossaire')) {
                $gloss = (int)$pdo->query('SELECT COUNT(*) FROM glossaire')->fetchColumn();
            }
            out([
                'ok' => true,
                'available' => true,
                'source' => 'database',
                'db' => cfg()['name'],
                'total' => count($rows),
                'interpretes' => $f['interpretes'],
                'auteurs' => $f['auteurs'],
                'themes' => $f['themes'],
                'sans_interprete' => $f['sans_interprete'],
                'sans_auteur' => $f['sans_auteur'],
                'sans_theme' => $f['sans_theme'],
                'glossaire' => $gloss,
            ]);
            break;
        }

        case 'glossaire': {
            if (!tableExists($pdo, 'glossaire')) {
                out(['ok' => false, 'error' => 'Table glossaire absente', 'items' => []], 501);
            }
            /* Trilingue (dump glossaire_trilingue-08-10-2026) : mot / mot_ar /
               explication / explication_en / explication_ar.
               Selon la langue demandée on sert le meilleur champ disponible,
               avec repli FR pour tout ce qui manque. La table reste la source
               de vérité ; aucune migration n'est requise côté API. */
            $lang = isset($_GET['lang']) ? strtolower(substr((string)$_GET['lang'], 0, 2)) : 'fr';
            if (!in_array($lang, ['fr', 'en', 'ar'], true)) $lang = 'fr';
            $cols = 'id, mot, explication';
            $colsEn = hasColumns($pdo, 'glossaire', ['explication_en']);
            $colsAr = hasColumns($pdo, 'glossaire', ['mot_ar', 'explication_ar']);
            if ($colsEn) $cols .= ', explication_en';
            if ($colsAr) $cols .= ', mot_ar, explication_ar';
            $rows = $pdo->query("SELECT $cols FROM glossaire ORDER BY mot ASC")->fetchAll();
            $items = [];
            foreach ($rows as $r) {
                $mot = trim((string)$r['mot']);
                $exp = trim((string)$r['explication']);
                $motLatin = $mot;          /* translittération pour l'index A-Z */
                $motAr = '';
                if ($colsAr) $motAr = trim((string)($r['mot_ar'] ?? ''));
                if ($lang === 'ar' && $colsAr) {
                    if ($motAr !== '') $mot = $motAr;
                    $expAr = trim((string)($r['explication_ar'] ?? ''));
                    if ($expAr !== '') $exp = $expAr;
                }
                if ($lang === 'en' && $colsEn) {
                    $expEn = trim((string)($r['explication_en'] ?? ''));
                    if ($expEn !== '') $exp = $expEn;
                }
                $items[] = [
                    'id' => (int)$r['id'],
                    'mot' => $mot,
                    'mot_latin' => $motLatin,
                    'mot_ar' => $motAr,
                    'explication' => $exp,
                    'slug' => slugify($motLatin),
                ];
            }
            out(['ok' => true, 'total' => count($items), 'items' => $items]);
            break;
        }

        case 'hasard': {
            $rows = allQacidates($pdo);
            /* On privilégie une qacidate écoutable : le tirage sert d'invitation. */
            $pool = [];
            foreach ($rows as $r) {
                if (!empty($r['audio'])) $pool[] = $r;
            }
            if (!$pool) $pool = $rows;
            if (!$pool) out(['ok' => false, 'error' => 'Aucune qacidate'], 404);
            $pick = $pool[random_int(0, count($pool) - 1)];
            out(['ok' => true, 'qacidate' => $pick, 'pool' => count($pool)]);
            break;
        }

        case 'interprete':
        case 'auteur':
        case 'theme': {
            $rows = allQacidates($pdo);

            if ($action === 'theme') {
                $want = trim((string)($_GET['theme'] ?? $_GET['nom'] ?? ''));
                $slug = trim((string)($_GET['slug'] ?? ''));
                if ($slug !== '') $slug = preg_replace('/[^a-z0-9\-_]/', '', strtolower($slug)) ?? '';
                $mine = [];
                /* Pseudo-facette « aucun » : les qacidates sans thème renseigné. */
                if ($slug === QAC_FACET_NONE) {
                    foreach ($rows as $r) {
                        if (trim((string)$r['theme']) === '') $mine[] = $r;
                    }
                    out([
                        'ok' => true, 'available' => true, 'source' => 'database', 'db' => cfg()['name'],
                        'theme' => '', 'slug' => QAC_FACET_NONE, 'count' => count($mine), 'qacidates' => $mine,
                    ]);
                    break;
                }
                if ($want === '' && $slug !== '') {
                    foreach ($rows as $r) {
                        if (slugify((string)$r['theme']) === $slug) { $want = (string)$r['theme']; break; }
                    }
                }
                if ($want === '') {
                    out(['ok' => false, 'error' => 'Thème introuvable', 'slug' => $slug], 404);
                }
                foreach ($rows as $r) {
                    if ((string)$r['theme'] === $want) $mine[] = $r;
                }
                out([
                    'ok' => true, 'available' => true, 'source' => 'database', 'db' => cfg()['name'],
                    'theme' => $want, 'slug' => slugify($want), 'count' => count($mine), 'qacidates' => $mine,
                ]);
                break;
            }

            $field = $action === 'interprete' ? 'interprete' : 'auteur';
            $label = $action === 'interprete' ? 'Interprète' : 'Auteur';
            $slug = trim((string)($_GET['slug'] ?? ''));
            $nom = trim((string)($_GET['nom'] ?? ''));
            if ($slug !== '') $slug = preg_replace('/[^a-z0-9\-_]/', '', strtolower($slug)) ?? '';
            if ($slug === '' && $nom !== '') $slug = slugify($nom);
            if ($slug === '') out(['error' => 'slug ou nom requis'], 400);

            $mine = [];
            $name = '';
            $nameAr = '';
            $image = null;
            /* Pseudo-facette « aucun » : ni interprète, ni auteur renseigné. */
            $aucun = ($slug === QAC_FACET_NONE);
            foreach ($rows as $r) {
                $v = trim((string)($r[$field] ?? ''));
                if ($aucun) {
                    if ($v === '') $mine[] = $r;
                    continue;
                }
                if ($v === '' || slugify($v) !== $slug) continue;
                $mine[] = $r;
                if ($name === '') $name = $v;
                if ($nameAr === '' && !empty($r[$field . '_ar'])) $nameAr = trim((string)$r[$field . '_ar']);
                if ($image === null && !empty($r['image'])) $image = $r['image'];
            }
            if (!$mine) {
                out(['ok' => false, 'error' => $label . ' introuvable', 'slug' => $slug], 404);
            }
            if ($aucun) {
                $key = $action === 'interprete' ? 'interpreter' : 'author';
                out([
                    'ok' => true, 'available' => true, 'source' => 'database', 'db' => cfg()['name'],
                    $key => [
                        'nom' => '', 'nom_ar' => '', 'slug' => QAC_FACET_NONE,
                        'count' => count($mine), 'bio' => null, 'bio_fr' => null, 'bio_en' => null, 'bio_ar' => null, 'notice_source' => null,
                    ],
                    'qacidates' => $mine,
                ]);
            }

            if ($action === 'interprete') {
                $n = interpreteNotice($name);
                /* Facette interprète : normalizeInterprete() fusionne les
                   graphies (dont un duo « Ezzahi & Anka » → « Amar Ezzahi »),
                   mais la ligne ne porte qu'UNE image — qui peut être le
                   portrait d'un AUTRE chanteur (ex. « Amen Tloumni » resté sur
                   El Anka alors qu'il est listé chez Amar Ezzahi). Sur une
                   facette, chaque titre est attribué à l'interprète courant
                   (c'est le critère même de sélection) : on aligne donc son
                   portrait sur toutes les cartes. No-op pour celles déjà
                   cohérentes, correctif pour les lignes multi/fusionnées. */
                $interpImg = $n['image'] ?: $image;
                if ($interpImg) {
                    foreach ($mine as &$m) {
                        $m['image'] = $interpImg;
                    }
                    unset($m);
                }
                out([
                    'ok' => true, 'available' => true, 'source' => 'database', 'db' => cfg()['name'],
                    'interpreter' => [
                        'nom' => $name,
                        'nom_ar' => $n['nom_ar'] !== null && $n['nom_ar'] !== '' ? $n['nom_ar'] : $nameAr,
                        'slug' => $slug,
                        'count' => count($mine),
                        'image' => $interpImg,
                        'bio' => $n['bio'],
                        'bio_fr' => $n['bio_fr'] ?? null,
                        'bio_en' => $n['bio_en'] ?? null,
                        'bio_ar' => $n['bio_ar'],
                        'artiste_id' => $n['artiste_id'],
                        'notice_source' => $n['source'],
                    ],
                    'qacidates' => $mine,
                ]);
            }

            $n = auteurNotice($name);
            out([
                'ok' => true, 'available' => true, 'source' => 'database', 'db' => cfg()['name'],
                'author' => [
                    'nom' => $name,
                    'nom_ar' => $n['nom_ar'] !== null && $n['nom_ar'] !== '' ? $n['nom_ar'] : $nameAr,
                    'slug' => $slug,
                    'count' => count($mine),
                    'photo' => QAC_AUTEURS_PHOTO[$name] ?? null,
                    'bio' => $n['bio'],
                    'bio_fr' => $n['bio_fr'] ?? null,
                    'bio_en' => $n['bio_en'] ?? null,
                    'bio_ar' => $n['bio_ar'],
                    'siecle' => $n['siecle'] ?? null,
                    'region' => $n['region'] ?? null,
                    'vers' => $n['vers'] ?? null,
                    'notice_source' => $n['source'],
                ],
                'qacidates' => $mine,
            ]);
            break;
        }

        default:
            out(['error' => 'Action inconnue: ' . $action, 'actions' => ['list', 'get', 'stats', 'like', 'track_view', 'facets', 'interprete', 'auteur', 'theme', 'glossaire', 'hasard']], 400);
    }
} catch (Throwable $e) {
    error_log('[qacidates_api] ' . $e->getMessage());
    out(['error' => 'Erreur serveur', 'detail' => $e->getMessage()], 500);
}
