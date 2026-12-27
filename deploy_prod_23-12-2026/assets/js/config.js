/* =========================================================
   Radio Chaabi v2 — Configuration et utilitaires partagés
   ========================================================= */

export const CONFIG = {
  /* v2 est AUTONOME : le back-end PHP a été copié dans v2/ (api/ + config/
     + data/ + img_qacidates/). Aucun chemin ne remonte plus hors du dossier.
     Le jour où v2 devient la racine, ces deux lignes restent inchangées. */
  api: 'api/radiochaabi.php',

  /* Qacidates : API dédiée, même base trilingue que la radio. */
  qacidatesApi: 'api/qacidates_api.php',

  /* Compteur de visites : endpoint séparé (visitors.php). `action=hit` compte
     une visite, `action=stats` ne renvoie les totaux qu'à un admin connecté
     (session serveur) — jamais de chiffres pour un simple visiteur. */
  visitorsApi: 'api/visitors.php',

  /* Seul le dossier MEDIA reste partagé (hors site, servi en absolu) :
     /music/ fait des dizaines de Go, on ne le duplique pas. Lecture seule,
     donc aucun risque de conflit avec la v1. */
  /* Relatif au dossier du site : /music/ est DANS le dossier du site
     (même dossier que index.php), jamais à la racine du serveur.
     Les URLs relatives se résolvent sur <base href> (voir index.html). */
  mediaBase: 'media/',

  /* Placeholder : SVG inline (0 octet réseau) plutôt qu'une image de 468 Ko. */
  placeholder:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23161a24'/%3E%3Cpath d='M27 44V22l16-3v20' fill='none' stroke='%23f5b942' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='24' cy='44' r='4' fill='%23f5b942'/%3E%3Ccircle cx='40' cy='39' r='4' fill='%23f5b942'/%3E%3C/svg%3E",

  storage: {
    theme: 'rc2.theme',
    lang: 'rc2.lang',
    session: 'rc2.session',
    favorites: 'rc2.favorites',
    history: 'rc2.history',
    poemFs: 'rc2.poemFs',
    /* État complet du lecteur (file, piste, position, volume, modes) :
       sans clé dédiée, la reprise après rafraîchissement était impossible. */
    player: 'rc2.player',
  },

  /* Image du flux direct (jingle d'accueil « Radio Chaabi · Bienvenue ») :
     vignette de la fiche « À l'antenne » et pochettes du lecteur. */
  liveImage: 'music/images/Radio Chaabi Dialna.jpg',

  /* Jingle d'accueil : affiché dans la barre « En ce moment » quand aucun
     média n'est en cours, et joué au clic. */
  jingle: 'music/chaabi_dialna_jingle.mp3',
  jingleTitle: 'Radio Chaabi · Bienvenue',

  /* Durée de rafraîchissement de la barre « en ce moment » (ms). */
  liveInterval: 30000,
};

/* ── Langue courante ─────────────────────────────────── */
let currentLang = 'fr';

export function getLang() {
  return currentLang;
}

export function setLangCode(code) {
  currentLang = code === 'ar' ? 'ar' : code === 'en' ? 'en' : 'fr';
}

/**
 * Choisit le bon champ selon la langue active.
 * L'API renvoie des libellés bilingues : `titre` / `titre_ar`, `nom` / `nom_ar`…
 * Un seul endroit gère la bascule (avant : `isAr` était dupliqué dans 6 fichiers).
 * PAS de repli croisé FR/AR → EN : une émission dont seul `description_en`
 * est rempli (cas réel, épisode 109) s'affichait en anglais quelle que soit
 * la langue. Mieux vaut une chaîne vide (le bloc se masque) qu'une fuite.
 */
export function field(obj, name) {
  if (!obj) return '';
  const base = obj[name];
  const ar = obj[name + '_ar'];
  const fr = obj[name + '_fr'];
  const en = obj[name + '_en'];
  if (currentLang === 'ar') return ar || base || fr || '';
  if (currentLang === 'en') return en || fr || base || '';
  return fr || base || '';
}

/**
 * Recompose une URL média.
 * L'API renvoie des chemins RELATIFS ('img_chaabi/x.jpg', 'audio_chaabi/x.mp3').
 * Une seule fonction, un seul préfixe : c'est ce qui manquait avant.
 */
export function mediaUrl(path) {
  if (!path) return CONFIG.placeholder;
  const p = String(path).trim();
  if (!p) return CONFIG.placeholder;
  if (/^https?:\/\//i.test(p) || p.startsWith('data:')) return p;
  /* Chemins relatifs à la racine du site, sans « / » de tête :
     images → « media/img_artistes/… », manuscrits → « img_qacidates/… »,
     audios → « music/audio_chaabi/… ». */
  const rel = p.replace(/^\/+/, '');
  if (/^(music|media|img_qacidates)\//.test(rel)) return rel;
  return (/\\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(rel) ? 'music/' : CONFIG.mediaBase) + rel;
}

/** Échappement unique de tout contenu venant de la base ou de l'utilisateur. */
export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Durée d'un média, telle que stockée en base.
 * Formats acceptés : « 17:09 » (moins d'une heure) et « 1:02:49 » ou
 * « 1:02:49 » (au-delà d'une heure). Toute autre valeur → "".
 */
export function duration(str) {
  const s = String(str == null ? '' : str).trim();
  return /^\d{1,3}:\d{2}(:\d{2})?$/.test(s) ? s : '';
}

/**
 * Secondes → « 3:07 » ou « 1:02:49 » dès que la durée dépasse 60 minutes.
 * Utilisé pour le temps écoulé du lecteur et la durée totale des pistes.
 */
export function clock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

/** Date ISO → "27 août 2026" */
export function humanDate(iso) {
  if (!iso) return '';
  const d = new Date(String(iso).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleDateString(currentLang === 'ar' ? 'ar-DZ' : currentLang === 'en' ? 'en-GB' : 'fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/**
 * Slug d'URL d'un nom propre, identique à celui calculé par le back-end
 * (`slugify()` dans api/qacidates_api.php) : c'est ce qui permet de relier
 * un interprète ou un auteur affiché sur une fiche au même facet côté serveur.
 */
export function slugify(value) {
  return String(value == null ? '' : value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Lecture/écriture localStorage tolérante aux navigateurs restrictifs. */
export const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* mode privé : on ignore */
    }
  },
};

/* ── Comptoir d'incréments locaux ──────────────────────
   Un « j'aime » / une vue écrités est comptabilisé côté serveur, mais les
   listes GET peuvent revenir temporairement périmées (cache bord 10-30 s,
   ondes Cloudflare). On mémorise l'incrément 5 min et on le réapplique au
   rendu : le geste du visiteur ne « disparaît » plus au rechargement. */
const CD_KEY = 'rc_count_delta';
const CD_WINDOW = 300000; /* 5 min */

function readDeltas() {
  const d = store.get(CD_KEY, null);
  if (!d || typeof d !== 'object') return {};
  const now = Date.now();
  for (const k of Object.keys(d)) {
    if (!d[k] || now - Number(d[k].at) > CD_WINDOW) delete d[k];
  }
  return d;
}

/** Enregistre un +1 local (rôle 'views' ou 'likes') après succès API. */
export function bumpCount(type, id, role) {
  if (!id) return;
  const d = readDeltas();
  const k = type + ':' + id + ':' + role;
  const e = d[k];
  d[k] = { n: (e ? Number(e.n) || 0 : 0) + 1, at: Date.now() };
  store.set(CD_KEY, d);
}

/** Incrément attendu sur un nombre affiché (0 si hors fenêtre). */
export function countDelta(type, id, role) {
  if (!id) return 0;
  const e = readDeltas()[type + ':' + id + ':' + role];
  return e ? Number(e.n) || 0 : 0;
}
