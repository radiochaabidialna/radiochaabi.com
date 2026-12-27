<?php
/**
 * Chaabi API — module « emissions »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

function chaabi_module_emissions(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    switch ($action) {
        case 'get_emissions':

            // Liste : invités optionnels (?with_invites=1) pour alléger le JOIN
            $withInv = !isset($_GET['with_invites']) || ($_GET['with_invites'] !== '0' && $_GET['with_invites'] !== 'false');
            $params = [];
            $where = "e.status = 'published'";
            $orderSql = 'ORDER BY e.date_emission DESC, e.numero_emission DESC';
            /* Tri (sort) : recent (défaut), popular (vues puis j'aime), alpha (titre). */
            $sorts = [
                'recent'  => 'e.date_emission DESC, e.numero_emission DESC',
                'popular' => 'e.views DESC, e.likes DESC, e.numero_emission DESC',
                'alpha'   => 'e.titre COLLATE utf8mb4_unicode_ci ASC, e.numero_emission DESC',
            ];
            $sortKey = (string)($_GET['sort'] ?? 'recent');
            /* Les émissions AVEC invités passent toujours en premier, quel que
               soit le tri choisi (sauf sélection explicite par numéros). */
            $invitesFirst = '(EXISTS (SELECT 1 FROM emission_invites eix WHERE eix.emission_id = e.id)) DESC, ';
            $orderSql = 'ORDER BY ' . $invitesFirst . ($sorts[$sortKey] ?? $sorts['recent']);
            /* Filtre par invité (artiste ou invité externe) : ?invite=<nom>. */
            $invite = trim((string)($_GET['invite'] ?? ''));
            if ($invite !== '') {
                $where .= " AND EXISTS (SELECT 1 FROM emission_invites xi"
                        . " LEFT JOIN artistes xa ON xa.id = xi.artiste_id"
                        . " WHERE xi.emission_id = e.id"
                        . " AND (xa.nom = ? OR xi.invite_externe_nom = ?"
                        . " OR xa.nom_ar = ? OR xi.invite_externe_nom_ar = ?"
                        . " OR xa.nom_en = ? OR xi.invite_externe_nom_en = ?))";
                for ($i = 0; $i < 6; $i++) $params[] = $invite;
            }
            /* Sélection par numéros : ?numeros=1,51,41,44 (ordre conservé). */
            $nums = array_values(array_filter(
                array_map('intval', explode(',', (string)($_GET['numeros'] ?? ''))),
                fn($n) => $n > 0
            ));
            if ($nums) {
                $where .= ' AND e.numero_emission IN (' . implode(',', array_fill(0, count($nums), '?')) . ')';
                $params = array_merge($params, $nums);
                $orderSql = 'ORDER BY FIELD(e.numero_emission, ' . implode(',', $nums) . '), e.numero_emission DESC';
            }
            $qTerm = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
            $qText = '';
            if ($qTerm !== '') {
                /* Numéro d'émission explicite : « #9 », « n°9 » ou « Nº9 ».
                   On cherche le numéro EXACT — comme la recherche globale —
                   au lieu du LIKE « %#9% » qui ne correspondait à rien. */
                if (preg_match('/^(?:#|n\s*[°ºo]?|no\.?)\s*(\d+)$/iu', $qTerm, $m)) {
                    $where .= " AND e.numero_emission = ?";
                    $params = [(int)$m[1]];
                } elseif (ctype_digit($qTerm)) {
                    /* Nombre nu (« 9 ») : numéro approchant (9, 19, 90…),
                       même comportement que la recherche globale. */
                    $where .= " AND CAST(e.numero_emission AS CHAR) LIKE ?";
                    $params = ['%' . $qTerm . '%'];
                } else {
                    /* Texte : titre (FR/AR/EN) et NOMS D'INVITÉS (artiste ou
                       invité externe). Le filtrage SQL exact est fait plus bas,
                       puis complété par la recherche tolérante (arabe ↔ latin,
                       fautes de frappe) sur les noms et titres. */
                    $qText = $qTerm;
                    $withInv = true;
                }
            }
            if ($withInv) {
                /* comments_count : nombre de commentaires publiés — affiché en
                   direct sur les cartes sans requête supplémentaire côté client. */
                $q = "SELECT e.id, e.numero_emission, e.titre, e.titre_ar, e.titre_en, e.image, e.audio, e.views, e.likes, e.date_emission, e.duree,
                             inv.invites_noms, inv.invites_noms_ar, inv.invites_noms_en,
                             (SELECT COUNT(*) FROM emission_comments ec WHERE ec.emission_id = e.id AND ec.status = 'published') AS comments_count
                      FROM emissions e
                      LEFT JOIN " . chaabiInvitesSubquery() . " inv ON inv.emission_id = e.id
                      WHERE $where
                      $orderSql";
            } else {
                $q = "SELECT e.id, e.numero_emission, e.titre, e.titre_ar, e.titre_en, e.image, e.audio, e.views, e.likes, e.date_emission, e.duree,
                             (SELECT COUNT(*) FROM emission_comments ec WHERE ec.emission_id = e.id AND ec.status = 'published') AS comments_count
                      FROM emissions e
                      WHERE $where
                      $orderSql";
            }
            if ($qText !== '') {
                /* Recherche tolérante : résultats SQL directs d'abord, puis
                   émissions retrouvées par squelette arabe/latin ou faute. */
                require_once __DIR__ . '/../../config/search.php';
                $st = $pdo->prepare($q);
                $st->execute($params);
                $sqlRows = $st->fetchAll(PDO::FETCH_ASSOC);
                $allQ = "SELECT e.id, e.numero_emission, e.titre, e.titre_ar, e.titre_en, e.image, e.audio, e.views, e.likes, e.date_emission, e.duree,
                                 inv.invites_noms, inv.invites_noms_ar, inv.invites_noms_en
                          FROM emissions e
                          LEFT JOIN " . chaabiInvitesSubquery() . " inv ON inv.emission_id = e.id
                          WHERE e.status = 'published'
                          $orderSql";
                $allRows = $pdo->query($allQ)->fetchAll(PDO::FETCH_ASSOC);
                echo json_encode(chaabi_search_merge_paginate($sqlRows, $allRows, $qText,
                    ['titre', 'titre_ar', 'titre_en', 'invites_noms', 'invites_noms_ar', 'invites_noms_en'], 'id', $offset, $limit));
                break;
            }
            $c = "SELECT COUNT(*) FROM emissions e WHERE $where";
            echo json_encode(getPaginatedData($pdo, $q, $c, $params, $offset, $limit));
            break;
        case 'get_emission_invites':
            /* Invités (artistes ou invités externes) ayant participé à au moins
               une émission publiée : sert à remplir le filtre de la liste. */
            $st = $pdo->query("SELECT DISTINCT nom FROM (
                                   SELECT COALESCE(a.nom, ei.invite_externe_nom) AS nom
                                   FROM emission_invites ei
                                   JOIN emissions e ON e.id = ei.emission_id AND e.status = 'published'
                                   LEFT JOIN artistes a ON a.id = ei.artiste_id
                               ) t WHERE nom IS NOT NULL AND nom <> ''");
            $names = array_column($st->fetchAll(PDO::FETCH_ASSOC), 'nom');
            usort($names, 'strcasecmp');
            echo json_encode(['data' => $names]);
            break;
        case 'get_emission_complet':

                $id = intval($_GET['id'] ?? 0);
                $stmt = $pdo->prepare("SELECT id, numero_emission, titre, titre_ar, titre_en, description, description_ar, description_en,
                                              image, audio, duree, views, likes, date_emission, status
                                       FROM emissions WHERE id = ? AND status = 'published' LIMIT 1");
                $stmt->execute([$id]);
                $emission = $stmt->fetch(PDO::FETCH_ASSOC);
                if (!$emission) { echo json_encode(["error" => "Émission non trouvée"]); break; }

                // Tous les invités (pas de LIMIT) — ordre puis id
                $stmtInv = $pdo->prepare("SELECT ei.*, a.nom as artiste_nom, a.nom_ar as artiste_nom_ar, a.nom_en as artiste_nom_en, a.image as artiste_image 
                                       FROM emission_invites ei LEFT JOIN artistes a ON ei.artiste_id = a.id 
                                       WHERE ei.emission_id = ? 
                                       ORDER BY COALESCE(ei.ordre, 999) ASC, ei.id ASC");
                $stmtInv->execute([$id]);
                $invites = $stmtInv->fetchAll(PDO::FETCH_ASSOC);
                $stmtInt = $pdo->prepare("SELECT id, audio, date_interview FROM interviews WHERE artiste_id = ? AND status = 'published' AND is_deleted = 0");
                foreach ($invites as &$inv) {
                    $inv['interviews'] = [];
                    if (!empty($inv['artiste_id'])) {
                        $stmtInt->execute([(int)$inv['artiste_id']]);
                        $inv['interviews'] = $stmtInt->fetchAll(PDO::FETCH_ASSOC);
                    }
                    // Garantir un nom affichable
                    if (empty($inv['artiste_nom']) && empty($inv['invite_externe_nom'])) {
                        $inv['invite_externe_nom'] = $inv['invite_externe_nom'] ?? ('Invité #' . ($inv['id'] ?? '?'));
                    }
                }
                unset($inv);
                $emission['invites'] = $invites;
                $emission['invites_count'] = count($invites);

                $stmt = $pdo->prepare("SELECT nom, nom_ar, nom_en, message, message_ar, message_en, created_at FROM emission_comments WHERE emission_id = ? AND status = 'published' ORDER BY created_at DESC LIMIT 10");
                $stmt->execute([$id]);
                $emission['comments'] = $stmt->fetchAll(PDO::FETCH_ASSOC);

                $stmt = $pdo->prepare("SELECT ROUND(AVG(rating), 1) as avg, COUNT(id) as total_votes FROM emission_ratings WHERE emission_id = ?");
                $stmt->execute([$id]);
                $emission['rating_stats'] = $stmt->fetch(PDO::FETCH_ASSOC);

                // Noms des invités (FR + AR + EN) pour la live-bar et l'affichage du détail
                $stmt = $pdo->prepare("SELECT GROUP_CONCAT(DISTINCT COALESCE(a.nom, ei.invite_externe_nom) SEPARATOR ', ') AS invites_noms,
                                              GROUP_CONCAT(DISTINCT COALESCE(a.nom_ar, ei.invite_externe_nom_ar, a.nom, ei.invite_externe_nom) SEPARATOR ', ') AS invites_noms_ar,
                                              GROUP_CONCAT(DISTINCT COALESCE(a.nom_en, ei.invite_externe_nom_en, a.nom, ei.invite_externe_nom) SEPARATOR ', ') AS invites_noms_en
                                       FROM emission_invites ei LEFT JOIN artistes a ON ei.artiste_id = a.id
                                       WHERE ei.emission_id = ?");
                $stmt->execute([$id]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);
                $emission['invites_noms'] = $row['invites_noms'] ?: '';
                $emission['invites_noms_ar'] = $row['invites_noms_ar'] ?: '';
                $emission['invites_noms_en'] = $row['invites_noms_en'] ?: '';

                echo json_encode($emission);
                break;

            // --- AUTRES TABLES ---
            break;
        case 'rate_emission':

            $data = json_decode(file_get_contents("php://input"));
            /* Anti-spam : honeypot + rate limit (comme add_commentaire). */
            if (!is_object($data)) { echo json_encode(["error" => "Requête invalide"]); break; }
            $hp = trim((string)($data->website ?? $data->url ?? ''));
            if ($hp !== '') {
                echo json_encode(["success" => true, "message" => "Merci pour votre vote !"]);
                break;
            }
            if (!rateLimitHit('form_' . 'rate_emission', 5, 600)) {
                http_response_code(429);
                echo json_encode(["error" => "Trop de requêtes — réessayez plus tard"]);
                break;
            }
            $emission_id = intval($data->emission_id ?? 0);
            $rating = intval($data->rating ?? 0);
            $ip = $_SERVER['REMOTE_ADDR'];
            if ($emission_id && $rating > 0 && $rating <= 5) {
                $stmt = $pdo->prepare("SELECT id FROM emission_ratings WHERE emission_id = ? AND user_ip = ?");
                $stmt->execute([$emission_id, $ip]);
                if ($stmt->rowCount() == 0) {
                    $stmt = $pdo->prepare("INSERT INTO emission_ratings (emission_id, rating, user_ip, created_at) VALUES (?, ?, ?, NOW())");
                    $stmt->execute([$emission_id, $rating, $ip]);
                    echo json_encode(["success" => true, "message" => "Merci pour votre vote !"]);
                } else {
                    echo json_encode(["error" => "Vous avez déjà voté"]);
                }
            }
            break;
        case 'add_emission_comment':

                $data = json_decode(file_get_contents("php://input"));
                /* Anti-spam : honeypot + rate limit (comme add_commentaire). */
                if (!is_object($data)) { echo json_encode(["error" => "Requête invalide"]); break; }
                $hp = trim((string)($data->website ?? $data->url ?? ''));
                if ($hp !== '') {
                    echo json_encode(["success" => true, "message" => "Commentaire soumis"]);
                    break;
                }
                if (!rateLimitHit('form_' . 'add_emission_comment', 5, 600)) {
                    http_response_code(429);
                    echo json_encode(["error" => "Trop de requêtes — réessayez plus tard"]);
                    break;
                }
                $emission_id = intval($data->emission_id ?? 0);
                $nom = trim((string)($data->nom ?? ''));
                $email = trim((string)($data->email ?? ''));
                $message = trim((string)($data->message ?? ''));
                // Versions arabes saisies (facultatives).
                $nom_ar = trim((string)($data->nom_ar ?? ''));
                $message_ar = trim((string)($data->message_ar ?? ''));
                if ($emission_id && $nom && $message) {
                    try {
                        $stmt = $pdo->prepare("INSERT INTO emission_comments (emission_id, nom, nom_ar, email, message, message_ar, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', NOW())");
                        $stmt->execute([$emission_id, $nom, $nom_ar ?: null, $email, $message, $message_ar ?: null]);
                    } catch (Throwable $e) {
                        // Repli si les colonnes _ar n'existent pas encore.
                        $stmt = $pdo->prepare("INSERT INTO emission_comments (emission_id, nom, email, message, status, created_at) VALUES (?, ?, ?, ?, 'pending', NOW())");
                        $stmt->execute([$emission_id, $nom, $email, $message]);
                    }
                    $emTitre = $pdo->prepare("SELECT titre FROM emissions WHERE id = ?");
                    $emTitre->execute([$emission_id]);
                    adminNotif('emission_comment', ['nom' => $nom, 'email' => $email, 'message' => $message, 'emission' => $emTitre->fetchColumn() ?: '#' . $emission_id]);
                    echo json_encode(["success" => true, "message" => "Commentaire soumis"]);
                }
                break;

            // --- NOUVEAUX FORMULAIRES (Dedicaces, Commentaires, Contacts) ---
            break;
        default:
            return false;
    }
    return true;
}
