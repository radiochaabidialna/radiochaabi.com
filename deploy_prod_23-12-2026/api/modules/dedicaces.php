<?php
/**
 * Chaabi API — module « dedicaces »
 * Inclus uniquement via api/radiochaabi.php
 */
if (!defined('CHAABI_API')) { http_response_code(403); exit('Forbidden'); }

function chaabi_module_dedicaces(PDO $pdo, string $action, int $page, int $limit, int $offset): bool {
    switch ($action) {
        case 'get_dedicaces':

            $tri = $_GET['tri'] ?? 'recent';
            $order = ($tri === 'likes') ? 'likes DESC, created_at DESC' : 'created_at DESC';
            $params = [];
            $where = "status = 'published'";
            $qTerm = isset($_GET['q']) ? trim((string)$_GET['q']) : '';
            if ($qTerm !== '') {
                $where .= " AND (nom LIKE ? OR nom_ar LIKE ? OR nom_en LIKE ? OR pour LIKE ? OR pour_ar LIKE ? OR pour_en LIKE ? OR description LIKE ? OR description_ar LIKE ? OR description_en LIKE ?)";
                $like = '%' . $qTerm . '%';
                $params = [$like, $like, $like, $like, $like, $like, $like, $like, $like];
            }
            /* Les colonnes _en sont INDISPENSABLES : le front (field()/fld())
               les lit pour la langue anglaise. Sans elles dans le SELECT, EN
               retombe toujours sur FR — bug corrigé le 25/10/2026. Repli si
               un environnement ne les a pas encore (même esprit que l'INSERT). */
            $q = "SELECT id, nom, nom_ar, nom_en, pour, pour_ar, pour_en, description, description_ar, description_en, likes, created_at FROM dedicaces WHERE $where ORDER BY $order";
            $c = "SELECT COUNT(*) FROM dedicaces WHERE $where";
            try {
                echo json_encode(getPaginatedData($pdo, $q, $c, $params, $offset, $limit));
            } catch (Throwable $e) {
                $q = "SELECT id, nom, nom_ar, pour, pour_ar, description, description_ar, likes, created_at FROM dedicaces WHERE $where ORDER BY $order";
                echo json_encode(getPaginatedData($pdo, $q, $c, $params, $offset, $limit));
            }
            break;
        case 'add_dedicace':


            // Anti-spam : honeypot + rate limit
            $data = json_decode(file_get_contents("php://input"));
            if (!is_object($data)) { echo json_encode(["error" => "Requête invalide"]); break; }
            $hp = trim((string)($data->website ?? $data->url ?? ''));
            if ($hp !== '') {
                // Bot : réponse succès factice
                echo json_encode(["success" => true, "message" => "Envoyé"]);
                break;
            }
            if (!rateLimitHit('form_' . 'add_dedicace', 5, 600)) {
                http_response_code(429);
                echo json_encode(["error" => "Trop de requêtes — réessayez plus tard"]);
                break;
            }

            $nomIn = trim((string)($data->nom ?? ''));
            $pourIn = trim((string)($data->pour ?? ''));
            $descIn = trim((string)($data->description ?? ''));
            // Champs arabes saisis explicitement (facultatifs) : s'ils sont fournis,
            // ils priment sur la traduction automatique.
            $nomArIn = trim((string)($data->nom_ar ?? ''));
            $pourArIn = trim((string)($data->pour_ar ?? ''));
            $descArIn = trim((string)($data->description_ar ?? ''));
            // Champs anglais saisis explicitement (facultatifs).
            $nomEnIn = trim((string)($data->nom_en ?? ''));
            $pourEnIn = trim((string)($data->pour_en ?? ''));
            $descEnIn = trim((string)($data->description_en ?? ''));
            if ($nomIn && $pourIn && $descIn) {
                // Traduction auto : un seul formulaire → FR + AR en base
                list($nom, $nom_ar) = bilingualPair($nomIn);
                list($pour, $pour_ar) = bilingualPair($pourIn);
                list($description, $description_ar) = bilingualPair($descIn);
                if ($nomArIn !== '') $nom_ar = $nomArIn;
                if ($pourArIn !== '') $pour_ar = $pourArIn;
                if ($descArIn !== '') $description_ar = $descArIn;
                /* L'anglais n'a jamais de traduction automatique par dictionnaire :
                   si le visiteur ne l'a pas rempli, on copie la version FR pour
                   que les 3 langues soient toujours présentes en base. */
                $nom_en = $nomEnIn !== '' ? $nomEnIn : $nom;
                $pour_en = $pourEnIn !== '' ? $pourEnIn : $pour;
                $description_en = $descEnIn !== '' ? $descEnIn : $description;
                try {
                    $stmt = $pdo->prepare("INSERT INTO dedicaces (nom, nom_ar, nom_en, pour, pour_ar, pour_en, description, description_ar, description_en, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW())");
                    $stmt->execute([$nom, $nom_ar ?: null, $nom_en, $pour, $pour_ar ?: null, $pour_en, $description, $description_ar ?: null, $description_en]);
                } catch (Throwable $e) {
                    // Repli si colonnes _ar/_en absentes
                    $stmt = $pdo->prepare("INSERT INTO dedicaces (nom, pour, description, status, created_at) VALUES (?, ?, ?, 'pending', NOW())");
                    $stmt->execute([$nomIn, $pourIn, $descIn]);
                }
                adminNotif('dedicace', ['nom' => $nomIn, 'pour' => $pourIn, 'description' => $descIn]);
                $msg = isMostlyArabic($descIn)
                    ? "تم إرسال الإهداء للمراجعة"
                    : "Dédicace soumise pour modération";
                echo json_encode(["success" => true, "message" => $msg]);
            } else {
                echo json_encode(["error" => "Veuillez remplir tous les champs"]);
            }
            break;
        case 'get_last_dedicaces':

                /* + colonnes _en : le ticker accueil et la page /dedicaces
                   affichent la dédicace dans la langue active via field(). */
                try {
                    $stmt = $pdo->query("SELECT id, nom, nom_ar, nom_en, pour, pour_ar, pour_en, description, description_ar, description_en, created_at FROM dedicaces WHERE status = 'published' ORDER BY created_at DESC LIMIT 5");
                } catch (Throwable $e) {
                    $stmt = $pdo->query("SELECT id, nom, nom_ar, pour, pour_ar, description, description_ar, created_at FROM dedicaces WHERE status = 'published' ORDER BY created_at DESC LIMIT 5");
                }
                echo json_encode(["data" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
                break;

            // --- COMPTEURS POUR LE HERO ---
            break;
        default:
            return false;
    }
    return true;
}
