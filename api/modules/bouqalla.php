<?php
/**
 * Chaabi API — module « bouqalla »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

function chaabi_module_bouqalla(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    switch ($action) {
        case 'get_bouqalla':

                $params = [];
                $where = "1=1";
                $qTerm = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
                if ($qTerm !== '') {
                    $where .= " AND (arabe LIKE ? OR phonetic LIKE ? OR francais LIKE ? OR anglais LIKE ? OR CAST(num AS CHAR) LIKE ?)";
                    $like = '%' . $qTerm . '%';
                    $params = [$like, $like, $like, $like, $like];
                }
                if ($qTerm !== '') {
                    /* Recherche tolérante : arabe dialectal, phonétique, français,
                       anglais, arabe ↔ latin et fautes de frappe. */
                    require_once __DIR__ . '/../../config/search.php';
                    $st = $pdo->prepare("SELECT id, num, arabe, phonetic, francais, anglais FROM bouqalla WHERE $where ORDER BY num ASC");
                    $st->execute($params);
                    $sqlRows = $st->fetchAll(PDO::FETCH_ASSOC);
                    $all = $pdo->query("SELECT id, num, arabe, phonetic, francais, anglais FROM bouqalla ORDER BY num ASC")->fetchAll(PDO::FETCH_ASSOC);
                    $page = chaabi_search_merge_paginate($sqlRows, $all, $qTerm, ['arabe', 'phonetic', 'francais', 'anglais'], 'id', $offset, $limit);
                    echo json_encode($page);
                    break;
                }
                $q = "SELECT id, num, arabe, phonetic, francais, anglais FROM bouqalla WHERE $where ORDER BY num ASC";
                $c = "SELECT COUNT(*) FROM bouqalla WHERE $where";
                echo json_encode(getPaginatedData($pdo, $q, $c, $params, $offset, $limit));
                break;

            // --- INTERACTIVITÉ : LIKES & RATINGS ---
            break;
        case 'get_bouqalla_jour':

                $count = (int)$pdo->query("SELECT COUNT(*) FROM bouqalla")->fetchColumn();
                if ($count === 0) { echo json_encode(["error" => "Aucune bouqalla"]); break; }
                /* Tirage au hasard à chaque chargement (plus de rotation
                   fixe par jour : la bouqalla du jour change à chaque visite). */
                $stmt = $pdo->query("SELECT id, num, arabe, phonetic, francais, anglais FROM bouqalla ORDER BY RAND() LIMIT 1");
                echo json_encode($stmt->fetch(PDO::FETCH_ASSOC));
                break;

            // --- MINI-ADMIN : liste des contenus à modérer (clé requise) ---
            break;
        default:
            return false;
    }
    return true;
}
