/* =========================================================
   Radio Chaabi v2 — RECHERCHE
   Moteur partagé : la fenêtre de recherche (#dlg-search) et la page
   /recherche utilisent le même runSearch().
   ========================================================= */

import { field, esc } from './config.js?v=64';
import { t } from './i18n.js?v=90';
import { api, asList } from './api.js?v=54';
import { rowHTML, toTracks, registerList as registerToken, skeletonHTML, icon } from './cards.js?v=75';
import { mount, pageHeroHTML } from './views-core.js?v=112';

/**
 * Recherche GLOBALE : le catalogue média (artistes, chansons, émissions,
 * interviews, invités) ET les qacidates, qui vivent dans l'autre base. Comme
 * rien ne prévenait l'utilisateur, la fenêtre semblait « ne pas marcher » :
 * on affiche maintenant le nombre de résultats, et la frappe suffit à lancer
 * la recherche (plus besoin de deviner qu'il faut valider).
 *
 * `box` / `hint` : cibles de rendu. Par défaut celles de la fenêtre de
 * recherche. `hint = null` laisse le texte d'aide visible en permanence
 * (utilisé par la page /recherche).
 */
export async function runSearch(q, box, hint) {
  if (box === undefined) box = document.getElementById('search-results');
  if (!box) return;
  if (hint === undefined) hint = document.getElementById('search-hint');
  const query = String(q || '').trim();
  if (!query) {
    box.innerHTML = '';
    if (hint) hint.hidden = false;
    return;
  }
  if (hint) hint.hidden = true;
  box.innerHTML = skeletonHTML(4);
  try {
    const [json, qacJson] = await Promise.all([
      api.recherche(query),
      api.qacidates(1, 6, query).catch(() => ({ data: [] })),
    ]);
    const groups = [
      ['chansons', 'chanson', 'nav_chansons'],
      ['artistes', 'artiste', 'nav_artistes'],
      ['emissions', 'emission', 'nav_emissions'],
      ['interviews', 'interview', 'nav_interviews'],
    ];
    let html = '';
    let total = 0;
    groups.forEach(([key, kind, label]) => {
      const list = json[key] || [];
      if (!list.length) return;
      total += list.length;
      const token = registerToken(toTracks(list, kind));
      html +=
        '<p class="panel__label mt-3">' + t(label) + '</p><div class="rows rows-grid">' +
        list.map((it) => rowHTML(it, kind, token)).join('') +
        '</div>';
    });

    /* Les poèmes (base qacidates) : leur titre est le premier mot qu'on
       cherche quand on connaît un poème. */
    const poems = asList(qacJson).filter((x) => x && x.slug);
    if (poems.length) {
      total += poems.length;
      html +=
        '<p class="panel__label mt-3">' + t('nav_qacidates') + '</p><div class="rows rows-grid">' +
        poems.map((x) => rowHTML(x, 'qacidate')).join('') +
        '</div>';
    }

    /* Invités externes (sans fiche artiste) : leur page les décrit. */
    const guests = json.invites || [];
    if (guests.length) {
      total += guests.length;
      html +=
        '<p class="panel__label mt-3">' + t('guests') + '</p><div class="rows rows-grid">' +
        guests
          .map((g) => {
            const nom = field(g, 'nom');
            return (
              '<a class="row-item" href="#/invites/' +
              encodeURIComponent(nom) +
              '"><span class="row-item__main"><span class="row-item__title truncate">' +
              esc(nom) +
              '</span><span class="row-item__sub truncate">' +
              (Number(g.nb_emissions) || 0) +
              ' ' +
              t('sec_emissions') +
              '</span></span></a>'
            );
          })
          .join('') +
        '</div>';
    }
    /* Un nombre nu ramène beaucoup de bruit (9, 19, 29, 90…). On rappelle
       alors la convention `#numéro` : c'est ce qu'il faut pour cibler UNE
       émission par son numéro exact. */
    const numberTip = /^\d+$/.test(query)
      ? '<p class="muted mt-3">' + icon('radio', 'ic--sm') + ' ' + t('search_number_tip') + '</p>'
      : '';
    box.innerHTML = total
      ? '<p class="muted mt-3">' + total + ' ' + t('results') + '</p>' + numberTip + html
      : '<p class="empty">' + t('search_none') + '</p>';
  } catch {
    box.innerHTML = '<p class="empty">' + t('error') + '</p>';
  }
}

/**
 * Page /recherche : héros, champ de recherche et texte d'aide.
 * La recherche se lance à la frappe (comme dans la fenêtre) ou sur Entrée.
 */
export async function renderRecherche(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'search', img: 'news_hero/recherche.webp' }) +
      '<form class="row" id="page-search-form" role="search">' +
      '<input class="input flex-1" id="page-search-input" type="search" name="q" data-i18n-ph="search_ph">' +
      '<button type="submit" class="btn btn--primary">' +
      icon('search', 'ic--sm') +
      '<span data-i18n="search"></span></button>' +
      '</form>' +
      '<p class="muted" id="page-search-hint" data-i18n="search_hint"></p>' +
      '<div id="page-search-results" aria-live="polite"></div>' +
      '</div></section>'
  );

  const form = container.querySelector('#page-search-form');
  const input = container.querySelector('#page-search-input');
  const hint = container.querySelector('#page-search-hint');
  const box = container.querySelector('#page-search-results');

  /* Lien partageable : /recherche?q=… relance la recherche au chargement. */
  const initial = (new URLSearchParams(location.search).get('q') || '').trim();
  if (initial) {
    input.value = initial;
    runSearch(initial, box, null);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch(input.value, box, null);
  });

  let timer = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const value = input.value.trim();
    if (value.length < 2) {
      runSearch('', box, null);
      return;
    }
    timer = setTimeout(() => runSearch(value, box, null), 300);
  });
}
