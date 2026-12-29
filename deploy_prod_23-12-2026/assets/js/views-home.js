/* VUES — accueil, direct, top, bouqalla, dédicaces, ma radio, commentaires, contact. Chargé à la demande par router.js. */

import { CONFIG, field, esc, humanDate, mediaUrl, getLang } from './config.js?v=64';
import { thumbPath } from './thumbs.js?v=3';
import { t, applyI18n, mediaLabel } from './i18n.js?v=92';
import { api, asList, pagination } from './api.js?v=54';
import { emptyHTML, skeletonHTML, starsHTML, icon, toTrack, toTracks, rowHTML, cardHTML, gridHTML, registerList } from './cards.js?v=76';
import { favoritesList, historyList } from './player.js?v=68';
import { toast } from './ui.js?v=64';
import { bylineHTML, commentHTML, emitMeta, fill, head, loadGrid, mount, pageHeroHTML, pagerHTML, sectionBlock, statChip } from './views-core.js?v=115';

function bouqallaPanel(b, labelKey, footer) {
  return (
    '<article class="panel">' +
    '<p class="panel__label" data-i18n="' +
    (labelKey || 'bouqalla_of_day') +
    '"></p>' +
    (b.num ? '<span class="panel__num">N° ' + esc(b.num) + '</span>' : '') +
    /* L'arabe reste à DROITE même en interface LTR : `dir="rtl"` aligne le
       texte du bon côté (le panneau empile les langues, il n'y a pas de
       colonne à échanger). */
    '<span class="panel__ar" dir="rtl" lang="ar">' +
    esc(b.arabe) +
    '</span>' +
    '<span class="panel__ph">' +
    esc(b.phonetic) +
    '</span>' +
    '<p class="panel__fr">' +
    esc(b.francais) +
    '</p>' +
    /* Version anglaise : affichée comme les autres langues du panneau
       (arabe + phonétique + français + anglais), si elle existe. */
    (b.anglais ? '<p class="panel__en" lang="en">' + esc(b.anglais) + '</p>' : '') +
    (footer || '') +
    '</article>'
  );
}

/** Coup de cœur de la semaine : une chanson mise en avant, jouable ici. */
function featuredPanel(f, token) {
  const title = esc(field(f, 'titre'));
  const fThumb = thumbPath(f.image, 160);
  return (
    '<article class="panel">' +
    '<p class="panel__label" data-i18n="song_of_week"></p>' +
    '<div class="panel__media"><img src="' +
    esc(fThumb || mediaUrl(f.image)) +
    (fThumb ? '" data-fallback="' + esc(mediaUrl(f.image)) : '') +
    '" alt="" loading="lazy" decoding="async" width="96" height="96">' +
    '<div class="flex-1"><p class="panel__title truncate">' +
    title +
    '</p><p class="muted truncate">' +
    esc(field(f, 'artiste_nom')) +
    '</p></div></div>' +
    '<div class="row mt-3">' +
    (token
      ? '<button type="button" class="btn btn--primary btn--sm" data-action="play" data-type="chanson" data-id="' +
        esc(f.id) +
        '" data-list="' +
        token +
        '">' +
        icon('play', 'ic--sm') +
        '<span data-i18n="listen"></span></button>'
      : '') +
    '<span class="badge">' +
    icon('heart', 'ic--sm') +
    (Number(f.likes) || 0) +
    '</span></div></article>'
  );
}

/**
 * Une dédicace : le NOM de l'expéditeur passe en tête (sans lui, la carte
 * n'est qu'un texte anonyme). `labelKey` permet de réutiliser la carte dans
 * la liste sans répéter « Dédicace du jour » sous chaque entrée.
 */
function dedicacePanel(d, labelKey) {
  const pour = field(d, 'pour');
  const desc = field(d, 'description');
  return (
    '<article class="panel">' +
    '<p class="panel__label" data-i18n="' +
    (labelKey || 'dedicace_of_day') +
    '"></p>' +
    bylineHTML(field(d, 'nom')) +
    (pour ? '<p class="quote" dir="auto">« ' + esc(pour) + ' »</p>' : '') +
    (desc ? '<p class="muted" dir="auto">' + esc(desc) + '</p>' : '') +
    (d.created_at ? '<p class="quote__meta">' + esc(humanDate(d.created_at)) + '</p>' : '') +
    '</article>'
  );
}

/** Un commentaire : même règle, le nom est mis en avant avec la note.
    dir="auto" : les messages peuvent être FR ou AR quel que soit la langue
    d'interface — le navigateur oriente chaque texte selon son 1er caractère fort. */
function commentPanel(c) {
  return (
    '<article class="panel">' +
    '<p class="panel__label" data-i18n="comment_of_day"></p>' +
    (c
      ? bylineHTML(field(c, 'nom') || c.nom, c.rating ? starsHTML(c.rating) : '') +
        '<p class="quote" dir="auto">« ' +
        esc(field(c, 'message') || c.message) +
        ' »</p>' +
        (c.created_at ? '<p class="quote__meta">' + esc(humanDate(c.created_at)) + '</p>' : '')
      : '<p class="muted">' + esc(t('comment_none')) + '</p>') +
    '<div class="row mt-3"><a class="btn btn--ghost btn--sm" href="#/commentaires">' +
    icon('comment', 'ic--sm') +
    '<span data-i18n="comment_leave"></span></a></div></article>'
  );
}

/** Glossaire du chaâbi : trois termes du jour + accès au glossaire complet. */
function glossaryPanel(items) {
  const picks = dayRotation(items, 3);
  return (
    '<article class="panel">' +
    '<p class="panel__label" data-i18n="glossary_home"></p>' +
    (picks.length
      ? '<dl class="gloss-teaser">' +
        picks
          .map(
            (it) =>
              '<div class="gloss-teaser__item"><dt>' +
              esc(it.mot) +
              '</dt><dd>' +
              esc(String(it.explication).split(/\s{2,}|\n/)[0].slice(0, 160)) +
              '</dd></div>'
          )
          .join('') +
        '</dl>'
      : '<p class="muted">' + esc(t('glossary_none')) + '</p>') +
    '<div class="row mt-3"><a class="btn btn--ghost btn--sm" href="#/qacidates/glossaire">' +
    icon('book', 'ic--sm') +
    '<span data-i18n="glossary_all"></span></a></div></article>'
  );
}

/** Trois éléments stables pour la journée : le contenu change chaque jour,
    mais reste identique pendant toute la journée (index = jour julien). */
function dayRotation(items, count) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return [];
  const day = Math.floor(Date.now() / 86400000);
  const out = [];
  const seen = new Set();
  for (let i = 0; out.length < Math.min(count, list.length) && i < list.length * 2; i++) {
    const idx = (day + i * Math.max(1, Math.floor(list.length / count))) % list.length;
    if (seen.has(idx)) continue;
    seen.add(idx);
    out.push(list[idx]);
  }
  return out;
}

/* ═══════════════════════ ACCUEIL ═══════════════════════════ */
function heroHTML() {
  return (
    /* Photo d'accueil : les trois maîtres du chaâbi à droite, le mur libre à
       gauche pour la plaque de texte (plus de portraits superposés). */
    '<section class="hero">' +
    '<div class="hero__media"><img class="hero__img" src="' +
    esc(mediaUrl('news_hero/accueil-cafe-1280.webp')) +
    '" srcset="' +
    [640, 1280, 1600]
      .map((w) => esc(mediaUrl('news_hero/accueil-cafe' + (w === 1600 ? '' : '-' + w) + '.webp')) + ' ' + w + 'w')
      .join(', ') +
    '" sizes="100vw" alt="" width="1600" height="448" fetchpriority="high" decoding="async"></div>' +
    '<div class="hero__inner page">' +
    '<div class="hero__plate">' +
    '<span class="chip chip--accent">' +
    icon('radio', 'ic--sm') +
    '<span data-i18n="hero_badge"></span></span>' +
    '<p class="hero__ar" dir="rtl" lang="ar">راديو الشعبي · التراث الحيّ</p>' +
    '<h1 class="hero__title" data-i18n="hero_title"></h1>' +
    '<p class="hero__kicker" data-i18n="hero_desc"></p>' +
    '<div class="hero__actions">' +
    /* Écoute directe dès l'accueil : le flux vient de get_live_bar (app.js
       remplit data-src) ; sans flux connu, le clic mène à « À l'antenne ». */
    '<button type="button" class="btn btn--primary" data-action="play-radio" data-hero-live data-img="' +
    esc(CONFIG.liveImage) +
    '">' +
    icon('play', 'ic--sm') +
    '<span data-i18n="vr_listen_live"></span></button>' +
    '<a class="btn btn--ghost" href="#/artistes">' +
    icon('users', 'ic--sm') +
    '<span data-i18n="hero_cta2"></span></a>' +
    '</div>' +
    '</div>' +
    '</div></section>'
  );
}

async function loadStats(homeStats) {
  try {
    const s = homeStats !== undefined ? homeStats : await api.stats();
    const box = document.querySelector('[data-role="stats"]');
    if (!box || !s) return;
    box.innerHTML =
      statChip(s.chansons || 0, 'stat_chansons') +
      statChip(s.emissions || 0, 'stat_emissions') +
      statChip(s.artistes || 0, 'stat_artistes') +
      statChip(s.interviews || 0, 'stat_interviews');
    applyI18n(box);
  } catch {
    /* bandeau de stats purement informatif */
  }
}

async function loadBouqallaPanel(homeBouqalla) {
  /* Une seule bouqalla à l'accueil : le tirage au hasard doublonnait la même
     rubrique. La liste complète reste accessible depuis la page Bouqalla. */
  const footer =
    '<div class="row mt-3"><a class="btn btn--ghost btn--sm" href="#/bouqalla">' +
    icon('book', 'ic--sm') +
    '<span data-i18n="nav_bouqalla"></span></a></div>';
  try {
    const b = homeBouqalla !== undefined ? homeBouqalla : await api.bouqallaDuJour();
    fill('home-bouqalla', b && b.arabe ? bouqallaPanel(b, 'bouqalla_of_day', footer) : emptyHTML());
    applyI18n(document.getElementById('home-bouqalla') || document);
  } catch {
    fill('home-bouqalla', emptyHTML(t('error')));
  }
}

async function loadDedicacePanel(homeDedicaces) {
  try {
    const list = asList(homeDedicaces !== undefined ? homeDedicaces : await api.dernieresDedicaces());
    /* Toujours la PLUS RÉCENTE : un tirage tournant présentait une dédicace
       de plusieurs mois comme « du jour ». Le panneau s'appelle désormais
       « Dernière dédicace ». */
    const d = list[0];
    fill('home-dedicace', d ? dedicacePanel(d) : emptyHTML(t('dedicace_none')));
    applyI18n(document.getElementById('home-dedicace') || document);
  } catch {
    fill('home-dedicace', emptyHTML(t('error')));
  }
}

/** Coup de cœur de la semaine (action `get_chanson_featured` de la v1). */
async function loadFeaturedPanel(homeFeatured) {
  try {
    const f = homeFeatured !== undefined ? homeFeatured : await api.chansonFeatured();
    if (!f || !f.id) {
      fill('home-featured', emptyHTML());
      return;
    }
    const track = toTrack(f, 'chanson');
    const token = track ? registerList([track]) : '';
    fill('home-featured', featuredPanel(f, token));
    applyI18n(document.getElementById('home-featured') || document);
  } catch {
    fill('home-featured', emptyHTML(t('error')));
  }
}

/** Commentaire du jour : le dernier commentaire publié. */
async function loadCommentPanel(homeCommentaires) {
  try {
    const c = asList(homeCommentaires !== undefined ? homeCommentaires : await api.commentaires(1, 1))[0];
    fill('home-commentaire', commentPanel(c));
    applyI18n(document.getElementById('home-commentaire') || document);
  } catch {
    fill('home-commentaire', emptyHTML(t('error')));
  }
}

/** Glossaire du chaâbi : trois termes du jour (157 au total côté base). */
async function loadGlossairePanel() {
  try {
    const json = await api.qacidateGlossaire();
    const items = Array.isArray(json.items) ? json.items : [];
    fill('home-glossary', items.length ? glossaryPanel(items) : emptyHTML(t('glossary_none')));
    applyI18n(document.getElementById('home-glossary') || document);
  } catch {
    fill('home-glossary', emptyHTML(t('error')));
  }
}

/** Favoris (locaux) sur l'accueil, dans un seul petit cadre.
    Les « Derniers écoutés » ne sont plus répétés ici : ils existent déjà
    dans « Ça vient de passer » (colonne latérale) et sur la page Ma radio. */
function savedHomeSection() {
  return (
    /* `hidden` au départ : loadSavedHome révèle la section seulement si le
       visiteur a au moins un favori (sinon un cadre vide). */
    '<section class="section section--tint" id="home-saved" hidden><div class="page stack">' +
    '<div class="saved-pair saved-pair--single">' +
    '<div class="frame">' +
    '<div class="frame__head"><h2 class="frame__title" data-i18n="my_favorites"></h2>' +
    '<button type="button" class="frame__clear" data-action="clear-favorites" data-role="clear-fav" hidden><span data-i18n="clear_favorites"></span></button>' +
    '</div>' +
    '<div id="home-fav"></div>' +
    '</div>' +
    '</div>' +
    '</div></section>'
  );
}

/**
 * Ligne compacte d'une piste sauvegardée (favoris, Ma radio).
 * Réutilise le composant `.row-item` du design system : ces listes sont des
 * raccourcis, pas un catalogue de pochettes.
 */
function savedRowHTML(track, token) {
  const kind = (track && track.type) || 'chanson';
  /* Même règle que la carte : l'émission s'identifie par son numéro,
     l'interview par son invité. */
  /* Titre BILINGUE : chanson/qacidate → titre_ar en arabe (l'objet piste
     embarque maintenant titre_fr/titre_ar — cards.js). Emission/interview
     gardent leur logique propre. */
  const titleFr = (track && (track.title || track.titre)) || '';
  const titleAr = (track && (track.titre_ar || track.title_ar)) || '';
  let display = getLang() === 'ar' && titleAr ? titleAr : titleFr;
  if (kind === 'emission') display = t('emission_short') + (track.numero ? ' n°' + track.numero : '');
  /* Interview : la base n'a pas de titre de piste — le nom de l'interrogé
     est BILINGUE (cards.js embarque artiste_nom / artiste_nom_ar) : en
     arabe on télécompose artiste_nom_ar, sinon le nom FR. Le repli couvre
     les anciens objets persistés (avant ce correctif) qui n'ont que
     title/artist déjà traduits. */
  else if (kind === 'interview') {
    const nomAr = getLang() === 'ar' ? (track?.artiste_nom_ar || '') : '';
    const nom = nomAr || track?.artiste_nom || (track && (track.title || track.artist)) || '';
    display = t('interview_of') + ' ' + nom;
  }
  const title = esc(display);
  const artistFr = (track && (track.artist || track.artiste_nom)) || '';
  const artistAr = (track && (track.artiste_nom_ar || track.artist_ar)) || '';
  const sub = esc((getLang() === 'ar' && artistAr) ? artistAr : artistFr);
  const attrs =
    ' data-type="' + esc(kind) + '" data-id="' + esc(track && track.id) + '"' +
    (token ? ' data-list="' + token + '"' : '');
  /* Un artiste n'a pas d'audio : son favori ouvre sa fiche (lien), les
     autres types restent des boutons de lecture. */
  if (kind === 'artiste') {
    return (
      '<a class="row-item" href="#/artistes/' + esc(track && track.id) + '">' +
      '<img class="row-item__img" src="' + esc(thumbPath(track && track.image, 160) || mediaUrl(track && track.image)) + '" alt="" loading="lazy" decoding="async" width="46" height="46">' +
      '<span class="row-item__main">' +
      '<span class="row-item__title truncate">' + title + '</span>' +
      '<span class="row-item__sub truncate">' + sub + '</span></span>' +
      '</a>'
    );
  }
  return (
    '<button type="button" class="row-item" data-action="play"' + attrs + '>' +
    '<img class="row-item__img" src="' + esc(thumbPath(track && track.image, 160) || mediaUrl(track && track.image)) + '" alt="" loading="lazy" decoding="async" width="46" height="46">' +
    '<span class="row-item__main">' +
    '<span class="row-item__title truncate">' + title + '</span>' +
    '<span class="row-item__sub truncate">' + sub + '</span></span>' +
    '</button>'
  );
}

function loadSavedHome(container) {
  const favBox = container.querySelector('#home-fav');
  const section = container.querySelector('#home-saved');
  const clearFav = container.querySelector('[data-role="clear-fav"]');

  /* Le cadre n'apparaît que s'il a du contenu : un visiteur sans favori
     ne doit pas voir un cadre vide. Le bouton « Vider » suit la même règle. */
  const peints = new Map();
  function paintBox(frame, box, list, clearBtn) {
    if (!box) return;
    if (clearBtn) clearBtn.hidden = !list.length;
    if (frame) frame.hidden = !list.length;
    if (!list.length) {
      box.innerHTML = '';
      peints.set(box, '');
      return;
    }
    /* Garde-fou : timeupdate rediffuse rc:player ~4 fois/s — sans comparatif
       on reconstruirait les lignes à ce rythme, et l'animation d'entrée des
       grilles repartirait à chaque fois (effet « battement de cœur » sur les
       favoris). On ne repeint que si le contenu a VRAIMENT changé. */
    const sig = list.map((tr) => ((tr && tr.type) || '') + ':' + (tr && tr.id)).join('|');
    if (peints.get(box) === sig) return;
    peints.set(box, sig);
    const token = registerList(list);
    box.innerHTML = '<div class="rows rows-grid">' + list.map((tr) => savedRowHTML(tr, token)).join('') + '</div>';
    applyI18n(box);
  }

  function paint() {
    const fav = favoritesList().slice(0, 4);
    /* Sans favori, toute la section reste masquée : pas de cadre vide. */
    if (section) section.hidden = !fav.length;
    paintBox(favBox ? favBox.closest('.frame') : null, favBox, fav, clearFav);
  }

  paint();

  const onPlayer = () => {
    if (!container.isConnected) {
      window.removeEventListener('rc:player', onPlayer);
      return;
    }
    paint();
  };
  window.addEventListener('rc:player', onPlayer);
}

/**
 * Compteur de visites — réservé à l'admin connecté.
 * Le serveur renvoie { ok:false, admin:false } pour tout autre visiteur : on
 * n'affiche alors rien du tout. Aucun chiffre public, aucune estimation côté
 * client — la vérification est faite par la session, côté PHP.
 */
async function loadVisitorStats() {
  const box = document.getElementById('home-visitor-stats');
  if (!box) return;
  try {
    const data = await api.visitorStats();
    if (!data || !data.ok || !data.admin) return;
    /* Les libellés passent par `data-i18n` (comme le reste du site) : la
       bascule FR/AR les traduit sans recharger la page. */
    box.innerHTML =
      '<span class="visits__label">' + icon('users', 'ic--sm') + ' <span data-i18n="visitor_stats"></span></span>' +
      '<span class="visits__item"><b>' + (Number(data.today) || 0) + '</b> <span data-i18n="visitor_today"></span></span>' +
      '<span class="visits__item"><b>' + (Number(data.total) || 0) + '</b> <span data-i18n="visitor_total"></span></span>' +
      '<span class="visits__item"><b>' + (Number(data.unique_total) || 0) + '</b> <span data-i18n="visitor_unique"></span></span>';
    applyI18n(box);
    box.hidden = false;
  } catch {
    /* API indisponible : le compteur reste masqué (jamais visible par erreur). */
  }
}

/* ── Colonne latérale du thème Vertige : « Ça vient de passer »,
      « Podcasts », « Nous écouter » (même disposition que vertigeradio.com).
      Masquée dans les autres thèmes (voir theme-vertige.css). ── */
function vrAsideHTML() {
  return (
    '<aside class="vr-aside" aria-label="À côté" data-i18n-aria-label="aside_region">' +
      '<section class="vr-block">' +
        '<h2 class="vr-block__title">' + icon('history') + '<span data-i18n="vr_recent"></span></h2>' +
        '<div id="vr-recent"><p class="vr-empty" data-i18n="loading"></p></div>' +
      '</section>' +
      '<section class="vr-block">' +
        '<h2 class="vr-block__title">' + icon('mic') + '<span data-i18n="vr_podcasts"></span></h2>' +
        '<div id="vr-podcasts"><p class="vr-empty" data-i18n="loading"></p></div>' +
        '<a class="vr-block__more" href="#/emissions" data-i18n="vr_all_podcasts"></a>' +
      '</section>' +
      '<section class="vr-block">' +
        '<h2 class="vr-block__title">' + icon('radio') + '<span data-i18n="vr_listen"></span></h2>' +
        '<div id="vr-listen" class="vr-listen"><p class="vr-empty" data-i18n="loading"></p></div>' +
      '</section>' +
    '</aside>'
  );
}

function vrPlayRows(items) {
  return items
    .map((it) => {
      const type = it.media_type || it.type || '';
      let title = field(it, 'title') || it.title || '';
      if (!title || type === 'emission') {
        title = mediaLabel(it).replace(/^[^ ]+\s/, '') || title;
      }
      const artist = field(it, 'artist') || it.artist || '';
      const time = it.time || (it.last_update ? String(it.last_update).slice(11, 16) : '');
      const img = it.image ? (thumbPath(it.image, 160) || mediaUrl(it.image)) : '';
      return (
        '<div class="vr-play">' +
          (time ? '<span class="vr-play__time">' + esc(time) + '</span>' : '') +
          (img
            ? '<img class="vr-play__cover" src="' + esc(img) + '" alt="" width="46" height="46" loading="lazy" decoding="async">'
            : '<span class="vr-play__cover" aria-hidden="true"></span>') +
          '<div class="vr-play__meta">' +
            '<div class="vr-play__title">' + esc(title) + '</div>' +
            (artist ? '<div class="vr-play__artist">' + esc(artist) + '</div>' : '') +
          '</div>' +
        '</div>'
      );
    })
    .join('');
}

/* Le jingle d'accueil (« Radio Chaabi » / « Bienvenue ») n'est pas un titre
   passé à l'antenne : ne jamais l'afficher dans « Ça vient de passer ». */
function isWelcomeJingle(title, artist) {
  return /^radio chaabi$/i.test(String(title || '').trim()) &&
    /^bienvenue$/i.test(String(artist || '').trim());
}

function loadVrRecent(recent) {
  const list = asList(recent).slice(0, 8);
  const radio = (recent && recent.radio) || null;
  let html = list.length ? vrPlayRows(list) : '';
  if (!html && radio && radio.last_title) {
    /* Repli sur le dernier titre radio : seulement s'il est récent (moins de
       30 minutes, comme l'annonce le message vide) et hors jingle d'accueil. */
    const when = radio.last_update ? new Date(String(radio.last_update).replace(' ', 'T')) : null;
    const fresh = when && !isNaN(when.getTime()) && Date.now() - when.getTime() < 30 * 60 * 1000;
    if (fresh && !isWelcomeJingle(radio.last_title, radio.last_artist)) {
      html = vrPlayRows([
        {
          title: radio.last_title,
          artist: radio.last_artist,
          time: String(radio.last_update).slice(11, 16),
        },
      ]);
    }
  }
  fill('vr-recent', html || '<p class="vr-empty" data-i18n="vr_recent_empty"></p>');
}

/* Source unique des podcasts de la colonne latérale : ces 4 émissions,
   par numéro, dans cet ordre. Modifier la liste ici suffit. */
const VR_PODCASTS = '1,51,41,44';

async function loadVrPodcasts() {
  try {
    const json = await api.emissions(1, 4, '', VR_PODCASTS);
    const items = asList(json).slice(0, 4);
    const html = items
      .map((e) => {
        /* Podcasts : toujours le NUMÉRO de l'émission (jamais son titre
           générique) + le nom des invités. */
        const num = e.numero_emission;
        const title = t('emission_short') + (num ? ' n°' + num : '');
        const invites = field(e, 'invites_noms') || '';
        const date = e.date_emission ? humanDate(e.date_emission) : '';
        const img = e.image || '';
        return (
          '<a class="vr-side-item" href="#/emissions/' + esc(e.id) + '">' +
            '<img class="vr-side-thumb" src="' + esc(thumbPath(img, 160) || mediaUrl(img)) + '" alt="" width="54" height="54" loading="lazy" decoding="async">' +
            '<span class="vr-side-name">' + esc(title) +
              (invites ? '<span class="vr-side-guests">' + esc(invites) + '</span>' : '') +
              (date ? '<span class="vr-side-date">' + esc(date) + '</span>' : '') +
            '</span>' +
          '</a>'
        );
      })
      .join('');
    fill('vr-podcasts', html || '<p class="vr-empty">' + esc(t('error')) + '</p>');
  } catch {
    fill('vr-podcasts', '<p class="vr-empty">' + esc(t('error')) + '</p>');
  }
}

/** Carte « Radio Chaabi » de l'accueil : le jingle d'accueil (image + titre)
    visible dans TOUS les thèmes — la colonne vr-aside n'existe qu'en Vertige. */
function homeRadioHTML(radio) {
  const r = radio || {};
  const title = (r.last_title || 'Radio Chaabi') + (r.last_artist ? ' · ' + r.last_artist : '');
  const src = r.stream_url || CONFIG.jingle;
  const liveThumb = thumbPath(CONFIG.liveImage, 160);
  return (
    '<article class="panel">' +
    '<div class="panel__media">' +
    '<img src="' +
    esc(liveThumb || mediaUrl(CONFIG.liveImage)) +
    (liveThumb ? '" data-fallback="' + esc(mediaUrl(CONFIG.liveImage)) : '') +
    '" alt="" width="64" height="64" loading="lazy" decoding="async">' +
    '<div class="flex-1"><p class="panel__label">' +
    esc(t('live_now')) +
    '</p><p class="panel__title">' +
    esc(title) +
    '</p><p class="muted">' +
    esc(t('vr_listen_tagline')) +
    '</p></div>' +
    '<button type="button" class="btn btn--primary btn--sm" data-action="play-radio" data-src="' +
    esc(src) +
    '" data-img="' +
    esc(CONFIG.liveImage) +
    '" data-title="' +
    esc(title) +
    '">' +
    icon('play', 'ic--sm') +
    '<span data-i18n="vr_listen_live"></span></button>' +
    '</div></article>'
  );
}

function loadHomeRadio(radio) {
  const box = document.getElementById('home-radio');
  if (!box) return;
  box.innerHTML = homeRadioHTML(radio);
  applyI18n(box);
}

function loadVrListen(radio) {
  const src = (radio && radio.stream_url) || '';
  const btn = src
    ? '<button type="button" class="vr-listen__btn" data-action="play-radio" data-src="' + esc(src) +
      '" data-img="' + esc(CONFIG.liveImage) +
      '" data-title="' + esc(radio.last_title || 'Radio Chaabi') + '">' +
      icon('play', 'ic--sm') + '<span>' + esc(t('vr_listen_live')) + '</span></button>'
    : '<a class="vr-listen__btn" href="#/onair">' +
      icon('play', 'ic--sm') + '<span>' + esc(t('vr_listen_live')) + '</span></a>';
  fill(
    'vr-listen',
    '<p class="vr-listen__tag">' + esc(t('vr_listen_tagline')) + '</p>' + btn +
      '<div class="vr-listen__links"><a href="#/onair" data-i18n="nav_onair"></a>' +
      '<a href="#/ma-radio" data-i18n="nav_myradio"></a></div>'
  );
}

/* ═══════════════════════ ACCUEIL « MAQUETTES » ═════════════════
   Deux thèmes à part (casbah, blanche) : l'accueil reprend l'organisation
   et les héros des maquettes (grand héros photo + sections dédiées) avec
   les vraies données du site. Les autres thèmes gardent l'accueil classique. */
function mqHeroImg(w, name, full) {
  const base = name || 'alger';
  const max = full || 1568;
  return esc(mediaUrl('news_hero/' + base + (w === max ? '' : '-' + w) + '.webp'));
}

function mqSection(id, titleKey, leadKey, moreHref, moreKey, cls) {
  return (
    '<section class="section mq-section ' + (cls || '') + '"><div class="page stack">' +
    '<div class="mq-head"><div><h2 class="mq-section__title" data-i18n="' + titleKey + '"></h2>' +
    (leadKey ? '<p class="mq-section__lead" data-i18n="' + leadKey + '"></p>' : '') + '</div>' +
    (moreHref ? '<a class="mq-section__more" href="' + moreHref + '"><span data-i18n="' + moreKey + '"></span> →</a>' : '') +
    '</div><div id="' + id + '" class="' + (cls || '') + '"><div class="skeleton skeleton-panel"></div></div>' +
    '</div></section>'
  );
}

function mqCasbahHTML() {
  const srcset = [640, 1280, 1600].map((w) => mqHeroImg(w, 'accueil-fond-casbah', 1600) + ' ' + w + 'w').join(', ');
  return (
    '<div class="mq mq--casbah">' +
    '<section class="mq-hero">' +
    '<div class="mq-hero__media"><img src="' + mqHeroImg(1280, 'accueil-fond-casbah', 1600) + '" srcset="' + srcset +
    '" sizes="100vw" alt="" width="1600" height="700" fetchpriority="high" decoding="async"></div>' +
    '<div class="mq-hero__frame" aria-hidden="true"></div>' +
    '<div class="mq-hero__inner page">' +
    '<div class="mq-hero__text">' +
    '<p class="mq-hero__eyebrow"><span class="mq-orn" aria-hidden="true"></span><span data-i18n="mq_kicker"></span><span class="mq-orn" aria-hidden="true"></span></p>' +
    /* Titre sur 3 lignes comme la maquette : « L'Âme du » plus petit. */
    '<h1 class="mq-hero__title"><span class="mq-hero__t1" data-i18n="mq_title_1"></span>' +
    '<span class="mq-hero__t2" data-i18n="mq_title_2"></span>' +
    '<span class="mq-hero__t3" data-i18n="mq_title_3"></span></h1>' +
    '<p class="mq-hero__sub"><span class="mq-dash" aria-hidden="true"></span>Radio Chaabi<span class="mq-dash" aria-hidden="true"></span></p>' +
    '<p class="mq-hero__desc" data-i18n="hero_desc"></p>' +
    '<div class="mq-hero__actions">' +
    '<button type="button" class="btn btn--primary mq-hero__cta" data-action="play-radio" data-hero-live data-img="' +
    esc(CONFIG.liveImage) + '">' + icon('play', 'ic--sm') +
    '<span data-i18n="mq_listen_radio"></span>' +
    '<span class="mq-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>' +
    '<div class="mq-hero__stats">' +
    '<span class="mq-stat">' + icon('radio', 'ic--sm') + '<b data-mq-stat="chansons">0</b><small data-i18n="stat_chansons"></small></span>' +
    '<span class="mq-stat">' + icon('users', 'ic--sm') + '<b data-mq-stat="artistes">0</b><small data-i18n="stat_artistes"></small></span>' +
    '<span class="mq-stat">' + icon('sparkles', 'ic--sm') + '<b data-mq-stat="emissions">0</b><small data-i18n="stat_emissions"></small></span>' +
    '</div></div></div>' +
    '<div class="mq-hero__medallions" aria-hidden="true">' +
    '<figure class="mq-medal"><span class="mq-medal__ring"><img src="' + esc(mediaUrl('t/img_artistes/el hachemi guerouabi.webp-320.webp')) +
    '" alt="" width="132" height="132" loading="eager" decoding="async"></span><figcaption data-i18n="mq_medal_1">El Hachemi Guerouabi</figcaption></figure>' +
    '<figure class="mq-medal"><span class="mq-medal__ring"><img src="' + esc(mediaUrl('t/img_artistes/Amar-Ezzahi.webp-320.webp')) +
    '" alt="" width="132" height="132" loading="eager" decoding="async"></span><figcaption data-i18n="mq_medal_2">Amar Ezzahi</figcaption></figure>' +
    '<figure class="mq-medal"><span class="mq-medal__ring"><img src="' + esc(mediaUrl('t/img_artistes/el hadj el anka_2.webp-320.webp')) +
    '" alt="" width="132" height="132" loading="eager" decoding="async"></span><figcaption data-i18n="mq_medal_3">El Hadj M’Hamed El Anka</figcaption></figure>' +
    '</div>' +
    '</div>' +
    '<div class="mq-hero__band" aria-hidden="true"></div>' +
    '</section>' +
    /* Bandeau « À venir » : même carte que l'accueil classique, juste après le héros. */
    '<section class="section mq-section"><div class="page stack"><div id="home-upcoming"><div class="skeleton skeleton-panel"></div></div></div></section>' +
    mqSection('mq-cas-top', 'mq_listen_now', 'mq_listen_now_lead', '#/top', 'mq_catalog', 'mq-cards') +
    mqSection('mq-cas-artistes', 'sec_artistes', null, '#/artistes', 'mq_catalog', 'mq-grid mq-grid--4') +
    mqSection('mq-cas-emissions', 'nav_emissions', null, '#/emissions', 'mq_catalog', 'mq-grid mq-grid--4') +
    mqSection('mq-cas-interviews', 'nav_interviews', null, '#/interviews', 'mq_catalog', 'mq-grid mq-grid--4') +
    mqSection('mq-cas-qacidates', 'nav_qacidates', null, '#/qacidates', 'mq_catalog', 'mq-grid mq-grid--4') +
    '<section class="section mq-section mq2-featured"><div class="page stack">' +
    '<div class="mq-head"><div><h2 class="mq-section__title" data-i18n="sec_bouqalla"></h2></div>' +
    '<a class="mq-section__more" href="#/bouqalla"><span data-i18n="mq_catalog"></span> →</a></div>' +
    '<div id="mq-cas-bouqalla"><div class="skeleton skeleton-panel"></div></div>' +
    '</div></section>' +
    '</div>'
  );
}

function mqBlancheHTML() {
  const srcset = [640, 1280, 1600].map((w) => mqHeroImg(w, 'accueil-moderne', 1600) + ' ' + w + 'w').join(', ');
  return (
    '<div class="mq mq--blanche">' +
    '<div class="page">' +
    '<section class="mq2-hero">' +
    '<div class="mq2-hero__text">' +
    '<span class="mq2-hero__eyebrow">' + icon('radio', 'ic--sm') +
    '<span data-i18n="mq_badge_blanche"></span></span>' +
    '<h1 class="mq2-hero__title" data-i18n="hero_title"></h1>' +
    '<p class="mq2-hero__sub"><span class="mq2-dash" aria-hidden="true"></span>Radio Chaabi<span class="mq2-dash" aria-hidden="true"></span></p>' +
    '<p class="mq2-hero__desc" data-i18n="hero_desc"></p>' +
    '<div class="mq2-hero__actions">' +
    '<button type="button" class="btn btn--primary" data-action="play-radio" data-hero-live data-img="' +
    esc(CONFIG.liveImage) + '">' + icon('play', 'ic--sm') +
    '<span data-i18n="mq_listen_radio"></span>' +
    '<span class="mq-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>' +
    '<a class="btn btn--ghost" href="#/emissions">' + icon('calendar', 'ic--sm') +
    '<span data-i18n="mq_programs"></span></a></div>' +
    '<div class="mq2-hero__stats">' +
    '<span><b data-mq-stat="chansons">0</b><small data-i18n="stat_chansons"></small></span>' +
    '<span><b data-mq-stat="artistes">0</b><small data-i18n="stat_artistes"></small></span>' +
    '<span><b data-mq-stat="emissions">0</b><small data-i18n="stat_emissions"></small></span>' +
    '</div></div>' +
    '<div class="mq2-hero__visual">' +
    '<figure class="mq2-hero__photo"><img src="' + mqHeroImg(1280, 'accueil-moderne', 1600) + '" srcset="' + srcset +
    '" sizes="(max-width: 860px) 100vw, 560px" alt="" width="1600" height="448" fetchpriority="high" decoding="async"></figure>' +
    '<span class="mq2-hero__live"><span class="dot-live" aria-hidden="true"></span><span data-i18n="mq_en_direct"></span></span>' +
    '<figure class="mq2-hero__portrait"><img src="' + esc(mediaUrl('t/img_artistes/el hadj el anka_2.webp-320.webp')) +
    '" srcset="' + [160, 320, 640].map((w) => esc(mediaUrl('t/img_artistes/el hadj el anka_2.webp-' + w + '.webp')) + ' ' + w + 'w').join(', ') +
    '" sizes="190px" alt="" width="190" height="253" loading="eager" decoding="async"></figure>' +
    '<a class="mq2-hero__card" href="#/onair"><img src="' + mqHeroImg(160, 'accueil-moderne', 1600) + '" alt="" width="46" height="46" loading="lazy" decoding="async">' +
    '<span><b data-i18n="mq_algiers"></b><small data-i18n="mq_algiers_sub"></small></span></a>' +
    '</div></section>' +

    /* Bandeau « À venir » : même carte que l'accueil classique, juste après le héros. */
    '<section class="section mq-section mq2-more"><div class="stack"><div id="home-upcoming"><div class="skeleton skeleton-panel"></div></div></div></section>' +

    '<section class="section mq-section mq2-featured"><div class="stack">' +
    '<div class="mq-head"><div><h2 class="mq-section__title" data-i18n="mq_artists_honor"></h2>' +
    '<p class="mq-section__lead" data-i18n="mq_artists_lead"></p></div>' +
    '<a class="btn btn--ghost btn--sm" href="#/artistes"><span data-i18n="vr_all_podcasts"></span> →</a></div>' +
    '<div id="mq-artistes" class="mq2-artists"><div class="skeleton skeleton-panel"></div></div>' +
    '</div></section>' +

    '<div class="mq2-cols">' +
    '<section class="mq2-popular"><div class="mq-head"><div><h2 class="mq-section__title" data-i18n="mq_popular"></h2>' +
    '<p class="mq-section__lead" data-i18n="mq_popular_lead"></p></div>' +
    '<a class="mq-section__more" href="#/top"><span data-i18n="mq_popular_all"></span> →</a></div>' +
    '<div id="mq-pop"><div class="skeleton skeleton-panel"></div></div></section>' +
    '<aside class="mq2-playlists"><h2 class="mq2-playlists__title" data-i18n="mq_podcasts"></h2>' +
    '<p class="mq2-playlists__lead" data-i18n="mq_podcasts_lead"></p>' +
    '<div id="mq-pods"><div class="skeleton skeleton-panel"></div></div>' +
    '<a class="mq2-playlists__more" href="#/emissions"><span data-i18n="mq_playlists_all"></span> →</a></aside>' +
    '</div>' +

    '<section class="mq2-banner" id="mq-banner" hidden></section>' +

    '<section class="section mq-section mq2-more"><div class="stack">' +
    '<div class="mq-head"><div><h2 class="mq-section__title" data-i18n="nav_emissions"></h2></div>' +
    '<a class="mq-section__more" href="#/emissions"><span data-i18n="mq_catalog"></span> →</a></div>' +
    '<div id="mq2-emissions" class="mq2-cards"><div class="skeleton skeleton-panel"></div></div>' +
    '</div></section>' +
    '<section class="section mq-section mq2-more"><div class="stack">' +
    '<div class="mq-head"><div><h2 class="mq-section__title" data-i18n="sec_interviews"></h2></div>' +
    '<a class="mq-section__more" href="#/interviews"><span data-i18n="mq_catalog"></span> →</a></div>' +
    '<div id="mq2-interviews" class="mq2-cards"><div class="skeleton skeleton-panel"></div></div>' +
    '</div></section>' +
    '<section class="section mq-section mq2-more"><div class="stack">' +
    '<div class="mq-head"><div><h2 class="mq-section__title" data-i18n="sec_qacidates"></h2></div>' +
    '<a class="mq-section__more" href="#/qacidates"><span data-i18n="mq_catalog"></span> →</a></div>' +
    '<div id="mq2-qacidates" class="mq2-cards"><div class="skeleton skeleton-panel"></div></div>' +
    '</div></section>' +
    '<section class="section mq-section mq2-more"><div class="stack">' +
    '<div class="mq-head"><div><h2 class="mq-section__title" data-i18n="sec_bouqalla"></h2></div>' +
    '<a class="mq-section__more" href="#/bouqalla"><span data-i18n="mq_catalog"></span> →</a></div>' +
    '<div id="mq2-bouqalla"><div class="skeleton skeleton-panel"></div></div>' +
    '</div></section>' +
    '</div></div>'
  );
}

function loadMqStats(stats) {
  if (!stats) return;
  document.querySelectorAll('[data-mq-stat]').forEach((el) => {
    const v = stats[el.dataset.mqStat];
    if (v != null) el.textContent = String(Number(v) || 0);
  });
}

async function loadMqStatsOrFetch(homeStats) {
  if (homeStats) { loadMqStats(homeStats); return; }
  try { loadMqStats(await api.stats()); } catch { /* chiffres informatifs */ }
}

async function loadMqPopular(top) {
  try {
    let items = asList(top).slice(0, 5);
    if (items.length < 5) items = asList(await api.topEcoutes(5)).slice(0, 5);
    if (!items.length) { fill('mq-pop', emptyHTML()); return; }
    const token = registerList(toTracks(items, 'chanson'));
    fill('mq-pop', '<div class="rows mq2-rows">' + items.map((it) => rowHTML(it, 'chanson', token)).join('') + '</div>');
  } catch {
    fill('mq-pop', emptyHTML(t('error')));
  }
}

async function loadMqPodcasts() {
  try {
    /* Mêmes 4 émissions que la colonne « Podcasts » de Vertige (par numéro),
       avec le nom des invités. Le bouton play joue directement l'émission ;
       le titre mène à sa fiche. */
    const items = asList(await api.emissions(1, 4, '', VR_PODCASTS)).slice(0, 4);
    if (!items.length) { fill('mq-pods', emptyHTML()); return; }
    const token = registerList(toTracks(items, 'emission'));
    const html = items.map((e) => {
      const num = e.numero_emission;
      const title = t('emission_short') + (num ? ' n°' + num : '');
      const sub = [field(e, 'invites_noms'), e.date_emission ? humanDate(e.date_emission) : ''].filter(Boolean).join(' · ');
      const img = thumbPath(e.image, 160) || mediaUrl(e.image);
      return (
        '<div class="mq2-pod">' +
        '<a class="mq2-pod__link" href="#/emissions/' + esc(e.id) + '">' +
        '<img src="' + esc(img) + '" alt="" width="52" height="52" loading="lazy" decoding="async">' +
        '<span class="mq2-pod__meta"><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></a>' +
        '<button type="button" class="mq2-pod__play" aria-label="' + esc(t('listen')) + '" data-i18n-label="listen" data-label-name="' + esc(title) + '" data-action="play" data-type="emission" data-id="' +
        esc(e.id) + '" data-list="' + token + '">' + icon('play', 'ic--sm') + '</button></div>'
      );
    }).join('');
    fill('mq-pods', html);
  } catch {
    fill('mq-pods', emptyHTML(t('error')));
  }
}

async function loadMqBouqalla(id, homeBouqalla) {
  try {
    const b = homeBouqalla !== undefined ? homeBouqalla : await api.bouqallaDuJour();
    fill(id, b && b.arabe ? bouqallaPanel(b, 'bouqalla_of_day', '') : emptyHTML());
    applyI18n(document.getElementById(id) || document);
  } catch {
    fill(id, emptyHTML(t('error')));
  }
}

async function loadMqBanner(featured) {
  const box = document.getElementById('mq-banner');
  if (!box) return;
  try {
    const f = featured !== undefined ? featured : await api.chansonFeatured();
    if (!f || !f.id) { box.hidden = true; return; }
    const track = toTrack(f, 'chanson');
    const token = track ? registerList([track]) : '';
    const bgset = [640, 1280, 1568].map((w) => mqHeroImg(w) + ' ' + w + 'w').join(', ');
    box.innerHTML =
      '<img class="mq2-banner__bg" src="' + mqHeroImg(1280) + '" srcset="' + bgset +
      '" sizes="(max-width: 860px) 100vw, 1016px" alt="" width="1568" height="523" loading="lazy" decoding="async">' +
      '<div class="mq2-banner__inner">' +
      '<span class="mq2-banner__label" data-i18n="song_of_week"></span>' +
      '<h2 class="mq2-banner__title">' + esc(field(f, 'titre')) + '</h2>' +
      '<p class="mq2-banner__sub">' + esc(field(f, 'artiste_nom')) + '</p>' +
      (token ? '<div><button type="button" class="btn btn--primary btn--sm" data-action="play" data-type="chanson" data-id="' +
        esc(f.id) + '" data-list="' + token + '">' + icon('play', 'ic--sm') +
        '<span data-i18n="listen"></span></button></div>' : '') +
      '</div>';
    box.hidden = false;
    applyI18n(box);
  } catch {
    box.hidden = true;
  }
}

/* « Artistes à l'honneur » (maquette Alger la Blanche) : les grandes voix
   mises en avant par la maquette (El Hadj Mohamed El Anka, Dahmane El
   Harrachi, Amar Ezzahi, Abdelkader Chaou) quand elles sont au catalogue. */
const MQ2_ARTIST_IDS = [22, 20, 11, 2];
/* Rôles affichés sous le nom, comme sur la maquette « Alger la Blanche ». */
const MQ2_ROLES = {
  22: 'Père du chaabi moderne',
  20: 'Ya Rayah, l’icône d’Alger',
  11: 'Voix douce, âme chaabi',
  2: 'Maître de la mandole',
};
async function loadMqArtists(fallback) {
  try {
    const all = asList(await api.artistes(1, 40));
    const picked = MQ2_ARTIST_IDS.map((id) => all.find((a) => Number(a.id) === id)).filter(Boolean);
    const items = picked.length === 4 ? picked : asList(await fallback()).slice(0, 4);
    if (!items.length) { fill('mq-artistes', emptyHTML()); return; }
    /* Carte de la maquette : photo, cœur blanc en haut à droite, pastille
       verte de lecture en bas à droite, nom + rôle. Pas de compteurs. */
    fill('mq-artistes', '<div class="grid-auto">' + items.map((it) => {
      const nom = field(it, 'nom');
      const img = thumbPath(it.image, 320) || mediaUrl(it.image);
      const role = MQ2_ROLES[Number(it.id)];
      return (
        '<a class="mq2-artist" href="#/artistes/' + esc(it.id) + '">' +
        '<span class="mq2-artist__pic"><img src="' + esc(img) + '" alt="' + esc(nom) +
        '" loading="lazy" decoding="async" width="320" height="320">' +
        '<span class="mq2-artist__fav" aria-hidden="true">' + icon('heart', 'ic--sm') + '</span>' +
        '<span class="mq2-artist__play" aria-hidden="true">' + icon('play', 'ic--sm') + '</span></span>' +
        '<b class="mq2-artist__name">' + esc(nom) + '</b>' +
        (role ? '<small class="mq2-artist__role">' + esc(role) + '</small>' : '') +
        '</a>'
      );
    }).join('') + '</div>');
  } catch {
    fill('mq-artistes', emptyHTML(t('error')));
  }
}

async function renderMaquetteHome(container, theme) {
  const isCasbah = theme === 'casbah';
  mount(container, isCasbah ? mqCasbahHTML() : mqBlancheHTML());
  const home = await api.home().catch(() => null);
  const block = (key, fallback) => () => {
    if (!home) return fallback();
    if (home[key] == null) throw new Error('bloc accueil absent : ' + key);
    return home[key];
  };
  const jobs = [loadMqStatsOrFetch(home ? home.stats : undefined), loadUpcoming()];
  if (isCasbah) {
    jobs.push(
      loadGrid('mq-cas-top', () => api.topEcoutes(5), 'chanson', 5),
      loadGrid('mq-cas-artistes', block('artistes', () => api.artistes(1, 4)), 'artiste', 4),
      loadGrid('mq-cas-emissions', () => api.emissions(1, 4), 'emission', 4),
      loadGrid('mq-cas-interviews', block('interviews', () => api.interviews(1, 4)), 'interview', 4),
      loadGrid('mq-cas-qacidates', () => api.qacidates(1, 4), 'qacidate', 4),
      loadMqBouqalla('mq-cas-bouqalla', home ? home.bouqalla_jour : undefined)
    );
  } else {
    jobs.push(
      loadMqArtists(block('artistes', () => api.artistes(1, 4))),
      loadMqPopular(home ? home.top_ecoutes : undefined),
      loadMqPodcasts(),
      loadMqBanner(home ? home.featured : undefined),
      loadGrid('mq2-emissions', () => api.emissions(1, 4), 'emission', 4),
      loadGrid('mq2-interviews', block('interviews', () => api.interviews(1, 4)), 'interview', 4),
      loadGrid('mq2-qacidates', () => api.qacidates(1, 4), 'qacidate', 4),
      loadMqBouqalla('mq2-bouqalla', home ? home.bouqalla_jour : undefined)
    );
  }
  await Promise.all(jobs);
}

/* Bandeau « À venir » de l'accueil Vertige (et thèmes classiques), placé
   sous « Dernier commentaire ». La prochaine info datée de infos-barre.json
   (concert, anniversaire…) devient un cadre arrondi ombré avec deux actions.
   Le contenu reste trilingue : même source que la barre d'infos, mais
   seulement les dates après aujourd'hui (pas de doublon avec la barre,
   qui affiche les infos du jour).
   Si le fichier est absent ou sans date à venir, le bandeau est masqué. */
function infosLang() {
  const l = (getLang() || 'fr').slice(0, 2).toLowerCase();
  return l === 'ar' || l === 'en' ? l : 'fr';
}

/* Texte d'une info dans la langue active (un texte simple reste accepté). */
function infoTexte(e, lang) {
  if (typeof e === 'string') return e;
  if (!e || typeof e !== 'object') return '';
  return e[lang] || e.fr || e.en || e.ar || '';
}

/* Image d'une info (champ « image ») : URL complète ou chemin du site
   (« media/img_infos/… ») tel quel ; un simple nom de fichier passe par mediaUrl(). */
function infoImageUrl(p) {
  const s = typeof p === 'string' ? p.trim() : '';
  if (!s) return '';
  if (/^(https?:|data:)/i.test(s) || s.includes('/')) return s;
  return mediaUrl(s);
}

/* Lit infos-barre.json (jamais mis en cache) et rend le fichier complet
   ({ maj, parDate, toujours }). */
async function fetchInfos() {
  const res = await fetch('infos-barre.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('infos');
  const data = await res.json();
  return data && typeof data === 'object' ? data : {};
}

/* Date d'une info en clair (« lundi 28 décembre 2026 ») ; date brute si Intl manque. */
function infoDateLabel(key, lang, withWeekday) {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : lang === 'en' ? 'en-GB' : 'fr-FR', {
      weekday: withWeekday ? 'long' : undefined, day: 'numeric', month: 'long', year: 'numeric',
    }).format(new Date(key + 'T12:00:00'));
  } catch {
    return key;
  }
}

async function loadUpcoming() {
  const box = document.getElementById('home-upcoming');
  if (!box) return;
  const sec = box.closest('.section');
  try {
    const parDate = (await fetchInfos()).parDate || {};
    const lang = infosLang();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    /* Dates strictement à venir (après aujourd'hui) : l'info du jour est
       déjà dans la barre d'infos, on ne l'affiche pas deux fois. */
    const dates = Object.keys(parDate)
      .filter((d) => {
        const t = new Date(d + 'T00:00:00');
        return !isNaN(t.getTime()) && t > today && Array.isArray(parDate[d]) && parDate[d].length;
      })
      .sort();
    if (!dates.length) { if (sec) sec.hidden = true; return; }
    /* Toujours la date la plus proche. Dans cette date : une info « 🎶 »
       (concert, soirée) d'abord, sinon une info qui a une image, sinon la
       première. La photo n'est affichée que si l'info choisie en a une. */
    const dateKey = dates[0];
    const entries = parDate[dateKey];
    const pick =
      entries.find((e) => infoTexte(e, lang).includes('🎶')) ||
      entries.find((e) => infoImageUrl(e && e.image)) ||
      entries[0];
    const texte = infoTexte(pick, lang);
    const dateLabel = infoDateLabel(dateKey, lang, false);
    const picUrl = infoImageUrl(pick && pick.image);
    const thumbs = ['news_hero/alger-640.webp', 'news_hero/artistes-640.webp', 'news_hero/bouqalla-640.webp'];
    const thumbsHTML =
      '<div class="rc-upcoming__thumbs" data-role="thumbs">' +
      thumbs.map((t) => '<img src="' + esc(mediaUrl(t)) + '" alt="" width="84" height="84" loading="lazy" decoding="async">').join('') +
      '</div>';
    box.innerHTML =
      '<article class="rc-upcoming">' +
      '<div class="rc-upcoming__copy">' +
      '<span class="rc-upcoming__badge" data-i18n="upcoming_badge"></span>' +
      '<h2 class="rc-upcoming__title" dir="auto">' + esc(texte) + '</h2>' +
      '<p class="rc-upcoming__date">' + icon('calendar', 'ic--sm') +
      '<time datetime="' + esc(dateKey) + '">' + esc(dateLabel) + '</time></p>' +
      '<div class="hero__actions">' +
      '<button type="button" class="btn btn--primary" data-action="play-radio" data-hero-live data-img="' +
      esc(CONFIG.liveImage) + '">' + icon('play', 'ic--sm') +
      '<span data-i18n="vr_listen_live"></span></button>' +
      '<a class="btn btn--ghost" href="#/infos">' + icon('info', 'ic--sm') +
      '<span data-i18n="upcoming_all"></span></a>' +
      '</div></div>' +
      (picUrl
        ? '<div class="rc-upcoming__thumbs rc-upcoming__thumbs--single" aria-hidden="true" data-role="pic">' +
          '<img class="rc-upcoming__pic" src="' + esc(picUrl) + '" alt="" width="272" height="160" loading="lazy" decoding="async">' +
          '</div>'
        : thumbsHTML) +
      '</article>';
    applyI18n(box);
    /* Image introuvable (fichier absent ou refusé) : retour aux 3 vignettes. */
    if (picUrl) {
      const img = box.querySelector('.rc-upcoming__pic');
      if (img) {
        img.addEventListener('error', () => {
          const holder = box.querySelector('[data-role="pic"]');
          if (holder) holder.outerHTML = thumbsHTML;
        });
      }
    }
  } catch {
    if (sec) sec.hidden = true;
  }
}

/* Page « Infos » (/infos) : présentation type page de news.
   Les infos datées de infos-barre.json sont triées : à venir (aujourd'hui
   compris) de la plus proche à la plus lointaine, puis passées de la plus
   récente à la plus ancienne. La prochaine info avec photo passe « à la
   une » ; les autres deviennent des cartes (photo + date + texte). */
export async function renderInfos(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'nav_infos', img: 'news_hero/infos.webp', leadKey: 'infos_lead' }) +
      '<div id="infos-list" class="rc-news">' + skeletonHTML(3) + '</div>' +
      '</div></section>'
  );
  const box = document.getElementById('infos-list');
  if (!box) return;
  try {
    const data = await fetchInfos();
    const parDate = data.parDate || {};
    const lang = infosLang();
    const today = new Date().setHours(0, 0, 0, 0);
    const dayOf = (d) => new Date(d + 'T00:00:00').getTime();
    const items = [];
    Object.keys(parDate).forEach((key) => {
      const day = dayOf(key);
      if (isNaN(day) || !Array.isArray(parDate[key])) return;
      parDate[key].forEach((e) => {
        const texte = infoTexte(e, lang);
        if (!texte) return;
        items.push({ key, day, texte, pic: infoImageUrl(e && e.image), upcoming: day >= today });
      });
    });
    items.sort((a, b) => (a.upcoming === b.upcoming ? (a.upcoming ? a.day - b.day : b.day - a.day) : a.upcoming ? -1 : 1));
    if (!items.length) {
      box.innerHTML = emptyHTML(t('infos_empty'));
      return;
    }
    const upcoming = items.filter((i) => i.upcoming);
    const past = items.filter((i) => !i.upcoming);
    const dateTag = (it, withWeekday) =>
      '<span class="rc-tag rc-tag--date">' + icon('calendar', 'ic--sm') +
      '<time datetime="' + esc(it.key) + '">' + esc(infoDateLabel(it.key, lang, withWeekday)) + '</time></span>';
    const cardHTML = (it) =>
      '<article class="rc-card">' +
      (it.pic
        ? '<div class="rc-card__media"><img src="' + esc(it.pic) +
          '" alt="" width="640" height="360" loading="lazy" decoding="async"></div>'
        : '') +
      '<div class="rc-card__body">' +
      '<div class="rc-card__meta">' + dateTag(it, false) +
      (it.upcoming ? '<span class="rc-tag rc-tag--up" data-i18n="upcoming_badge"></span>' : '') +
      '</div>' +
      '<p class="rc-card__text" dir="auto">' + esc(it.texte) + '</p>' +
      '</div></article>';
    /* À la une : la prochaine info qui a une photo, sinon la plus proche. */
    const feat = upcoming.find((i) => i.pic) || upcoming[0];
    const restUp = upcoming.filter((i) => i !== feat);
    const maj = typeof data.maj === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.maj) && !isNaN(dayOf(data.maj)) ? data.maj : '';
    const featHTML = feat
      ? '<article class="rc-feat' + (feat.pic ? '' : ' rc-feat--noimg') + '">' +
        (feat.pic
          ? '<div class="rc-feat__media"><img src="' + esc(feat.pic) +
            '" alt="" width="960" height="540" fetchpriority="high" decoding="async"></div>'
          : '') +
        '<div class="rc-feat__body">' +
        '<div class="rc-feat__tags"><span class="rc-tag rc-tag--up" data-i18n="upcoming_badge"></span>' +
        dateTag(feat, true) + '</div>' +
        '<h3 class="rc-feat__title" dir="auto">' + esc(feat.texte) + '</h3>' +
        '</div></article>'
      : '';
    const secHead = (labelKey, count, ico) =>
      '<h2 class="rc-news__head">' + ico + '<span data-i18n="' + labelKey + '"></span>' +
      '<span class="rc-news__count">' + count + '</span></h2>';
    box.innerHTML =
      '<div class="rc-news__bar">' +
      '<p class="rc-news__meta">' + icon('history', 'ic--sm') +
      (maj
        ? '<span data-i18n="infos_updated"></span> <time datetime="' + esc(maj) + '">' + esc(infoDateLabel(maj, lang, false)) + '</time>'
        : '<span data-i18n="infos_lead"></span>') +
      '</p>' +
      '<button type="button" class="btn btn--primary btn--sm" data-action="play-radio" data-img="' +
      esc(CONFIG.liveImage) + '">' + icon('play', 'ic--sm') +
      '<span data-i18n="vr_listen_live"></span></button>' +
      '</div>' +
      (upcoming.length
        ? '<section class="rc-news__sec">' + secHead('upcoming_badge', upcoming.length, '<span class="rc-news__dot" aria-hidden="true"></span>') +
          featHTML +
          (restUp.length ? '<div class="rc-news__grid">' + restUp.map(cardHTML).join('') + '</div>' : '') +
          '</section>'
        : '') +
      (past.length
        ? '<section class="rc-news__sec">' + secHead('infos_past', past.length, icon('history', 'ic--sm')) +
          '<div class="rc-news__grid">' + past.map(cardHTML).join('') + '</div>' +
          '</section>'
        : '');
    applyI18n(box);
    /* Photo introuvable : on retire l'image, le texte reste. */
    box.querySelectorAll('.rc-card__media img, .rc-feat__media img').forEach((img) => {
      img.addEventListener('error', () => {
        const holder = img.closest('.rc-card__media, .rc-feat__media');
        if (!holder) return;
        if (holder.classList.contains('rc-feat__media')) holder.closest('.rc-feat')?.classList.add('rc-feat--noimg');
        holder.remove();
      });
    });
  } catch {
    box.innerHTML = emptyHTML(t('error'));
  }
}

/** Page « introuvable » (404) : affichée pour toute adresse inconnue. */
export function renderNotFound(container) {
  const links = [
    ['/', 'nav_home', 'home'],
    ['/chansons', 'nav_chansons', 'music'],
    ['/artistes', 'nav_artistes', 'users'],
    ['/emissions', 'nav_emissions', 'radio'],
    ['/qacidates', 'nav_qacidates', 'book'],
    ['/infos', 'nav_infos', 'info'],
  ];
  mount(
    container,
    '<section class="section"><div class="page">' +
      '<div class="rc-404">' +
      '<p class="rc-404__code" aria-hidden="true">404</p>' +
      '<h1 class="rc-404__title" data-i18n="not_found_title"></h1>' +
      '<p class="rc-404__lead" data-i18n="not_found_lead"></p>' +
      '<div class="rc-404__actions">' +
      '<a class="btn btn--primary" href="#/" data-route-path="/">' +
      icon('home', 'ic--sm') + '<span data-i18n="not_found_home"></span></a>' +
      '<a class="btn btn--ghost" href="#/recherche" data-route-path="/recherche">' +
      icon('search', 'ic--sm') + '<span data-i18n="search"></span></a>' +
      '</div>' +
      '<nav class="rc-404__links" aria-label="Pages utiles" data-i18n-aria-label="not_found_links">' +
      links
        .map(
          ([path, key, ico]) =>
            '<a class="rc-404__link" href="#/' + path + '" data-route-path="' + path + '">' +
            icon(ico, 'ic--sm') + '<span data-i18n="' + key + '"></span></a>'
        )
        .join('') +
      '</nav>' +
      '</div>' +
      '</div></section>'
  );
}

export async function renderHome(container) {
  const mqTheme = document.documentElement.getAttribute('data-theme');
  if (mqTheme === 'casbah' || mqTheme === 'blanche') {
    await renderMaquetteHome(container, mqTheme);
    return;
  }
  mount(
    container,
    heroHTML() +
      '<div class="home-grid"><div class="home-main">' +
      '<div class="page"><div class="stats stats--bar" data-role="stats"></div>' +
      '<div id="home-visitor-stats" class="visits" hidden></div></div>' +
      '<div class="page"><div id="home-radio" class="home-radio"></div></div>' +
      /* Ordre harmonieux : artistes, top écoutes, interviews, qacidates —
         puis les rendez-vous du jour. Les émissions ne sont plus dupliquées
         ici : elles vivent dans le bloc « Podcasts » de la colonne latérale
         (avec son lien « Voir tout »). « Mes favoris » revient juste sous
         le héros quand le visiteur en a. */
      savedHomeSection() +
      sectionBlock('home-artistes', 'sec_artistes', false, '#/artistes', 4) +
      /* La section « Chansons » de l'accueil joue DÉJÀ depuis l'API du top :
         on l'assume comme « Top écoutes » et son « Voir tout » mène à /top. */
      sectionBlock('home-chansons', 'sec_top', true, '#/top', 4) +
      sectionBlock('home-interviews', 'sec_interviews', false, '#/interviews', 4) +
      sectionBlock('home-qacidates', 'sec_qacidates', true, '#/qacidates', 4) +
      /* « Le rendez-vous du jour » : cinq panneaux, un par rendez-vous
         éditorial de la v1 (coup de cœur, dédicace, commentaire, bouqalla,
         glossaire). Une seule bouqalla : la rubrique n'est pas doublée. */
      '<section class="section section--tint"><div class="page stack">' +
      head('sec_daily') +
      /* Deux colonnes ordonnées : à gauche Coup de cœur puis Dédicace
         (et Commentaire), à droite Bouqalla puis Glossaire. */
      '<div class="daily-grid">' +
      '<div class="daily-col">' +
      '<div id="home-featured"><div class="skeleton skeleton-panel"></div></div>' +
      '<div id="home-dedicace"><div class="skeleton skeleton-panel"></div></div>' +
      '<div id="home-commentaire"><div class="skeleton skeleton-panel"></div></div>' +
      '</div>' +
      '<div class="daily-col">' +
      '<div id="home-bouqalla"><div class="skeleton skeleton-panel"></div></div>' +
      '<div id="home-glossary"><div class="skeleton skeleton-panel"></div></div>' +
      '</div>' +
      '</div></div></section>' +
      /* Bandeau « À venir » : sous « Dernier commentaire » (cadre arrondi ombré). */
      '<section class="section"><div class="page"><div id="home-upcoming"><div class="skeleton skeleton-panel"></div></div></div></section>' +
      '</div>' +
      vrAsideHTML() +
      '</div>'
  );

  /* Accueil : 4 éléments par section — une ligne pleine avec le plafond de 4
     colonnes — montrent la richesse du fonds sans transformer la page en
     catalogue ni laisser une case vide. « Voir tout » mène aux listes. */
  /* Un seul appel agrégé (action=home) pour la plupart des blocs ; si
     l'agrégat échoue, on retombe sur les appels unitaires. Podcasts,
     qacidates et glossaire gardent leur propre appel (liste dédiée,
     autre base de données). */
  const home = await api.home().catch(() => null);
  /* Bloc de l'agrégat ; si l'agrégat a échoué (home = null), appel unitaire. */
  const block = (key, fallback) => () => {
    if (!home) return fallback();
    if (home[key] == null) throw new Error('bloc accueil absent : ' + key);
    return home[key];
  };
  const recent = home ? home.recent_plays : await api.recentPlays(8).catch(() => null);
  const radio = (recent && recent.radio) || (home && home.live_bar && home.live_bar.radio) || null;
  await Promise.all([
    loadVrRecent(recent),
    loadVrPodcasts(),
    loadVrListen(radio),
    loadHomeRadio(radio),
    loadStats(home ? home.stats : undefined),
    loadVisitorStats(),
    loadSavedHome(container),
    loadGrid('home-artistes', block('artistes', () => api.artistes(1, 4)), 'artiste', 4),
    loadGrid('home-chansons', block('top_ecoutes', () => api.topEcoutes(4)), 'chanson', 4),
    loadGrid('home-interviews', block('interviews', () => api.interviews(1, 4)), 'interview', 4),
    loadGrid('home-qacidates', () => api.qacidates(1, 4), 'qacidate', 4),
    loadFeaturedPanel(home ? home.featured : undefined),
    loadDedicacePanel(home ? home.dedicaces : undefined),
    loadCommentPanel(home ? home.commentaires : undefined),
    loadBouqallaPanel(home ? home.bouqalla_jour : undefined),
    loadGlossairePanel(),
    loadUpcoming(),
  ]);
}

/* ═══════════════════════ À L'ANTENNE ═══════════════════════ */
export async function renderOnair(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'nav_onair', img: 'news_hero/onair.webp', leadKey: 'onair_lead' }) +
      '<div class="grid-panels">' +
      '<div id="onair-now"><div class="skeleton skeleton-panel"></div></div>' +
      '<div id="onair-radio"><div class="skeleton skeleton-panel"></div></div>' +
      '</div></div></section>' +
      sectionBlock('onair-top', 'sec_alaune', true)
  );

  await Promise.all([loadOnairNow(), loadOnairRadio(),  loadGrid('onair-top', () => api.topEcoutes(8), 'chanson', 4)
  ]);
}

async function loadOnairNow() {
  try {
    const json = await api.liveBar();
    const items = asList(json);
    const listeners = Number(json.listeners) || 0;
    let html = '<article class="panel"><p class="panel__label">' + t('live_now') + '</p>';
    if (items.length) {
      html += '<div class="rows rows-grid">';
      html += items
        .map((it) => {
          /* Même format que la live-bar globale (mediaLabel) : jamais le
             titre brut « Émission », toujours n° et invité le cas échéant. */
          const label = esc(mediaLabel(it).replace(/^[^ ]+\s/, ''));
          const img = esc(thumbPath(it.image, 160) || mediaUrl(it.image));
          return (
            '<div class="row-item"><img class="row-item__img" src="' +
            img +
            '" alt="" loading="lazy" width="46" height="46">' +
            '<span class="row-item__main"><span class="row-item__title truncate">' +
            label +
            '</span></span></div>'
          );
        })
        .join('');
      html += '</div>';
    } else {
      html += '<p class="muted">' + t('live_none') + '</p>';
    }
    html += '<p class="quote__meta">' + listeners + ' ' + t('listeners') + '</p></article>';
    fill('onair-now', html);
  } catch {
    fill('onair-now', emptyHTML(t('error')));
  }
}

async function loadOnairRadio() {
  try {
    const json = await api.liveBar();
    const radio = (json && json.radio) || {};
    const src = radio.stream_url || '';
    if (!src) {
      fill('onair-radio', emptyHTML(t('live_none')));
      return;
    }
    const liveThumb96 = thumbPath(CONFIG.liveImage, 320);
    fill(
      'onair-radio',
      '<article class="panel"><p class="panel__label">' +
        icon('radio', 'ic--sm') +
        ' Radio</p>' +
        '<div class="panel__media">' +
        '<img src="' +
        esc(liveThumb96 || mediaUrl(CONFIG.liveImage)) +
        (liveThumb96 ? '" data-fallback="' + esc(mediaUrl(CONFIG.liveImage)) : '') +
        '" alt="" width="96" height="96" loading="lazy" decoding="async">' +
        '<div class="flex-1"><p class="quote">' +
        esc(radio.last_title || 'Radio Chaabi') +
        '</p><p class="muted">' +
        esc(radio.last_artist || '') +
        '</p></div></div>' +
        '<p class="quote__meta">' +
        esc(t('onair_stream_note')) +
        '</p>' +
        '<div class="row mt-3">' +
        '<button type="button" class="btn btn--primary" data-action="play-radio" data-src="' +
        esc(src) +
        '" data-img="' +
        esc(CONFIG.liveImage) +
        '" data-title="' +
        esc(radio.last_title || 'Radio Chaabi') +
        '">' +
        icon('play', 'ic--sm') +
        '<span data-i18n="listen"></span></button>' +
        '</div></article>'
    );
    applyI18n(document.getElementById('onair-radio') || document);
  } catch {
    fill('onair-radio', emptyHTML(t('error')));
  }
}

/* ═══════════════════════ LISTES PAGINÉES ═══════════════════ */
export async function renderTopEcoutes(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'sec_top', img: 'news_hero/top.webp', leadKey: 'top_lead' }) +
      '<p class="muted" id="top-note" hidden></p>' +
      '<div id="top-podium"><div class="skeleton skeleton-panel"></div></div>' +
      '<div id="top-rest"></div>' +
      '</div></section>'
  );
  try {
    const res = await api.topEcoutes(20);
    const items = asList(res);
    if (!items.length) {
      fill('top-podium', emptyHTML());
      return;
    }
    /* Les cinq premiers en cartes jouables avec pastille de classement
       (médailles or/argent/bronze sur 1–3), la suite en lignes compactes :
       la page reste courte et l'essentiel visible d'emblée. */
    const top5 = items.slice(0, 5);
    const podiumToken = registerList(toTracks(top5, 'chanson'));
    fill(
      'top-podium',
      '<div class="grid-auto grid--4">' +
        top5
          .map(
            (s, i) =>
              '<div class="top-slot"><span class="top-rank top-rank--' +
              (i + 1) +
              '" aria-hidden="true">' +
              (i + 1) +
              '</span>' +
              cardHTML(s, 'chanson', podiumToken) +
              '</div>'
          )
          .join('') +
        '</div>'
    );
    const note = document.getElementById('top-note');
    if (note) {
      note.textContent = t(res && res.source === 'stats' ? 'top_note_stats' : 'top_note_views');
      note.hidden = false;
    }
    const rest = items.slice(5);
    if (rest.length) {
      const token = registerList(toTracks(rest, 'chanson'));
      fill('top-rest', '<div class="rows rows--3">' + rest.map((s) => rowHTML(s, 'chanson', token)).join('') + '</div>');
    }
    emitMeta(t('top_lead'));
  } catch {
    fill('top-podium', emptyHTML(t('error')));
  }
}

/* ═══════════════════════ BOUQALLA ══════════════════════════ */
export async function renderBouqalla(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'sec_bouqalla', img: 'news_hero/bouqalla.webp', leadKey: 'bouqalla_lead' }) +
      '<div id="bouqalla-jour"><div class="skeleton skeleton-panel"></div></div>' +
      '<div id="bouqalla-list">' +
      skeletonHTML(6) +
      '</div>' +
      '<div data-role="pager"></div>' +
      '</div></section>'
  );

  /* Une carte de bouqalla = son NUMÉRO puis les quatre langues (arabe,
     phonétique, français, anglais). Le numéro situe la bouqalla d'un coup
     d'œil et sert de repère (comme « #51 » dans la recherche). */
  const card = (b) =>
    '<article class="panel">' +
    (b.num ? '<span class="panel__num">N° ' + esc(b.num) + '</span>' : '') +
    /* Même consigne que le panneau d'accueil : l'arabe à DROITE (dir="rtl"),
       la phonétique et les traductions restant en lecture LTR. */
    '<span class="panel__ar" dir="rtl" lang="ar">' +
    esc(b.arabe) +
    '</span><span class="panel__ph">' +
    esc(b.phonetic) +
    '</span><p class="panel__fr">' +
    esc(b.francais) +
    '</p>' +
    (b.anglais ? '<p class="panel__en" lang="en">' + esc(b.anglais) + '</p>' : '') +
    '</article>';

  const list = container.querySelector('#bouqalla-list');
  const pager = container.querySelector('[data-role="pager"]');

  /* La liste est paginée (12 par page) avec une pagination numérotée. */
  async function loadList(p, scroll) {
    list.innerHTML = skeletonHTML(6);
    try {
      const json = await api.bouqallaList('', p, 12);
      const chunk = asList(json);
      const pg = pagination(json);
      list.innerHTML = chunk.length
        ? '<div class="grid-panels">' + chunk.map(card).join('') + '</div>'
        : emptyHTML();
      pager.innerHTML = pagerHTML(pg.page || p, pg.pages);
      if (scroll) list.scrollIntoView({ block: 'start' });
    } catch {
      list.innerHTML = emptyHTML(t('error'));
      pager.innerHTML = '';
    }
  }

  pager.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn || btn.disabled) return;
    loadList(Number(btn.getAttribute('data-page')) || 1, true);
  });

  await Promise.all([
    (async () => {
      try {
        const b = await api.bouqallaDuJour();
        fill('bouqalla-jour', b && b.arabe ? bouqallaPanel(b) : emptyHTML());
        applyI18n(document.getElementById('bouqalla-jour') || document);
      } catch {
        fill('bouqalla-jour', emptyHTML(t('error')));
      }
    })(),
    loadList(1),
  ]);
  applyI18n(list || document);
}

/** Regroupe les champs arabe ou anglais dans un <details> : le formulaire
    reste court, les versions étrangères s'ouvrent à la demande. */
function langMore(key, fields) {
  return '<details class="form-more"><summary data-i18n="' + key + '"></summary><div class="form-grid">' + fields + '</div></details>';
}

/** Envoi d'un formulaire public : bouton bloqué pendant l'envoi, message
    de succès lisible dans le panneau (role=status) et toast. */
function bindPublicForm(form, send, okKey) {
  const btn = form.querySelector('button[type="submit"]');
  const label = btn ? btn.querySelector('span') : null;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (btn) btn.disabled = true;
    if (label) label.textContent = t('form_sending');
    try {
      const res = await send(Object.fromEntries(new FormData(form).entries()));
      if (res && res.success) {
        form.reset();
        showFormOk(form, t(okKey));
        toast(t(okKey));
      } else {
        showFormOk(form, '');
        toast((res && res.error) || t('error'));
      }
    } catch {
      showFormOk(form, '');
      toast(t('error'));
    } finally {
      if (btn) btn.disabled = false;
      if (label) label.textContent = t('form_send');
    }
  });
}

/** Message de succès (ou masqué si vide) en tête du formulaire. */
function showFormOk(form, msg) {
  let box = form.querySelector('.form-ok');
  if (!msg) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('p');
    box.className = 'form-ok';
    box.setAttribute('role', 'status');
    const first = form.firstElementChild;
    form.insertBefore(box, first && first.classList.contains('panel__label') ? first.nextSibling : first);
  }
  box.textContent = msg;
}

/* ═══════════════════════ DÉDICACES ═════════════════════════ */
export async function renderDedicaces(container) {
  mount(
    container,
    /* Formulaire court : nom, destinataire, message. Les versions arabe et
       anglaise sont repliées dans des <details>. La liste remplit la largeur. */
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'sec_dedicaces', img: 'news_hero/dedicaces.webp', leadKey: 'dedicaces_lead' }) +
      '<div class="grid-panels">' +
      '<form class="panel stack" data-role="dedicace-form">' +
      '<p class="panel__label" data-i18n="dedicace_form"></p>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="d-nom"><span data-i18n="form_name"></span><span class="req" aria-hidden="true">*</span></label>' +
      '<input class="input" id="d-nom" name="nom" data-i18n-ph="form_ph_name" required maxlength="80"></div>' +
      '<div class="field"><label for="d-pour"><span data-i18n="form_for"></span><span class="req" aria-hidden="true">*</span></label>' +
      '<input class="input" id="d-pour" name="pour" data-i18n-ph="form_ph_for" required maxlength="120"></div>' +
      '<div class="field field--full"><label for="d-msg"><span data-i18n="form_message"></span><span class="req" aria-hidden="true">*</span></label>' +
      '<textarea class="textarea" id="d-msg" name="description" rows="3" data-i18n-ph="form_ph_message" required maxlength="1000"></textarea></div>' +
      '</div>' +
      langMore('form_ar_toggle',
        '<div class="field"><label for="d-nom-ar"><span data-i18n="form_name_ar"></span></label>' +
        '<input class="input" id="d-nom-ar" name="nom_ar" dir="rtl" lang="ar" data-i18n-ph="form_ph_name_ar" maxlength="80"></div>' +
        '<div class="field"><label for="d-pour-ar"><span data-i18n="form_for_ar"></span></label>' +
        '<input class="input" id="d-pour-ar" name="pour_ar" dir="rtl" lang="ar" data-i18n-ph="form_ph_for_ar" maxlength="120"></div>' +
        '<div class="field field--full"><label for="d-msg-ar"><span data-i18n="form_message_ar"></span></label>' +
        '<textarea class="textarea" id="d-msg-ar" name="description_ar" dir="rtl" lang="ar" rows="3" data-i18n-ph="form_ph_message_ar" maxlength="1000"></textarea></div>') +
      langMore('form_en_toggle',
        '<div class="field"><label for="d-nom-en"><span data-i18n="form_name_en"></span></label>' +
        '<input class="input" id="d-nom-en" name="nom_en" lang="en" data-i18n-ph="form_ph_name" maxlength="80"></div>' +
        '<div class="field"><label for="d-pour-en"><span data-i18n="form_for_en"></span></label>' +
        '<input class="input" id="d-pour-en" name="pour_en" lang="en" data-i18n-ph="form_ph_for" maxlength="120"></div>' +
        '<div class="field field--full"><label for="d-msg-en"><span data-i18n="form_message_en"></span></label>' +
        '<textarea class="textarea" id="d-msg-en" name="description_en" lang="en" rows="3" data-i18n-ph="form_ph_message" maxlength="1000"></textarea></div>') +
      '<input type="text" name="website" tabindex="-1" autocomplete="off" class="sr-only" aria-hidden="true">' +
      '<div class="form-actions"><button type="submit" class="btn btn--primary">' +
      icon('mail', 'ic--sm') +
      '<span data-i18n="form_send"></span></button></div>' +
      '<p class="form-privacy">' +
      icon('lock', 'ic--sm') +
      '<span data-i18n="form_privacy"></span></p>' +
      '</form>' +
      '<article class="panel stack"><p class="panel__label" data-i18n="dedicace_lead_label"></p>' +
      '<p class="muted" data-i18n="dedicace_lead"></p>' +
      '<p class="muted">' + icon('lock', 'ic--sm') + ' <span data-i18n="form_privacy"></span></p>' +
      '<p class="list-meta" id="ded-meta" aria-live="polite"></p>' +
      '</article>' +
      '</div>' +
      '<div id="ded-list">' + skeletonHTML(4) + '</div>' +
      '<div data-role="ded-pager"></div>' +
      '</div></section>'
  );

  const form = container.querySelector('[data-role="dedicace-form"]');
  if (form) bindPublicForm(form, (data) => api.addDedicace(data), 'dedicace_sent');

  const pager = container.querySelector('[data-role="ded-pager"]');
  const load = async (next, scroll) => {
    const json = await api.dedicaces(next, 12);
    const items = asList(json);
    const pg = pagination(json);
    fill(
      'ded-list',
      items.length
        ? '<div class="grid-panels">' + items.map((d) => dedicacePanel(d, 'dedicace')).join('') + '</div>'
        : emptyHTML(t('dedicace_none'))
    );
    applyI18n(document.getElementById('ded-list') || document);
    const meta = document.getElementById('ded-meta');
    if (meta) meta.textContent = pg.total ? pg.total + ' ' + t('dedicaces_n') : '';
    pager.innerHTML = pagerHTML(next, pg.pages);
    if (scroll) {
      const box = document.getElementById('ded-list');
      if (box) box.scrollIntoView({ block: 'start' });
    }
  };
  try {
    await load(1);
  } catch {
    fill('ded-list', emptyHTML(t('error')));
  }
  pager.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn || btn.disabled) return;
    try { await load(Number(btn.getAttribute('data-page')) || 1, true); } catch { toast(t('error')); }
  });
}


/* ═══════════════════════ MA RADIO ══════════════════════════ */
/* Favoris et historique sont conservés sur l'appareil (localStorage).
   La page suit le même gabarit que les autres : hero, récap perso, liste
   « continuer », suggestions depuis le top écoutes, puis les deux piles.
   Chaque pile a son bouton « vider » et un état vide illustré avec action. */

/** Récap personnel : 2 puces (X favoris · Y écoutés) dans le hero. */
function myRadioSummary(favs, hist) {
  const total = favs.length + hist.length;
  return (
    '<p class="mr-summary">' +
    '<span class="mr-summary__item"><b>' + favs.length + '</b> <span data-i18n="my_favorites"></span></span>' +
    '<span class="mr-summary__sep" aria-hidden="true">·</span>' +
    '<span class="mr-summary__item"><b>' + hist.length + '</b> <span data-i18n="recent_played"></span></span>' +
    (total ? '' : '<span class="mr-summary__hint" data-i18n="my_radio_hint"></span>') +
    '</p>'
  );
}

/** État vide converti en invitation : texte + geste de départ. */
function myRadioEmpty(kind) {
  if (kind === 'suggestions') {
    return (
      '<div class="empty mr-empty">' +
      icon('music', 'ic') +
      '<p data-i18n="suggestions_empty"></p>' +
      '</div>'
    );
  }
  return (
    '<div class="empty mr-empty">' +
    icon(kind === 'fav' ? 'heart' : 'history', 'ic') +
    '<p data-i18n="' + (kind === 'fav' ? 'favorites_empty' : 'recent_empty') + '"></p>' +
    '<button type="button" class="btn btn--ghost btn--sm mr-empty__cta" data-action="surprise">' +
    icon('shuffle', 'ic--sm') +
    '<span data-i18n="surprise"></span></button>' +
    '</div>'
  );
}

export async function renderMaRadio(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'nav_myradio', img: 'news_hero/ma_radio.webp', leadKey: 'my_radio_lead' }) +
      '<div id="myradio-summary"></div>' +
      '<div class="section__head"><h2 class="section__title"><i class="ic ic--sm" aria-hidden="true">▶</i> ' +
      '<span data-i18n="continue_listening"></span></h2></div>' +
      '<div id="myradio-continue"></div>' +
      '<div class="section__head"><h2 class="section__title" data-i18n="suggestions_for_you"></h2>' +
      '<button type="button" class="section__more" data-action="surprise">' +
      '<span data-i18n="surprise"></span></button>' +
      '</div>' +
      '<div id="myradio-suggest">' + skeletonHTML(3) + '</div>' +
      '<div class="section__head"><h2 class="section__title" data-i18n="my_favorites"></h2>' +
      '<button type="button" class="section__more" data-action="clear-favorites"><span data-i18n="clear_favorites"></span></button>' +
      '</div>' +
      '<div id="myradio-fav"></div>' +
      '<div class="section__head mt-4"><h2 class="section__title" data-i18n="recent_played"></h2>' +
      '<button type="button" class="section__more" data-action="clear-history"><span data-i18n="clear_history"></span></button>' +
      '</div>' +
      '<div id="myradio-hist"></div>' +
      '<div class="section__head mt-4"><h2 class="section__title" data-i18n="my_data"></h2></div>' +
      '<div class="panel mr-data">' +
      '<button type="button" class="btn btn--ghost btn--sm" data-action="clear-library">' + icon('trash', 'ic--sm') +
      '<span data-i18n="clear_library"></span></button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-action="reset-storage">' + icon('trash', 'ic--sm') +
      '<span data-i18n="reset_storage"></span></button>' +
      '</div>' +
      '</div></section>'
  );

  const sumBox = container.querySelector('#myradio-summary');
  const contBox = container.querySelector('#myradio-continue');
  const sugBox = container.querySelector('#myradio-suggest');
  const favBox = container.querySelector('#myradio-fav');
  const histBox = container.querySelector('#myradio-hist');
  let sig = '';

  function paintList(box, list, emptyKey, kind) {
    if (!list.length) {
      box.innerHTML = myRadioEmpty(kind || 'fav');
      applyI18n(box);
      return;
    }
    const token = registerList(list);
    box.innerHTML = '<div class="rows rows-grid">' + list.map((tr) => savedRowHTML(tr, token)).join('') + '</div>';
    applyI18n(box);
  }

  /** « Continuer l’écoute » : le premier titre recommencé de l’historique. */
  function paintContinue(hist) {
    const tr = hist[0];
    if (!tr) {
      contBox.innerHTML = '';
      return;
    }
    const token = registerList([tr]);
    contBox.innerHTML =
      '<div class="mr-continue">' +
      savedRowHTML(tr, token) +
      '<button type="button" class="btn btn--primary btn--sm" data-action="play" data-type="' +
      esc(tr.type || 'chanson') + '" data-id="' + esc(tr.id) + '" data-list="' + token + '">' +
      icon('play', 'ic--sm') +
      '<span data-i18n="resume"></span></button>' +
      '</div>';
    applyI18n(contBox);
  }

  /** Suggestions : top écoutes, titres déjà vus ce cycle filtrés en priorité. */
  async function paintSuggestions() {
    try {
      const json = await api.topEcoutes(8);
      const tracks = toTracks(asList(json), 'chanson');
      if (!tracks.length) {
        fill('myradio-suggest', myRadioEmpty('suggestions'));
        return;
      }
      const token = registerList(tracks);
      /* Grille 2/3 cartes par ligne (container query, comme l'accueil) : plus
         harmonieux qu'une colonne de lignes fines. Les items gardent le composant
         `.row-item` — seule la disposition change. */
      sugBox.innerHTML = '<div class="rows mr-suggest-grid">' + tracks.map((tr) => savedRowHTML(tr, token)).join('') + '</div>';
      applyI18n(sugBox);
    } catch {
      fill('myradio-suggest', '');
    }
  }

  function paint() {
    const favs = favoritesList();
    const hist = historyList();
    const next = favs.map((x) => x.id).join('-') + '|' + hist.map((x) => x.id).join('-');
    if (next === sig) return;
    sig = next;
    sumBox.innerHTML = myRadioSummary(favs, hist);
    applyI18n(sumBox);
    paintContinue(hist);
    paintList(favBox, favs, 'favorites_empty', 'fav');
    paintList(histBox, hist, 'recent_empty', 'hist');
  }

  paint();
  paintSuggestions();

  /* Le lecteur diffuse `rc:player` en permanence (timeupdate) : on ne
     reproduit la vue que lorsque favoris ou historique changent vraiment. */
  const onPlayer = () => {
    if (!container.isConnected) {
      window.removeEventListener('rc:player', onPlayer);
      return;
    }
    paint();
  };
  window.addEventListener('rc:player', onPlayer);
}

/* ═══════════════════════ COMMENTAIRES ══════════════════════ */
/** Note en étoiles (radios accessibles) : remplace le champ nombre 1–5. */
function ratingField() {
  const stars = [5, 4, 3, 2, 1]
    .map((v) =>
      '<label class="rate__opt"><input type="radio" name="rating" value="' + v + '" ' +
      (v === 5 ? 'checked' : '') + '><span aria-hidden="true">★</span>' +
      '<span class="sr-only">' + v + ' / 5</span></label>')
    .join('');
  return (
    '<fieldset class="rate"><legend data-i18n="form_rating"></legend>' +
    '<div class="rate__stars">' + stars + '</div></fieldset>'
  );
}

export async function renderCommentaires(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'sec_commentaires', img: 'news_hero/commentaires.webp', leadKey: 'commentaires_lead' }) +
      '<p class="list-meta" id="com-meta" aria-live="polite"></p>' +
      '<div id="com-list">' +
      skeletonHTML(3) +
      '</div>' +
      '<div data-role="com-pager"></div>' +
      '<div id="com-form">' +
      commentFormHTML() +
      '</div></div></section>'
  );
  mountCommentForm(container);

  const pager = container.querySelector('[data-role="com-pager"]');
  const load = async (next, scroll) => {
    const json = await api.commentaires(next, 12);
    const items = asList(json);
    const pg = pagination(json);
    fill(
      'com-list',
      items.length
        ? '<div class="grid-panels">' + items.map(commentHTML).join('') + '</div>'
        : emptyHTML(t('empty_comments'))
    );
    applyI18n(document.getElementById('com-list') || document);
    const meta = document.getElementById('com-meta');
    if (meta) meta.textContent = pg.total ? pg.total + ' ' + t('commentaires_n') : '';
    pager.innerHTML = pagerHTML(next, pg.pages);
    if (scroll) {
      const box = document.getElementById('com-list');
      if (box) box.scrollIntoView({ block: 'start' });
    }
  };
  try {
    await load(1);
  } catch {
    fill('com-list', emptyHTML(t('error')));
  }
  pager.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn || btn.disabled) return;
    try { await load(Number(btn.getAttribute('data-page')) || 1, true); } catch { toast(t('error')); }
  });
}

function commentFormHTML() {
  return (
    '<form class="panel stack" data-role="comment-form">' +
    '<p class="panel__label" data-i18n="comment_leave"></p>' +
    '<div class="form-grid">' +
    '<div class="field"><label for="c-nom"><span data-i18n="form_name"></span><span class="req" aria-hidden="true">*</span></label>' +
    '<input class="input" id="c-nom" name="nom" data-i18n-ph="form_ph_name" required maxlength="80"></div>' +
    '<div class="field"><label for="c-email"><span data-i18n="form_email"></span></label>' +
    '<input class="input" id="c-email" name="email" type="email" data-i18n-ph="form_ph_email" maxlength="120"></div>' +
    '<div class="field field--full"><label for="c-msg"><span data-i18n="form_message"></span><span class="req" aria-hidden="true">*</span></label>' +
    '<textarea class="textarea" id="c-msg" name="message" rows="3" data-i18n-ph="form_ph_message" required maxlength="1000"></textarea></div>' +
    '</div>' +
    ratingField() +
    langMore('form_ar_toggle',
      '<div class="field"><label for="c-nom-ar"><span data-i18n="form_name_ar"></span></label>' +
      '<input class="input" id="c-nom-ar" name="nom_ar" dir="rtl" lang="ar" data-i18n-ph="form_ph_name_ar" maxlength="80"></div>' +
      '<div class="field field--full"><label for="c-msg-ar"><span data-i18n="form_message_ar"></span></label>' +
      '<textarea class="textarea" id="c-msg-ar" name="message_ar" dir="rtl" lang="ar" rows="3" data-i18n-ph="form_ph_message_ar" maxlength="1000"></textarea></div>') +
    langMore('form_en_toggle',
      '<div class="field"><label for="c-nom-en"><span data-i18n="form_name_en"></span></label>' +
      '<input class="input" id="c-nom-en" name="nom_en" lang="en" data-i18n-ph="form_ph_name" maxlength="80"></div>' +
      '<div class="field field--full"><label for="c-msg-en"><span data-i18n="form_message_en"></span></label>' +
      '<textarea class="textarea" id="c-msg-en" name="message_en" lang="en" rows="3" data-i18n-ph="form_ph_message" maxlength="1000"></textarea></div>') +
    '<input type="text" name="website" tabindex="-1" autocomplete="off" class="sr-only" aria-hidden="true">' +
    '<div class="form-actions"><button type="submit" class="btn btn--primary">' +
    icon('chat', 'ic--sm') +
    '<span data-i18n="form_send"></span></button></div>' +
    '<p class="form-privacy">' +
    icon('lock', 'ic--sm') +
    '<span data-i18n="form_privacy"></span></p>' +
    '</form>'
  );
}

function mountCommentForm(container) {
  const form = container.querySelector('[data-role="comment-form"]');
  if (!form) return;
  bindPublicForm(form, (data) => {
    data.rating = Number(data.rating) || 5;
    return api.addCommentaire(data);
  }, 'comment_sent');
}

/* ═══════════════════════ CONTACT ═══════════════════════════ */
export async function renderContacts(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'sec_contacts', img: 'news_hero/contacts.webp', leadKey: 'contacts_lead' }) +
      '<div class="grid-panels">' +
      '<form class="panel stack" data-role="contact-form">' +
      '<p class="panel__label" data-i18n="contacts_lead"></p>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="k-nom"><span data-i18n="form_name"></span><span class="req" aria-hidden="true">*</span></label>' +
      '<input class="input" id="k-nom" name="nom" data-i18n-ph="form_ph_name" required maxlength="80"></div>' +
      '<div class="field"><label for="k-email"><span data-i18n="form_email"></span><span class="req" aria-hidden="true">*</span></label>' +
      '<input class="input" id="k-email" name="email" type="email" data-i18n-ph="form_ph_email" required maxlength="120"></div>' +
      '<div class="field"><label for="k-phone"><span data-i18n="form_phone"></span></label>' +
      '<input class="input" id="k-phone" name="phone" type="tel" data-i18n-ph="form_ph_phone" maxlength="40"></div>' +
      '<div class="field"><label for="k-sujet"><span data-i18n="form_subject"></span></label>' +
      '<input class="input" id="k-sujet" name="sujet" data-i18n-ph="form_ph_subject" maxlength="120"></div>' +
      '<div class="field field--full"><label for="k-msg"><span data-i18n="form_message"></span><span class="req" aria-hidden="true">*</span></label>' +
      '<textarea class="textarea" id="k-msg" name="message" rows="4" data-i18n-ph="form_ph_message" required maxlength="2000"></textarea></div>' +
      '</div>' +
      langMore('form_ar_toggle',
        '<div class="field"><label for="k-sujet-ar"><span data-i18n="form_subject_ar"></span></label>' +
        '<input class="input" id="k-sujet-ar" name="sujet_ar" dir="rtl" lang="ar" data-i18n-ph="form_ph_subject_ar" maxlength="120"></div>' +
        '<div class="field field--full"><label for="k-msg-ar"><span data-i18n="form_message_ar"></span></label>' +
        '<textarea class="textarea" id="k-msg-ar" name="message_ar" dir="rtl" lang="ar" rows="4" data-i18n-ph="form_ph_message_ar" maxlength="2000"></textarea></div>') +
      langMore('form_en_toggle',
        '<div class="field"><label for="k-sujet-en"><span data-i18n="form_subject_en"></span></label>' +
        '<input class="input" id="k-sujet-en" name="sujet_en" lang="en" data-i18n-ph="form_ph_subject" maxlength="120"></div>' +
        '<div class="field field--full"><label for="k-msg-en"><span data-i18n="form_message_en"></span></label>' +
        '<textarea class="textarea" id="k-msg-en" name="message_en" lang="en" rows="4" data-i18n-ph="form_ph_message" maxlength="2000"></textarea></div>') +
      '<input type="text" name="website" tabindex="-1" autocomplete="off" class="sr-only" aria-hidden="true">' +
      '<div class="form-actions"><button type="submit" class="btn btn--primary">' +
      icon('mail', 'ic--sm') +
      '<span data-i18n="form_send"></span></button></div>' +
      '<p class="form-privacy">' +
      icon('lock', 'ic--sm') +
      '<span data-i18n="form_privacy"></span></p>' +
      '</form>' +
      '<article class="panel stack">' +
      '<p class="panel__label" data-i18n="footer_about"></p>' +
      '<p class="muted" data-i18n="footer_about_text"></p>' +
      '<p class="muted">' + icon('history', 'ic--sm') + ' <span data-i18n="contact_reply"></span></p>' +
      '<p class="panel__label" data-i18n="contact_links"></p>' +
      '<div class="link-list">' +
      '<a class="link-row" href="#/onair"><span data-i18n="vr_listen_live"></span><span aria-hidden="true">→</span></a>' +
      '<a class="link-row" href="#/dedicaces"><span data-i18n="nav_dedicaces"></span><span aria-hidden="true">→</span></a>' +
      '<a class="link-row" href="#/commentaires"><span data-i18n="nav_commentaires"></span><span aria-hidden="true">→</span></a>' +
      '<a class="link-row" href="histoire.html"><span data-i18n="nav_histoire"></span><span aria-hidden="true">→</span></a>' +
      '</div>' +
      '</article>' +
      '</div></div></section>'
  );

  const form = container.querySelector('[data-role="contact-form"]');
  if (form) bindPublicForm(form, (data) => api.addContact(data), 'contact_sent');
}

/* ═══════════════════════ FICHE ÉMISSION ═══════════════════ */
/** Étoiles cliquables : la note est enregistrée côté API (module emissions). */

/* Page /recherche : moteur et rendu partagés avec la fenêtre de recherche. */
export { renderRecherche } from './search.js?v=76';
