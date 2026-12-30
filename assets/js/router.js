/* =========================================================
   Radio Chaabi v2 — ROUTEUR
   URLs PROPRES (history.pushState) : /chansons, /artistes/12…
   Les anciens liens « #/chansons » continuent de fonctionner
   (redirigés vers l'URL propre). Une route = une vue, aucune
   page n'est rechargée : le lecteur survit à la navigation.
   ========================================================= */

import { routes } from './views.js?v=121';
import { t } from './i18n.js?v=92';
import { applySeo, SITE_URL } from './seo.js?v=69';

/* Racine de l'application, déduite de l'URL de ce module : robuste que le
   site soit servi à la racine (« / ») ou dans un sous-dossier (« /v2/ »). */
export const APP_BASE = new URL('../../', import.meta.url).pathname;

let currentTitleKey = 'nav_home';
let currentCustomTitle = '';
let currentPathValue = '/';
let pendingMeta = {};
/* Vrai quand la vue a affiché la page « introuvable » (fiche inexistante). */
let currentViewNotFound = false;
/* Le premier rendu est un chargement de page normal : pas d'annonce ni de
   déplacement du focus. Ensuite, chaque navigation SPA les déclenche. */
let hasRendered = false;
let announceTimer = 0;

/** Annonce le titre de la page au lecteur d'écran (zone live polie). */
function announceRoute() {
  const zone = document.getElementById('route-announcer');
  if (!zone) return;
  clearTimeout(announceTimer);
  zone.textContent = '';
  /* Petit délai : la zone doit avoir changé avant qu'on écrive le titre,
     sinon un titre identique à la page précédente n'est pas relu. */
  announceTimer = setTimeout(() => {
    zone.textContent = document.title;
  }, 60);
}

/** Donne le focus au titre principal de la nouvelle vue (tabindex=-1). */
function focusMainTitle(container) {
  const title = container.querySelector('h1') || container;
  if (!title) return;
  title.setAttribute('tabindex', '-1');
  title.focus({ preventScroll: true });
}

/** Chemin de route courant (ex. « /chansons »). */
export function currentPath() {
  return currentPathValue;
}

/** URL absolue (chemin) d'une route : APP_BASE + chemin. */
export function routeHref(path) {
  const clean = path && path.charAt(0) === '/' ? path : '/' + (path || '');
  if (clean === '/') return APP_BASE;
  return APP_BASE.replace(/\/$/, '') + clean;
}

/**
 * Chemin de route déduit de l'URL courante.
 * PRIORITÉ AU PATHNAME (URL propre) ; le fragment « #/… » n'est utilisé que
 * comme repli pour les anciens liens, quand l'adresse ne porte pas de route.
 */
function readPath() {
  const p = location.pathname;
  const base = APP_BASE.replace(/\/$/, '');
  let fromPath = null;
  if (p === APP_BASE || p === base) fromPath = '/';
  else if (p.indexOf(APP_BASE) === 0) {
    /* « onair.html » servi directement = route /onair : on retire l'extension
       avant de résoudre, sinon on retombe sur l'accueil (route inconnue). */
    const rest = p.slice(APP_BASE.length).replace(/\.html?$/i, '');
    fromPath = rest ? '/' + rest : '/';
  } else {
    /* Hors base (ex. ouvert sur index.html) : dernier segment, sans extension. */
    const rel = p.slice(p.lastIndexOf('/') + 1).replace(/\.html?$/, '');
    fromPath = rel ? '/' + rel : '/';
  }
  if (fromPath !== '/' && matchRoute(fromPath)) return fromPath;

  const h = location.hash;
  if (h && h.charAt(0) === '#' && h.charAt(1) === '/') return h.slice(1);
  /* Fragment hérité des liens du pied de page (« index.html#chansons ») :
     si le premier segment correspond à une route connue, on la retient. */
  if (h && h.length > 2 && h.charAt(1) !== '/') {
    const guess = '/' + h.slice(1).split('/')[0];
    if (matchRoute(guess)) return guess;
  }
  return fromPath;
}

/** Résout une route : correspondance exacte d'abord, puis modèle /segment/:param. */
function matchRoute(path) {
  if (routes[path]) return { route: routes[path], params: {}, key: path };
  const segs = path.split('/').filter(Boolean);
  for (const key of Object.keys(routes)) {
    if (!key.includes('/:')) continue;
    const pattern = key.split('/').filter(Boolean);
    if (pattern.length !== segs.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < pattern.length; i++) {
      if (pattern[i].startsWith(':')) params[pattern[i].slice(1)] = decodeURIComponent(segs[i]);
      else if (pattern[i] !== segs[i]) { ok = false; break; }
    }
    if (ok) return { route: routes[key], params, key };
  }
  return null;
}

function applyTitle() {
  currentCustomTitle ||= '';
  document.title = (currentCustomTitle || t(currentTitleKey)) + ' — Radio Chaabi';
}

function setTitle(key) {
  currentTitleKey = key;
  currentCustomTitle = '';
}

/** Recharge le titre après un changement de langue. */
export function refreshTitle() {
  applyTitle();
  applySeo(currentPathValue, seoPayload());
}

/** Une vue peut imposer son propre titre (titre réel d'une fiche). */
export function setCustomTitle(title) {
  currentCustomTitle = title || '';
  applyTitle();
}

function seoPayload() {
  const match = matchRoute(currentPathValue);
  const isNotFound = !match || currentPathValue === '/404' || currentViewNotFound;
  const descKey = isNotFound ? 'not_found_lead' : match.route.desc;
  const base = {
    title: currentCustomTitle || t(currentTitleKey),
    descKey,
    description: pendingMeta.description,
    image: pendingMeta.image,
    type: pendingMeta.type,
    jsonLd: pendingMeta.jsonLd,
  };
  if (isNotFound) {
    /* Page « introuvable » : jamais indexée, canonical vers l'accueil.
       Pas de canonical /poemes/q/… pour une qacidate inexistante. */
    base.noindex = true;
    base.canonical = SITE_URL;
    return base;
  }
  return Object.assign(base, seoExtras(currentPathValue));
}

/**
 * Cas particuliers SEO liés à l'URL (26/10) — la famille /qacidates* du SPA
 * duplique la section SSR /poemes/ (même table, mêmes slugs : fusion BDD du
 * 10/10). Plutôt que de laisser Google choisir lui-même parmi ~150 doubles,
 * le SPA déclare /poemes/ comme version canonique (canonical croisé) et se
 * retire du jeu : les listings ont un équivalent exact (canonical), les
 * facettes détaillées (slug ≠ nom poemes) et ma-radio passent noindex.
 */
const QAC_LISTS = {
  '/qacidates': '',
  '/qacidates/glossaire': 'glossaire',
  '/qacidates/interpretes': 'interpretes',
  '/qacidates/auteurs': 'auteurs',
  '/qacidates/themes': 'themes',
};
function seoExtras(path) {
  const p = String(path || '/');
  if (p === '/ma-radio' || p === '/recherche') return { noindex: true };
  if (QAC_LISTS[p] !== undefined) return { canonical: SITE_URL + 'poemes/' + QAC_LISTS[p] };
  const detail = /^\/qacidates\/(interpretes|auteurs|themes)\/[^/]+$/.exec(p);
  if (detail) return { noindex: true };
  const qac = /^\/qacidates\/([^/]+)$/.exec(p);
  if (qac) return { canonical: SITE_URL + 'poemes/q/' + encodeURIComponent(qac[1]) };
  return {};
}

/**
 * Met en évidence le lien de navigation de la route active.
 * On remonte l'arborescence : une fiche `/qacidates/auteurs/:slug` garde
 * actif le lien « Qacidates » de la barre principale.
 */
function updateNav(active) {
  const candidates = [];
  let cur = active;
  while (cur && cur !== '/') {
    candidates.push(cur);
    cur = cur.slice(0, cur.lastIndexOf('/'));
  }
  if (active === '/') candidates.push('/');
  document.querySelectorAll('[data-route-path]').forEach((a) => {
    if (candidates.includes(a.dataset.routePath)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

/**
 * Réécrit les liens de route d'un sous-arbre en URLs propres.
 * Un `<a href="#/chansons">` devient `<a href="/…/chansons" data-route-path="/chansons">`,
 * donc indexable ; un clic est intercepté (voir initRouter).
 */
export function upgradeLinks(root = document) {
  root.querySelectorAll('a[href^="#/"], a[data-route-path]').forEach((a) => {
    const fromAttr = a.dataset.routePath;
    const raw = a.getAttribute('href') || '';
    const path = fromAttr || (raw.startsWith('#/') ? raw.slice(1) : null);
    if (!path) return;
    a.dataset.routePath = path;
    a.setAttribute('href', routeHref(path));
  });
}

/** Chemin de route visé par un lien (nettoyé), ou null. */
function pathFromAnchor(a) {
  const raw = a.getAttribute('href') || '';
  if (raw.startsWith('#/')) return raw.slice(1);
  let url;
  try {
    url = new URL(a.href, location.href);
  } catch {
    return null;
  }
  if (url.origin !== location.origin) return null;
  const p = url.pathname;
  const base = APP_BASE.replace(/\/$/, '');
  if (p === APP_BASE || p === base) return '/';
  if (p.indexOf(APP_BASE) === 0 && !/\.[a-z0-9]+$/i.test(p)) {
    return '/' + p.slice(APP_BASE.length);
  }
  return null;
}

/** Navigue vers une route (pushState) et la peint. */
export function navigate(path, replace = false) {
  const clean = path && path.charAt(0) === '/' ? path : '/' + (path || '');
  if (readPath() === clean && !replace) return;
  const url = routeHref(clean) + location.search;
  try {
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
  } catch {
    location.hash = '#' + clean; // repli si l'historique est indisponible
    return;
  }
  renderRoute();
}

export async function renderRoute() {
  const path = readPath();
  /* Route inconnue : le SERVEUR répond déjà 404 (index.php) ; on affiche la
     page « introuvable » sans changer l'adresse, avec noindex et un lien
     vers l'accueil. */
  let match = matchRoute(path);
  if (!match) {
    match = { route: routes['/404'], params: {}, key: '/404' };
  }
  currentPathValue = path;
  const container = document.getElementById('view');
  if (!container) return;

  const paint = async () => {
    container.setAttribute('data-route', path);
    delete container.dataset.notFound;
    currentViewNotFound = false;
    /* Accueil « maquettes » (casbah, blanche) : drapeau global pour masquer
       les barres d'infos du site et coller l'en-tête au héros. */
    const themeNow = document.documentElement.getAttribute('data-theme');
    document.documentElement.classList.toggle(
      'mq-home',
      path === '/' && (themeNow === 'casbah' || themeNow === 'blanche')
    );
    /* Accueil uniquement : barre d'infos et barre des dédicaces (masquées
       ailleurs par barre-infos.css). */
    document.documentElement.classList.toggle('home-route', path === '/');
    pendingMeta = {};
    /* Une route dynamique (`/emissions/:id`) garde active l'entrée de sa
       liste parente (`/emissions`) dans la barre de navigation. */
    updateNav(match.key.includes('/:') ? match.key.slice(0, match.key.indexOf('/:')) : path);
    setTitle(match.route.title);
    try {
      /* Vue chargée à la demande (import() dynamique dans views.js). */
      const render = await match.route.load();
      await render(container, match.params);
      /* Fiche inexistante : la vue a posé la page « introuvable ». On aligne
         le titre, le noindex et le canonical sur la 404 des adresses inconnues. */
      if (container.dataset.notFound === '1') {
        currentViewNotFound = true;
        setTitle('not_found_title');
      }
    } catch {
      container.innerHTML =
        '<section class="section"><div class="page"><p class="empty">' + t('error') + '</p></div></section>';
    }
    upgradeLinks(container);
    applyTitle();
    applySeo(path, seoPayload());
    if (hasRendered) {
      /* « instant » : le CSS pose scroll-behavior: smooth, on veut un saut
         net vers le haut avant de donner le focus au titre. */
      window.scrollTo({ top: 0, behavior: 'instant' });
      focusMainTitle(container);
      announceRoute();
    }
    hasRendered = true;
    window.dispatchEvent(new CustomEvent('rc:route', { detail: { path } }));
  };

  /* Transition de vue native quand le navigateur la propose : un fondu court
     entre l'ancienne et la nouvelle page. Le header et le lecteur vivent HORS
     de #view : eux restent fixes, seule la zone de contenu s'anime. Si l'API
     est absente ou que l'utilisateur réduit les animations, on peint direct. */
  const reduceMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.hidden && typeof document.startViewTransition === 'function' && !reduceMotion) {
    try {
      await document.startViewTransition(paint).updateCallbackDone;
    } catch {
      await paint();
    }
  } else {
    await paint();
  }
}

export function initRouter() {
  /* Chaque vue repart en haut de page (et le focus va au titre) : on coupe
     la restauration automatique du défilement par le navigateur, qui
     ramènerait l'ancienne position après un retour/avant. */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* Ancien lien « …/#/chansons » : on réécrit l'adresse en URL propre sans
     recharger, puis on peint. */
  const h = location.hash;
  if (h && h.charAt(0) === '#' && h.charAt(1) === '/') {
    try {
      history.replaceState(null, '', routeHref(h.slice(1)) + location.search);
    } catch {
      /* ignore : on peindra depuis le hash */
    }
  }

  window.addEventListener('popstate', () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderRoute();
  });

  /* Compatibilité : un lien qui pose encore « #/… » déclenche hashchange. */
  window.addEventListener('hashchange', () => {
    const hh = location.hash;
    if (hh && hh.charAt(0) === '#' && hh.charAt(1) === '/') {
      try {
        history.replaceState(null, '', routeHref(hh.slice(1)) + location.search);
      } catch {
        /* ignore */
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderRoute();
  });

  /* Les vues diffusent titre et métadonnées sans connaître le routeur. */
  window.addEventListener('rc:title', (e) => appendCustomTitle(e.detail && e.detail.title));
  window.addEventListener('rc:meta', (e) => {
    pendingMeta = Object.assign({}, pendingMeta, e.detail || {});
  });

  /* Interception des clics sur les liens de route : navigateur = pushState.
     Les clics modifiés (Ctrl/Cmd/Shift, clic du milieu) gardent le
     comportement natif : l'URL propre est ouverte dans un nouvel onglet. */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const path = pathFromAnchor(a);
    if (path == null || !matchRoute(path)) return;
    e.preventDefault();
    navigate(path);
  });

  /* Nettoie un fragment inutile (« #/ » seul) quand l'URL porte déjà une
     vraie route : l'adresse affichée reste propre. Un fragment nu connu
     (« index.html#chansons ») est réécrit en URL propre équivalente. */
  const stray = location.hash;
  if (stray && stray.length > 2 && stray.charAt(0) === '#' && stray.charAt(1) !== '/') {
    const guess = '/' + stray.slice(1).split('/')[0];
    if (matchRoute(guess)) {
      try {
        history.replaceState(null, '', routeHref(guess));
      } catch {
        /* ignore : renderRoute peindra depuis readPath() */
      }
    }
  } else if ((stray === '#' || stray === '#/') && readPath() !== '/') {
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {
      /* ignore */
    }
  }

  upgradeLinks(document);
  renderRoute();
}

/* Le titre d'une fiche peut arriver via rc:title à tout moment du rendu. */
function appendCustomTitle(title) {
  if (title) {
    currentCustomTitle = title;
    applyTitle();
  }
}

