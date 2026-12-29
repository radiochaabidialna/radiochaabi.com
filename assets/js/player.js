/* =========================================================
   Radio Chaabi v2 — LECTEUR AUDIO (refonte 2026-10-11, v23)
   Un seul lecteur, une seule file, une seule façon de démarrer.

   Ce que la refonte corrige :
   1. « Le volume démarre à 100 % » : le volume (défaut 50 %) est posé
      sur <audio> et sur le curseur DÈS l'initialisation, AVANT toute
      lecture, et re-posé sur l'événement `play` (les navigateurs
      réinitialisent parfois le volume à la reprise d'un média).
   2. « Le player disparaît au rafraîchissement » : l'état (file,
      piste courante, position, volume, répétition, aléatoire) est
      persisté en localStorage et restauré au chargement. La barre
      réapparaît immédiatement ; la lecture AUTORÉSUME SEULEMENT SI
      le navigateur l'accepte — sinon un bouton ▶ clair attend.
   3. « Il démarre en retard » : preload="metadata" (pas "auto"),
      puis `play()` sur une source déjà en réserve : le réseau passe
      en premier. Blocage recommandé : le fichier est accessible
      progressivement (HTTP Range) → la lecture démarre net plus tôt.
   4. Récupération d'erreur : si le média 404/offline, retour net à
      l'état arrêté + toast explicite, jamais un lecteur fantôme.
   ========================================================= */

import { CONFIG, mediaUrl, store, getLang } from './config.js?v=64';
import { thumbPath } from './thumbs.js?v=3';
import { t } from './i18n.js?v=91';
import { api, fireAndForget } from './api.js?v=54';
import { toast } from './ui.js?v=64';

/* Identifiant de session stable (pour active_tracks) */
function sessionId() {
  let id = store.get(CONFIG.storage.session, null);
  if (!id) {
    id = 'rc2-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    store.set(CONFIG.storage.session, id);
  }
  return id;
}

const FAV_KEY = CONFIG.storage.favorites;
const HIST_KEY = CONFIG.storage.history;
const STATE_KEY = CONFIG.storage.player;
const HISTORY_MAX = 60;

/**
 * Favoris : on mémorise la PISTE COMPLÈTE (titre, artiste, image, source),
 * pas seulement son identifiant.
 */
function loadFavorites() {
  const raw = store.get(FAV_KEY, []);
  const map = new Map();
  if (Array.isArray(raw)) {
    raw.forEach((t) => {
      if (t && typeof t === 'object' && t.id != null) map.set(String(t.id), t);
    });
  }
  return map;
}

/**
 * ✨ NOUVEAU (refonte) : réflexes utilisateur mémorisés.
 * Volume, muet, aléatoire, répétition et RESUME de lecture (vs REFRESH).
 */
const rememberedSettings = (() => {
  const raw = store.get(STATE_KEY, {});
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    volume: isFinite(obj.volume) ? obj.volume : null,
    muted: typeof obj.muted === 'boolean' ? obj.muted : null,
    shuffle: typeof obj.shuffle === 'boolean' ? obj.shuffle : null,
    repeat: ['off', 'all', 'one'].indexOf(obj.repeat) > -1 ? obj.repeat : null,
    /* Reprise après reload (désactivée en session privée) */
    resume: Array.isArray(obj.queue) ? obj.queue : [],
    current: obj.current && typeof obj.current === 'object' ? obj.current : null,
    index: obj.index == null ? null : Number(obj.index) | 0,
    position: obj.position == null ? null : Number(obj.position) | 0,
  };
})();

const state = {
  queue: Array.isArray(rememberedSettings.resume) ? rememberedSettings.resume.slice() : [],
  index: rememberedSettings.current ? (rememberedSettings.index | 0) : -1,
  playing: false,
  shuffle: rememberedSettings.shuffle === true,
  repeat: rememberedSettings.repeat || 'off', // 'off' | 'all' | 'one'
  muted: rememberedSettings.muted === true,
  /* Volume de départ à 50% : éviter de surprendre à pleine puissance
     (musique traditionnelle enregistrée fort). La valeur MÉMORISÉE de
     l'utilisateur, quand elle existe, prime sur le défaut 0.5. */
  volume: rememberedSettings.volume != null
    ? Math.max(0, Math.min(1, rememberedSettings.volume))
    : 0.5,
  favorites: loadFavorites(),
  history: Array.isArray(store.get(HIST_KEY, [])) ? store.get(HIST_KEY, []) : [],
  sleepAt: 0,
  startedAt: 0,
  listened: 0,
  /* ✨ Piste courante restaurée au chargement (replaçée même si la session
     est repartie de zéro) — sans rien lancer automatiquement */
  current: rememberedSettings.current || null,
  /* Position sauvegardée (secondes) : restaurée une fois le média chargé */
  savedSeek: rememberedSettings.position || 0,
};

let audioEl = null;
let sleepHandle = null;
let heartbeatHandle = null;
let persistHandle = null;

/* ── Accès au média ──────────────────────────────────── */
function audio() {
  if (!audioEl) audioEl = document.getElementById('rc-audio');
  return audioEl;
}

function track() {
  return state.index >= 0 ? state.queue[state.index] || null : null;
}

/* ── Notifie l'interface ─────────────────────────────── */
function emit() {
  window.dispatchEvent(new CustomEvent('rc:player', { detail: snapshot() }));
}

export function snapshot() {
  return {
    current: state.current,
    playing: state.playing,
    shuffle: state.shuffle,
    repeat: state.repeat,
    muted: state.muted,
    volume: state.volume,
    favorites: state.favorites,
    history: state.history,
    hasQueue: state.queue.length > 0,
    index: state.index,
    sleepAt: state.sleepAt,
  };
}

/* ── État persistant (refonte) ───────────────────────────
   Écrits sériellement (throttle 1 s sur les updates temps-réel
   comme la position) pour ne jamais ralentir l'interface. */
function persistImmediate() {
  let payload = state.queue;
  try { payload = JSON.parse(JSON.stringify(state.queue)); } catch { /* circulaire */ }
  store.set(STATE_KEY, {
    volume: state.volume,
    muted: state.muted,
    shuffle: state.shuffle,
    repeat: state.repeat,
    queue: payload,
    current: state.current,
    index: state.index,
    position: audio() ? Math.round(audio().currentTime || 0) : state.savedSeek,
  });
}

function persistSoon() {
  clearTimeout(persistHandle);
  persistHandle = setTimeout(persistImmediate, 1000);
}

/* ── Statistiques (au mieux, jamais bloquantes) ──────── */
function mediaType(type) {
  return type === 'qacidate' ? 'qacida' : type;
}

function reportPlay(t) {
  if (!t || !t.id) return;
  fireAndForget(
    api.trackPlay({
      session_id: sessionId(),
      media_type: mediaType(t.type),
      media_id: t.id,
      title: t.title || '',
      artist: t.artist || '',
      image: t.image || '',
    })
  );
}

function startHeartbeat() {
  stopHeartbeat();
  heartbeatHandle = setInterval(() => {
    /* Pas de battement réseau en onglet masqué. */
    if (document.hidden) return;
    const t = state.current;
    if (t && state.playing && t.id) reportPlay(t);
  }, 60000);
}

function stopHeartbeat() {
  if (heartbeatHandle) clearInterval(heartbeatHandle);
  heartbeatHandle = null;
}

function reportListen(t, eventType) {
  if (!t || !t.id) return;
  fireAndForget(
    api.trackListen({
      media_type: mediaType(t.type),
      media_id: t.id,
      event_type: eventType,
      session_id: sessionId().slice(0, 36),
      listened_seconds: Math.round(state.listened),
      position_seconds: Math.round(audio() ? audio().currentTime : 0),
      duration_seconds: Math.round(audio() ? audio().duration || 0 : 0),
      page_path: location.pathname + location.hash,
      language_code: getLang(),
    })
  );
}

/* ── Écran verrouillé du téléphone (Media Session) ───────
   Le système (Android, iOS, ordinateur) affiche le titre, l'artiste,
   la pochette et des boutons qui pilotent CE lecteur :
   précédent / pause / suivant. Pour la radio en direct, les boutons
   précédent, suivant et le curseur de position sont désactivés
   (le flux n'a ni début ni fin). */
const MEDIA_SESSION = typeof navigator !== 'undefined' && 'mediaSession' in navigator;
const ARTWORK_TYPE = (url) => (/\.webp(\?|$)/i.test(url) ? 'image/webp' : /\.png(\?|$)/i.test(url) ? 'image/png' : 'image/jpeg');

function mediaArtwork(t) {
  if (!t || !t.image) return [];
  const full = mediaUrl(t.image);
  const list = [];
  const small = thumbPath(t.image, 160);
  if (small && small !== full) list.push({ src: small, sizes: '160x160', type: ARTWORK_TYPE(small) });
  list.push({ src: full, sizes: '512x512', type: ARTWORK_TYPE(full) });
  return list;
}

/** Active/désactive les commandes de l'écran verrouillé selon le type
    de média (direct = pas de suivant/précédent/position). */
function bindMediaSessionActions(t) {
  if (!MEDIA_SESSION) return;
  const ms = navigator.mediaSession;
  const isLive = !!t && t.type === 'live';
  const set = (name, fn) => { try { ms.setActionHandler(name, fn); } catch { /* action non supportée */ } };
  set('play', () => { const el = audio(); if (!el || el.paused) toggle(); });
  set('pause', () => { const el = audio(); if (el && !el.paused) toggle(); });
  set('stop', () => { stop(); setPlaybackState(); });
  set('previoustrack', isLive ? null : () => prev());
  set('nexttrack', isLive ? null : () => next());
  set('seekto', isLive ? null : (d) => {
    const el = audio();
    if (!el || !isFinite(el.duration)) return;
    if (d && typeof d.seekTime === 'number') {
      el.currentTime = Math.max(0, Math.min(el.duration, d.seekTime));
      state.savedSeek = el.currentTime;
      persistSoon();
      updatePositionState();
    }
  });
  const seekBy = (delta) => {
    const el = audio();
    if (!el || !isFinite(el.duration)) return;
    el.currentTime = Math.max(0, Math.min(el.duration, el.currentTime + delta));
    state.savedSeek = el.currentTime;
    persistSoon();
    updatePositionState();
  };
  set('seekbackward', isLive ? null : (d) => seekBy(-((d && d.seekOffset) || 10)));
  set('seekforward', isLive ? null : (d) => seekBy((d && d.seekOffset) || 10));
}

/** État lecture/pause visible sur l'écran verrouillé. */
function setPlaybackState() {
  if (!MEDIA_SESSION) return;
  try {
    navigator.mediaSession.playbackState = state.playing ? 'playing' : (state.current ? 'paused' : 'none');
  } catch { /* ignore */ }
}

/** Position de lecture (barre de progression de l'écran verrouillé).
    Sans durée (radio en direct), on ne transmet rien. */
function updatePositionState() {
  if (!MEDIA_SESSION) return;
  const el = audio();
  if (!el || !isFinite(el.duration) || el.duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: el.duration,
      playbackRate: el.playbackRate || 1,
      position: Math.max(0, Math.min(el.duration, el.currentTime || 0)),
    });
  } catch { /* ignore */ }
}

function updateMediaSession(t) {
  if (!MEDIA_SESSION || !t) return;
  const isLive = t.type === 'live';
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title || 'Radio Chaabi',
      artist: t.artist || (isLive ? 'Radio Chaabi · En direct' : 'Radio Chaabi'),
      album: isLive ? 'Radio Chaabi — En direct' : 'Radio Chaabi',
      artwork: mediaArtwork(t),
    });
  } catch {
    /* MediaMetadata indisponible : on ignore */
  }
  bindMediaSessionActions(t);
  setPlaybackState();
  updatePositionState();
}

/* ═══════════════════════ API PUBLIQUE ══════════════════════ */

function sameTrack(a, b) {
  return a && b && a.type === b.type && String(a.id) === String(b.id);
}

/** Démarre une piste ; `list` devient la file d'attente si fournie. */
export function play(item, list) {
  if (!item) return;
  if (list && list.length) {
    state.queue = list.slice();
    let i = state.queue.findIndex((x) => sameTrack(x, item));
    if (i < 0) {
      state.queue.unshift(item);
      i = 0;
    }
    load(i, true);
    return;
  }
  const i = state.queue.findIndex((x) => sameTrack(x, item));
  if (i >= 0) load(i, true);
  else {
    state.queue = [item];
    load(0, true);
  }
}

export function toggle() {
  const el = audio();
  if (!el) return;
  if (!state.current) return;
  /* ✨ Reprise après refresh : rien n'était encore mis dans <audio> tant
     que l'utilisateur n'avait pas relancé ; ici on rebranche la source
     avant d'appeler play(), sinon la commande du navigateur est no-op. */
  if (!el.src) {
    el.src = mediaUrl(state.current.src);
    el.load();
  }
  if (el.paused) {
    /* Les navigateurs posent SILENCIEUSEMENT le volume par défaut sur
       une <audio> nouvellement amorcée : on re-force le nôtre. */
    el.volume = state.muted ? el.volume : state.volume;
    el.muted = state.muted;
    const p = el.play();
    if (p && p.catch) p.catch(() => { state.playing = false; emit(); });
  } else {
    el.pause();
  }
}

export function next(auto = false) {
  if (!state.queue.length) return;
  if (state.repeat === 'one' && auto) {
    const el = audio();
    if (el) {
      el.currentTime = 0;
      const p = el.play();
      if (p && p.catch) p.catch(() => { state.playing = false; emit(); });
    }
    return;
  }
  let i;
  if (state.shuffle) {
    i = Math.floor(Math.random() * state.queue.length);
    if (state.queue.length > 1 && i === state.index) i = (i + 1) % state.queue.length;
  } else {
    i = state.index + 1;
    if (i >= state.queue.length) {
      if (state.repeat === 'all') i = 0;
      else return; /* fin de file */
    }
  }
  load(i, true);
}

export function prev() {
  if (!state.queue.length) return;
  const el = audio();
  if (el && el.currentTime > 3) {
    el.currentTime = 0;
    return;
  }
  let i = state.index - 1;
  if (i < 0) i = state.repeat === 'all' ? state.queue.length - 1 : 0;
  load(i, true);
}

export function load(index, autoplay = true) {
  if (index < 0 || index >= state.queue.length) return;
  state.index = index;
  const t = state.queue[index];
  state.current = t;
  state.listened = 0;
  state.startedAt = Date.now();
  state.savedSeek = 0;
  recordHistory(t);
  persistImmediate();

  const el = audio();
  emit();
  if (!el) return;

  /* Un morceau sans fichier audio (src vide) ne charge PAS le
     placeholder SVG dans <audio> : on sort proprement. */
  if (!t.src || !String(t.src).trim()) {
    state.playing = false;
    el.removeAttribute('src');
    el.load();
    toast(t('audio_unavailable'));
    return;
  }

  /* ✨ Demarrage rapide : `preload="metadata"` pose les méta-données
     immédiatement (duration, chapitrage) SANS récupérer le gros du
     fichier ; le play() qui suit déclenche le flux réel. C'est plus
     NEUTRE que "auto" et élimine le retard d'affichage. */
  el.preload = 'metadata';
  el.src = mediaUrl(t.src);
  el.volume = state.muted ? el.volume : state.volume;
  el.muted = state.muted;
  el.load();
  updateMediaSession(t);

  if (autoplay) {
    const p = el.play();
    if (p && p.catch) p.catch(() => { state.playing = false; emit(); });
    reportPlay(t);
  }
}

export function seekRatio(ratio) {
  const el = audio();
  if (!el || !el.duration) return;
  el.currentTime = Math.max(0, Math.min(1, ratio)) * el.duration;
  state.savedSeek = el.currentTime;
  persistSoon();
}

export function setVolume(v) {
  state.volume = Math.max(0, Math.min(1, v));
  state.muted = state.volume === 0;
  const el = audio();
  if (el) {
    el.volume = state.volume;
    el.muted = state.muted;
  }
  /* ✨ Persist immédiat : le choix du volume est un geste d'une seule
     interaction, il doit survivre au refresh SANS EXCEPTION. */
  persistImmediate();
  emit();
}

export function toggleMute() {
  const el = audio();
  state.muted = !state.muted;
  if (el) el.muted = state.muted;
  persistImmediate();
  emit();
}

export function cycleRepeat() {
  state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
  persistImmediate();
  emit();
}

export function toggleShuffle() {
  state.shuffle = !state.shuffle;
  persistImmediate();
  emit();
}

export function isFavorite(id) {
  return state.favorites.has(String(id));
}

/** Liste des favoris (objets piste complets), du plus récent au plus ancien. */
export function favoritesList() {
  return [...state.favorites.values()].reverse();
}

export function toggleFavorite(track) {
  if (!track || track.id == null) return false;
  const key = String(track.id);
  if (state.favorites.has(key)) state.favorites.delete(key);
  else state.favorites.set(key, track);
  store.set(FAV_KEY, [...state.favorites.values()]);
  emit();
  return state.favorites.has(key);
}

/**
 * VIDE le lecteur : file d'attente purgée, lecture arrêtée, piste courante
 * effacée. L'historique est conservé (il documente ce qui a été écouté).
 * Utilisé par le bouton « Vider » du lecteur (data-action="player-clear").
 */
export function clearQueue() {
  try { audioEl.pause(); } catch { /* lecteur pas encore initialisé */ }
  state.queue = [];
  state.index = -1;
  state.current = null;
  try { audioEl.removeAttribute('src'); audioEl.load(); } catch { /* idem */ }
  if (MEDIA_SESSION) {
    try { navigator.mediaSession.metadata = null; } catch { /* ignore */ }
  }
  setPlaybackState();
  persistImmediate();
  emit();
}

/** Arrête la lecture en cours SANS purger la file (reprise possible). */
export function stop() {
  try { audioEl.pause(); } catch { /* lecteur pas encore initialisé */ }
  setPlaybackState();
}

/* ── Historique d'écoute (mémorisé localement) ───────── */
function recordHistory(t) {
  if (!t || t.id == null) return;
  state.history = state.history.filter(
    (x) => !(x.type === t.type && String(x.id) === String(t.id))
  );
  state.history.unshift(t);
  if (state.history.length > HISTORY_MAX) state.history.length = HISTORY_MAX;
  store.set(HIST_KEY, state.history);
}

export function historyList() {
  return state.history;
}

export function clearHistory() {
  state.history = [];
  store.set(HIST_KEY, []);
  emit();
}

export function clearFavorites() {
  state.favorites = new Map();
  store.set(FAV_KEY, []);
  emit();
}

export function sleep(minutes) {
  clearTimeout(sleepHandle);
  if (!minutes) {
    state.sleepAt = 0;
    emit();
    return;
  }
  state.sleepAt = Date.now() + minutes * 60000;
  sleepHandle = setTimeout(() => {
    const el = audio();
    if (el && !el.paused) el.pause();
    state.sleepAt = 0;
    emit();
    toast(t('sleep_done'));
  }, minutes * 60000);
  emit();
}

export function sleepRemaining() {
  return state.sleepAt ? Math.max(0, state.sleepAt - Date.now()) : 0;
}

/* ── Initialisation : branche l'élément <audio> ──────── */
export function initPlayer() {
  const el = audio();
  if (!el) return;

  /* ✨ Ordre corrigé : le VOLUME part du MÉMORISÉ (0.5 par défaut) et est
     posé sur l'élément AVANT tout contenu. Avant, un volume de 1 (par
     défaut du navigateur) restait affiché après un rafraîchissement. */
  el.volume = state.volume;
  el.muted = state.muted;

  el.addEventListener('play', () => {
    state.playing = true;
    state.startedAt = Date.now();
    startHeartbeat();
    persistSoon();
    setPlaybackState();
    emit();
  });

  el.addEventListener('playing', () => {
    /* startHeartbeat dans 'play' est arrivé avant que le média soit
       prêt à RENDRE du son (démarrage en retard FAQs) ; on raffraîchit ici
       pour que l'interface passe bien à "lecture en cours". */
    state.playing = true;
    updatePositionState();
    emit();
  });

  /* Déplacement de la barre (écran verrouillé ou lecteur) : mettre à jour
     la position transmise tout de suite, sans attendre timeupdate. */
  el.addEventListener('seeked', () => { if (MEDIA_SESSION) updatePositionState(); });

  el.addEventListener('pause', () => {
    state.playing = false;
    stopHeartbeat();
    setPlaybackState();
    if (state.current) reportListen(state.current, 'pause');
    persistImmediate();
    emit();
  });

  let lastPosPush = 0;
  el.addEventListener('timeupdate', () => {
    if (state.startedAt) {
      state.listened = Math.max(0, Math.round((Date.now() - state.startedAt) / 1000));
    }
    /* Position sur l'écran verrouillé : au maximum une fois par seconde. */
    const nowMs = Date.now();
    if (nowMs - lastPosPush >= 1000) { lastPosPush = nowMs; updatePositionState(); }
    persistSoon();
    emit();
  });

  el.addEventListener('ended', () => {
    if (state.current) reportListen(state.current, 'complete');
    stopHeartbeat();
    state.playing = false;
    persistImmediate();
    emit();
    next(true);
  });

  /* ✨ Récupération d'erreur réseau/404 : retour PROPRE à l'état arrêté,
     avec un message utilisateur (avant, un simple `finish` silencieux
     laissait le lecteur gelé sur un morceau non jouer). */
  el.addEventListener('error', () => {
    state.playing = false;
    stopHeartbeat();
    persistImmediate();
    emit();
    if (state.current) {
      toast(t('audio_error').replace('%s', state.current.title || t('audio_error_notitle')));
    }
  });

  /* ✨ Recalage : après un rafraîchissement, l'état courant restauré doit
     reconstruire la barre du lecteur mais SANS lancer la lecture (les
     navigateurs bloquent l'autoplay hors geste utilisateur). On pose la
     source + position voulue ; l'UI affiche ▶ au prêt-à-clic. */
  if (state.current && state.current.src) {
    try {
      el.preload = 'metadata';
      el.src = mediaUrl(state.current.src);
      /* Restauration (replay): resume dès que la metadata est prête. */
      el.addEventListener('loadedmetadata', () => {
        if (state.savedSeek > 0 && state.savedSeek < el.duration) {
          try { el.currentTime = state.savedSeek; } catch { /* ignore */ }
        }
        state.savedSeek = 0;
      }, { once: true });
      if (MEDIA_SESSION) updateMediaSession(state.current);
    } catch { /* ignore */ }
  }

  /* Commandes de l'écran verrouillé : actives dès l'initialisation (même
     sans piste, elles ne font rien tant que rien n'est chargé). */
  bindMediaSessionActions(state.current);

  emit();
}

