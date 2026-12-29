/* =========================================================
   Radio Chaabi v2 — Service Worker
   Règles simples et sûres :
   - API       : réseau uniquement (données toujours fraîches)
   - coquille  : réseau d'abord, cache en secours (jamais de code périmé au
                 premier rechargement qui suit un déploiement)
   - médias    : réseau d'abord, cache en secours (écoute hors-ligne des
                 morceaux déjà écoutés, dans la limite de MAX_AUDIO_ENTRIES)
   - JAMAIS de mise en cache d'une réponse partielle (206) : c'est ce qui
     produisait « Failed to execute 'put' on 'Cache': Partial response
     (status code 206) is unsupported » sur les requêtes Range de l'audio,
     et qui faisait échouer silencieusement la mise en cache.
   ========================================================= */

/* v24 : libellés médias + ticker live-bar — le changement de nom invalide
   TOUT le cache précédent (le navigateur sinon sert l'ancien code). */
/* v2-35 : design émeraude Fraîcheur citadine + hero pleine largeur
   + polices arabes locales Amiri/Noto Naskh (fonts-ar.css, 21 WOFF2). */
/* v2-36 : bandeau de texte du héros accueil retiré (l'image porte déjà son
   titre). H1 conservé en .sr-only pour le SEO / lecteurs d'écran. */
/* v2-38 : traductions EN API (chansons/interviews/artistes/emissions/media/
   dédicaces/commentaires) + lecteur et live-bar recomposés en anglais.
   Bump obligatoire : app.js/i18n.js/cards.js sont pré-cachés ici. */
/* v2-42 : visuels — accueil « Top écoutes », autres épisodes en fiche
   émission, badges fiche artiste, filigrane bouqalla, toast 404 ;
   couverture podcast 1400x1400 (music/images/podcast-cover.jpg). */
/* v2-43 : thème « nuit chaâbi » (doré profond), panneaux « rendez-vous du
   jour » colorés + icônes filigranes, micro-animations d'entrée des grilles. */
/* v2-44 : lecteur agrandi « en ce moment » (vue plein écran : pochette qui
   respire, ondes animées, favori + partage, seek/volume dupliqués) —
   câblage JS finalisé (openNP/paintNP/actions) et doublons du sprite purgés. */
/* v2-45 : barre de navigation basse mobile (Accueil / Top / Recherche / Ma
   radio / En ce moment) ; hauteur exposée en --bn-h pour que dock, FAB, toast,
   reader-bar et pied de page se relèvent d'autant ; item actif suivant la route. */
/* v2-46 : correctifs compteurs — chaque ÉCOUTE incrémente désormais `views`
   (côté serveur, track_play, même dédup 30 min que l'œil ; le heartbeat ne
   gonfle pas) ; « derniers écoutés » ne clignote plus (peinture idempotente) ;
   cache des lectures réduit à 10 s/30 s/SWR 60 s (les +1 likes/vue ne
   « disparaissent » plus au rechargement) + comptoir d'incréments local 5 min ;
   fin du repli croisé FR/AR → description_en (fiches émission en anglais
   quelle que soit la langue) ; imports modules uniformisés en ?v=40. */
/* v2-47 : SEO — déduplication qacidates : le SPA canonicalise ses pages
   /qacidates* vers /poemes/* (version serveur, la « vraie »), facettes détail
   et /ma-radio passent noindex (coquille PHP + seo.js) ; sitemap racine
   allégé de ~160 doublons ; sitemap poemes : thèmes → ?theme=… (les URLs
   /poemes/theme/<nom> n'existaient pas) + page themes déclarée ; imports ?v=41. */
/* v2-48 : bug qacidate « Amen Tloumni » — fiche multi-interprètes : le
   portrait est désormais résolu sur le PREMIER nom (api/modules/qacidates.php,
   serveur) ; refonte fiche émission (layout « recommandée ») : hero compact
   (couv + n° + date + compteurs) puis BANDEAU D'ÉCOUTE pleine largeur, la
   description et les invités suivent, puis épisodes ; imports ?v=42,
   components.css ?v=20261030. */
/* v2-49 : PageSpeed mobile (score 64, CLS 0,88) — squelette de démarrage
   statique dans #view (index.html) : le hero réel (identique à heroHTML()) +
   sections en skeleton sont peints dès le HTML, le mount JS remplace à
   hauteur identique → CLS s'effondre et la photo LCP démarre au parse ;
   .htaccess : CSS/JS versionnés (?v=) passent cache 1 an + immutable. */
/* v2-50 : visuel — fiche invité /invites/:nom : badges de consistance
   (émissions/interviews/chansons) + frise « Parcours » fusionnant émissions
   et interviews par date (regroupées par année) ; chaque nœud réutilise
   rowHTML (émission → page, interview → jouable) → aucun recul. imports
   modules ?v=43, components.css ?v=20261031. */
/* v2-51 : blindage des pages d'erreur. Le WAF de l'hébergeur (LiteSpeed
   « Access to this resource on the server is denied! ») a pu répondre 403 sur
   des URLs normales ; cette page d'erreur s'est retrouvée dans Cache Storage
   et le service worker la resservait ensuite à la navigation, même une fois
   l'origine revenue en forme — le visiteur croyait son site mort. Trois
   garde-fous désormais : (1) rien n'est stocké ni servi si ce n'est pas OK
   (2) un document HTML n'est jamais stocké/servi à la place d'un média ou
   d'un asset (.mp3/.jpg/.css/.js… = page d'erreur déguisée en contenu)
   (3) toute entrée jugée invalide est SUPPRIMÉE sur-le-champ (auto-guérison)
   et, si l'origine refuse, une navigation retombe sur la copie valide du
   cache puis sur la coquille « ./ » au lieu d'afficher un écran d'erreur.
   Le nom du cache change → l'entrée poisonnée des versions précédentes est
   effacée à l'activation. */
/* v2-52 : live-bar mondiale — fenêtre glissante raccourcie 15 → 5 min (api.js,
   get_live_bar) pour un « en ce moment » vraiment en direct, et barre « En ce
   moment » ajoutée sur TOUTES les pages du module /poemes (SSR, _layout.php +
   app.js + app.css ; le module alimentait déjà active_tracks via track_play).
   Le module de l'app change (api.js) → bump CACHE + imports ?v=44. */
/* v2-53 : les réponses audio/* ne sont PLUS mises en cache (un morceau peut
   faire plusieurs Mo : le Cache Storage gonflait sans borne) ; les autres
   ressources sont plafonnées à MAX_ENTRIES avec éviction FIFO des entrées
   non-SHELL. La stratégie network-first est inchangée. Le nom du cache change
   → les anciennes entrées audio sont purgées à l'activation. */
/* v2-54 : écoute hors-ligne réintroduite mais BORNÉE — seuls les fichiers
   audio complets de moins de MAX_AUDIO_BYTES sont stockés, avec un budget
   maximal de MAX_AUDIO_ENTRIES morceaux (éviction FIFO). Le quota du
   navigateur ne peut plus être atteint par les ~13 Go de médias. */
/* v2-118 : images des qacidates sans photo dans media/img_qacidates/<slug>.webp
   (tools/qacidates_media_images.py) + repli visuel par thème (cards.js, API,
   config.js) — bump du cache pour servir le nouveau code. */
/* v2-119 : cadrage mobile par image des héros (layout.css + data-hero). */
/* v2-120 : miniatures WebP des cartes (media/t/, tools/cards_thumbs.py) +
   cache d'abord pour les images (au lieu de réseau d'abord). */
/* v2-126 : fonts-ar.css chargé par i18n.js seulement en arabe. */
/* v2-127 : barre d'infos de l'accueil (assets/js/infos-bar.js + infos-barre.json). */
/* v2-128 : barre d'infos i18n + couleurs par thème (tokens). */
/* v2-129 : design d'origine + défilement continu de la barre d'infos. */
/* v2-130 : barre d'infos — infos des 7 jours à venir avec leur date. */
/* v2-131 : barre d'infos — style d'origine exact + relecture du JSON sans cache. */
/* v2-132 : barre d'infos en fichiers séparés (barre-infos.css/.js), sous les Dédicaces. */
/* v2-133 : barre d'infos fixe (sticky) sous la barre « En ce moment ». */
/* v2-134 : barre d'infos — titre fixe « Infos » à gauche. */
/* v2-135 : CSP — empreinte du script base corrigée (routes profondes /artistes/2, /emissions/94). */
/* v2-136 : carte de partage JPEG (OG), bouton « Écouter en direct » au héros, panneaux « Dernière dédicace » / « Dernier commentaire », note sur le flux direct. */
/* v2-145 : heros accueil = alger.webp, A l'antenne = media.webp (nouvelles images d'Alger). */
/* v2-144 : « Ça vient de passer » n'affiche plus le jingle d'accueil (titre radio vide ou ancien). */
/* v2-143 : jingle seul dans la barre = pas de defilement, bouton fixe et cliquable sur mobile. */
/* v2-142 : la barre garde le bouton cliquable du jingle quand le lecteur restaure le jingle (rc2.player). */
/* v2-150 : re-rendu de l accueil au passage casbah <-> blanche. */
/* v2-149 : pas de ViewTransition quand l onglet est masque (sinon la vue ne se redessine pas apres un changement de theme). */
/* v2-148 : accueils maquettes complets (en-tete, heros, sections, bas de page). */
/* v2-147 : accueils maquettes (casbah, blanche) + menu de choix du theme par son nom. */
/* v2-146 : deux nouveaux themes « casbah » (bleu nuit + or) et « blanche » (creme + vert), polices serif Cormorant. */
/* v2-141 : theme par defaut = vertige (classique Radio Chaabi, rouge / bleu marine) ; le choix du visiteur reste respecte. */
/* v2-140 : srcset des miniatures encode (noms de fichiers avec espaces). */
/* v2-139 : remise a zero complete (localStorage + cache + service worker). */
/* v2-138 : jingle d accueil dans la barre En ce moment (aucun media en cours) + carte Radio Chaabi sur l accueil (image du jingle, tous les themes). */
/* v2-175 : pré-cache de la coquille aligné sur les URL réellement demandées
   (avec ?v=, comme dans index.html). Avant, SHELL listait des URL sans
   version : jamais relues (caches.match tient compte de la query), et chaque
   fichier était stocké deux fois (copie sans ?v= + copie versionnée).
   Règle : quand un ?v= change dans index.html, changer la même ligne ici. */
/* v2-176 : theme-maquettes.css sort du bundle site.css et n'est chargé que
   pour Casbah / Alger la Blanche (theme-boot.js + app.js). Il entre dans
   SHELL pour que ces deux thèmes marchent hors ligne. */
/* v2-178 : morceaux de vues (views-*.js) ajoutés à SHELL : l'accueil complet
   et toutes les routes rendent hors ligne dès la première visite, même
   quand le service worker n'a pas encore intercepté le premier chargement. */
const CACHE = 'chaabi-v2-217';

/* Plafonds du cache (hors coquille pré-cachée) : au-delà, on évacue
   l'entrée la plus ancienne renvoyée par cache.keys() (ordre d'insertion). */
const MAX_ENTRIES = 160;
const MAX_AUDIO_ENTRIES = 12;
const MAX_AUDIO_BYTES = 12 * 1024 * 1024;
const SHELL = [
  './',
  './manifest.json',
  './assets/favicon.svg',
  /* CSS et JS : URL EXACTES de index.html (avec ?v=). Le navigateur demande
     ces URL-là, et put() les stocke sous la même clé : une seule copie par
     fichier, lue telle quelle hors ligne. */
  './assets/css/site.css?v=20261228t',
  './assets/css/barre-infos.css?v=20261228h',
  './assets/css/theme-maquettes.css?v=20261228h',
  './assets/js/theme-boot.js?v=20261228h',
  './assets/fonts/cormorant-garamond-latin-normal-300-700.woff2',
  './assets/fonts/cormorant-garamond-latin-italic-300-700.woff2',
  './assets/js/config.js?v=64',
  './assets/js/api.js?v=54',
  './assets/js/i18n.js?v=92',
  './assets/js/player.js?v=68',
  './assets/js/thumbs.js?v=3',
  './assets/js/cards.js?v=76',
  './assets/js/ui.js?v=64',
  './assets/js/views.js?v=120',
  './assets/js/router.js?v=114',
  './assets/js/seo.js?v=69',
  './assets/js/search.js?v=76',
  './assets/js/app.js?v=145',
  './assets/js/barre-infos.js?v=20261228g',
  /* Vues chargées à la demande (views.js, import() dynamique) : version
     alignée sur views.js (?v=124). */
  './assets/js/views-core.js?v=115',
  './assets/js/views-home.js?v=124',
  './assets/js/views-lists.js?v=124',
  './assets/js/views-people.js?v=124',
  './assets/js/views-emissions.js?v=124',
  './assets/js/views-qacidates.js?v=124',
  /* Pages statiques utiles hors ligne */
  './offline.html',
  './offline.css',
  './histoire.html',
  './histoire.css?v=20261222c',
  './histoire.js?v=20261226a',
];

/* Une URL d'asset doit rester un asset : si elle reçoit du text/html, c'est
   une page d'erreur (WAF, challenge, déni de hotlink) déguisée en contenu. */
const EXT_ASSET = /\.(mp3|m4a|aac|ogg|wav|flac|jpg|jpeg|png|webp|gif|svg|ico|css|js|json|woff2?|ttf|otf)$/i;

function corpsAttendu(response, url) {
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  if (ct.indexOf('text/html') === -1) return true;
  return !EXT_ASSET.test(url.pathname);
}

/** Une réponse n'est stockable que complète, lisible et du bon type. */
function estAudio(request, response) {
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  return ct.indexOf('audio/') === 0 || /\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(new URL(request.url).pathname);
}

function cacheable(request, response) {
  if (!response || response.status !== 200 || response.type === 'opaque') return false;
  const url = new URL(request.url);
  if (estAudio(request, response)) {
    /* Un morceau déjà écouté peut être relu hors ligne, mais seulement s'il
       est complet (les 206 sont déjà exclus) et raisonnablement petit. */
    const len = Number(response.headers.get('content-length') || 0);
    return len > 0 && len <= MAX_AUDIO_BYTES;
  }
  return corpsAttendu(response, url);
}

/** Écrit dans le cache sans jamais laisser planter le service worker. */
function put(request, response) {
  if (!cacheable(request, response)) return;
  const copy = response.clone();
  caches
    .open(CACHE)
    .then(async (cache) => {
      /* Plafond : on ne touche JAMAIS aux entrées de la coquille (SHELL), qui
         doivent rester disponibles hors ligne. Le reste est évacué du plus
         ancien au plus récent jusqu'à rentrer sous MAX_ENTRIES. */
      const shell = new Set(SHELL.map((p) => new URL(p, self.location.href).href));
      const keys = await cache.keys();
      /* Budget audio spécifique : on garde au plus MAX_AUDIO_ENTRIES morceaux. */
      const audioKeys = keys.filter((k) => /\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(new URL(k.url).pathname));
      let excessAudio = audioKeys.length + 1 - MAX_AUDIO_ENTRIES;
      for (const k of audioKeys) {
        if (excessAudio <= 0) break;
        await cache.delete(k);
        excessAudio--;
      }
      /* Puis plafond général (FIFO), coquille préservée. */
      const rest = await cache.keys();
      let aRetirer = rest.length + 1 - MAX_ENTRIES;
      if (aRetirer > 0) {
        for (const k of rest) {
          if (aRetirer <= 0) break;
          if (shell.has(k.url)) continue;
          await cache.delete(k);
          aRetirer--;
        }
      }
      await cache.put(request, copy);
    })
    .catch(() => {
      /* quota dépassé, réponse partielle… : on ignore */
    });
}

/** Supprime l'entrée d'une URL (purge d'une page d'erreur mémorisée). */
function viderEntree(cible) {
  const request = typeof cible === 'string' ? new Request(cible) : cible;
  return caches
    .open(CACHE)
    .then((cache) => cache.delete(request))
    .catch(() => {});
}

/** Lit le cache EN ÉPURANT : une entrée invalide est supprimée, jamais servie. */
function lireCache(cible) {
  const request = typeof cible === 'string' ? new Request(cible) : cible;
  return caches.match(request).then((cached) => {
    if (!cached) return null;
    if (!cacheable(request, cached)) return viderEntree(request).then(() => null);
    return cached;
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      /* add() refuse une réponse non-OK : une coquille invalide ne peut plus
         entrer ici. Entrée par entrée (et non addAll) pour qu'un seul 403
         n'empêche pas de pré-cacher le reste de la coquille. */
      .then((cache) => Promise.all(SHELL.map((entree) => cache.add(entree).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* API : toujours le réseau (données fraîches). */
  if (url.pathname.indexOf('/api/') !== -1) return;

  /* Requête Range (avance dans l'audio) → réponse partielle 206 : réseau seul. */
  if (request.headers.get('range')) return;

  /* Images : cache d'abord (miniatures immuables de media/t/ et originaux),
     sinon réseau puis mise en cache. Le second affichage est instantané. */
  if (/\.(jpe?g|png|gif|webp|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(
      lireCache(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response.ok) put(request, response);
            return response;
          })
          .catch(() => Response.error());
      })
    );
    return;
  }

  /* Coquille et autres médias : réseau d'abord, cache en secours. */
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          put(request, response);
          return response;
        }
        /* L'origine refuse ou tombe : on ne stock RIEN. Une copie valide déjà
           en cache vaut mieux qu'un écran d'erreur ; sinon on purge l'entrée
           poisonnée et on laisse voir la vraie réponse (pas de mystère). */
        return lireCache(request).then((valide) => {
          if (valide) return valide;
          return viderEntree(request).then(() => response);
        });
      })
      .catch(() =>
        lireCache(request)
          .then((cached) => {
            if (cached) return cached;
            /* Route hors ligne : la coquille en cache suffit (le routeur JS
               relit l'URL), sinon la page hors ligne. */
            if (request.mode !== 'navigate') return Response.error();
            return lireCache('./').then((shell) => shell || caches.match('./offline.html'));
          })
      )
  );
});
