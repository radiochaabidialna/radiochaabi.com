/* =========================================================
   Radio Chaabi v2 — FABRIQUE DE CARTES
   Un seul générateur de carte pour tout le site (avant : 7 fichiers
   et 15 règles concurrentes pour `.media-card`).
   Les éléments cliquables portent un `data-action` ; la délégation
   d'événements du routeur s'en sert, sans JS inline.
   ========================================================= */

import { field, mediaUrl, esc, duration, humanDate, countDelta } from './config.js?v=64';
import { thumbPath, thumbSrcset } from './thumbs.js?v=3';
import { t } from './i18n.js?v=88';

/* ── Registre de files d'attente ──────────────────────── */
const lists = new Map();
let seq = 0;

/** Enregistre un tableau de pistes et renvoie un jeton court à poser en data-list. */
export function registerList(tracks) {
  const token = 'l' + ++seq;
  /* Éviction : les jetons des vues précédentes ne servent plus une fois
     le conteneur remplacé ; on borne la mémoire sans jamais vider les
     listes de la vue courante (au plus quelques grilles par page). */
  if (lists.size > 80) lists.clear();
  lists.set(token, tracks);
  return token;
}

export function getList(token) {
  return lists.get(token) || null;
}

/* ── Icônes ───────────────────────────────────────────── */
/** Référence une icône du sprite SVG inline de la page. */
export function icon(name, extraClass = '') {
  return (
    '<svg class="ic' + (extraClass ? ' ' + extraClass : '') + '" aria-hidden="true"><use href="#ic-' +
    name +
    '"></use></svg>'
  );
}

/* ── Conversion API → piste du lecteur ────────────────── */
export function toTrack(item, kind) {
  if (!item) return null;
  if (kind === 'artiste') {
    /* Pas d'audio : l'artiste se mémorise comme favori (fiche), jamais
       comme piste jouable. Le rendu des favoris en tient compte (lien). */
    return {
      id: item.id,
      type: 'artiste',
      title: field(item, 'nom'),
      artist: '',
      image: item.image,
      src: null,
      duration: '',
    };
  }
  if (kind === 'chanson') {
    /* Les noms BRUTS (FR/AR/EN) embarqués : au changement de langue, mediaLabel
       et le lecteur recomposent titre/artiste dans la nouvelle langue SANS
       recharger l'API — sinon « Kamel bourdib — Fete_p3 » restait en FR
       dans le lecteur, la live-bar et « متابعة الاستماع ». */
    return {
      id: item.id,
      type: 'chanson',
      title: field(item, 'titre'),
      artist: field(item, 'artiste_nom'),
      titre: item.titre || item.titre_fr || '',
      titre_ar: item.titre_ar || '',
      titre_en: item.titre_en || '',
      artiste_nom: item.artiste_nom || item.artiste_nom_fr || '',
      artiste_nom_ar: item.artiste_nom_ar || '',
      artiste_nom_en: item.artiste_nom_en || '',
      image: item.image,
      src: item.audio,
      duration: duration(item.duree),
    };
  }
  if (kind === 'emission') {
    /* BUG corrigé : l'invité était présenté comme SOUS-TITRE via le champ
       `artist` du lecteur, ce qui masquait le nom sous un libellé. Désormais
       l'invité réel (invites_noms / invite) est reporté tel quel. */
    const guests = field(item, 'invites_noms') || field(item, 'invite') || '';
    return {
      id: item.id,
      type: 'emission',
      title: field(item, 'titre'),
      artist: guests,
      guests,
      numero: item.numero_emission != null ? String(item.numero_emission) : '',
      image: item.image,
      src: item.audio,
      duration: duration(item.duree),
    };
  }
  if (kind === 'interview') {
    /* La base n'a PAS de colonne `titre` pour les interviews : le seul nom
       porté est `artiste_nom` (bilingue via field()). C'est lui le TITRE ;
       `invite`/`artiste` (imports anciens) reste en repli. Historique du
       bug : `artist` était rempli avec le LIBELLÉ traduit ("Interviews")
       → le lecteur affichait « Interview de Interviews » puis, sur les
       données réelles, un champ vide → « Interview de » sans nom. */
    const nom = field(item, 'artiste_nom') || field(item, 'titre') || field(item, 'invite') || '';
    return {
      id: item.id,
      type: 'interview',
      title: nom,
      artist: nom,
      /* Les noms BRUTS (:FR/:AR) sont embarqués dans la piste : au
         changement de langue, mediaTitleLine recompose le nom dans la
         nouvelle langue SANS recharger l'API (sinon « RADIA ADDA »
         restait affiché en mode arabe). */
      artiste_nom: item.artiste_nom || item.artiste_nom_fr || '',
      artiste_nom_ar: item.artiste_nom_ar || '',
      artiste_nom_en: item.artiste_nom_en || '',
      invite: field(item, 'invite') || '',
      image: item.image,
      src: item.audio,
      duration: duration(item.duree),
    };
  }
  if (kind === 'qacidate') {
    return {
      id: item.id,
      /* Type d'interface ; le back-end attend « qacida » (voir player.js). */
      type: 'qacidate',
      title: field(item, 'titre'),
      artist: field(item, 'interprete'),
      titre: item.titre || item.titre_fr || '',
      titre_ar: item.titre_ar || '',
      titre_en: item.titre_en || '',
      artiste_nom: item.interprete || item.interprete_fr || '',
      artiste_nom_ar: item.interprete_ar || '',
      image: item.image,
      src: item.audio,
      duration: duration(item.duree),
    };
  }
  return null;
}

/** Convertit une liste API complète (pour la file d'attente). */
export function toTracks(items, kind) {
  return (items || []).map((it) => toTrack(it, kind)).filter(Boolean);
}

/* ── Sous-titre de carte selon le type ────────────────── */
function subtitle(item, kind) {
  /* BUG corrigé : pour une chanson on n'affiche PLUS la date dans le
     sous-titre — c'est elle qui apparaissait à la place du titre dans le
     lecteur (« Amar ezzahi · 3 octobre 2 »). La ligne du lecteur montre
     l'artiste ; la date reste visible sur la CARTE uniquement. */
  if (kind === 'chanson') return field(item, 'artiste_nom');
  /* Les invités ont leurs propres pastilles cliquables : le sous-titre ne
     garde que la date. */
  if (kind === 'emission') return humanDate(item.date_emission);
  if (kind === 'interview') {
    return [humanDate(item.date_interview), item.duree ? duration(item.duree) : ''].filter(Boolean).join(' · ');
  }
  if (kind === 'qacidate') {
    return [field(item, 'interprete'), field(item, 'theme')].filter(Boolean).join(' · ');
  }
  /* Carte d'artiste : pas de date. La base ne porte aucune date de naissance
     ni d'activité fiable (l'import groupé partage un même horodatage) : on
     n'affiche donc rien sous le nom — les écoutes sont dans les compteurs du
     pied de carte. */
  return '';
}

/** Titre affiché d'une carte. Une émission hebdomadaire n'a pas de titre
    parlant : on affiche son NUMÉRO. */
function cardTitle(item, kind) {
  if (kind === 'artiste') return field(item, 'nom');
  if (kind === 'interview') return field(item, 'artiste_nom');
  if (kind === 'emission') {
    const num = item.numero_emission;
    return t('emission_short') + (num != null && num !== '' ? ' n°' + num : '');
  }
  return field(item, 'titre');
}

/** Invités d'une émission : une pastille cliquable par nom.
    Chaque nom mène à SA page (#/invites/:nom) : un invité est une personne,
    pas un mot-clé de recherche. */
export function guestHref(name) {
  return '#/invites/' + encodeURIComponent(String(name || '').trim());
}

function guestsHTML(item, kind) {
  if (kind !== 'emission') return '';
  const names = String(field(item, 'invites_noms') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!names.length) return '';
  return (
    '<div class="card__guests">' +
    names
      .map(
        (g) =>
          '<a class="guest-chip" href="' +
          esc(guestHref(g)) +
          '" data-i18n-title="guest_sheet">' +
          esc(g) +
          '</a>'
      )
      .join('') +
    '</div>'
  );
}

/**
 * Compteurs INTERACTIFS : les vues et les « j'aime » sont des gestes réels
 * (actions API), pas une décoration. Le cœur est public (base), le signet
 * reste privé (favori local) : deux icônes, deux intentions.
 */
export function countersHTML(item, kind) {
  if (!item) return '';
  const type = kind === 'artiste' ? 'artiste' : kind;
  const id = esc(item.id);
  /* Fenêtre bord (10-30 s) : une liste re-rendue peut arriver avec des
     compteurs périmés. On réapplique les incréments que CE visiteur vient
     de faire (5 min) — son geste ne « disparaît » plus au rechargement. */
  const views = (Number(item.views) || 0) + countDelta(type, item.id, 'views');
  const likes = (Number(item.likes) || 0) + countDelta(type, item.id, 'likes');
  const comments = Number(item.comments_count) || 0;
  let out =
    '<button type="button" class="stat-btn" data-action="count-view" data-type="' +
    type +
    '" data-id="' +
    id +
    '" data-i18n-title="count_view">' +
    icon('eye') +
    '<span class="stat-btn__n" data-role="views">' +
    views +
    '</span></button>' +
    '<button type="button" class="stat-btn stat-btn--like" data-action="like-item" data-type="' +
    type +
    '" data-id="' +
    id +
    '" data-i18n-title="like_it" aria-pressed="false">' +
    icon('heart') +
    '<span class="stat-btn__n" data-role="likes">' +
    likes +
    '</span></button>';
  if (comments) {
    out += '<span class="card__stat">' + icon('comment') + comments + '</span>';
  }
  return out;
}

/* ── Images adaptatives (les 3 gros PNG de l'accueil) ──
   Variantes WebP générées par tools/convert_webp.py : -320 / -480 / -640.
   Le PNG d'origine reste dans <img> comme repli. */
const RESPONSIVE_BASES = {
  'img_emissions/emissions-3-1.png': 'img_emissions/emissions-3-1',
  'img_emissions/emissions.png': 'img_emissions/emissions',
  'img_chaabi/hassen_elkaoune.png': 'img_chaabi/hassen_elkaoune',
};

function responsiveBase(item) {
  /* Retire d'abord le « / » de tête (« /music/… » en base), puis « music/ ». */
  const raw = String((item && item.image) || '').trim().replace(/^\/+/, '').replace(/^music\//, '');
  return RESPONSIVE_BASES[raw] || '';
}

/** Image de carte : <picture> WebP pour les 3 gros PNG, <img> simple sinon.
 *  Sans image en base, l'image reçoit .card__img--placeholder (vignette de repli). */
function cardImgHTML(item, img, title, placeholder) {
  const base = responsiveBase(item);
  const raw = String((item && (item.image || item.theme_image)) || '').trim();
  const imgTag =
    '<img class="card__img' +
    (placeholder ? ' card__img--placeholder' : '') +
    '" src="' +
    esc(img) +
    '" alt="' +
    title +
    '" loading="lazy" decoding="async" width="320" height="320">';
  /* Les 3 gros PNG historiques gardent leurs variantes dédiées. */
  if (base) {
    const srcset = [320, 480, 640]
      .map((w) => esc(mediaUrl(base + '-' + w + '.webp')) + ' ' + w + 'w')
      .join(', ');
    return (
      '<picture class="card__pic">' +
      '<source type="image/webp" srcset="' + srcset + '" sizes="(max-width: 600px) 45vw, 300px">' +
      imgTag +
      '</picture>'
    );
  }
  /* Miniature WebP légère (media/t/…) + repli sur l'original. */
  const thumb = placeholder ? '' : thumbPath(raw, 320);
  if (!thumb) return imgTag;
  return (
    '<img class="card__img" src="' +
    esc(thumb) +
    '" srcset="' +
    esc(thumbSrcset(raw)) +
    '" sizes="(max-width: 600px) 45vw, 300px" data-fallback="' +
    esc(img) +
    '" alt="' +
    title +
    '" loading="lazy" decoding="async" width="320" height="320">'
  );
}

/* Une image cassée (URL morte en base) bascule sur la vignette de repli.
   Écouteur en capture, enregistré une seule fois : les cartes sont des
   chaînes HTML injectées, un attribut onerror serait bloqué par la CSP. */
if (typeof document !== 'undefined') {
  document.addEventListener(
    'error',
    (e) => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('card__img')) {
        /* Nouvel essai avec l'original en cours (thumbs.js) : ne pas casser. */
        if (t.hasAttribute('data-fallback')) return;
        const media = t.closest('.card__media');
        if (media) media.classList.add('is-broken');
      }
      /* Image cassée hors carte (ex. « Coup de cœur » de l'accueil) : le
         parent reçoit .is-broken et la CSS affiche la vignette de repli. */
      if (t && t.tagName === 'IMG' && t.closest && t.closest('.panel__media')) {
        t.closest('.panel__media').classList.add('is-broken');
      }
    },
    true
  );
}

/* ── Carte ────────────────────────────────────────────── */
export function cardHTML(item, kind, listToken) {
  if (!item) return '';
  /* Une qacidate se LIT : la vignette mène à sa fiche (le poème). Elle
     s'écoute aussi depuis la liste quand elle a un audio. */
  const readOnly = kind === 'qacidate' && !!item.slug;
  const hasAudio = !!(item.audio && String(item.audio).trim());
  const playable = kind !== 'artiste' && (kind !== 'qacidate' || hasAudio);
  const title = esc(cardTitle(item, kind));
  /* Repli d'affichage : l'API fournit `theme_image` (visuel du thème) quand
     la qacidate n'a pas d'image en base. Aucune écriture en base. */
  const rawImg = String(item.image || item.theme_image || '').trim();
  const hasImg = !!rawImg;
  const img = mediaUrl(rawImg);
  const dur = duration(item.duree);
  /* Une carte d'artiste mène à sa fiche : c'est une page, donc un lien
     (elle s'ouvre dans un nouvel onglet et s'ajoute aux favoris). */
  const isArtist = kind === 'artiste';
  const ariaLabel =
    esc(readOnly ? t('read_text') : t(playable ? 'listen' : 'open_artist_sheet')) + ' : ' + title;

  return (
    '<article class="card" data-kind="' +
    kind +
    '" data-type="' +
    kind +
    '" data-id="' +
    esc(item.id) +
    '">' +
    (readOnly
      ? '<a class="card__media" href="#/qacidates/' +
        esc(item.slug) +
        '" aria-label="' +
        ariaLabel +
        '" data-i18n-label="read_text" data-label-name="' +
        title +
        '">'
      : isArtist
        ? '<a class="card__media" href="#/artistes/' +
          esc(item.id) +
          '" aria-label="' +
          ariaLabel +
          '" data-i18n-label="open_artist_sheet" data-label-name="' +
          title +
          '">'
        : '<button type="button" class="card__media" data-action="play" data-type="' +
          kind +
          '" data-id="' +
          esc(item.id) +
          '"' +
          (listToken ? ' data-list="' + listToken + '"' : '') +
          ' data-i18n-label="listen" data-label-name="' +
          title +
          '" aria-label="' +
          ariaLabel +
          '">') +
    cardImgHTML(item, img, title, !hasImg) +
    (dur ? '<span class="card__dur">' + esc(dur) + '</span>' : '') +
    '<span class="card__play" aria-hidden="true"' +
    (readOnly || isArtist ? '' : ' data-play-icon') +
    '>' +
    icon(readOnly ? 'book' : isArtist ? 'users' : 'play') +
    '</span>' +
    (readOnly || isArtist ? '</a>' : '</button>') +
    '<h3 class="card__title">' +
    title +
    '</h3>' +
    '<p class="card__sub truncate">' +
    esc(subtitle(item, kind)) +
    '</p>' +
    (playable
      ? '<div class="card__listen">' +
        '<button type="button" class="btn btn--primary btn--sm card__listen-btn" data-action="play" data-type="' +
        kind +
        '" data-id="' +
        esc(item.id) +
        '"' +
        (listToken ? ' data-list="' + listToken + '"' : '') +
        ' data-i18n-label="listen" data-label-name="' +
        title +
        '" aria-label="' +
        esc(t('listen')) +
        ' : ' +
        title +
        '">' +
        '<span class="card__listen-ic" aria-hidden="true" data-play-icon>' +
        icon('play', 'ic--sm') +
        '</span>' +
        '<span data-i18n="listen"></span></button>' +
        (readOnly
          ? '<a class="btn btn--ghost btn--sm" href="#/qacidates/' +
            esc(item.slug) +
            '"><span data-i18n="read_text"></span></a>'
          : kind === 'emission'
            ? '<a class="btn btn--ghost btn--sm" href="#/emissions/' +
              esc(item.id) +
              '"><span data-i18n="open_show"></span></a>'
            : '') +
        '</div>'
      : readOnly
        ? '<div class="card__listen"><a class="btn btn--ghost btn--sm" href="#/qacidates/' +
          esc(item.slug) +
          '"><span data-i18n="read_text"></span></a></div>'
        : kind === 'emission'
          ? '<div class="card__listen"><a class="btn btn--ghost btn--sm" href="#/emissions/' +
            esc(item.id) +
            '"><span data-i18n="open_show"></span></a></div>'
          : '') +
    guestsHTML(item, kind) +
    '<div class="card__foot">' +
    /* Compteurs interactifs sur TOUTES les cartes : l'œil compte une vue,
       le cœur un « j'aime » (mêmes actions API que les fiches). */
    '<span class="card__stats">' +
    countersHTML(item, kind) +
    '</span>' +
    '<span class="card__actions">' +
    /* Favori disponible sur TOUTES les cartes — artistes compris. */
    '<button type="button" class="btn btn--mini" data-action="favorite" data-type="' +
    kind +
    '" data-id="' +
    esc(item.id) +
    '"' +
    (listToken ? ' data-list="' + listToken + '"' : '') +
    ' data-i18n-title="favorite" aria-pressed="false">' +
    icon('bookmark', 'ic--sm') +
    '</button>' +
    '</span>' +
    '</div>' +
    '</article>'
  );
}

/**
 * Grille de cartes prête à insérer.
 * `cols` fixe le PLAFOND de colonnes : 4 (défaut du catalogue) ou 5. L'accueil
 * demande 4 cartes par section : une grille à 5 colonnes laisserait la
 * cinquième case vide et la ligne paraîtrait tronquée.
 */
export function gridHTML(items, kind, cols = 5) {
  if (!items || !items.length) return emptyHTML();
  const tracks = toTracks(items, kind);
  const token = tracks.length ? registerList(tracks) : '';
  return (
    '<div class="grid-auto' +
    (cols === 4 ? ' grid--4' : '') +
    '">' +
    items.map((it) => cardHTML(it, kind, token)).join('') +
    '</div>'
  );
}

/* ── Ligne compacte (résultats de recherche) ──────────── */
export function rowHTML(item, kind, listToken) {
  const title = esc(cardTitle(item, kind));
  /* Dans les résultats de recherche, on veut voir les invités : c'est par
     leur nom qu'on retrouve une émission. */
  const sub =
    kind === 'emission'
      ? [humanDate(item.date_emission), field(item, 'invites_noms')].filter(Boolean).join(' · ')
      : subtitle(item, kind);
  /* Vignette WebP 160 px (7–15 Ko) au lieu de l'original (jusqu'à 2 Mo),
     avec repli sur l'original si la miniature n'existe pas encore. */
  const rawImg = String(item.image || '').trim();
  const thumb = thumbPath(rawImg, 160);
  const inner =
    '<img class="row-item__img" src="' +
    esc(thumb || mediaUrl(rawImg)) +
    (thumb ? '" data-fallback="' + esc(mediaUrl(rawImg)) : '') +
    '" alt="" loading="lazy" decoding="async" width="46" height="46">' +
    '<span class="row-item__main">' +
    '<span class="row-item__title truncate">' +
    title +
    '</span>' +
    '<span class="row-item__sub truncate">' +
    esc(sub) +
    '</span>' +
    '</span>';
  /* Toute ligne mène à sa PAGE (jamais un lancement de lecteur) :
     artiste → fiche, qacidate → poème, émission → page de l'émission,
     chanson → page de l'artiste (la chanson s'y retrouve). Le `play`
     reste accessible depuis les listes réelles et les boutons dédiés. */
  let main;
  if (kind === 'artiste') {
    main = '<a class="row-item" href="#/artistes/' + esc(item.id) + '">' + inner + '</a>';
  } else if (kind === 'qacidate' && item.slug) {
    main = '<a class="row-item" href="#/qacidates/' + esc(item.slug) + '">' + inner + '</a>';
  } else if (kind === 'emission') {
    main = '<a class="row-item" href="#/emissions/' + esc(item.id) + '">' + inner + '</a>';
  } else if ((kind === 'chanson' || kind === 'interview') && (item.artiste_id || item.artisteId)) {
    /* Chanson et interview n'ont pas de page propre : leur page est celle
       de l'artiste interrogé. */
    main = '<a class="row-item" href="#/artistes/' + esc(item.artiste_id || item.artisteId) + '">' + inner + '</a>';
  } else {
    main =
      '<button type="button" class="row-item" data-action="play" data-type="' +
      kind +
      '" data-id="' +
      esc(item.id) +
      '"' +
      (listToken ? ' data-list="' + listToken + '"' : '') +
      '>' +
      inner +
      '</button>';
  }
  /* Favori disponible sur TOUTES les lignes aussi : le signet est un bouton
     FRÈRE (jamais imbriqué dans le lien/bouton principal — HTML invalide). */
  return (
    '<div class="row-wrap">' +
    main +
    '<button type="button" class="btn btn--mini" data-action="favorite" data-type="' +
    kind +
    '" data-id="' +
    esc(item.id) +
    '"' +
    (listToken ? ' data-list="' + listToken + '"' : '') +
    ' data-i18n-title="favorite" aria-pressed="false">' +
    icon('bookmark', 'ic--sm') +
    '</button>' +
    '</div>'
  );
}

/* ── États ────────────────────────────────────────────── */
export function emptyHTML(message) {
  return '<p class="empty">' + esc(message || t('empty')) + '</p>';
}

export function skeletonHTML(count = 8) {
  return (
    '<div class="grid-auto">' +
    Array.from({ length: count }, () => '<div class="skeleton skeleton-card"></div>').join('') +
    '</div>'
  );
}

export function starsHTML(rating) {
  const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return '<span class="rating" aria-hidden="true">' + '★'.repeat(n) + '☆'.repeat(5 - n) + '</span>';
}

