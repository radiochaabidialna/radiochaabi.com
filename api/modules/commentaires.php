<?php
/**
 * Chaabi API — module « commentaires »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

function chaabi_module_commentaires(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    switch ($action) {
        case 'get_commentaires':

            /* + colonnes _ar/_en (bug FR-forcé corrigé le 25/10/2026, même
               cause que dedicaces) ; le front lit la langue active via field(). */
            try {
                $q = "SELECT id, nom, nom_ar, nom_en, message, message_ar, message_en, rating, created_at FROM commentaires WHERE status = 'published' ORDER BY created_at DESC";
            } catch (Throwable $e) {
                $q = "SELECT id, nom, message, rating, created_at FROM commentaires WHERE status = 'published' ORDER BY created_at DESC";
            }
            $c = "SELECT COUNT(*) FROM commentaires WHERE status = 'published'";
            echo json_encode(getPaginatedData($pdo, $q, $c, [], $offset, $limit));
            break;
        case 'add_commentaire':


            // Anti-spam : honeypot + rate limit
            $data = json_decode(file_get_contents("php://input"));
            if (!is_object($data)) { echo json_encode(["error" => "Requête invalide"]); break; }
            $hp = trim((string)($data->website ?? $data->url ?? ''));
            if ($hp !== '') {
                // Bot : réponse succès factice
                echo json_encode(["success" => true, "message" => "Envoyé"]);
                break;
            }
            if (!rateLimitHit('form_' . 'add_commentaire', 5, 600)) {
                http_response_code(429);
                echo json_encode(["error" => "Trop de requêtes — réessayez plus tard"]);
                break;
            }

            $nom = trim((string)($data->nom ?? ''));
            $email = trim((string)($data->email ?? ''));
            $message = trim((string)($data->message ?? ''));
            // Versions arabes saisies (facultatives).
            $nom_ar = trim((string)($data->nom_ar ?? ''));
            $message_ar = trim((string)($data->message_ar ?? ''));
            // Versions anglaises : si le visiteur ne les a pas rempli, on copie
            // la version FR pour que les 3 langues soient toujours présentes.
            $nom_en = trim((string)($data->nom_en ?? ''));
            $message_en = trim((string)($data->message_en ?? ''));
            if ($nom_en === '') $nom_en = $nom;
            if ($message_en === '') $message_en = $message;
            $rating = intval($data->rating ?? 5);
            if ($nom && $message) {
                try {
                    $stmt = $pdo->prepare("INSERT INTO commentaires (nom, nom_ar, nom_en, email, message, message_ar, message_en, rating, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW())");
                    $stmt->execute([$nom, $nom_ar ?: null, $nom_en ?: null, $email, $message, $message_ar ?: null, $message_en ?: null, $rating]);
                } catch (Throwable $e) {
                    // Repli si les colonnes _ar n'existent pas encore.
                    $stmt = $pdo->prepare("INSERT INTO commentaires (nom, email, message, rating, status, created_at) VALUES (?, ?, ?, ?, 'pending', NOW())");
                    $stmt->execute([$nom, $email, $message, $rating]);
                }
                adminNotif('commentaire', ['nom' => $nom, 'email' => $data->email ?? '', 'rating' => $rating, 'message' => $message]);
                echo json_encode(["success" => true, "message" => "Commentaire soumis pour modération"]);
            } else {
                echo json_encode(["error" => "Veuillez remplir tous les champs"]);
            }
            break;
        default:
            return false;
    }
    return true;
}
