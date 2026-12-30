/* VUES — noyau de helpers partagés (extrait de views.js). */

import { CONFIG, field, esc, humanDate, mediaUrl, store, getLang, slugify } from './config.js?v=64';
import { t, applyI18n } from './i18n.js?v=92';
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

/* ── Petits helpers de composition ───────────────────── */
export function mount(container, html) {
  container.innerHTML = html;
  applyI18n(container);
}

/** Erreur d'API qui veut dire « fiche inexistante » (et non une panne). */
export function isNotFoundError(err) {
  const m = String((err && err.message) || err || '');
  return /non trouv|introuvable|not found|HTTP 404/i.test(m);
}

/** Page « introuvable » : même rendu que la 404 des adresses inconnues.
    Pose data-not-found sur le conteneur ; le routeur s'en sert pour le titre,
    le noindex et le canonical vers l'accueil. */
export function renderNotFoundView(container) {
  container.dataset.notFound = '1';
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

/** Pagination classique : "‹ 1 … 4 5 6 … 12 ›". Renvoie '' si une seule page.
    Les boutons portent data-page ; l'appelant écoute le clic sur le conteneur. */
export function pagerHTML(page, pages) {
  page = Number(page) || 1;
  pages = Number(pages) || 1;
  if (pages <= 1) return '';
  const set = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) { set.add(2); set.add(3); set.add(4); }
  if (page >= pages - 2) { set.add(pages - 1); set.add(pages - 2); set.add(pages - 3); }
  const nums = Array.from(set).filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  let html =
    '<nav class="paging" aria-label="' + esc(t('pagination')) + '">' +
    '<button type="button" class="paging__nav paging__nav--prev" data-page="' + (page - 1) + '"' +
    (page <= 1 ? ' disabled' : '') + ' aria-label="' + esc(t('page_prev')) + '">' +
    '<span class="paging__arrow" aria-hidden="true">‹</span>' +
    '<span class="paging__label" aria-hidden="true">' + esc(t('paging_prev')) + '</span></button>' +
    '<span class="paging__nums">';
  let prev = 0;
  for (const p of nums) {
    if (prev && p - prev > 1) html += '<span class="paging__gap" aria-hidden="true">…</span>';
    html +=
      '<button type="button" class="paging__btn' + (p === page ? ' is-current' : '') + '" data-page="' + p + '"' +
      (p === page ? ' aria-current="page"' : '') + '>' + p + '</button>';
    prev = p;
  }
  html +=
    '</span>' +
    '<button type="button" class="paging__nav paging__nav--next" data-page="' + (page + 1) + '"' +
    (page >= pages ? ' disabled' : '') + ' aria-label="' + esc(t('page_next')) + '">' +
    '<span class="paging__label" aria-hidden="true">' + esc(t('paging_next')) + '</span>' +
    '<span class="paging__arrow" aria-hidden="true">›</span></button>';
  return html + '</nav>';
}

/**
 * Diffuse les métadonnées SEO d'une fiche (description, image, type) au
 * routeur, qui les applique au <head> (seo.js). Le titre passe par rc:title.
 */
export function emitMeta(description, image, type) {
  const d = String(description || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
  window.dispatchEvent(
    new CustomEvent('rc:meta', { detail: { description: d || undefined, image: image || undefined, type: type || undefined } })
  );
}

export function fill(id, html) {
  const el = document.getElementById(id);
  if (el) {
    el.innerHTML = html;
    /* Le contenu injecté porte des libellés `data-i18n*` (titres de secours,
       info-bulles des icônes) : il FAUT les appliquer ici, sinon les cartes
       chargées en asynchrone restent sans bulle ni traduction. */
    applyI18n(el);
  }
}

/**
 * Notice biographique : les textes de la base sont des paragraphes séparés par
 * des retours à la ligne. Rendus dans un seul <p>, HTML les recollait bout à
 * bout (« texte collé »). Une ligne = un paragraphe.
 */
export function bioHTML(text, dir, lang) {
  const lines = String(text || '')
    .replace(/\r\n?/g, '\n')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return '';
  const attrs = ' dir="' + dir + '"' + (lang ? ' lang="' + lang + '"' : '');
  return lines.map((l) => '<p class="prose"' + attrs + '>' + esc(l) + '</p>').join('');
}

/** Le texte contient-il de l'arabe ? (pour poser dir="rtl" au bon endroit) */
export function isArabic(value) {
  return /[\u0600-\u06FF]/.test(String(value || ''));
}

/** « Traditionnel », « Répertoire populaire » : des intitulés de fonds, pas des
    personnes — et donc jamais de notice biographique. */
export function isRepertoire(name) {
  return /^(traditionnel|r[ée]pertoire)/i.test(String(name || '').trim());
}

/** Signature « Par <nom> » : un commentaire ou une dédicace porte un auteur. */
export function bylineHTML(name, extra) {
  if (!name && !extra) return '';
  return (
    '<p class="byline">' +
    icon('users', 'ic--sm') +
    '<span class="byline__label">' +
    esc(t('by')) +
    '</span> <strong class="byline__name">' +
    esc(name || '') +
    '</strong>' +
    (extra ? ' ' + extra : '') +
    '</p>'
  );
}

export function head(titleKey, moreHref) {
  return (
    '<div class="section__head"><h2 class="section__title" data-i18n="' +
    titleKey +
    '"></h2>' +
    (moreHref
      ? '<a class="section__more" href="' +
        moreHref +
        '"><span data-i18n="see_all"></span>' +
        icon('arrow-right', 'ic--sm') +
        '</a>'
      : '') +
    '</div>'
  );
}

/**
 * Héros de SECTION : photo (sans titre incrusté) + plaque de texte lisible
 * (titre, arabe éventuel, texte d'aide) en bas à gauche. `img` est un chemin
 * relatif au dossier des médias ; il existe en variantes -640 et -1280, le
 * fichier de base (1600 px) sert pour les grands écrans.
 * Les photos de section sont cadrées « 25:7 » : sujet à droite, place vide
 * à gauche pour la plaque de texte.
 */
function heroVariant(img, size) {
  return mediaUrl(img.replace(/\.webp$/, '-' + size + '.webp'));
}

export function pageHeroHTML({ titleKey, img, ar, leadKey }) {
  const src = heroVariant(img, 1280);
  const srcset = [
    heroVariant(img, 640) + ' 640w',
    src + ' 1280w',
    mediaUrl(img) + ' 1600w',
  ].join(', ');
  return (
    '<header class="page-hero">' +
    '<div class="page-hero__media"><img class="page-hero__img" src="' +
    esc(src) + '" srcset="' + esc(srcset) + '"' +
    ' sizes="(max-width: 1080px) 100vw, 1016px"' +
    ' alt="" width="1600" height="448" fetchpriority="high" decoding="async"></div>' +
    '<div class="page-hero__body">' +
    '<h1 class="page-hero__title" data-i18n="' + titleKey + '"></h1>' +
    (ar ? '<p class="page-hero__ar" dir="rtl" lang="ar">' + esc(ar) + '</p>' : '') +
    (leadKey ? '<p class="page-hero__lead" data-i18n="' + leadKey + '"></p>' : '') +
    '</div></header>'
  );
}

export function statChip(value, labelKey) {
  return (
    '<span class="stat"><span class="stat__value">' +
    value +
    '</span><span class="stat__label" data-i18n="' +
    labelKey +
    '"></span></span>'
  );
}

/** Section avec grille chargée en asynchrone. `count` fixe le nombre de
    squelettes (donc la largeur de l'aperçu) — l'accueil en montre 4, une
    ligne pleine avec le plafond de 4 colonnes (voir `grid--4`). */
export function sectionBlock(id, titleKey, tint, moreHref, count = 4) {
  return (
    '<section class="section' +
    (tint ? ' section--tint' : '') +
    '"><div class="page stack">' +
    head(titleKey, moreHref) +
    '<div id="' +
    id +
    '">' +
    skeletonHTML(count) +
    '</div></div></section>'
  );
}

export async function loadGrid(id, fetcher, kind, cols) {
  try {
    const json = await fetcher();
    fill(id, gridHTML(asList(json), kind, cols));
  } catch {
    fill(id, emptyHTML(t('error')));
  }
}

/* ── Panneaux ─────────────────────────────────────────── */
export function commentHTML(c) {
  const nom = field(c, 'nom') || c.nom || '';
  return (
    '<blockquote class="panel quote">' +
    '<p dir="auto">' +
    esc(field(c, 'message') || c.message) +
    '</p>' +
    '<footer>' +
    bylineHTML(nom, c.rating ? starsHTML(c.rating) : '') +
    (c.created_at ? '<p class="quote__meta">' + esc(humanDate(c.created_at)) + '</p>' : '') +
    '</footer></blockquote>'
  );
}

/** Barre d'outils des listes : tri (récent, populaire, alphabétique) et
    filtre optionnel par artiste / invité / interprète. */
function browseToolsHTML(cfg) {
  const tools = cfg.tools;
  if (!tools) return '';
  const filter = tools.filter;
  return (
    '<div class="list-tools">' +
    '<label class="list-tools__item"><span data-i18n="sort_label"></span>' +
    '<select class="input list-tools__select" data-role="sort">' +
    '<option value="recent" data-i18n="sort_recent"></option>' +
    '<option value="popular" data-i18n="sort_popular"></option>' +
    '<option value="alpha" data-i18n="sort_alpha"></option>' +
    '</select></label>' +
    (filter
      ? '<label class="list-tools__item"><span data-i18n="' +
        filter.labelKey +
        '"></span><select class="input list-tools__select" data-role="filter">' +
        '<option value="" data-i18n="' +
        filter.allKey +
        '"></option></select></label>'
      : '') +
    '</div>'
  );
}

export async function renderBrowse(container, cfg) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: cfg.titleKey, img: cfg.heroImg, leadKey: cfg.leadKey, ar: cfg.ar }) +
      (cfg.extraTop || '') +
      '<form class="row" data-role="search" role="search">' +
      '<input class="input flex-1" type="search" name="q" data-role="q" data-i18n-ph="' +
      esc(cfg.searchPhKey || 'search_ph') +
      '">' +
      '<button type="submit" class="btn btn--primary">' +
      icon('search', 'ic--sm') +
      '<span data-i18n="search"></span></button>' +
      '</form>' +
      browseToolsHTML(cfg) +
      '<div data-role="results">' +
      skeletonHTML(cfg.limit || 12) +
      '</div>' +
      '<div data-role="pager"></div>' +
      '</div></section>'
  );

  const form = container.querySelector('[data-role="search"]');
  const input = container.querySelector('[data-role="q"]');
  const results = container.querySelector('[data-role="results"]');
  const pager = container.querySelector('[data-role="pager"]');
  const sortSel = container.querySelector('[data-role="sort"]');
  const filterSel = container.querySelector('[data-role="filter"]');

  let q = '';
  const state = { sort: 'recent', filter: '' };

  if (cfg.tools && cfg.tools.filter && filterSel) {
    Promise.resolve(cfg.tools.filter.options())
      .then((opts) => {
        filterSel.insertAdjacentHTML(
          'beforeend',
          (opts || []).map((o) => '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>').join('')
        );
      })
      .catch(() => {});
  }
  if (sortSel) {
    sortSel.addEventListener('change', () => {
      state.sort = sortSel.value;
      load(1);
    });
  }
  if (filterSel) {
    filterSel.addEventListener('change', () => {
      state.filter = filterSel.value;
      load(1);
    });
  }

  async function load(p, scroll) {
    results.innerHTML = skeletonHTML(cfg.limit || 12);
    try {
      const json = await cfg.fetcher(p, cfg.limit || 12, q, state);
      const list = asList(json);
      const pg = pagination(json);
      /* Pages « tables » (chansons, artistes, émissions, interviews,
         qacidates) : 4 cartes par ligne. Les vignettes plus larges laissent
         respirer les titres longs bien mieux qu'une grille à 5 colonnes. */
      results.innerHTML = list.length ? gridHTML(list, cfg.kind, 4) : emptyHTML();
      applyI18n(results);
      pager.innerHTML = pagerHTML(pg.page || p, pg.pages);
      if (scroll) results.scrollIntoView({ block: 'start' });
    } catch {
      results.innerHTML = emptyHTML(t('error'));
      pager.innerHTML = '';
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    q = input.value.trim();
    load(1);
  });
  pager.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn || btn.disabled) return;
    load(Number(btn.getAttribute('data-page')) || 1, true);
  });

  await load(1);
}

export function lines(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Blocs d'une langue : `contenu_<lang>_parsed` si présent, sinon le texte brut.
 * Générique pour que le français et l'anglais suivent exactement le même
 * chemin (l'API expose les deux de la même façon).
 */
export function qacNavHTML(active) {
  const links = [
    ['#/qacidates', 'qac_list'],
    ['#/qacidates/interpretes', 'qac_interpretes'],
    ['#/qacidates/auteurs', 'qac_auteurs'],
    ['#/qacidates/themes', 'qac_themes'],
    ['#/qacidates/glossaire', 'qac_glossaire'],
  ];
  return (
    '<nav class="subnav" aria-label="' +
    esc(t('nav_qacidates')) +
    '">' +
    links
      .map(
        ([href, key]) =>
          '<a class="subnav__link' +
          (key === active ? ' is-active' : '') +
          '" href="' +
          href +
          '" data-i18n="' +
          key +
          '"></a>'
      )
      .join('') +
    '</nav>'
  );
}

/** Portraits / vignettes cliquables (interprètes, auteurs, thèmes). */
export function pickLang(obj, base) {
  const lang = getLang();
  const order =
    lang === 'ar'
      ? [base + '_ar', base, base + '_fr', base + '_en']
      : lang === 'en'
      ? [base + '_en', base + '_fr', base, base + '_ar']
      : [base + '_fr', base, base + '_en', base + '_ar'];
  for (const key of order) {
    const v = obj[key];
    if (v && String(v).trim()) return { text: String(v), key };
  }
  return null;
}

/**
 * Choisit la notice la mieux adaptée à la LANGUE ACTIVE, avec sa languette.
 * L'API fournit `bio` (français de base), `bio_fr`, `bio_ar`, `bio_en` : on
 * n'affiche QUE la langue courante. Avant, deux colonnes fr/ar étaient figées
 * en dur — d'où des notices qui « ne changeaient pas en anglais ».
 */
export function pickBio(p) {
  const lang = getLang();
  const order =
    lang === 'ar'
      ? [['bio_ar', 'readmode_ar'], ['bio_fr', 'readmode_fr'], ['bio', 'readmode_fr'], ['bio_en', 'readmode_en']]
      : lang === 'en'
      ? [['bio_en', 'readmode_en'], ['bio_fr', 'readmode_fr'], ['bio', 'readmode_fr'], ['bio_ar', 'readmode_ar']]
      : [['bio_fr', 'readmode_fr'], ['bio', 'readmode_fr'], ['bio_en', 'readmode_en'], ['bio_ar', 'readmode_ar']];
  const BIO_PLACEHOLDER = lang === 'ar' ? 'قيد الاستكمال' : 'À compléter';
  for (const [key, label] of order) {
    const v = p[key];
    if (v && String(v).trim() && String(v).trim() !== BIO_PLACEHOLDER)
      return { bio: String(v), label, rtl: key === 'bio_ar' };
  }
  return null;
}

/** Notice dans la langue active : un seul paragraphe, étiqueté par sa langue. */

