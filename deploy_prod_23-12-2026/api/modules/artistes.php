<?php
/**
 * Chaabi API — module « artistes »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

/** Colonnes trilingues facultatives : les anciennes bases locales restent prises en charge. */
function chaabi_artistes_optional_bio_columns(PDO $pdo, string $table): string {
    static $columns = [];
    $allowed = [
        'artistes' => ['bio_fr', 'bio_en'],
        'emission_invites' => ['invite_externe_bio_fr', 'invite_externe_bio_en'],
    ];
    if (!isset($allowed[$table])) return '';
    if (!isset($columns[$table])) {
        $columns[$table] = [];
        try {
            $stmt = $pdo->query("SHOW COLUMNS FROM `$table`");
            foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $column) {
                $columns[$table][] = $column['Field'] ?? '';
            }
        } catch (Throwable $e) {
            return '';
        }
    }
    $select = [];
    foreach ($allowed[$table] as $column) {
        if (in_array($column, $columns[$table], true)) $select[] = "`$column`";
    }
    return implode(', ', $select);
}

/** Ordre de prestige des maîtres du chaabi (catalogue) : ils passent
    toujours en tête des listes d'artistes, dans cet ordre. */
function chaabi_artistes_maitres_sql(): string {
    $maitres = [
        'El Hadj Mohamed El Anka',
        'El Hachemi Guerouabi',
        'Dahmane el harrachi',
        'Amar ezzahi',
        'Abdelkader Chaou',
        'Boudjemaa Elankis',
        'Kamel Messaoudi',
        'El Hadi Elanka',
    ];
    $when = '';
    foreach ($maitres as $i => $nom) {
        $when .= " WHEN '" . str_replace("'", "''", $nom) . "' THEN " . ($i + 1);
    }
    return 'CASE nom' . $when . ' ELSE 99 END';
}

function chaabi_module_artistes(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    switch ($action) {
        case 'get_artistes':

            $params = [];
            $where = "is_deleted = 0";
            /* Les grands maîtres du chaabi d'abord, puis les autres par nom. */
            $orderSql = ' ORDER BY ' . chaabi_artistes_maitres_sql() . ', nom ASC';
            $qTerm = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
            if ($qTerm !== '') {
                /* Le terme saisi ne doit pas apporter ses propres jokers : « a_b »
                   ne vaut plus « axb », et un « % » collé dans le champ de
                   recherche ne fait plus sortir toute la table. */
                $qLike = addcslashes($qTerm, '%_\\');
                $like  = '%' . $qLike . '%';  // n'importe où, dans un NOM (champ court)
                $head  = $qLike . '%';        // en tête du champ
                $word  = '% ' . $qLike . '%'; // en début de mot
                /* Bio : uniquement en DÉBUT DE MOT. Un « %terme% » libre sur des
                   biographies de plusieurs milliers de caractères sort des artistes
                   sans aucun rapport : « nora » faisait apparaître Cheikh ghaffour
                   (« fort honorable ») et Line monty (« ignorant ») — signalé le
                   01/11/2026. Les noms restent tolérants : ils sont courts. */
                $where .= " AND (nom LIKE ? OR nom_ar LIKE ? OR nom_en LIKE ? OR bio LIKE ? OR bio LIKE ?)";
                $params = [$like, $like, $like, $head, $word];
                /* Pertinence : les artistes dont le NOM commence par le terme,
                   puis ceux qui l'ont comme début de mot (ex. « mustapha »
                   doit faire sortir les 4 Mustapha avant les autres), puis
                   ceux qui ne le mentionnent QUE dans leur bio, toujours
                   alphabétique au sein d'un même groupe. */
                $orderSql = " ORDER BY (nom LIKE ?) + (nom_ar LIKE ?) + (nom_en LIKE ?) DESC, (LOWER(nom) LIKE ? OR nom_ar LIKE ? OR nom_en LIKE ?) DESC, (bio LIKE ? OR bio LIKE ?) DESC, nom ASC";
                /* BUG corrigé 25/10/2026 : getPaginated()lie les params POSITIONNELLEMENT
                   et WHERE précède ORDER BY dans le SQL — les params WHERE (les
                   %like%) doivent donc être EN TÊTE du tableau, puis les poids
                   de tri (préfixe nom, début de mot nom, mention dans la bio). */
                $params = array_merge($params, [$head, $head, $head, $word, $word, $word, $head, $word]);
            }
            $optionalBioFields = chaabi_artistes_optional_bio_columns($pdo, 'artistes');
            $cols = "id, nom, nom_ar, nom_en, bio, bio_ar" . ($optionalBioFields !== '' ? ', ' . $optionalBioFields : '') . ", image, views, likes, created_at";
            /* Recherche : aux résultats SQL (texte direct) s'ajoutent les noms
               retrouvés par squelette phonétique arabe ↔ latin et par
               tolérance aux fautes de frappe (« gueroubi », « العنقة »). */
            if ($qTerm !== '') {
                require_once __DIR__ . '/../../config/search.php';
                $st = $pdo->prepare("SELECT $cols FROM artistes WHERE $where" . $orderSql);
                $st->execute($params);
                $sqlRows = $st->fetchAll(PDO::FETCH_ASSOC);
                $all = $pdo->query("SELECT $cols FROM artistes WHERE is_deleted = 0 ORDER BY nom ASC")->fetchAll(PDO::FETCH_ASSOC);
                echo json_encode(chaabi_search_merge_paginate($sqlRows, $all, $qTerm, ['nom', 'nom_ar', 'nom_en'], 'id', $offset, $limit));
                break;
            }
            $q = "SELECT $cols FROM artistes WHERE $where" . $orderSql;
            $c = "SELECT COUNT(*) FROM artistes WHERE $where";
            echo json_encode(getPaginatedData($pdo, $q, $c, $params, $offset, $limit));
            break;
        case 'get_artiste_complet':

                $id = intval($_GET['id'] ?? 0);
                $stmt = $pdo->prepare("SELECT * FROM artistes WHERE id = ? AND is_deleted = 0");
                $stmt->execute([$id]);
                $artiste = $stmt->fetch(PDO::FETCH_ASSOC);
                if (!$artiste) { echo json_encode(["error" => "Non trouvé"]); break; }

                $stmt = $pdo->prepare("SELECT id, titre, titre_ar, titre_en, audio, duree, views, likes FROM chansons WHERE artiste_id = ? AND status = 'published' AND is_deleted = 0");
                $stmt->execute([$id]);
                $artiste['chansons'] = $stmt->fetchAll(PDO::FETCH_ASSOC);

                $nom = $artiste['nom'] ?? '';
                $nomAr = $artiste['nom_ar'] ?? '';
                $artiste['interviews'] = chaabiInterviewsForPerson($pdo, $id, $nom, $nomAr);
                $artiste['emissions'] = chaabiEmissionsForPerson($pdo, $id, $nom, $nomAr);

                echo json_encode($artiste, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                break;

            // --- INVITÉ EXTERNE COMPLET ---
            break;
        case 'get_guest_complet':

            $invite_nom = trim((string)($_GET['invite_externe_nom'] ?? ''));
            if ($invite_nom === '') { echo json_encode(["error" => "Nom d'invité manquant"]); break; }

            // 1) Une seule lecture invité (égalité indexable, pas de LOWER sur colonne)
            $optionalGuestBioFields = chaabi_artistes_optional_bio_columns($pdo, 'emission_invites');
            $stmt = $pdo->prepare("SELECT id, invite_externe_nom, invite_externe_nom_ar, invite_externe_nom_en, invite_externe_type, invite_externe_type_ar, invite_externe_type_en,
                                          invite_externe_bio" . ($optionalGuestBioFields !== '' ? ', ' . $optionalGuestBioFields : '') . ", invite_externe_bio_ar,
                                          invite_externe_image, artiste_id,
                                          views, likes
                                   FROM emission_invites
                                   WHERE invite_externe_nom = ? OR invite_externe_nom_ar = ? OR invite_externe_nom_en = ?
                                   ORDER BY id DESC LIMIT 1");
            $stmt->execute([$invite_nom, $invite_nom, $invite_nom]);
            $invData = $stmt->fetch(PDO::FETCH_ASSOC);

            $artisteId = null;
            if (!$invData) {
                $optionalArtistBioFields = chaabi_artistes_optional_bio_columns($pdo, 'artistes');
                $stA = $pdo->prepare("SELECT id, nom, nom_ar, nom_en, bio, bio_ar" . ($optionalArtistBioFields !== '' ? ', ' . $optionalArtistBioFields : '') . ", image, views, likes FROM artistes
                                      WHERE is_deleted = 0 AND (nom = ? OR nom_ar = ? OR nom_en = ?) LIMIT 1");
                $stA->execute([$invite_nom, $invite_nom, $invite_nom]);
                $art = $stA->fetch(PDO::FETCH_ASSOC);
                if (!$art) { echo json_encode(["error" => "Invité non trouvé"]); break; }
                $artisteId = (int)$art['id'];
                $guest = [
                    'nom' => $art['nom'],
                    'nom_ar' => $art['nom_ar'] ?? $art['nom'],
                    'nom_en' => $art['nom_en'] ?? '',
                    'bio' => $art['bio'] ?? '',
                    'bio_fr' => $art['bio_fr'] ?? '',
                    'bio_en' => $art['bio_en'] ?? '',
                    'bio_ar' => $art['bio_ar'] ?? '',
                    'image' => $art['image'] ?? null,
                    'invite_type' => 'Artiste',
                    'invite_type_ar' => 'فنان',
                    'invite_type_en' => 'Artist',
                    'artiste_id' => $artisteId,
                    'views' => (int)($art['views'] ?? 0),
                    'likes' => (int)($art['likes'] ?? 0)
                ];
            } else {
                $artisteId = !empty($invData['artiste_id']) ? (int)$invData['artiste_id'] : null;
                $guest = [
                    'nom' => $invData['invite_externe_nom'] ?: $invite_nom,
                    'nom_ar' => $invData['invite_externe_nom_ar'] ?? $invData['invite_externe_nom'],
                    'nom_en' => $invData['invite_externe_nom_en'] ?? '',
                    'bio' => $invData['invite_externe_bio'],
                    'bio_fr' => $invData['invite_externe_bio_fr'] ?? '',
                    'bio_en' => $invData['invite_externe_bio_en'] ?? '',
                    'bio_ar' => $invData['invite_externe_bio_ar'],
                    'image' => $invData['invite_externe_image'],
                    'invite_type' => $invData['invite_externe_type'] ?? 'Invité Externe',
                    'invite_type_ar' => $invData['invite_externe_type_ar'] ?? '',
                    'invite_type_en' => $invData['invite_externe_type_en'] ?? '',
                    'artiste_id' => $artisteId
                ];
                // Si pas d'artiste_id, tenter un match table artistes (1 requête)
                if (!$artisteId) {
                    $stA = $pdo->prepare("SELECT id FROM artistes WHERE is_deleted = 0 AND (nom = ? OR nom_ar = ?) LIMIT 1");
                    $stA->execute([$guest['nom'], $guest['nom_ar'] ?? '']);
                    $aid = $stA->fetchColumn();
                    if ($aid) { $artisteId = (int)$aid; $guest['artiste_id'] = $artisteId; }
                }
            }

            $nomCanon = $guest['nom'] ?? $invite_nom;
            $nomAr = $guest['nom_ar'] ?? '';

            $guest['interviews'] = chaabiInterviewsForPerson($pdo, $artisteId, $nomCanon, $nomAr);
            $guest['emissions']  = chaabiEmissionsForPerson($pdo, $artisteId, $nomCanon, $nomAr);
            $guest['chansons']   = [];
            if ($artisteId) {
                $stC = $pdo->prepare("SELECT id, titre, titre_ar, titre_en, audio, duree, views, likes FROM chansons WHERE artiste_id = ? AND status = 'published' AND is_deleted = 0");
                $stC->execute([$artisteId]);
                $guest['chansons'] = $stC->fetchAll(PDO::FETCH_ASSOC);
            }

            echo json_encode($guest, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            break;
        default:
            return false;
    }
    return true;
}
