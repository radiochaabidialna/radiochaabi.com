<?php
/**
 * Stub API compteur de visiteurs pour le sous-site /poemes/.
 * footer.js (racine) dérive son endpoint « visitors.php » depuis
 * window.CHAABI_API, qui vaut …/poemes/api/radiochaabi.php dans ce
 * sous-dossier : sans ce stub, la requête tumbait en 404.
 * On délèguePurement et simplement au vrai compteur de la racine.
 */
declare(strict_types=1);

require dirname(__DIR__, 2) . '/api/visitors.php';
