/* =========================================================
   Radio Chaabi v2 — Client API
   Une seule porte d'entrée vers l'API existante (aucune
   modification du back-end requise).
   ========================================================= */

import { CONFIG, getLang } from './config.js?v=64';

/** Cache mémoire de session : évite de rappeler l'API lors des navigations. */
const cache = new Map();

function buildUrl(action, params, base = CONFIG.api) {
  const url = new URL(base, document.baseURI);
  url.searchParams.set('action', action);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });
  return url;
}

/**
 * Appel GET sur l'API.
 * @param {string} action  nom de l'action (get_chansons, get_emissions…)
 * @param {object} params  paramètres de requête
 * @param {object} opts    { signal, fresh }  fresh = true pour ignorer le cache
 */
export async function apiGet(action, params = {}, opts = {}) {
  const url = buildUrl(action, params, opts.base);
  const key = url.href;

  if (!opts.fresh && cache.has(key)) return cache.get(key);

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
    signal: opts.signal,
  });

  if (!response.ok) {
    throw new Error('API ' + action + ' → HTTP ' + response.status);
  }

  let json;
  try {
    json = await response.json();
  } catch {
    throw new Error('API ' + action + ' → réponse illisible');
  }

  if (json && json.error) {
    throw new Error('API ' + action + ' → ' + json.error);
  }

  cache.set(key, json);
  return json;
}

/**
 * Appel POST JSON sur l'API (écritures : likes, écoute, vue).
 * Le corps est envoyé en JSON, comme l'attend le back-end (php://input).
 */
export async function apiPost(action, body = {}, opts = {}) {
  const url = buildUrl(action, opts.query, opts.base);
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
    signal: opts.signal,
  });

  if (!response.ok) throw new Error('API ' + action + ' → HTTP ' + response.status);

  let json;
  try {
    json = await response.json();
  } catch {
    throw new Error('API ' + action + ' → réponse illisible');
  }
  return json;
}

/** Extrait toujours un tableau, quelle que soit l'enveloppe renvoyée. */
export function asList(json) {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  if (Array.isArray(json.data)) return json.data;
  return [];
}

/** Lit la pagination, quelle que soit l'enveloppe (plat ou {pagination:{…}}). */
export function pagination(json) {
  const p = (json && json.pagination) || {};
  const limit = Number(json && json.limit) || 0;
  const page = Number(json && json.page) || Number(p.current_page) || 1;
  let pages = Number(json && json.pages) || Number(p.total_pages) || 0;
  const total = Number(json && json.total) || Number(p.total_items) || 0;
  /* Certaines actions (qacidates) ne renvoient pas `pages` : on le déduit. */
  if (!pages && total && limit) pages = Math.ceil(total / limit);
  return { page, pages: pages || 1, total };
}

/* ── Actions utilisées par la v2 (documentées dans l'audit, §8) ── */
export const api = {
  /* Agrégat de l'accueil : tous les blocs en UNE requête (action=home). */
  home: () => apiGet('home'),
  stats: () => apiGet('get_stats'),
  topEcoutes: (limit = 8) => apiGet('get_top_ecoutes', { limit }),
  chansons: (page = 1, limit = 12, q = '', sort = 'recent', artiste = '') =>
    apiGet('get_chansons', { page, limit, q, sort, artiste }),
  chansonsArtistes: () => apiGet('get_chansons_artistes'),
  artistes: (page = 1, limit = 12, q = '') => apiGet('get_artistes', { page, limit, q }),
  artisteComplet: (id) => apiGet('get_artiste_complet', { id }),
  /* Fiche d'un invité : bio bilingue, émissions et chansons liées, même
     quand l'invité n'a pas de fiche artiste (invité externe). */
  guestComplet: (nom) => apiGet('get_guest_complet', { invite_externe_nom: nom }),
  emissionComplet: (id) => apiGet('get_emission_complet', { id }),
  emissions: (page = 1, limit = 12, q = '', numeros = '', sort = 'recent', invite = '') =>
    apiGet('get_emissions', { page, limit, q, numeros, sort, invite }),
  emissionInvites: () => apiGet('get_emission_invites'),
  interviews: (page = 1, limit = 12, q = '') => apiGet('get_interviews', { page, limit, q }),
  bouqallaDuJour: () => apiGet('get_bouqalla_jour'),
  bouqallaList: (q = '', page = 1, limit = 12) => apiGet('get_bouqalla', { q, page, limit }),
  dernieresDedicaces: () => apiGet('get_last_dedicaces'),
  dedicaces: (page = 1, limit = 12) => apiGet('get_dedicaces', { page, limit }),
  commentaires: (page = 1, limit = 6) => apiGet('get_commentaires', { page, limit }),
  chansonFeatured: () => apiGet('get_chanson_featured'),
  liveBar: (minutes = 5) => apiGet('get_live_bar', { minutes }, { fresh: true }),
  recentPlays: (limit = 8) => apiGet('get_recent_plays', { limit }, { fresh: true }),

  /* ── Compteur de visites (api/visitors.php) ──
     `visitorStats` renvoie { ok:false, admin:false } pour un visiteur :
     c'est l'affichage qui décide, la vérification reste côté serveur. */
  visitorStats: () => apiGet('stats', {}, { base: CONFIG.visitorsApi, fresh: true }),
  visitorHit: () => apiGet('hit', {}, { base: CONFIG.visitorsApi, fresh: true }),
  recherche: (q) => apiGet('search', { q }),
  media: (type, id) => apiGet('get_media', { type, id }),

  /* Formulaires publics (le champ `website` est un piège anti-spam) */
  addContact: (payload) => apiPost('add_contact', payload),
  addDedicace: (payload) => apiPost('add_dedicace', payload),
  addCommentaire: (payload) => apiPost('add_commentaire', payload),

  /* Fiche émission : avis et notation, module « emissions » */
  addEmissionComment: (payload) => apiPost('add_emission_comment', payload),
  rateEmission: (emission_id, rating) => apiPost('rate_emission', { emission_id, rating }),

  /* ── Qacidates (module dédié : api/qacidates_api.php) ──
     Ce module interroge la base « chaabi_music_qacidats » et expose une
     pagination plate (total / page / limit). */
  qacidates: (page = 1, limit = 24, q = '', sort = 'recent', interprete = '') =>
    apiGet('list', { page, limit, q, sort, interprete }, { base: CONFIG.qacidatesApi }),
  qacidateStats: () => apiGet('stats', {}, { base: CONFIG.qacidatesApi }),
  qacidate: (id) => apiGet('get', { id }, { base: CONFIG.qacidatesApi }),
  qacidateBySlug: (slug) => apiGet('get', { slug }, { base: CONFIG.qacidatesApi }),
  likeQacidate: (id) => apiPost('like', { id }, { base: CONFIG.qacidatesApi }),
  trackQacidateView: (id) => apiPost('track_view', { id }, { base: CONFIG.qacidatesApi }),

  /* ── La « grande moitié » du fonds qacidate : interprètes, auteurs,
     thèmes, glossaire. Agrégée côté serveur depuis la table qacidates. */
  qacidateFacets: () => apiGet('facets', {}, { base: CONFIG.qacidatesApi }),
  /* Le glossaire est bilingue (migration glossaire_en.sql) : la langue du
     site est transmise à l'API, qui sert EN quand disponible et retombe
     sur le FR pour tout terme non traduit. */
  qacidateGlossaire: () => apiGet('glossaire', { lang: getLang() }, { base: CONFIG.qacidatesApi }),
  qacidateHasard: () => apiGet('hasard', {}, { base: CONFIG.qacidatesApi }),
  qacidateInterprete: (slug) => apiGet('interprete', { slug }, { base: CONFIG.qacidatesApi }),
  qacidateAuteur: (slug) => apiGet('auteur', { slug }, { base: CONFIG.qacidatesApi }),
  qacidateTheme: (slug) => apiGet('theme', { slug }, { base: CONFIG.qacidatesApi }),

  /* Écritures (best-effort : ne bloquent jamais l'interface) */
  pageListeners: (media) => apiPost('page_listeners', media),
  likeItem: (type, id) => apiPost('like_item', { type, id }),
  trackView: (type, id) => apiPost('track_view', { type, id }),
  trackPlay: (payload) => apiPost('track_play', payload),
  trackListen: (payload) => apiPost('track_listen', payload),
};

/** Envoi « au mieux » : une écriture de statistique ne doit jamais casser l'UI. */
export function fireAndForget(promise) {
  Promise.resolve(promise).catch(() => {});
}

