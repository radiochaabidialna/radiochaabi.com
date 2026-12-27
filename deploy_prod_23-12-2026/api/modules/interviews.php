<?php
/**
 * Chaabi API — module « interviews »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

function chaabi_module_interviews(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    switch ($action) {
        case 'get_interviews':

            $params = [];
            $where = "is_deleted = 0 AND status = 'published'";
            $qTerm = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
            if ($qTerm !== '') {
                $where .= " AND (artiste_nom LIKE ? OR artiste_nom_ar LIKE ? OR artiste_nom_en LIKE ?)";
                $like = '%' . $qTerm . '%';
                $params = [$like, $like, $like];
            }
            $cols = "id, artiste_nom, artiste_nom_ar, artiste_nom_en, image, audio, duree, views, likes, date_interview";
            if ($qTerm !== '') {
                /* Recherche tolérante sur le nom de l'invité (arabe ↔ latin, fautes). */
                require_once __DIR__ . '/../../config/search.php';
                $st = $pdo->prepare("SELECT $cols FROM interviews WHERE $where ORDER BY date_interview DESC");
                $st->execute($params);
                $sqlRows = $st->fetchAll(PDO::FETCH_ASSOC);
                $all = $pdo->query("SELECT $cols FROM interviews WHERE is_deleted = 0 AND status = 'published' ORDER BY date_interview DESC")->fetchAll(PDO::FETCH_ASSOC);
                echo json_encode(chaabi_search_merge_paginate($sqlRows, $all, $qTerm,
                    ['artiste_nom', 'artiste_nom_ar', 'artiste_nom_en'], 'id', $offset, $limit));
                break;
            }
            $q = "SELECT $cols FROM interviews WHERE $where ORDER BY date_interview DESC";
            $c = "SELECT COUNT(*) FROM interviews WHERE $where";
            echo json_encode(getPaginatedData($pdo, $q, $c, $params, $offset, $limit));
            break;
        default:
            return false;
    }
    return true;
}
