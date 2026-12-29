/* VUES — fiches artistes et invités. Chargé à la demande par router.js. */

import { CONFIG, field, esc, humanDate, mediaUrl, store, getLang, slugify } from './config.js?v=64';
import { thumbPath } from './thumbs.js?v=3';
import { t, applyI18n } from './i18n.js?v=91';
import { api, asList, pagination, fireAndForget } from './api.js?v=54';
import {
  gridHTML,
  emptyHTML,
  skeletonHTML,
  starsHTML,
  icon,
  toTrack,
  toTracks,
  rowHTML,
  cardHTML,
  countersHTML,
  guestHref,
  registerList,
} from './cards.js?v=76';
import { favoritesList, historyList } from './player.js?v=68';
import { toast } from './ui.js?v=64';
import { bioHTML, bylineHTML, commentHTML, emitMeta, fill, head, isArabic, isRepertoire, lines, loadGrid, mount, pageHeroHTML, pickBio, pickLang, qacNavHTML, renderBrowse, sectionBlock, statChip } from './views-core.js?v=115';

function personHero(p, opts) {
  const name = field(p, 'nom') || opts.fallback || '';
  const nameAr = p.nom_ar || '';
  const img = p.image || p.thumbnail || '';
  const imgThumb = thumbPath(img, 320);
  /* Sur-titre de la fiche : « Fiche artiste », « Invité », etc. */
  const kicker = [t(opts.kickerKey), p.invite_type].filter(Boolean).join(' · ');
  const counts =
    opts.kind === 'artiste' && p.id ? countersHTML(p, 'artiste') : '';
  return (
    '<a class="poem__back" href="' +
    opts.backHref +
    '">← ' +
    esc(t(opts.backKey)) +
    '</a>' +
    '<header class="facet-hero">' +
    (img
      ? '<img class="facet-hero__img" src="' +
        esc(imgThumb || mediaUrl(img)) +
        (imgThumb ? '" data-fallback="' + esc(mediaUrl(img)) : '') +
        '" alt="" decoding="async" width="128" height="128">'
      : '<span class="facet-hero__emoji" aria-hidden="true">🎙️</span>') +
    '<div class="facet-hero__body">' +
    '<p class="facet-hero__kicker">' +
    esc(kicker) +
    '</p>' +
    '<h1 class="facet-hero__title">' +
    esc(name) +
    '</h1>' +
    (nameAr && nameAr !== name ? '<p class="facet-hero__ar" dir="rtl" lang="ar">' + esc(nameAr) + '</p>' : '') +
    (counts ? '<div class="row mt-3">' + counts + '</div>' : '') +
    (opts.extra || '') +
    '</div></header>'
  );
}

/**
 * Choisit, dans la LANGUE ACTIVE, la variante d'un champ décliné
 * (`base_fr` / `base_ar` / `base_en`, avec `base` comme repli).
 * Sert aux sous-titres, refrains, libellés et noms des qacidates.
 */
function personNotice(p, emptyKey) {
  const picked = pickBio(p);
  if (!picked) return '<p class="muted">' + esc(t(emptyKey)) + '</p>';
  return (
    '<div class="biography">' +
    '<div class="biography__col"><span class="leaf__tag">' +
    esc(t(picked.label)) +
    '</span>' +
    bioHTML(picked.bio, picked.rtl ? 'rtl' : 'ltr', picked.rtl ? 'ar' : '') +
    '</div></div>'
  );
}

/** Fiche artiste : /#/artistes/:id — chansons, émissions, interviews. */
export async function renderArtiste(container, params) {
  mount(container, '<section class="section"><div class="page stack">' + skeletonHTML(1) + '</div></section>');
  try {
    const a = await api.artisteComplet(params.id);
    if (!a || a.error || !a.id) {
      mount(
        container,
        '<section class="section"><div class="page stack">' +
          '<a class="poem__back" href="#/artistes">← ' +
          esc(t('nav_artistes')) +
          '</a>' +
          emptyHTML(t('artiste_none')) +
          '</div></section>'
      );
      return;
    }
    /* Les chansons d'une fiche artiste n'ont pas toujours d'image : le
       portrait de l'artiste fait alors un visuel acceptable. */
    const songs = (a.chansons || []).map((s) => ({
      ...s,
      image: s.image || a.image,
      artiste_nom: a.nom,
      artiste_nom_ar: a.nom_ar,
    }));
    const interviews = (a.interviews || []).map((v) => ({ ...v, artiste_nom: v.artiste_nom || a.nom }));
    const emissions = a.emissions || [];

    let html = '<section class="section"><div class="page stack">';
    html += personHero(a, {
      kind: 'artiste',
      backHref: '#/artistes',
      backKey: 'nav_artistes',
      kickerKey: 'artist_sheet',
    });
    /* Puces de consistance : ce que le fonds contient pour cet artiste, en
       un coup d'œil avant même la biographie. */
    html +=
      '<div class="row">' +
      (songs.length ? '<span class="badge">🎵 ' + songs.length + ' <span data-i18n="sec_chansons"></span></span>' : '') +
      (emissions.length ? '<span class="badge">📻 ' + emissions.length + ' <span data-i18n="sec_emissions"></span></span>' : '') +
      (interviews.length ? '<span class="badge">🎙️ ' + interviews.length + ' <span data-i18n="sec_interviews"></span></span>' : '') +
      '</div>';
    html += '<div class="section__head"><h2 class="section__title" data-i18n="biography"></h2></div>';
    html += personNotice(a, 'notice_missing_artist');

    /* Les passages (émissions, interviews) sont mis EN AVANT, avant le
       répertoire : c'est ce qu'on vient chercher sur une fiche d'artiste. */
    if (emissions.length) {
      const token = registerList(toTracks(emissions, 'emission'));
      html +=
        head('sec_emissions') +
        '<div class="rows rows--feature rows--2">' +
        emissions.map((e) => rowHTML(e, 'emission', token)).join('') +
        '</div>';
    }
    if (interviews.length) {
      const token = registerList(toTracks(interviews, 'interview'));
      html +=
        head('sec_interviews') +
        '<div class="rows rows--feature rows--2">' +
        interviews.map((v) => rowHTML(v, 'interview', token)).join('') +
        '</div>';
    }

    /* Le répertoire d'un artiste peut compter des dizaines de titres : des
       lignes compactes (et non des cartes média) gardent la fiche lisible. */
    html += head('sec_chansons');
    if (songs.length) {
      const songToken = registerList(toTracks(songs, 'chanson'));
      html += '<div class="rows rows--3">' + songs.map((s) => rowHTML(s, 'chanson', songToken)).join('') + '</div>';
    } else {
      html += emptyHTML(t('empty'));
    }
    html += '</div></section>';
    mount(container, html);
    if (field(a, 'nom')) {
      window.dispatchEvent(new CustomEvent('rc:title', { detail: { title: field(a, 'nom') } }));
    }
    emitMeta(field(a, 'bio') || field(a, 'nom'), a.image, 'profile');
  } catch {
    mount(container, '<section class="section"><div class="page">' + emptyHTML(t('error')) + '</div></section>');
  }
}

/** Fiche invité : /#/invites/:nom — notice, passages, chansons liées. */
export async function renderInvite(container, params) {
  const nom = String(params.nom || '').trim();
  mount(container, '<section class="section"><div class="page stack">' + skeletonHTML(1) + '</div></section>');
  /* Un invité absent du référentiel fait répondre « Invité non trouvé » :
     ce n'est pas une panne, c'est un cas normal. */
  let g = null;
  try {
    g = await api.guestComplet(nom);
  } catch {
    g = null;
  }  if (!g || g.error || !g.nom) {
    /* Un invité inconnu du référentiel reste cherchable : on ne laisse pas
       l'utilisateur sur une impasse, on lui donne le geste suivant. */
    mount(
      container,
      '<section class="section"><div class="page stack">' +
        '<a class="poem__back" href="#/emissions">← ' +
        esc(t('nav_emissions')) +
        '</a>' +
        '<header class="facet-hero"><span class="facet-hero__emoji" aria-hidden="true">🎙️</span>' +
        '<div class="facet-hero__body"><p class="facet-hero__kicker">' +
        esc(t('guest')) +
        '</p><h1 class="facet-hero__title">' +
        esc(nom) +
        '</h1><p class="muted">' +
        esc(t('guest_none')) +
        '</p><div class="row mt-3"><button type="button" class="btn btn--ghost btn--sm" data-action="search-for" data-name="' +
        esc(nom) +
        '">' +
        icon('search', 'ic--sm') +
        '<span data-i18n="search_catalog"></span></button></div>' +
        '</div></header></div></section>'
    );
    return;
  }

  const emissions = g.emissions || [];
  const interviews = g.interviews || [];
  const songs = (g.chansons || []).map((s) => ({
    ...s,
    image: s.image || g.image,
    artiste_nom: g.nom,
    artiste_nom_ar: g.nom_ar,
  }));

  let html = '<section class="section"><div class="page stack">';
  html += personHero(
    { nom: g.nom, nom_ar: g.nom_ar, image: g.image, invite_type: g.invite_type },
    {
      kind: 'invite',
      fallback: nom,
      backHref: '#/emissions',
      backKey: 'nav_emissions',
      kickerKey: 'guest',
      extra: g.artiste_id
        ? '<div class="row mt-3"><a class="btn btn--ghost btn--sm" href="#/artistes/' +
          esc(g.artiste_id) +
          '">' +
          icon('users', 'ic--sm') +
          '<span data-i18n="open_artist_sheet"></span></a></div>'
        : '',
    }
  );
  /* Puces de consistance : ce que le fonds contient pour cet invité. */
  html +=
    '<div class="row">' +
    (emissions.length ? '<span class="badge">📻 ' + emissions.length + ' <span data-i18n="sec_emissions"></span></span>' : '') +
    (interviews.length ? '<span class="badge">🎙️ ' + interviews.length + ' <span data-i18n="sec_interviews"></span></span>' : '') +
    (songs.length ? '<span class="badge">🎵 ' + songs.length + ' <span data-i18n="sec_chansons"></span></span>' : '') +
    '</div>';
  html += '<div class="section__head"><h2 class="section__title" data-i18n="biography"></h2></div>';
  html += personNotice(g, 'guest_notice');

  /* Parcours : émissions et interviews fusionnés en une frise chronologique.
     Chaque nœud réutilise rowHTML — l'émission mène à sa page, l'interview
     reste jouable (pas d'artiste rattaché) : aucun recul de fonctionnalité. */
  const passages = []
    .concat(emissions.map((e) => ({ __kind: 'emission', __date: e.date_emission, item: e })))
    .concat(interviews.map((v) => ({ __kind: 'interview', __date: v.date_interview, item: v })))
    .sort((a, b) => String(b.__date || '').localeCompare(String(a.__date || '')));
  if (passages.length) {
    const emToken = emissions.length ? registerList(toTracks(emissions, 'emission')) : '';
    const ivToken = interviews.length ? registerList(toTracks(interviews, 'interview')) : '';
    let lastYear = null;
    let tl = '';
    for (const p of passages) {
      const d = p.__date ? new Date(String(p.__date).replace(' ', 'T')) : null;
      const year = d && !isNaN(d.getTime()) ? String(d.getFullYear()) : '';
      if (year && year !== lastYear) {
        tl += '<p class="timeline__year">' + esc(year) + '</p>';
        lastYear = year;
      }
      const token = p.__kind === 'emission' ? emToken : ivToken;
      tl +=
        '<div class="timeline__item">' +
        '<span class="timeline__dot" data-type="' + p.__kind + '" aria-hidden="true">' +
        (p.__kind === 'emission' ? '📻' : '🎙️') +
        '</span>' +
        '<div class="timeline__body">' + rowHTML(p.item, p.__kind, token) + '</div>' +
        '</div>';
    }
    html += head('guest_timeline') + '<div class="timeline">' + tl + '</div>';
  }
  /* Certains invités ont plus de 40 chansons : des lignes compactes plutôt
     que des cartes média, sinon la fiche devient interminable. Trois titres
     par ligne occupent la largeur au lieu de laisser un vide à droite. */
  if (songs.length) {
    const songToken = registerList(toTracks(songs, 'chanson'));
    html += head('guest_songs') + '<div class="rows rows--3">' + songs.map((s) => rowHTML(s, 'chanson', songToken)).join('') + '</div>';
  }
  html += '</div></section>';
  mount(container, html);
  window.dispatchEvent(new CustomEvent('rc:title', { detail: { title: g.nom } }));
}

/* ═══════════════════════ TABLE DE ROUTES ═══════════════════ */

