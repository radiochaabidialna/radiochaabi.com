<?php
/**
 * Envoi d'emails d'administration — source unique de vérité.
 *
 * Deux transports, dans l'ordre :
 *   1. SMTP authentifié (config/mail.local.php → 'smtp') : HELLO → STARTTLS → AUTH LOGIN ;
 *   2. repli sur mail() si aucun hôte SMTP n'est renseigné.
 *
 * Le destinataire est « email » (config/mail.local.php). Tant qu'il vaut le
 * placeholder CHANGEZ-MOI…, AUCUN envoi n'a lieu : c'est un interrupteur, pas
 * une erreur. La config peut venir de variables d'environnement (production).
 *
 * Utilisé par :
 *   - api/radiochaabi.php   (notifications de soumission : dédicace, commentaire, contact…)
 *   - admin/_api.php        (bouton « Email de test » du tableau de bord)
 *   - tools/test_mail.php   (vérification en ligne de commande)
 */
declare(strict_types=1);

/** Adresse destinataire configurée ('' si absente). */
function chaabi_mail_to(): string
{
    $c = chaabi_mail_config();
    return trim((string)($c['email'] ?? ''));
}

/** L'email administrateur est-il réellement configuré (et valide) ? */
function chaabi_mail_configured(): bool
{
    $to = chaabi_mail_to();
    return $to !== ''
        && stripos($to, 'CHANGEZ-MOI') === false
        && filter_var($to, FILTER_VALIDATE_EMAIL) !== false;
}

/**
 * Décrit l'état de la configuration email (utile pour le diagnostic).
 * @return array{configured:bool,to:string,transport:string,host:string}
 */
function chaabi_mail_status(): array
{
    $c = chaabi_mail_config();
    $smtp = is_array($c['smtp'] ?? null) ? $c['smtp'] : [];
    return [
        'configured' => chaabi_mail_configured(),
        'to'         => chaabi_mail_to(),
        'transport'  => !empty($smtp['host']) ? 'smtp' : 'mail',
        'host'       => (string)($smtp['host'] ?? ''),
    ];
}

/**
 * Envoie un email HTML à l'administrateur.
 * @return array{ok:bool,error:string,transport:string}
 */
function chaabi_send_admin_mail(string $subject, string $html): array
{
    if (!chaabi_mail_configured()) {
        return [
            'ok'         => false,
            'error'      => "Adresse administrateur non configurée : renseignez « email » dans config/mail.local.php (elle vaut encore CHANGEZ-MOI…).",
            'transport'  => 'none',
        ];
    }
    $cfg  = chaabi_mail_config();
    $to   = trim((string)$cfg['email']);
    $from = (string)($cfg['from'] ?? 'Chaabi Music <no-reply@chaabi.dz>');
    $smtp = is_array($cfg['smtp'] ?? null) ? $cfg['smtp'] : [];

    if (!empty($smtp['host'])) {
        // From = le compte SMTP authentifié (Gmail/OVH rejettent un expéditeur non possédé).
        if (!empty($smtp['user'])) {
            $from = 'Chaabi Music <' . $smtp['user'] . '>';
        }
        $diag = [];
        $ok = chaabi_smtp_send(
            (string)$smtp['host'],
            (int)($smtp['port'] ?? 587),
            (string)($smtp['user'] ?? ''),
            (string)($smtp['pass'] ?? ''),
            (string)($smtp['secure'] ?? 'tls'),
            $from,
            $to,
            $subject,
            $html,
            $diag
        );
        return [
            'ok'        => $ok,
            // Diagnostic en clair pour l'admin : l'étape exacte + le code SMTP
            // du serveur. Aucun mot de passe n'y figure jamais.
            'error'     => $ok ? '' : ('Envoi SMTP échoué' . ($diag ? ' — ' . implode(' | ', $diag) : ' — voir error_log du serveur')),
            'transport' => 'smtp',
        ];
    }

    $headers = "From: $from\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n";
    $sent = @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $html, $headers);
    return [
        'ok'        => (bool)$sent,
        'error'     => $sent ? '' : "mail() a échoué : renseignez un SMTP dans config/mail.local.php (fréquent sur un hébergement mutualisé sans sendmail).",
        'transport' => 'mail',
    ];
}

/** Envoie un email de test (bouton admin ou CLI). Renvoie l'état + le résultat. */
function chaabi_send_test_mail(): array
{
    $to = chaabi_mail_to();
    $body = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;border:1px solid #e5e5e5;border-radius:10px;overflow:hidden">'
        . '<div style="background:#0d1117;color:#2f7fe6;padding:14px 18px;font-size:15px;font-weight:bold">Chaabi Music — test de notification</div>'
        . '<div style="padding:16px 18px;color:#333;font-size:14px;line-height:1.6">'
        . 'Si vous lisez cet email, les notifications d\'administration fonctionnent.<br>'
        . 'Destinataire : <b>' . htmlspecialchars($to) . '</b><br>'
        . 'Envoyé le ' . date('d/m/Y à H:i') . '.'
        . '</div></div>';
    $res = chaabi_send_admin_mail('[Chaabi Music] Test de notification', $body);
    $res['status'] = chaabi_mail_status();
    return $res;
}

/**
 * Envoi SMTP brut. Renvoie true si le serveur a accepté le message.
 * (Déplacé depuis api/radiochaabi.php pour être partagé.)
 */
function chaabi_smtp_send(string $host, int $port, string $user, string $pass, string $secure, string $from, string $to, string $subject, string $bodyHtml, ?array &$diag = null): bool
{
    $log = function (string $msg) use (&$diag) {
        @error_log($msg);
        if ($diag !== null) { $diag[] = preg_replace('/^\[Chaabi SMTP\] /', '', $msg); }
    };
    $fromClean = preg_replace('/^.*<([^>]+)>.*$/', '$1', $from);
    $scheme = strtolower($secure) === 'ssl' ? 'ssl' : 'tcp';
    // Vérification du certificat SMTP (au lieu d'un TLS aveugle).
    $sslContext = stream_context_create(['ssl' => [
        'verify_peer'       => true,
        'verify_peer_name'  => true,
    ]]);
    $fp = @stream_socket_client($scheme . '://' . $host . ':' . $port, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $sslContext);
    if (!$fp) {
        $log('[Chaabi SMTP] Connexion échouée: ' . $errstr);
        return false;
    }
    // Lecture d'une réponse SMTP complète (multi-lignes : 250-xxx … 250 OK)
    $r = function () use ($fp) {
        $last = '';
        do {
            $last = @fgets($fp, 515);
            if ($last === false) break;
        } while (substr($last, 3, 1) === '-');
        return $last;
    };
    $w = function ($cmd) use ($fp) { @fwrite($fp, $cmd . "\r\n"); };

    $code = $r();
    if (substr((string)$code, 0, 3) !== '220') { $log('[Chaabi SMTP] Accueil refusé: ' . trim((string)$code)); @fclose($fp); return false; }
    $w('EHLO chaabi.local');
    $r();
    if ($scheme === 'tcp' && $secure !== '' && strtolower($secure) !== 'none') {
        // STARTTLS obligatoire (Gmail, OVH, etc.) avant AUTH sur le port 587.
        // secure=none → relais local sans TLS (MailHog, smtp maison, etc.).
        // ⚠ On envoie la commande AVANT de lire : la lecture $r() superflue
        //   avalait le tour SERVER et bloquait jusqu'au timeout (STARTTLS "refusé"
        //   avec réponse vide, alors que le serveur l'accepte parfaitement).
        $w('STARTTLS');
        $code = $r();
        if (substr((string)$code, 0, 3) !== '220') { $log('[Chaabi SMTP] STARTTLS refusé: ' . trim((string)$code) . ' — port/secure corrects ?'); @fclose($fp); return false; }
        if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT)) { $log('[Chaabi SMTP] Échec handshake TLS 1.2 — certificat invalide ou openssl absent : ' . (error_get_last()['message'] ?? '?')); @fclose($fp); return false; }
        $w('EHLO chaabi.local');
        $r();
    }
    if ($user !== '' && $pass !== '') {
        $w('AUTH LOGIN');
        $r();
        $w(base64_encode($user));
        $r();
        $w(base64_encode($pass));
        $code = $r();
        if (substr((string)$code, 0, 3) !== '235') { $log('[Chaabi SMTP] Auth refusée (' . substr((string)$code, 0, 3) . '): ' . trim((string)$code) . ' — vérifier user/pass du compte mail de l\'hébergeur'); @fclose($fp); return false; }
    }
    $w('MAIL FROM: <' . $fromClean . '>');
    $code = $r();
    if (substr((string)$code, 0, 3) !== '250') { $log('[Chaabi SMTP] MAIL FROM refusé: ' . trim((string)$code)); @fclose($fp); return false; }
    $w('RCPT TO: <' . $to . '>');
    $code = $r();
    if (substr((string)$code, 0, 3) !== '250') { $log('[Chaabi SMTP] RCPT TO refusé: ' . trim((string)$code) . ' — boîte destinataire inexistante ?'); @fclose($fp); return false; }
    $w('DATA');
    $code = $r();
    if (substr((string)$code, 0, 3) !== '354') { $log('[Chaabi SMTP] DATA refusé: ' . trim((string)$code)); @fclose($fp); return false; }
    $msg = "From: " . $from . "\r\nTo: " . $to . "\r\nSubject: =?UTF-8?B?" . base64_encode($subject) . "?=\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n" . $bodyHtml;
    $msg = str_replace("\r\n.", "\r\n..", $msg); // dot-stuffing
    $w($msg);
    $w('.');
    $code = $r();
    $w('QUIT');
    @fclose($fp);
    $ok = substr((string)$code, 0, 3) === '250';
    $log('[Chaabi SMTP] Envoi ' . ($ok ? 'terminé' : 'refusé') . ' (code ' . substr((string)$code, 0, 3) . ')');
    return $ok;
}
