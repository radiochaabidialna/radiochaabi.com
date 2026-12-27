# Mise en ligne — 27/12/2026

Rien n'est encore envoyé sur le serveur. Ce dossier prépare la copie.

## 1. Contenu à envoyer

Copier **le contenu** de `deploy_prod_23-12-2026/` dans la racine publique de la prod
(`public_html`), en écrasant les fichiers existants. Ne rien supprimer dans `music/`
ni dans le `media/` déjà en ligne.

Apports de cette version :

- `config/search.php` (nouveau) et `config/.htaccess` (refus HTTP du dossier).
- `api/` complet : `radiochaabi.php`, `qacidates_api.php`, `ratelimit.php`,
  `visitors.php` et `api/modules/` (11 fichiers). Ils utilisent la recherche
  tolérante de `config/search.php`.
- `.htaccess` : blocage insensible à la casse de `.sql`, `.sql.gz`, `.gz`, `.bak`,
  `.md`, `.log`, archives et `*.local.php`.
- Front : `index.html`, `onair.html`, `histoire.html`, `histoire.js`,
  `histoire.css`, `sw.js`, `assets/`, `infra` JSON, `robots.txt`, `manifest.json`,
  `offline.*`, `sitemap.php`, `podcast-feed.php`, `img_qacidates/`, `media/`
  (18 fichiers : héros, og, 2 miniatures), `admin/` (2 fichiers), `poemes/`
  (3 fichiers).
- Cache service worker : `chaabi-v2-182`.

## 2. Avant la copie

- [ ] Sauvegarder la base prod (export phpMyAdmin) et, si possible, les fichiers.
- [ ] Vérifier que `/home/user/wc-secrets.php` (au-dessus de `public_html`) contient
      `CHAABI_DB_PASS` et `CHAABI_SMTP_PASS` valides.
- [ ] Vérifier que la prod a déjà `config/bootstrap.php`, `cors.php`, `secrets.php`,
      `database.php`, `database.local.php`, `mailer.php` (déployés le 23/12).
      Le miroir n'apporte que `search.php` et `.htaccess` dans `config/`.
- [ ] Lancer en local `php tools/check_base_hash.php` (empreinte CSP du script
      `<base>`). Il doit répondre OK sans modifier de fichier.
- [ ] Vérifier que `config/` en prod ne contient aucun `*.local.php` accessible
      (le `.htaccess` du dossier les refuse).

## 3. Vérifications après la copie

### Sécurité

- [ ] `https://www.radiochaabi.com/.htaccess` → 403.
- [ ] `https://www.radiochaabi.com/config/search.php` → 403.
- [ ] `https://www.radiochaabi.com/config/database.local.php` → 403.
- [ ] Un fichier `.sql` ou `.sql.gz` du site (ex. `webchaab_chaabi_music_trilingue_s.sql`)
      → 403.
- [ ] `https://www.radiochaabi.com/wc-secrets.php` → 403 ou 404.
- [ ] `https://www.radiochaabi.com/sw.js`, `/robots.txt`, `/sitemap.xml`,
      `/feed.xml` → 200.

### Recherche tolérante (API)

- [ ] `/api/radiochaabi.php?action=search&q=elanka` → El Hadj Mohamed El Anka.
- [ ] `/api/radiochaabi.php?action=artistes&q=gueroubi` → au moins 1 artiste.
- [ ] `/api/radiochaabi.php?action=chansons&q=gueroubi` → résultats non vides.
- [ ] `/api/radiochaabi.php?action=emissions&q=gueroubi` → résultats non vides.
- [ ] `/api/radiochaabi.php?action=interviews&q=gueroubi` → résultats non vides.
- [ ] `/api/radiochaabi.php?action=bouqalla&q=bouqala` → résultats non vides.
- [ ] `/api/radiochaabi.php?action=search&q=العنقة` → El Anka.
- [ ] `/api/qacidates_api.php?action=list&q=قروابي` → résultats non vides.
- [ ] Aucune erreur PHP dans les réponses (JSON valide, pas de HTML).

### Site et interface

- [ ] Accueil, `/chansons`, `/artistes`, `/emissions`, `/qacidates` s'affichent.
- [ ] Recherche dans l'interface : `anka`, `العنقة`, `gueroubi`, `bouqala`.
      Vérifier que les résultats approchés apparaissent et qu'il n'y a pas de doublons.
- [ ] `inspecter` les versions : `player.js?v=68`, `app.js?v=132`, `i18n.js?v=86`,
      `site.css?v=20261228c`.
- [ ] `https://www.radiochaabi.com/histoire.html` : `histoire.css` et l'image
      `music/img_hero/casbah_port_1920x640.jpg` chargent (200).
- [ ] F12 → Réseau : aucune 404 sur `media/` (miniatures `media/t/...` comprises).

### Lecteur et Media Session (Chrome Android ou ordinateur)

- [ ] Lancer une chanson : titre, artiste et pochette sur l'écran verrouillé.
- [ ] Play/pause, suivant/précédent, avance et recul (barre de position) agissent
      sur le lecteur.
- [ ] En direct (album « Radio Chaabi — En direct ») : suivant, précédent et
      position sont inactifs ; play/pause fonctionne.
- [ ] Minuteur de sommeil : 15 min, 30 min, arrêt ; le toast de fin s'affiche.

### PWA

- [ ] `sw.js` actif en `chaabi-v2-182` (DevTools → Application → Service Workers).
- [ ] Recharger deux fois : la nouvelle version est servie.
- [ ] Tester `https://www.radiochaabi.com/offline.html`.

### Administration

- [ ] Connexion `/admin/` avec le compte superadmin.
- [ ] Ouvrir une fiche (artiste, chanson, émission) : lecture OK.
- [ ] Enregistrer une petite modification puis revenir en arrière.
- [ ] `admin/qacidates.html` : la liste charge.

### Surveillance (hors miroir)

- [ ] Copier `tools/monitor.php` sur le serveur (hors dossier public) et lancer
      `php tools/monitor.php --url=https://www.radiochaabi.com/ --dry-run`.
- [ ] Planifier `monitor.php` (cron) et vérifier l'email de test
      (`--test-mail`).
- [ ] En cas d'erreur, consulter le journal d'erreurs PHP de l'hébergeur.
