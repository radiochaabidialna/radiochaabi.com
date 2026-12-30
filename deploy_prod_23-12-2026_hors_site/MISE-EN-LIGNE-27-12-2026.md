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
  (76 fichiers : 70 héros `news_hero/`, 2 images `img_infos/`, og, 2 miniatures),
  `admin/` (2 fichiers), `poemes/` (3 fichiers), `assets/` (icônes 180/192/512
  comprises).
- Barre d'infos allégée : `barre-infos.css?v=20261228h`, `barre-infos.js?v=20261228g`
  (fichier relu à chaque chargement de page : la barre suit `infos-barre.json` dès
  qu'il change ; défilement seulement si le texte dépasse ; pause onglet masqué).
- Barres d'infos et de dédicaces : **accueil uniquement** (classe `home-route`
  posée par `router.js` ; masquées sur les autres pages et sur `onair.html`).
- Nouveaux héros `media/news_hero/` (photos 25:7, sujet à droite, place claire
  à gauche pour le texte) : accueil `accueil-cafe`, Casbah `accueil-fond-casbah`,
  Alger la Blanche `accueil-moderne`, page Infos `infos`, glossaire `glossaire`,
  Mémoire `histoire`, qacidates `qac-auteurs`, `qac-interpretes`, `qac-themes`,
  et toutes les pages de section (artistes, bouqalla, chansons, commentaires,
  contacts, dedicaces, emissions, interviews, ma_radio, onair, qacidates,
  recherche, top). Variantes `-640` et `-1280` pour chaque photo ; la vignette
  du héros Blanche utilise aussi `accueil-moderne-160`.
- Outil `tools/infos_barre.php` : tenue de `infos-barre.json` (nettoyage, dates
  triées, `maj`, images rangées dans `media/img_infos/`).
- Page « introuvable » : une adresse inconnue renvoie un vrai code 404 avec la
  page « Page introuvable », ses liens utiles et `noindex` (`index.php`,
  `router.js`, `views-home.js`). Même page pour une fiche inexistante
  (`/artistes/999999`, `/emissions/999999`, qacidate ou invité inconnu).
  Les fichiers `config/*.local.php` ne sont plus dans le dépôt (elles restent
  sur le serveur et en local, hors Git).
- Cache service worker : `chaabi-v2-218`.

## 2. Avant la copie

- [ ] Sauvegarder la base prod (export phpMyAdmin) et, si possible, les fichiers.
- [ ] Vérifier que `/home/user/wc-secrets.php` (au-dessus de `public_html`) contient
      `CHAABI_DB_PASS` et `CHAABI_SMTP_PASS` valides.
- [ ] Vérifier que la prod a déjà `config/bootstrap.php`, `cors.php`, `secrets.php`,
      `database.php`, `database.local.php`, `mailer.php` (déployés le 23/12),
      ainsi que `admin/.htaccess`, `admin/index.html`, `admin/dashboard.html`,
      `admin/tailwind-local.css` et les autres fichiers de `poemes/` et `config/`
      (le miroir seul ne les contient pas). Le miroir n'apporte que `search.php`
      et `.htaccess` dans `config/`.
- [ ] Anciens héros restants sur le serveur (`media/news_hero/alger-hero*`,
      `media*`, `radiochaabi_accueil*`) : sans effet sur le site, ils peuvent
      rester ou être supprimés à la main (la copie en écrasant ne les retire pas).
- [ ] Lancer en local `php tools/check_base_hash.php` (empreinte CSP du script
      `<base>`). Il doit répondre OK sans modifier de fichier.
- [ ] Lancer en local `php tools/check_versions.php` (versions ?v= de
      `index.html`, `onair.html`, `sw.js`, imports JS et ce guide). Il doit
      répondre « Versions ?v= cohérentes » sans modifier de fichier.
- [ ] Vérifier que `config/` en prod ne contient aucun `*.local.php` accessible
      (le `.htaccess` du dossier les refuse).

### Barre d'infos (local, avant la copie)

- [ ] Ouvrir `http://localhost/projet_radiochaabi/reel/` : une seule barre en bas
      (`document.querySelectorAll('.rc-info-bar').length` vaut 1).
- [ ] Le texte défile (classes `is-scrolling` sur la barre, 2 copies identiques du
      texte dans `#rc-info-track`, la 2e avec `aria-hidden="true"`).
- [ ] Passer à un autre onglet : la barre prend `is-paused` et le défilement
      s'arrête (onglet masqué) ; revenir : le défilement reprend.
- [ ] Texte court sans défilement : vider `rc2.infosBarre` dans le stockage local,
      mettre temporairement dans `infos-barre.json` une seule info courte
      (ex. `{"toujours":[{"fr":"Bonjour"}],"parDate":{}}`), recharger :
      pas de classe `is-scrolling`, animation `none`, une seule copie du texte
      (2 séparateurs `✦`, aucun doublon). Remettre ensuite le vrai `infos-barre.json`
      et vider de nouveau `rc2.infosBarre`.
- [ ] Aucune erreur CSP dans la console (F12).

## 3. Vérifications après la copie

### Liste courte (à faire en premier)

- [ ] **Versions** : inspecter `index.html` — `site.css?v=20261228t`,
      `barre-infos.css?v=20261228h`, `barre-infos.js?v=20261228g`,
      `theme-boot.js?v=20261228h`, `i18n.js?v=92`, `router.js?v=115`,
      `views.js?v=121` (chunks `?v=125`), `app.js?v=146`, `player.js?v=68`.
      Aucune ancienne version en cache (F12 → Éléments).
- [ ] **Cache** : `sw.js` actif avec `chaabi-v2-218` (F12 → Application →
      Service Workers). Recharger deux fois : le site sert la nouvelle version.
- [ ] **Page 404** : ouvrir une adresse inconnue (ex. `/page-qui-nexiste-pas`).
      Code 404, page « Page introuvable » avec « Retour à l'accueil », l'adresse
      reste la même, `meta robots` = `noindex, follow`. Vérifier en français,
      arabe et anglais.
- [ ] **Images** : aucun 404 sur `media/` dans F12 → Réseau. Vérifier
      l'accueil (`accueil-cafe`), page Infos (`infos`), Mémoire (`histoire`),
      qacidates (`qac-*`, `glossaire`) et les 2 images de `media/img_infos/`.
- [ ] **Sécurité** : `.htaccess`, `config/search.php`,
      `config/database.local.php`, un fichier `.sql`/`.sql.gz` et
      `wc-secrets.php` → 403 (ou 404 pour `wc-secrets.php`).
      `sw.js`, `robots.txt`, `sitemap.xml`, `feed.xml` → 200.

Le détail suit.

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
- [ ] Adresse inconnue (ex. `/page-qui-nexiste-pas`) : code 404, page « Page
      introuvable » avec le lien « Retour à l'accueil », pas de renvoi vers
      l'accueil sous l'ancienne adresse. Vérifier aussi en arabe et en anglais.
- [ ] Fiche inexistante (`/artistes/999999`, `/emissions/999999`,
      `/qacidates/slug-inconnu`, `/invites/inconnu`) : code 404 et même page
      « Page introuvable » (pas de message d'erreur générique), titre
      « Page introuvable — Radio Chaabi », `noindex, follow`, canonical accueil.
- [ ] Recherche dans l'interface : `anka`, `العنقة`, `gueroubi`, `bouqala`.
      Vérifier que les résultats approchés apparaissent et qu'il n'y a pas de doublons.
- [ ] `inspecter` les versions : `player.js?v=68`, `app.js?v=146`, `i18n.js?v=92`,
      `site.css?v=20261228t`, `barre-infos.css?v=20261228h`,
      `barre-infos.js?v=20261228g`, `views.js?v=121` (chunks `?v=125`),
      `views-core.js?v=116`, `router.js?v=115`, `theme-boot.js?v=20261228h`.
- [ ] `https://www.radiochaabi.com/histoire.html` : `histoire.css?v=20261222c` et
      l'image `media/news_hero/histoire-1280.webp` chargent (200).
- [ ] F12 → Réseau : aucune 404 sur `media/` (miniatures `media/t/...` comprises).

- [ ] Accueil : la carte « À venir » s'affiche (prochaine date après aujourd'hui,
      badge « À venir », boutons « Écouter en direct » et « Toutes les infos »),
      en plus de la barre d'infos. Le texte de la carte n'est pas celui du jour
      affiché dans la barre (pas de doublon).
- [ ] Le bouton « Toutes les infos » de la carte « À venir » ouvre la page
      `/infos` : toutes les infos datées de `infos-barre.json`, l'une après
      l'autre avec leur date. Les dates à venir (aujourd'hui compris, badge
      « À venir ») d'abord, de la plus proche à la plus lointaine ; puis les dates
      passées, de la plus récente à la plus ancienne. Chaque info garde sa photo
      si elle a un champ `image`. Titre et textes en français, arabe, anglais.
- [ ] Barre d'infos et barre des dédicaces visibles sur l'accueil seulement ;
      absentes sur `/infos`, `/artistes`, `/contacts`… et sur `onair.html`.
      Le lecteur et les boutons flottants ne recouvrent rien.
- [ ] Nouveaux héros : accueil = trois musiciens (`accueil-cafe`, plus de
      portraits superposés), page Infos = `infos`, Mémoire = `histoire`,
      qacidates auteurs / interprètes / thèmes / glossaire = `qac-auteurs`,
      `qac-interpretes`, `qac-themes`, `glossaire`. Aucune 404 dans le réseau.
- [ ] Le lien « Infos » (arabe : « أخبار », anglais : « News ») est présent dans
      le menu « Plus » de l'en-tête (et donc dans le menu mobile) et dans la
      colonne « La radio » du pied de page ; il ouvre `/infos`.
- [ ] Carte « À venir » avec image : si l'info choisie a un champ `image` dans
      `infos-barre.json`, l'image remplace les trois vignettes (fichier placé sous
      `media/img_infos/`). Si l'image manque, les trois vignettes reviennent.
      La carte montre toujours la date la plus proche. Dans cette date : une info
      « 🎶 » d'abord, sinon celle qui a une image, sinon la première. La photo n'est
      affichée que si l'info choisie en a une.
- [ ] Cartes : sur toutes les pages (accueil, Artistes, Chansons, Émissions, Top,
      Qacidates…) et dans les 6 thèmes, les images de cartes ont la même taille que
      sur l'accueil (environ 169 px sur ordinateur, 2 cartes par ligne sur téléphone).
- [ ] Dossier `media/img_infos/` copié en prod (les images du champ `image` y vivent :
      `hommage-amar-ezzahi.webp` et `carte-voeux-2027-radio-chaabi.webp`,
      versions WebP uniquement, pas le PNG d'origine).
- [ ] Même carte « À venir » dans les thèmes Casbah et Alger la Blanche (accueil
      à maquettes, carte sous le héros).
- [ ] Dans les 6 thèmes (Vertige, Sombre, Clair, iOS, Casbah, Alger la Blanche),
      sur l'accueil : la barre des dédicaces (rouge, en bas en Vertige) reste
      visible au-dessus de la barre d'infos ; les boutons flottants ne recouvrent
      pas la barre d'infos. Sur les autres pages : les deux barres sont masquées.
- [ ] Accueils à maquettes : Casbah = `accueil-fond-casbah` (Casbah de nuit),
      Alger la Blanche = `accueil-moderne` dans le cadre photo du héros.

### Infos : automatisation (`tools/infos_barre.php`)

- [ ] Lancer en local `php tools/infos_barre.php --check` : affiche « aucun
      changement » et code 0.
- [ ] Pour ajouter une info avec photo : déposer l'image dans `infos_medias/`
      (à la racine du site), écrire son nom dans le champ `image` de
      `infos-barre.json`, puis lancer `php tools/infos_barre.php` : l'image est
      convertie en WebP (720 px max) dans `media/img_infos/`, le chemin est
      réécrit, `maj` passe à la date du jour. L'image est retirée de
      `infos_medias/`.
- [ ] Option `--sync-miroir` : copie aussi `infos-barre.json` et les images de
      `media/img_infos/` vers `deploy_prod_23-12-2026/`.

### Barre d'infos (après la copie, en HTTPS)

- [ ] F12 → Éléments : `barre-infos.css?v=20261228h` et `barre-infos.js?v=20261228g`
      sont chargés (pas les anciennes versions en cache).
- [ ] Sur téléphone, ouvrir `https://www.radiochaabi.com/` : une seule barre en bas.
      Dans la console : `document.querySelectorAll('.rc-info-bar').length` vaut 1
      et `document.querySelectorAll('#rc-info-track').length` vaut 1.
- [ ] Le texte défile (la barre porte `is-scrolling`).
- [ ] Passer à une autre application puis revenir : le défilement s'arrête onglet
      masqué (`is-paused`) et reprend au retour.
- [ ] Texte court sans défilement : avec un texte plus court que la barre, pas de
      classe `is-scrolling`, pas de 2e copie du texte, pas de défilement.
- [ ] Console F12 : aucune erreur CSP.
- [ ] Le stockage local contient `rc2.infosBarre` (copie locale du dernier fichier lu,
      pour un affichage immédiat). Le fichier est relu à chaque chargement de page :
      après remplacement de `infos-barre.json`, recharger l'accueil et vérifier que la
      barre affiche le nouveau texte.

### Lecteur et Media Session (Chrome Android ou ordinateur)

- [ ] Lancer une chanson : titre, artiste et pochette sur l'écran verrouillé.
- [ ] Play/pause, suivant/précédent, avance et recul (barre de position) agissent
      sur le lecteur.
- [ ] En direct (album « Radio Chaabi — En direct ») : suivant, précédent et
      position sont inactifs ; play/pause fonctionne.
- [ ] Minuteur de sommeil : 15 min, 30 min, arrêt ; le toast de fin s'affiche.

### PWA

- [ ] `sw.js` actif en `chaabi-v2-218` (DevTools → Application → Service Workers).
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
