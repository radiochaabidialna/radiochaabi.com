<?php
/**
 * Vérifie / corrige l'empreinte CSP du script inline <base> (celui qui pose
 * <base href="/"> pour les routes profondes /artistes/2, /emissions/94…).
 *
 * À LANCER AVANT CHAQUE DÉPLOIEMENT :
 *   php tools/check_base_hash.php
 *
 * Le script calcule le sha256 (base64) du script inline de index.html, puis
 * remplace l'empreinte 'sha256-…' dans la CSP de index.html, onair.html et
 * .htaccess (racine du projet + copie deploy_prod_23-12-2026/ si présente).
 * Sans cette empreinte à jour, le navigateur bloque le script <base>, les
 * appels api/… partent en relatif et les pages dédiées renvoient 404.
 *
 * Code de sortie : 0 = OK (ou corrigé), 1 = erreur (script ou CSP introuvable).
 */

$root = dirname(__DIR__);

/** Empreinte sha256 base64 du premier script inline de index.html. */
function rc_base_script_hash(string $root): string
{
    $html = @file_get_contents($root . '/index.html');
    if ($html === false) {
        fwrite(STDERR, "ERREUR : index.html introuvable\n");
        exit(1);
    }
    if (!preg_match('/<script>([\s\S]*?)<\/script>/', $html, $m)) {
        fwrite(STDERR, "ERREUR : script inline <base> introuvable dans index.html\n");
        exit(1);
    }
    $script = $m[1];
    if (strpos($script, 'document.createElement("base")') === false) {
        fwrite(STDERR, "ERREUR : le premier script inline de index.html n'est pas le script <base>\n");
        exit(1);
    }
    return base64_encode(hash('sha256', $script, true));
}

/** Remplace toutes les empreintes sha256 de la CSP dans un fichier. */
function rc_fix_hash(string $path, string $hash): string
{
    $src = @file_get_contents($path);
    if ($src === false) {
        return 'absent';
    }
    $count = 0;
    $out = preg_replace_callback(
        "/(['\"]sha256-)[A-Za-z0-9+\\/=]+(['\"])/",
        static function ($m) use ($hash, &$count): string {
            $count++;
            return $m[1] . $hash . $m[2];
        },
        $src,
        -1,
        $total
    );
    if ($out === null || $total === 0) {
        return 'sans_empreinte';
    }
    if ($total > 1) {
        fwrite(STDERR, "ATTENTION : $total empreintes sha256 dans $path — vérifie la CSP à la main\n");
    }
    if ($out !== $src) {
        if (file_put_contents($path, $out) === false) {
            fwrite(STDERR, "ERREUR : écriture impossible dans $path\n");
            return 'erreur';
        }
        return 'corrige';
    }
    return 'ok';
}

$hash = rc_base_script_hash($root);
echo "Empreinte du script <base> : sha256-$hash\n";

$targets = [
    'index.html',
    'onair.html',
    '.htaccess',
    'deploy_prod_23-12-2026/index.html',
    'deploy_prod_23-12-2026/onair.html',
    'deploy_prod_23-12-2026/.htaccess',
];

$failed = false;
foreach ($targets as $rel) {
    $path = $root . '/' . $rel;
    $state = rc_fix_hash($path, $hash);
    switch ($state) {
        case 'ok':
            echo "  OK          $rel\n";
            break;
        case 'corrige':
            echo "  CORRIGÉ     $rel\n";
            break;
        case 'absent':
            // Copie de déploiement pas encore créée : rien à faire.
            if (strpos($rel, 'deploy_prod_') !== 0) {
                echo "  ABSENT      $rel\n";
                $failed = true;
            }
            break;
        case 'sans_empreinte':
            echo "  SANS HASH   $rel (aucune empreinte sha256 trouvée)\n";
            $failed = true;
            break;
        default:
            echo "  ERREUR      $rel\n";
            $failed = true;
    }
}

if ($failed) {
    fwrite(STDERR, "ÉCHEC : corrige les fichiers marqués ci-dessus.\n");
    exit(1);
}
echo "CSP <base> cohérente dans tous les fichiers.\n";
exit(0);
