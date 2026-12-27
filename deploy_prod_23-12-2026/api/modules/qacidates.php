<?php
/**
 * Chaabi API — module « qacidates »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

/**
 * Depuis le 10/10/2026, les qacidates vivent dans la MÊME base que la
 * radio (webchaab_chaabi_music_trilingue_s) : on réutilise le PDO central
 * chaabi_pdo() — plus aucune seconde connexion. Le repli config dédiée est
 * conservé uniquement si le bootstrap n'est pas chargé.
 */
function chaabi_qacidates_pdo(): ?PDO {
    static $qpdo = null;
    static $done = false;
    if ($done) return $qpdo;
    $done = true;
    try {
        $qpdo = chaabi_pdo();
        return $qpdo;
    } catch (Throwable $e) {
        /* bootstrap absent ou BDD injoignable : repli config dédiée */
    }
    $file = dirname(__DIR__) . '/../config/qacidates.local.php';
    $local = is_readable($file) ? (require $file) : [];
    if (!is_array($local)) $local = [];
    $host = $local['host'] ?? 'localhost';
    $name = $local['name'] ?? 'webchaab_chaabi_music_trilingue_s';
    $user = $local['user'] ?? 'root';
    $pass = $local['pass'] ?? 'root';
    $charset = $local['charset'] ?? 'utf8mb4';
    try {
        $qpdo = new PDO("mysql:host={$host};dbname={$name};charset={$charset}", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    } catch (Throwable $e) {
        $qpdo = null;
    }
    return $qpdo;
}

/**
 * Fiche MULTI-INTERPRÈTES (30/10 — bug « Amen Tloumni ») : quand
 * `interprete` aligne plusieurs noms (« Amar Ezzahi, El Hachemi Guerouâbi &
 * Cheikh El Hadj M'Hamed El Anka »), les cartes affichent le PREMIER nom
 * (visuellement tronqué) alors que `image` peut être le portrait d'un autre —
 * lecture contradictoire. Ici, le portrait est résolu sur le premier nom via
 * la table artistes ; sans correspondance, l'image d'origine est conservée.
 * Cache par requête : une seule lookup par nom, même sur 96 lignes.
 */
function chaabiQacPrimaryPortrait(PDO $pdo, array &$row): void {
    $interp = trim((string) ($row['interprete'] ?? ''));
    if ($interp === '' || !preg_match('/[,&]/', $interp)) return; // mono-interprète : OK
    $first = trim((string) preg_replace('/\s*(?:,|&).*/s', '', $interp));
    if ($first === '') return;
    static $cache = [];
    if (!array_key_exists($first, $cache)) {
        $img = null;
        try {
            $st = $pdo->prepare("SELECT COALESCE(NULLIF(image, ''), NULLIF(thumbnail, '')) AS img
                                   FROM artistes
                                  WHERE nom = ? OR nom = ?
                                  LIMIT 1");
            $st->execute([$first, preg_replace('/^cheikh\s+/iu', '', $first)]);
            $img = $st->fetchColumn() ?: null;
        } catch (Throwable $e) { $img = null; }
        $cache[$first] = $img;
    }
    if ($cache[$first]) $row['image'] = $cache[$first];
}

function chaabi_module_qacidates(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    /* Base fusionnée : le PDO radio est déjà le bon, on le conserve. */
    $qpdo = chaabi_qacidates_pdo();
    if ($qpdo instanceof PDO) { $pdo = $qpdo; }
    switch ($action) {
        case 'get_qacidates':

            if (!tableExists($pdo, 'qacidates')) {
                $seed = chaabiLoadQacidatesSeed();
                if ($seed) {
                    $rows = $seed['data'];
                    $total = count($rows);
                    $slice = array_slice($rows, $offset, $limit);
                    foreach ($slice as &$r) { unset($r['parts_json']); $r = chaabiScrubQacidateRow($r); }
                    unset($r);
                    echo json_encode([
                        'available' => true,
                        'source' => $seed['source'] ?? 'demo-json',
                        'schema' => 'legacy-seed',
                        'data' => $slice,
                        'total' => $total,
                        'page' => isset($page) ? $page : 1,
                        'limit' => $limit
                    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    break;
                }
                jsonOut(['error' => 'Table qacidates absente', 'available' => false], 501);
            }
            // Détecter schéma v2 (colonne interprete) vs legacy (artiste / parts_json)
            $cols = [];
            try {
                $cols = $pdo->query("SHOW COLUMNS FROM qacidates")->fetchAll(PDO::FETCH_COLUMN);
            } catch (Exception $e) { $cols = []; }
            $isV2 = in_array('interprete', $cols, true);
            $where = "status = 'published'";
            if (in_array('is_deleted', $cols, true)) $where .= " AND is_deleted = 0";
            if ($isV2) {
                $q = "SELECT id, slug, titre, titre_ar, sous_titre, sous_titre_ar,
                             auteur, auteur_ar, interprete, interprete_ar,
                             theme, genre, image, thumbnail, audio, duree,
                             views, likes, status, published_at
                      FROM qacidates WHERE $where ORDER BY COALESCE(NULLIF(interprete,''),'zzz') ASC, titre ASC";
            } else {
                $order = in_array('ordre', $cols, true) ? 'ordre ASC, id ASC' : 'id ASC';
                $q = "SELECT * FROM qacidates WHERE $where ORDER BY $order";
            }
            $c = "SELECT COUNT(*) FROM qacidates WHERE $where";
            $out = getPaginatedData($pdo, $q, $c, [], $offset, $limit);
            if (is_array($out)) {
                $out['available'] = true;
                $out['source'] = 'database';
                $out['schema'] = $isV2 ? 'v2' : 'legacy';
                if (!empty($out['data']) && is_array($out['data'])) {
                    foreach ($out['data'] as &$row) {
                        // alias pour le front
                        if ($isV2 && empty($row['artiste']) && !empty($row['interprete'])) {
                            $row['artiste'] = $row['interprete'];
                            $row['artiste_ar'] = $row['interprete_ar'] ?? '';
                        }
                        if ($isV2) { chaabiQacPrimaryPortrait($pdo, $row); }
                        $row = chaabiScrubQacidateRow($row);
                    }
                    unset($row);
                }
            }
            echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            break;
        case 'get_qacidate':
        case 'get_qacidate_complet':

            $id = intval($_GET['id'] ?? 0);
            $slug = preg_replace('/[^a-z0-9\-_]/', '', strtolower((string)($_GET['slug'] ?? '')));
            if ($id <= 0 && $slug === '') {
                jsonOut(["error" => "id ou slug requis"], 400);
            }
            if (!tableExists($pdo, 'qacidates')) {
                $seed = chaabiLoadQacidatesSeed();
                $row = null;
                if ($seed && !empty($seed['data'])) {
                    foreach ($seed['data'] as $r) {
                        if (($id > 0 && (int)$r['id'] === $id) || ($slug !== '' && ($r['slug'] ?? '') === $slug)) {
                            $row = $r;
                            break;
                        }
                    }
                }
                if (!$row) jsonOut(["error" => "Qacidate introuvable"], 404);
                $row['source'] = $seed['source'] ?? 'demo-json';
                $row['available'] = true;
                jsonOut($row);
            }
            $cols = [];
            try { $cols = $pdo->query("SHOW COLUMNS FROM qacidates")->fetchAll(PDO::FETCH_COLUMN); }
            catch (Exception $e) { $cols = []; }
            $isV2 = in_array('interprete', $cols, true);
            $whereExtra = in_array('is_deleted', $cols, true) ? ' AND is_deleted = 0' : '';
            if ($id > 0) {
                $st = $pdo->prepare("SELECT * FROM qacidates WHERE id = ? AND status = 'published'$whereExtra LIMIT 1");
                $st->execute([$id]);
            } else {
                $st = $pdo->prepare("SELECT * FROM qacidates WHERE slug = ? AND status = 'published'$whereExtra LIMIT 1");
                $st->execute([$slug]);
            }
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) jsonOut(["error" => "Qacidate introuvable"], 404);

            if ($isV2) {
                $row['artiste'] = $row['interprete'] ?? '';
                $row['artiste_ar'] = $row['interprete_ar'] ?? '';
                chaabiQacPrimaryPortrait($pdo, $row);
                // sections
                $sections = [];
                if (tableExists($pdo, 'qacidate_sections')) {
                    $st2 = $pdo->prepare("SELECT id, numero, label_fr, label_ar, contenu_fr, contenu_ar, images, ordre
                                          FROM qacidate_sections WHERE qacidate_id = ?
                                          ORDER BY COALESCE(NULLIF(ordre,0), numero), numero, id");
                    $st2->execute([(int)$row['id']]);
                    $sections = $st2->fetchAll(PDO::FETCH_ASSOC);
                    foreach ($sections as &$sec) {
                        /* contenu_fr/ar/en peuvent être du JSON [{"type":...}] :
                           on décode et on expose aussi le texte aplani, pour que
                           le JSON brut ne sorte jamais tel quel (front/admin). */
                        foreach (['contenu_fr', 'contenu_ar', 'contenu_en'] as $field) {
                            $cv = $sec[$field] ?? '';
                            if (is_string($cv) && $cv !== '' && ($cv[0] === '[' || $cv[0] === '{')) {
                                $decoded = json_decode($cv, true);
                                if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                                    $items = is_string($decoded) ? [] : $decoded;
                                    if (isset($decoded['texte']) || isset($decoded['text'])) {
                                        $items = [$decoded]; // objet unique {type, texte}
                                    }
                                    $parts = [];
                                    foreach ($items as $it) {
                                        if (is_string($it)) { $parts[] = $it; continue; }
                                        if (!is_array($it)) continue;
                                        $t = trim((string)($it['texte'] ?? $it['text'] ?? ''));
                                        if ($t !== '') $parts[] = $t;
                                    }
                                    if ($parts) {
                                        $sec[$field . '_parsed'] = $items;
                                        $sec[$field] = implode("\n\n", $parts);
                                    }
                                }
                            }
                        }
                        $imgs = $sec['images'] ?? null;
                        if (is_string($imgs) && $imgs !== '' && ($imgs[0] === '[')) {
                            $decoded = json_decode($imgs, true);
                            if (json_last_error() === JSON_ERROR_NONE) $sec['images'] = $decoded;
                        }
                    }
                    unset($sec);
                }
                $row['sections'] = $sections;
                // facts, noms, navigation
                if (tableExists($pdo, 'qacidate_facts')) {
                    $st3 = $pdo->prepare("SELECT * FROM qacidate_facts WHERE qacidate_id = ? ORDER BY ordre ASC, id ASC");
                    $st3->execute([(int)$row['id']]);
                    $row['facts'] = $st3->fetchAll(PDO::FETCH_ASSOC);
                } else { $row['facts'] = []; }
                if (tableExists($pdo, 'qacidate_noms')) {
                    $st4 = $pdo->prepare("SELECT * FROM qacidate_noms WHERE qacidate_id = ? ORDER BY ordre ASC, id ASC");
                    $st4->execute([(int)$row['id']]);
                    $row['noms'] = $st4->fetchAll(PDO::FETCH_ASSOC);
                } else { $row['noms'] = []; }
                if (tableExists($pdo, 'qacidate_navigation')) {
                    $st5 = $pdo->prepare("SELECT * FROM qacidate_navigation WHERE qacidate_id = ? LIMIT 1");
                    $st5->execute([(int)$row['id']]);
                    $row['navigation'] = $st5->fetch(PDO::FETCH_ASSOC) ?: null;
                } else { $row['navigation'] = null; }
                $row['schema'] = 'v2';
            } else {
                foreach (['parts_json', 'images_json'] as $jk) {
                    if (!empty($row[$jk]) && is_string($row[$jk])) {
                        $decoded = json_decode($row[$jk], true);
                        if (json_last_error() === JSON_ERROR_NONE) $row[$jk] = $decoded;
                    }
                }
                $row['schema'] = 'legacy';
            }
            $row['source'] = 'database';
            $row['available'] = true;
            $row = chaabiScrubQacidateRow($row);
            jsonOut($row);
            break;
        default:
            return false;
    }
    return true;
}
