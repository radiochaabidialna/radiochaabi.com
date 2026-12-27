<?php
/**
 * Chaabi API — module « contacts »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

function chaabi_module_contacts(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    switch ($action) {
        case 'get_contacts':

            // Afficher uniquement les messages archivés/lu pour éviter de rendre publics les messages privés non traités
            $q = "SELECT id, nom, email, phone, sujet, message, created_at FROM contacts WHERE admin_status = 'archived' ORDER BY created_at DESC";
            $c = "SELECT COUNT(*) FROM contacts WHERE admin_status = 'archived'";
            echo json_encode(getPaginatedData($pdo, $q, $c, [], $offset, $limit));
            break;
        case 'add_contact':


                // Anti-spam : honeypot + rate limit
                $data = json_decode(file_get_contents("php://input"));
                if (!is_object($data)) { echo json_encode(["error" => "Requête invalide"]); break; }
                $hp = trim((string)($data->website ?? $data->url ?? ''));
                if ($hp !== '') {
                    // Bot : réponse succès factice
                    echo json_encode(["success" => true, "message" => "Envoyé"]);
                    break;
                }
                if (!rateLimitHit('form_' . 'add_contact', 5, 600)) {
                    http_response_code(429);
                    echo json_encode(["error" => "Trop de requêtes — réessayez plus tard"]);
                    break;
                }

                $nom = trim((string)($data->nom ?? ''));
                $email = trim((string)($data->email ?? ''));
                $phone = trim((string)($data->phone ?? ''));
                $sujet = trim((string)($data->sujet ?? ''));
                $message = trim((string)($data->message ?? ''));
                // Versions arabes saisies (facultatives).
                $sujet_ar = trim((string)($data->sujet_ar ?? ''));
                $message_ar = trim((string)($data->message_ar ?? ''));
                // Versions anglaises : si le visiteur ne les a pas remplies, on
                // copie la version FR pour que les 3 langues soient présentes.
                $sujet_en = trim((string)($data->sujet_en ?? ''));
                $message_en = trim((string)($data->message_en ?? ''));
                if ($sujet_en === '') $sujet_en = $sujet;
                if ($message_en === '') $message_en = $message;
                if ($nom && $email && $message) {
                    try {
                        $stmt = $pdo->prepare("INSERT INTO contacts (nom, nom_en, email, phone, sujet, sujet_ar, sujet_en, message, message_ar, message_en, admin_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', NOW())");
                        $stmt->execute([$nom, $nom, $email, $phone, $sujet, $sujet_ar ?: null, $sujet_en, $message, $message_ar ?: null, $message_en]);
                    } catch (Throwable $e) {
                        // Repli si les colonnes _ar n'existent pas encore.
                        $stmt = $pdo->prepare("INSERT INTO contacts (nom, email, phone, sujet, message, admin_status, created_at) VALUES (?, ?, ?, ?, ?, 'new', NOW())");
                        $stmt->execute([$nom, $email, $phone, $sujet, $message]);
                    }
                    adminNotif('contact', ['nom' => $nom, 'email' => $email, 'phone' => $phone, 'sujet' => $sujet, 'message' => $message]);
                    echo json_encode(["success" => true, "message" => "Message envoyé avec succès"]);
                } else {
                    echo json_encode(["error" => "Veuillez remplir les champs obligatoires"]);
                }
                break;

            // --- RECHERCLE GLOBALE ---
            break;
        default:
            return false;
    }
    return true;
}
