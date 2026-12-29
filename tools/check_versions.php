<?php
/**
 * Vérifie la cohérence des versions ?v= (lecture seule, ne modifie rien).
 *
 * À LANCER AVANT CHAQUE DÉPLOIEMENT :
 *   php tools/check_versions.php
 *
 * Vérifie que chaque fichier JS/CSS a la même version ?v= partout :
 *   - index.html, onair.html, histoire.html (liens et modulepreload) ;
 *   - les imports JS de assets/js/*.js (et le CSS chargé par theme-boot.js) ;
 *   - la liste SHELL de sw.js (et la version des chunks views-*.js) ;
 *   - le guide de mise en ligne (nom?v=…, « chunks ?v=… », cache chaabi-v2-N).
 * Compare aussi la liste des assets de index.html et onair.html.
 *
 * Code de sortie : 0 = OK, 1 = écart trouvé.
 */

$root = dirname(__DIR__);
$errors = [];
$canon = [];     // chemin => ['v' => version, 'src' => premier fichier qui la donne]
$htmlRefs = [];  // fichier html => [chemin => version]
$chunkV = null;  // version des chunks views-*.js (import() dynamique de views.js)
$chunkSrc = '';

/** Ajoute une référence et signale un conflit de version. */
function rc_add(array &$canon, array &$errors, string $path, string $v, string $src): void
{
    if (!isset($canon[$path])) {
        $canon[$path] = ['v' => $v, 'src' => $src];
        return;
    }
    if ($canon[$path]['v'] !== $v) {
        $errors[] = sprintf(
            '%s : ?v=%s dans %s, mais ?v=%s dans %s',
            $path,
            $v,
            $src,
            $canon[$path]['v'],
            $canon[$path]['src']
        );
    }
}

/** Lit un fichier, ou renvoie null s'il est absent. */
function rc_read(string $path): ?string
{
    $s = @file_get_contents($path);
    return $s === false ? null : $s;
}

/* ── 1. Pages HTML : index.html, onair.html, histoire.html ─────────────── */
foreach (['index.html', 'onair.html', 'histoire.html'] as $hf) {
    $src = rc_read("$root/$hf");
    if ($src === null) {
        if ($hf !== 'histoire.html') {
            $errors[] = "$hf introuvable";
        }
        continue;
    }
    preg_match_all('#((?:assets/(?:js|css)/)?[A-Za-z0-9_-]+\.(?:js|css))\?v=([A-Za-z0-9.]+)#', $src, $m, PREG_SET_ORDER);
    foreach ($m as $x) {
        if (!is_file("$root/{$x[1]}")) {
            $errors[] = "$hf : {$x[1]}?v={$x[2]} — fichier introuvable";
            continue;
        }
        $htmlRefs[$hf][$x[1]] = $x[2];
        rc_add($canon, $errors, $x[1], $x[2], $hf);
    }
}

/* index.html et onair.html doivent référencer les mêmes assets, mêmes versions. */
if (isset($htmlRefs['index.html'], $htmlRefs['onair.html'])) {
    $a = $htmlRefs['index.html'];
    $b = $htmlRefs['onair.html'];
    foreach ($a as $p => $v) {
        if (!isset($b[$p])) {
            $errors[] = "onair.html : $p?v=$v absent (présent dans index.html)";
        } elseif ($b[$p] !== $v) {
            $errors[] = "onair.html : $p?v={$b[$p]} mais index.html : ?v=$v";
        }
    }
    foreach ($b as $p => $v) {
        if (!isset($a[$p])) {
            $errors[] = "onair.html : $p?v=$v en trop (absent de index.html)";
        }
    }
}

/* ── 2. Imports JS (assets/js/*.js) ───────────────────────────────────── */
foreach (glob("$root/assets/js/*.js") as $f) {
    $rel = 'assets/js/' . basename($f);
    $src = rc_read($f);
    if ($src === null) {
        continue;
    }
    // from './x.js?v=…' et import('./x.js?v=…')
    preg_match_all('#\./([A-Za-z0-9_-]+\.(?:js|css))\?v=([A-Za-z0-9.]+)#', $src, $m, PREG_SET_ORDER);
    foreach ($m as $x) {
        $dir = substr($x[1], -4) === '.css' ? 'css' : 'js';
        rc_add($canon, $errors, "assets/$dir/{$x[1]}", $x[2], $rel);
    }
    // Chemins complets (theme-boot.js charge assets/css/theme-maquettes.css?v=…)
    preg_match_all('#(assets/(?:js|css)/[A-Za-z0-9_-]+\.(?:js|css))\?v=([A-Za-z0-9.]+)#', $src, $m, PREG_SET_ORDER);
    foreach ($m as $x) {
        rc_add($canon, $errors, $x[1], $x[2], $rel);
    }
    // Chunks chargés à la demande : import(`./views-${chunk}.js?v=…`)
    if (preg_match('#views-\$\{[A-Za-z0-9_]+\}\.js\?v=([A-Za-z0-9.]+)#', $src, $cm)) {
        if ($chunkV !== null && $chunkV !== $cm[1]) {
            $errors[] = "chunks views-*.js : ?v={$cm[1]} dans $rel, mais ?v=$chunkV dans $chunkSrc";
        } elseif ($chunkV === null) {
            $chunkV = $cm[1];
            $chunkSrc = $rel;
        }
    }
}

/* Chunks views-*.js : tous à la version de l'import dynamique de views.js. */
if ($chunkV !== null) {
    foreach (glob("$root/assets/js/views-*.js") as $f) {
        $name = basename($f);
        if ($name === 'views-core.js' || $name === 'views.js') {
            continue;
        }
        rc_add($canon, $errors, "assets/js/$name", $chunkV, $chunkSrc);
    }
}

/* ── 3. sw.js : liste SHELL et nom du cache ───────────────────────────── */
$sw = rc_read("$root/sw.js");
$cache = null;
if ($sw === null) {
    $errors[] = 'sw.js introuvable';
} else {
    if (preg_match("/const CACHE\s*=\s*'([^']+)'/", $sw, $cm)) {
        $cache = $cm[1];
    } else {
        $errors[] = 'sw.js : const CACHE introuvable';
    }
    if (preg_match('/const SHELL\s*=\s*\[(.*?)\];/s', $sw, $sm)) {
        $shell = [];
        preg_match_all("#\./([^'?]+)\?v=([A-Za-z0-9.]+)#", $sm[1], $m, PREG_SET_ORDER);
        foreach ($m as $x) {
            $shell[$x[1]] = $x[2];
            if (isset($canon[$x[1]])) {
                if ($canon[$x[1]]['v'] !== $x[2]) {
                    $errors[] = sprintf(
                        'sw.js SHELL : %s?v=%s mais ?v=%s dans %s',
                        $x[1],
                        $x[2],
                        $canon[$x[1]]['v'],
                        $canon[$x[1]]['src']
                    );
                }
            } else {
                $errors[] = "sw.js SHELL : {$x[1]}?v={$x[2]} n'est référencé nulle part ailleurs";
            }
        }
        // Chaque asset versionné de index.html doit être pré-caché.
        foreach ($htmlRefs['index.html'] ?? [] as $p => $v) {
            if (!isset($shell[$p])) {
                $errors[] = "sw.js SHELL : $p?v=$v absent de la liste";
            }
        }
        // Chunks views-*.js : même version que l'import dynamique de views.js.
        foreach (glob("$root/assets/js/views-*.js") as $f) {
            $name = basename($f);
            if ($name === 'views-core.js' || $name === 'views.js') {
                continue;
            }
            $rel = "assets/js/$name";
            if ($chunkV === null) {
                $errors[] = "aucun import dynamique de chunks trouvé (attendu dans assets/js/views.js)";
                break;
            }
            if (!isset($shell[$rel])) {
                $errors[] = "sw.js SHELL : $rel?v=$chunkV absent de la liste";
            } elseif ($shell[$rel] !== $chunkV) {
                $errors[] = "sw.js SHELL : $rel?v={$shell[$rel]} mais chunks ?v=$chunkV";
            }
        }
    } else {
        $errors[] = 'sw.js : const SHELL introuvable';
    }
}

/* ── 4. Guide de mise en ligne ───────────────────────────────────────── */
$guidePath = null;
foreach (glob("$root/deploy_prod_23-12-2026_hors_site/MISE-EN-LIGNE-*.md") ?: [] as $g) {
    if ($guidePath === null || strcmp($g, $guidePath) > 0) {
        $guidePath = $g;
    }
}
$guideSrc = null;
$guideRel = '';
if ($guidePath !== null) {
    $guideRel = 'deploy_prod_23-12-2026_hors_site/' . basename($guidePath);
    $guideSrc = rc_read($guidePath);
    if ($guideSrc === null) {
        $errors[] = "$guideRel introuvable";
    }
}

if ($guideSrc !== null) {
    $byBase = [];
    foreach ($canon as $p => $d) {
        $byBase[basename($p)] = $p;
    }
    // name?v=…
    preg_match_all('/([A-Za-z0-9_-]+\.(?:js|css))\?v=([A-Za-z0-9.]+)/', $guideSrc, $m, PREG_SET_ORDER);
    foreach ($m as $x) {
        $base = $x[1];
        if (!isset($byBase[$base])) {
            $errors[] = "guide : $base?v={$x[2]} — fichier inconnu des sources";
            continue;
        }
        $p = $byBase[$base];
        if ($canon[$p]['v'] !== $x[2]) {
            $errors[] = sprintf('guide : %s?v=%s mais ?v=%s dans %s', $base, $x[2], $canon[$p]['v'], $canon[$p]['src']);
        }
    }
    // chunks `?v=…`
    if (preg_match_all('/chunks\s*`?\?v=([A-Za-z0-9.]+)/', $guideSrc, $m)) {
        foreach ($m[1] as $v) {
            if ($chunkV !== null && $v !== $chunkV) {
                $errors[] = "guide : chunks ?v=$v mais ?v=$chunkV dans $chunkSrc";
            }
        }
    }
    // cache chaabi-v2-N
    if ($cache !== null && preg_match_all('/chaabi-v2-[0-9]+/', $guideSrc, $m)) {
        foreach (array_unique($m[0]) as $c) {
            if ($c !== $cache) {
                $errors[] = "guide : cache $c mais sw.js : $cache";
            }
        }
    }
}

/* ── Résultat ─────────────────────────────────────────────────────────── */
ksort($canon);
echo 'Versions ?v= — ' . count($canon) . " fichier(s) référencé(s)\n";
foreach ($canon as $p => $d) {
    echo "  OK  $p?v={$d['v']}\n";
}

if ($errors) {
    fwrite(STDERR, "\nÉCHEC : " . count($errors) . " écart(s) trouvé(s)\n");
    foreach ($errors as $e) {
        fwrite(STDERR, "  - $e\n");
    }
    exit(1);
}

echo "  OK  index.html et onair.html : mêmes assets, mêmes versions\n";
echo "  OK  sw.js : liste SHELL et chunks cohérents (cache $cache)\n";
if ($guideSrc !== null) {
    echo "  OK  $guideRel : versions cohérentes\n";
} else {
    echo "  (guide absent — sauté)\n";
}
echo "Versions ?v= cohérentes dans tous les fichiers.\n";
exit(0);
