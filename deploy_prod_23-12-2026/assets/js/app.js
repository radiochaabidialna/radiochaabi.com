/* =========================================================
   Radio Chaabi v2 — AMORÇAGE
   Point d'entrée unique. Branche le thème, la langue, le lecteur,
   le routeur et la délégation d'événements (data-action).
   ========================================================= */

import { CONFIG, store, esc, mediaUrl, field, getLang, bumpCount } from './config.js?v=64';
import { t, tN, mediaLabel, initLanguage, toggleLanguage, setLanguage, langButtonLabel } from './i18n.js?v=92';
import { api, asList } from './api.js?v=54';
import { rowHTML, toTracks, getList, registerList as registerToken, skeletonHTML, icon } from './cards.js?v=76';
import { thumbPath } from './thumbs.js?v=3';
import {
  initPlayer,
  snapshot,
  play,
  toggle,
  next,
  prev,
  cycleRepeat,
  toggleShuffle,
  toggleMute,
  setVolume,
  seekRatio,
  toggleFavorite,
  clearHistory,
  clearFavorites,
  clearQueue,
  stop,
  sleep,
  sleepRemaining,
} from './player.js?v=68';
import { initRouter, renderRoute, refreshTitle, navigate } from './router.js?v=115';
import { toast, openDialog, closeDialog, closeAllDialogs, openModalLayer, closeModalLayer } from './ui.js?v=64';
import { runSearch } from './search.js?v=77';

/* ═══════════════════════ THÈME ═══════════════════════════════ */
/* Défaut : « vertige », le thème classique Radio Chaabi (rouge / bleu marine). */
/* Une seule source de vérité : theme-boot.js (exécuté avant ce module dans le
   <head>) publie la liste et les couleurs sur window. Le repli minimal garde
   l'app autonome si le script d'amorçage est absent. */
const THEMES = window.RC_THEMES || ['vertige'];
const THEME_COLORS = window.RC_THEME_COLORS || { vertige: '#1e3a5f' };

function currentTheme() {
  const v = document.documentElement.getAttribute('data-theme');
  return THEMES.includes(v) ? v : 'vertige';
}

/* Thèmes « maquettes » : accueil à part (sections et héros dédiés). */
const MAQUETTE_THEMES = ['casbah', 'blanche'];

function setTheme(name) {
  const theme = THEMES.includes(name) ? name : 'vertige';
  document.documentElement.setAttribute('data-theme', theme);
  store.set(CONFIG.storage.theme, theme);
  /* Thèmes maquettes : leur feuille (theme-maquettes.css) est chargée à la
     demande par theme-boot.js, jamais pour les thèmes classiques. */
  if ((theme === 'casbah' || theme === 'blanche') && typeof window.RC_LOAD_MAQUETTES === 'function') {
    window.RC_LOAD_MAQUETTES();
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[theme] || THEME_COLORS.vertige);
  document.querySelectorAll('.theme-menu__item').forEach((b) => {
    if (b.dataset.theme === theme) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
  const btn = document.querySelector('[data-action="toggle-theme"]');
  if (btn) btn.setAttribute('aria-label', t('theme') + ' : ' + theme);
}

function cycleTheme() {
  const i = THEMES.indexOf(currentTheme());
  setTheme(THEMES[(i + 1) % THEMES.length]);
}

/* Un passage entre thème classique et thème maquette change l'accueil :
   on redessine la vue courante (l'accueil uniquement). */
function themeChanged(name) {
  const prev = currentTheme();
  if (prev === name) return;
  const was = MAQUETTE_THEMES.includes(prev);
  const now = MAQUETTE_THEMES.includes(name);
  setTheme(name);
  if ((was || now) && (location.hash === '' || location.hash === '#/' || location.pathname === '/')) {
    renderRoute();
  }
}

/* ═══════════════════════ MENU MOBILE ════════════════════════ */
/* Source UNIQUE de la navigation : la nav mobile est CLONÉE depuis la nav
   desktop (liens principaux + contenu du menu « Plus » déplié à plat).
   Le HTML ne déclarait JAMAIS les 13 liens deux fois (rapportDeepSeek :
   point valide retenu — les deux listes divergeaient déjà : « Bouqalla »
   n'était pas au même endroit). Toute nouvelle route n'est écrite qu'une
   fois, dans index.html nav desktop. */
function buildMobileNav() {
  const nav = document.getElementById('mobile-nav');
  if (!nav || nav.childElementCount) return; /* déjà rempli (SPA re-render) */
  const desktop = document.querySelector('nav.nav');
  if (!desktop) return;
  /* Un seul exemplaire par destination : le menu « Plus » contient déjà
     tous ses liens dans cette sélection. On ignore les liens `.nav-more__mq`
     (Bouqalla et Ma radio, ajoutés au menu « Plus » pour les seuls thèmes
     maquettes : ils font doublon avec la nav principale) et on écarte les
     destinations déjà copiées. */
  const seen = new Set();
  desktop.querySelectorAll('a[data-i18n]').forEach((a) => {
    if (a.classList.contains('nav-more__mq')) return;
    const href = a.getAttribute('href');
    if (seen.has(href)) return;
    seen.add(href);
    const clone = a.cloneNode(true);
    if (a.closest('details.nav-more')) clone.classList.add('mobile-nav__sublink');
    nav.appendChild(clone);
  });
}

function toggleMenu() {
  const nav = document.getElementById('mobile-nav');
  const btn = document.querySelector('[data-action="toggle-menu"]');
  if (!nav) return;
  const open = nav.hidden;
  nav.hidden = !open;
  if (btn) btn.setAttribute('aria-expanded', String(open));
}

/* ═══════════════════════ LECTEUR (UI) ═══════════════════════ */
function syncCards(detail) {
  const cur = detail.current;
  document.querySelectorAll('.card[data-id]').forEach((card) => {
    const active =
      cur && card.dataset.type === cur.type && String(card.dataset.id) === String(cur.id);
    const playing = !!active && detail.playing;
    card.classList.toggle('is-playing', playing);
    card.querySelectorAll('[data-play-icon] use').forEach((use) => {
      use.setAttribute('href', playing ? '#ic-pause' : '#ic-play');
    });
  });
}

function syncFavorites(detail) {
  document.querySelectorAll('[data-action="favorite"][data-id]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(detail.favorites.has(String(btn.dataset.id))));
  });
}

/* Dock masqué par l'utilisateur (bouton ✕ du lecteur). La file et la piste
   restent en mémoire : relancer une piste ou ouvrir « En ce moment » rouvre
   la barre. */
let dockClosed = false;

function updatePlayerUI(detail) {
  const player = document.getElementById('player');
  const audio = document.getElementById('rc-audio');
  if (!player) return;

  const has = !!detail.current;
  player.hidden = !has || dockClosed;
  /* L'item « En ce moment » de la barre basse n'existe sans piste : hors
     de la file, le bouton se désarme lui-même (le delegate l'ignore). */
  const bnPlayer = document.getElementById('bn-player');
  if (bnPlayer) bnPlayer.disabled = !has;
  if (has) {
    const c = detail.current;
    const cover = document.getElementById('p-cover');
    const title = document.getElementById('p-title');
    const artist = document.getElementById('p-artist');
    if (cover) cover.src = mediaUrl(c.image);
    /* Écouteurs demandés : le TITRE en haut, l'interprète (ou l'invité / le
       type de média pour une émission) en bas — pas un seul pavé qui
       mélangait les deux. mediaLabel reste la source des libellés : c'est le
       format commun avec la barre « en ce moment ». */
    if (title) title.textContent = mediaTitleLine(c);
    if (artist) artist.textContent = mediaSubLine(c);
  }

  const playIcon = document.querySelector('#p-play use');
  if (playIcon) playIcon.setAttribute('href', detail.playing ? '#ic-pause' : '#ic-play');
  /* Lecture/pause : le libellé suit l'état ET la langue active. */
  document.querySelectorAll('[data-action="player-toggle"]').forEach((b) => {
    const label = t(detail.playing ? 'player_pause' : 'player_play');
    b.setAttribute('aria-label', label);
    if (b.matches('.btn--round')) b.setAttribute('data-tip', label);
  });

  /* Boutons dupliqués (dock + vue agrandie) : on les met à jour TOUS,
     sinon la vue « en ce moment » resterait figée pendant le dock. */
  document.querySelectorAll('[data-action="player-shuffle"]').forEach((b) =>
    b.classList.toggle('is-active', detail.shuffle)
  );
  document.querySelectorAll('[data-action="player-repeat"]').forEach((b) => {
    b.classList.toggle('is-active', detail.repeat !== 'off');
    const use = b.querySelector('use');
    if (use) use.setAttribute('href', detail.repeat === 'one' ? '#ic-repeat-one' : '#ic-repeat');
  });
  document.querySelectorAll('[data-action="player-mute"]').forEach((b) => {
    b.classList.toggle('is-active', detail.muted);
    const use = b.querySelector('use');
    if (use) use.setAttribute('href', detail.muted ? '#ic-volume-x' : '#ic-volume');
  });

  /* Minuteur de sommeil : bouton lune en surbrillance + temps restant
     dans le menu (mis à jour à chaque progression de lecture). */
  const sleepMs = sleepRemaining();
  const sleepMin = sleepMs > 0 ? Math.max(1, Math.ceil(sleepMs / 60000)) : 0;
  document.querySelectorAll('[data-role="sleep-menu"]').forEach((m) => {
    const sum = m.querySelector('summary');
    if (sum) sum.classList.toggle('is-active', sleepMin > 0);
    const st = m.querySelector('[data-role="sleep-status"]');
    if (st) {
      st.hidden = sleepMin === 0;
      st.textContent = sleepMin > 0 ? t('sleep_left').replace('%s', String(sleepMin)) : '';
    }
    m.querySelectorAll('.sleep-menu__item--stop').forEach((b) => b.classList.toggle('is-current', sleepMin > 0));
  });

  /* Curseur de volume : il DOIT refléter l'état réel (mémorisé au
     rafraîchissement). Sans cette ligne, le HTML initial restait à "1"
     même quand <audio>.volume = 0.5 tenait (cas « volume démarré à 100 % »). */
  const volumeSlider = document.getElementById('p-volume');
  if (volumeSlider && document.activeElement !== volumeSlider) {
    volumeSlider.value = String(detail.muted ? (detail.volume || 0.5) : detail.volume);
  }

  /* Barre de progression + temps */
  if (audio && has) {
    const dur = audio.duration || 0;
    const ratio = dur ? audio.currentTime / dur : 0;
    const fill = document.getElementById('p-fill');
    const knob = document.getElementById('p-knob');
    const cur = document.getElementById('p-cur');
    const total = document.getElementById('p-dur');
    if (fill) fill.style.width = Math.round(ratio * 100) + '%';
    if (knob) knob.style.insetInlineStart = Math.round(ratio * 100) + '%';
    /* --p pilote le masque de la forme d'onde (skin du lecteur). */
    const pSeek = document.getElementById('p-seek');
    if (pSeek) pSeek.style.setProperty('--p', Math.round(ratio * 100) + '%');
    if (cur) cur.textContent = fmt(audio.currentTime);
    if (total) total.textContent = dur ? fmt(dur) : c_duration(detail.current);
    /* A11y (recommandation du rapport, réécrite maison) : role=slider ARIA
       exige aria-valuetext sinon les lecteurs d'écran annoncent un pourcentage
       nu (« 43 »). On expose « 1:23 sur 4:56 » (fmtTime s'occupe déjà des
       deux affichages), mis à jour à chaque progression. */
    const seekEl = document.getElementById('p-seek');
    if (seekEl) {
      seekEl.setAttribute('aria-valuemin', '0');
      seekEl.setAttribute('aria-valuemax', '100');
      seekEl.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
      seekEl.setAttribute('aria-valuetext', fmt(audio.currentTime) + ' / ' + (dur ? fmt(dur) : '0:00'));
    }
  }

  syncCards(detail);
  syncFavorites(detail);
  syncPlayerHeight();
  paintNP(detail);
}

/* ═══════════ LECTEUR AGRANDI « EN CE MOMENT » ═══════════
   Vue plein écran de la piste courante : même état (rc:player), même
   délégation (player-toggle/next/prev…) que le dock. Les actions np-*
   sont les seules spécifiques. Elle se ferme seule si le lecteur se vide. */
/* Vue agrandie « En ce moment » : l'ouvreur, le piège de focus et le retour
   du focus sont gérés par ui.js (openModalLayer / closeModalLayer). */
function openNP() {
  const np = document.getElementById('np');
  if (!np || !snapshot().current) return;
  /* « En ce moment » rouvre aussi le dock fermé par ✕ : en quittant la vue
     agrandie, l'utilisateur retrouve sa barre. */
  dockClosed = false;
  openModalLayer(np);
  updatePlayerUI(snapshot());
  np.querySelector('[data-action="np-close"]')?.focus();
}

function closeNP() {
  closeModalLayer(document.getElementById('np'));
}

/** Ferme le dock : lecture en pause, barre masquée, file conservée.
    Une nouvelle piste (ou « En ce moment ») rouvre le lecteur. */
function closeDock() {
  dockClosed = true;
  closeNP();
  stop();
  updatePlayerUI(snapshot());
}

/** Reflet du dock dans la vue agrandie — peinte seulement si visible. */
function paintNP(detail) {
  const np = document.getElementById('np');
  if (!np || np.hidden) return;
  const c = detail.current;
  if (!c) { closeNP(); return; }
  const cover = document.getElementById('np-cover');
  if (cover) cover.src = mediaUrl(c.image);
  const bg = document.getElementById('np-bg');
  if (bg) bg.style.backgroundImage = 'url("' + mediaUrl(c.image) + '")';
  const title = document.getElementById('np-title');
  if (title) title.textContent = mediaTitleLine(c);
  const artist = document.getElementById('np-artist');
  if (artist) artist.textContent = mediaSubLine(c);
  const iconHref = detail.playing ? '#ic-pause' : '#ic-play';
  ['#np-play use', '#p-play use'].forEach((sel) => {
    const ic = document.querySelector(sel);
    if (ic) ic.setAttribute('href', iconHref);
  });
  np.classList.toggle('is-playing', detail.playing);
  const favOn = c.id != null && detail.favorites.has(String(c.id));
  document.querySelectorAll('[data-action="np-favorite"]').forEach((fav) => {
    fav.classList.toggle('is-on', !!favOn);
    fav.setAttribute('aria-pressed', String(!!favOn));
  });
  const share = np.querySelector('[data-action="share"]');
  if (share) share.dataset.title = mediaLabel(c);
  const audioEl = document.getElementById('rc-audio');
  if (audioEl) {
    const dur = audioEl.duration || 0;
    const ratio = dur ? audioEl.currentTime / dur : 0;
    const fill = document.getElementById('np-fill');
    const knob = document.getElementById('np-knob');
    const cur = document.getElementById('np-cur');
    const total = document.getElementById('np-dur');
    if (fill) fill.style.width = Math.round(ratio * 100) + '%';
    if (knob) knob.style.insetInlineStart = Math.round(ratio * 100) + '%';
    /* --p pilote le masque de la forme d'onde (skin du lecteur). */
    const npSeek = document.getElementById('np-seek');
    if (npSeek) npSeek.style.setProperty('--p', Math.round(ratio * 100) + '%');
    if (cur) cur.textContent = fmt(audioEl.currentTime);
    if (total) total.textContent = dur ? fmt(dur) : c_duration(c);
    const seekEl = document.getElementById('np-seek');
    if (seekEl) {
      seekEl.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
      seekEl.setAttribute('aria-valuetext', fmt(audioEl.currentTime) + ' / ' + (dur ? fmt(dur) : '0:00'));
    }
  }
  const nv = document.getElementById('np-volume');
  if (nv && document.activeElement !== nv) {
    nv.value = String(detail.muted ? (detail.volume || 0.5) : detail.volume);
  }
}

/** Expose la hauteur réelle du lecteur aux CSS (--player-h). */
function syncPlayerHeight() {
  const player = document.getElementById('player');
  const h = player && !player.hidden ? player.offsetHeight : 0;
  document.documentElement.style.setProperty('--player-h', h + 'px');
}

/* ═══════════ BARRE DE NAVIGATION BASSE (mobile) ═══════════
   Réflexe « app native » : Accueil / Top / Recherche / Ma radio / En ce
   moment. Masquée ≥ 1024 px (offsetHeight = 0 → --bn-h retombe à 0 et le
   dock, les FAB, le toast et le lecteur reprennent leur place). */
function syncBottomNavHeight() {
  const nav = document.getElementById('bottom-nav');
  document.documentElement.style.setProperty('--bn-h', nav ? nav.offsetHeight + 'px' : '0px');
}

/** L'item de la route courante prend l'état « actif » (+ aria-current). */
function highlightBottomNav(path) {
  const nav = document.getElementById('bottom-nav');
  if (!nav) return;
  /* On compare le SEGMENT LE PLUS PROFOND : la production est à la racine
     (/top) mais WAMP sert l'app dans un sous-dossier — le dernier segment
     reste le nom de route dans les deux cas. */
  const seg = String(path || location.pathname || '/').split('/').filter(Boolean).pop() || '';
  nav.querySelectorAll('[data-route]').forEach((it) => {
    const r = (it.dataset.route || '/').replace(/^\//, '');
    const on = r === seg || (r === '' && !seg);
    it.classList.toggle('is-active', on);
    if (on) it.setAttribute('aria-current', 'page');
    else it.removeAttribute('aria-current');
  });
}

/** Hauteur de l'en-tête collant : la barre « en ce moment » se colle dessous. */
function syncHeaderHeight() {
  const header = document.querySelector('.site-header');
  if (header) document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
}

/** Hauteur de la barre « en ce moment » (live-bar) collée : les sommaires
 *  collés des fiches qacidate (chapitres) se calent SOUS elle, sinon la
 *  live-bar les recouvrirait pendant la lecture. */
function syncLiveHeight() {
  const live = document.querySelector('.live-bar');
  document.documentElement.style.setProperty('--live-h', live ? live.offsetHeight + 'px' : '0px');
}

/** Hauteur de la barre des dédicaces (0 si absente ou masquée) : le lecteur
 *  et les boutons flottants se posent AU-DESSUS d'elle en thème Vertige. */
function syncDedicaceHeight() {
  const bar = document.getElementById('dedicaces-bar');
  const h = bar && !bar.hidden ? bar.offsetHeight : 0;
  document.documentElement.style.setProperty('--ded-h', h + 'px');
}

function c_duration(c) {
  return c && c.duration ? c.duration : '0:00';
}

/* ── Lignes du lecteur : titre en haut, invité/interprète en bas ───── */
function mediaTitleLine(c) {
  const label = mediaLabel(c);
  /* L'emoji drape le type ; le reste de la ligne porte le contenu utile. */
  const emoji = label.slice(0, 2);
  const rest = label.slice(2).trim();
  const type = c.media_type || c.type || '';
  if (type === 'emission') {
    /* « Émission n°92 - invité X » reste UNE ligne en haut ; le nom de
       l'invité (déjà dans le libellé) n'est pas répété en bas. */
    return emoji + ' ' + rest;
  }
  if (type === 'interview') {
    /* Format demandé : « 🎤 Interview de X ». Le nom est recomposé dans la
       langue courante (artiste_nom_ar / _en sinon FR) — on ne reprend PAS
       le nom brut seul, sinon la carte affichait deux fois le même texte. */
    const rawFr = c.artiste_nom || c.artiste_nom_fr || c.title || c.titre || '';
    const rawAr = c.artiste_nom_ar || c.artist_ar || '';
    const rawEn = c.artiste_nom_en || c.artist_en || c.title_en || '';
    const lang = getLang();
    const nom = (lang === 'ar' && rawAr) ? rawAr : (lang === 'en' && rawEn) ? rawEn : rawFr;
    return emoji + ' ' + t('interview_of') + ' ' + (nom || '—');
  }
  /* Chanson / qacidate / live : emoji + TITRE en haut. En arabe, le TITRE
     traduit (titre_ar / title_ar du serveur) passe avant le repli FR —
     sinon « Youm El Djemaa » restait affiché en arabe. */
  const tidFr = c.title || c.titre || '';
  const tidAr = c.title_ar || c.titre_ar || '';
  const tidEn = c.title_en || c.titre_en || '';
  const tit = getLang() === 'ar' ? (tidAr || tidFr) : getLang() === 'en' ? (tidEn || tidFr) : tidFr;
  return emoji + ' ' + (tit || rest);
}

function mediaSubLine(c) {
  const type = c.media_type || c.type || '';
  if (type === 'emission') {
    /* L'invité est déjà dans le titre (« - invité X ») : on le redit
       seulement si le libellé du haut n'en contient pas (imports anciens). */
    const head = mediaTitleLine(c) || '';
    const inv = c.invite || c.invites_noms || c.guests || '';
    if (inv && head.indexOf(inv) === -1) return t('guest_of') + ' : ' + inv;
    return t('nav_emissions');
  }
  /* Interview : si le nom est déjà dans le titre (« Interview de X »), on
     ne le répète pas en dessous — on affiche le TYPE de média. */
  if (type === 'interview') {
    const head = mediaTitleLine(c) || '';
    const nomAr = getLang() === 'ar' ? (c.artiste_nom_ar || '') : '';
    const nomEn = getLang() === 'en' ? (c.artiste_nom_en || '') : '';
    const nomSub = nomAr || nomEn || c.artiste_nom || c.artist || '';
    if (nomSub && head.indexOf(nomSub) === -1) return nomSub;
    return t('tag_interview');
  }
  /* Chanson : l'ARTISTE en bas (pas la date). BILINGUE en arabe :
     artiste_nom_ar / artist_ar (serveur get_live_bar), repli FR — sinon
     « Kamel bourdib » restait en FR dans le lecteur en mode arabe. */
  const arFr = c.artist || c.artiste_nom || '';
  const arAr = c.artiste_nom_ar || c.artist_ar || '';
  const arEn = c.artiste_nom_en || c.artist_en || '';
  if (type === 'qacidate' || type === 'qacida') {
    const nom = getLang() === 'ar' ? (arAr || arFr) : getLang() === 'en' ? (arEn || arFr) : arFr;
    return [nom, c.guests || ''].filter(Boolean).join(' · ') || t('tag_qacidate');
  }
  return (getLang() === 'ar' ? (arAr || arFr) : getLang() === 'en' ? (arEn || arFr) : arFr) || '';
}

function fmt(s) {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const total = Math.floor(s);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if (h > 0) return h + ':' + (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  return m + ':' + (sec < 10 ? '0' : '') + sec;
}

/* ═══════════════════════ LIVE BAR ═══════════════════════════ */
/* La barre « en ce moment » reste visible sur toutes les pages et affiche
   au MÊME FORMAT que le lecteur (mediaLabel). Plafond 4 : au-delà, la
   rangée DÉFILE en continu (ticker CSS) — mais la coupure signalée par
   l'utilisateur (le 4e média à moitié visible sans défilement) venait du
   seuil margin de 8 px, trop faible ; le ticker se déclenche désormais dès
   que la moindre pastille dépasse, sans jamais laisser un média tronqué. */
const LIVE_MAX = 4;

/* Une pastille par média en cours : icône SVG + libellé au format demandé.
   L'emoji de mediaLabel n'est PAS répété ici : la pastille a déjà l'icône
   SVG du type (sinon chips du genre « 🎵🎵 Titre » — icône + emoji doublés). */
function liveChip(item) {
  if (!item) return '';
  const type = item.media_type || item.type || '';
  const label = mediaLabel(item);
  const ic = type === 'emission' || type === 'live' ? 'radio'
    : type === 'interview' ? 'mic'
    : type === 'qacidate' || type === 'qacida' ? 'book'
    : 'music';
  /* Le libellé mediaLabel commence par l'emoji (2 octets visuels) : on le
     retire pour la pastille, l'icône SVG tient ce rôle. */
  const text = label.slice(2).trim();
  /* Le direct (jingle d'accueil) porte la pochette du jingle plutôt qu'une
     icône générique. */
  const mark = type === 'live'
    ? '<img class="live-media__img" src="' + esc(thumbPath(CONFIG.liveImage, 160) || mediaUrl(CONFIG.liveImage)) + '" alt="" width="22" height="22" loading="lazy" decoding="async">'
    : icon(ic, 'ic--sm');
  return (
    '<span class="live-media" data-type="' +
    esc(type) +
    '">' +
    mark +
    '<b>' +
    esc(text || '—') +
    '</b>' +
    '</span>'
  );
}

/* Vrai si la piste est le jingle d'accueil (même si elle vient du lecteur
   restauré : la barre doit alors garder son bouton cliquable). */
function isJingleTrack(t) {
  return !!t && (t.src === CONFIG.jingle || /chaabi_dialna_jingle\.mp3$/.test(String(t.src || '')));
}

/* Jingle d'accueil : affiché dans la barre quand aucun média n'est en cours.
   Cliquable : il joue le jingle dans le lecteur avec sa pochette. */
function jingleChip() {
  return (
    '<button type="button" class="live-media live-media--jingle" data-action="play-jingle" title="' +
    esc(t('vr_listen_live')) +
    '" aria-label="' +
    esc(t('vr_listen_live') + ' — ' + t('jingle_title')) +
    '">' +
    '<img class="live-media__img" src="' +
    esc(thumbPath(CONFIG.liveImage, 160) || mediaUrl(CONFIG.liveImage)) +
    '" alt="" width="22" height="22" loading="lazy" decoding="async">' +
    icon('play', 'ic--sm') +
    '<b>' +
    esc(t('jingle_title')) +
    '</b></button>'
  );
}

async function refreshLiveBar() {
  const track = document.getElementById('live-track');
  const listeners = document.getElementById('live-listeners');
  try {
    const json = await api.liveBar();
    /* Bouton « Écouter en direct » du héros : actif seulement quand le flux
       est connu (sinon le clic mène à « À l'antenne »). */
    const heroLive = document.querySelector('[data-hero-live]');
    if (heroLive) {
      const r = (json && json.radio) || null;
      if (r && r.stream_url) {
        heroLive.dataset.src = r.stream_url;
        heroLive.dataset.title = 'Radio Chaabi';
      }
    }
    const items = asList(json).slice(0, LIVE_MAX);
    if (track) {
      /* Repli local : si le serveur ne renvoie encore personne (ligne de
         tracking pas encore écrite, réseau lent…) mais que CE visiteur écoute
         activement, on affiche sa piste plutôt que « rien ». */
      const local = snapshot();
      if (!items.length && local.current && local.playing) {
        /* Jingle d'accueil restauré par le lecteur : il reste le bouton
           cliquable de la barre (jamais un simple libellé). */
        if (isJingleTrack(local.current)) {
          /* La langue fait partie de la signature : le libellé du jingle
             (« Bienvenue » / « مرحباً بكم » / « Welcome ») suit le bouton. */
          const sigJ = 'jingle:' + getLang();
          if (track.dataset.sig !== sigJ || !track.childElementCount) {
            track.dataset.sig = sigJ;
            paintLiveRow(track, [jingleChip()]);
          }
        } else {
          paintLiveRow(track, [liveChip({
            type: local.current.type,
            title: local.current.title,
            artist: local.current.artist,
            numero: local.current.numero,
            invite: local.current.guests,
          })]);
        }
      } else if (items.length) {
        /* Ne redessine QUE si le contenu change : rejouer à chaque sondage
           (30 s) ferait repartir le défilement de zéro. La LANGUE fait partie
           de la signature : sans elle, un changement fr→ar→fr laissait les
           pastilles (« Émission n°… », « invité ») dans l'ancienne langue. */
        const sig = getLang() + ':' + items.map((it) =>
          (it.media_type || '') + (it.media_id || '') + ':' +
          (it.last_update || '') + ':' + Number(it.listeners_count || 0)
        ).join(',');
        if (track.dataset.sig !== sig || !track.childElementCount) {
          track.dataset.sig = sig;
          paintLiveRow(track, items.map((it) => liveChip(it)));
        }
      } else {
        /* Personne n'écoute : la barre montre le jingle d'accueil. */
        const sigJ = 'jingle:' + getLang();
        if (track.dataset.sig !== sigJ || !track.childElementCount) {
          track.dataset.sig = sigJ;
          paintLiveRow(track, [jingleChip()]);
        }
      }
    }
    if (listeners) {
      const n = Number(json.listeners) || 0;
      /* tN : pluriels fins — AR affiche maintenant « مستمعان » (2),
         « مستمعين » (3-10), « مستمعاً » (11+) et « لا يوجد مستمعين » (0),
         au lieu d'un sobriquet figé « مستمع » quel que soit n. */
      listeners.textContent = tN('listeners', n);
      listeners.hidden = !n;
    }
    /* Le contenu vient de changer : sa hauteur aussi (le nombre d'auditeurs
       ou le titre peut faire grandir la barre). Les sommaires collés
       (fiche qacidate) doivent rester calés SOUS la live-bar. */
    syncLiveHeight();
  } catch {
    if (track) track.textContent = t('live_none');
  }
}

/* ════════ Compteur « personnes écoutent cette page » ════════
   La page rendue affiche des médias (cartes, lignes, fiche) ; on envoie
   au serveur la liste type+id de CEUX QUI SONT JOUABLES ici, il répond
   avec le COMBIEN de sessions actives (5 min) les écoutent. Un seul POST
   par cycle de 30 s : négligeable pour la base. */
async function refreshPageListeners() {
  const box = document.getElementById('page-listeners');
  if (!box) return;
  /* Toute carte/bouton jouable de la vue courante : data-type + data-id.
     On déduplique (la même piste peut apparaître dans la grille ET le hero). */
  const seen = new Map();
  document.querySelectorAll('#view [data-action="play"][data-type][data-id]').forEach((el) => {
    const type = el.dataset.type;
    const id = el.dataset.id;
    if (type && id && type !== 'artiste' && type !== 'live') seen.set(type + ':' + id, { type, id });
  });
  const media = [...seen.values()].slice(0, 40);
  if (!media.length) { box.hidden = true; return; }
  try {
    const res = await api.pageListeners(media);
    const n = Number(res && res.listeners) || 0;
    if (n > 0) {
      /* tN gère 1 vs N ; n===0 reste masqué au-dessus, comme avant. */
      box.textContent = tN('page_listening', n);
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  } catch {
    box.hidden = true;
  }
}

/**
 * Peint la rangée des médias en cours et DÉCLENCHE le défilement continu
 * quand la rangée dépasse la largeur visible. Comme pour le bandeau des
 * dédicaces : assez de copies pour couvrir la vue, animation tournante,
 * pause au survol (clic lisible à tout moment). Une seule ligne, jamais
 * de retour à la ligne — signature visuelle d'une barre horizontale.
 */
function paintLiveRow(track, chips) {
  if (!track) return;
  const viewport = track.parentElement || track;
  const one = chips.join('');
  track.innerHTML = '<span class="live-track__copy">' + one + '</span>';
  const copyW = track.firstElementChild.offsetWidth || 1;
  /* Jingle d'accueil seul : JAMAIS de défilement. Le bouton reste fixe et
     cliquable sur mobile (le libellé « En ce moment » s'efface et le texte
     se tronque proprement sur écran très étroit). */
  const soloJingle = !!track.querySelector('.live-media--jingle');
  track.classList.toggle('is-solo-jingle', soloJingle);
  if (viewport.classList) viewport.classList.toggle('has-solo-jingle', soloJingle);
  /* Aucune marge : dès que ça dépasse D'UN PIXEL, on défile — sinon le
     dernier média reste coupé, précisément le bug signalé. */
  const viewW = viewport.clientWidth || window.innerWidth || 1;
  if (soloJingle || copyW <= viewW) {
    /* Ça tient : défilement inutile, on centre-démarre simplement. */
    track.classList.remove('is-ticking');
    track.style.removeProperty('--copies');
    return;
  }
  const copies = Math.min(8, Math.max(2, Math.ceil(viewW / copyW) + 1));
  let html = '';
  for (let i = 0; i < copies; i++) {
    html += '<span class="live-track__copy"' + (i > 0 ? ' aria-hidden="true"' : '') + '>' + one + '</span>';
  }
  track.innerHTML = html;
  track.classList.add('is-ticking');
  /* Relance propre de l'animation après remplacement de contenu. */
  [...track.children].forEach((c) => { c.style.animation = 'none'; });
  void track.offsetWidth;
  [...track.children].forEach((c) => { c.style.animation = ''; });
}

/* ═══════════════════ BANDEAU DÉDICACES (ticker) ═══════════════════
   Les 5 dernières dédicaces publiées défilent sous la barre « en ce moment »,
   comme dans la v1. On ne rejoue le bandeau QUE si la liste change (nouvelle
   dédicace) ou si la langue bascule : le redessiner à chaque rafraîchissement
   ferait repartir l'animation de zéro. */
async function refreshDedicaceTicker(force) {
  const bar = document.getElementById('dedicaces-bar');
  const track = document.getElementById('dedicaces-ticker');
  if (!bar || !track) return;
  try {
    const items = asList(await api.dernieresDedicaces()).slice(0, 5);
    const sig = getLang() + ':' + items.map((d) => d.id).join(',');
    if (!force && track.dataset.sig === sig && track.childElementCount) return;
    if (!items.length) {
      bar.hidden = true;
      syncDedicaceHeight();
      return;
    }

    const sep = '<span class="dedicace-sep dedicace-sep--gap" aria-hidden="true">✦</span>';
    const one = items
      .map((d) => {
        const nom = field(d, 'nom');
        const pour = field(d, 'pour');
        const msg = field(d, 'description');
        let s =
          '<span class="dedicace-item">' +
          icon('heart', 'ic--sm') +
          '<span class="dedicace-label">' +
          esc(t('dedicace_de')) +
          '</span> <strong>' +
          esc(nom || '…') +
          '</strong>';
        if (pour) {
          s +=
            ' <span class="dedicace-sep">·</span> <span class="dedicace-label">' +
            esc(t('dedicace_pour')) +
            '</span> <strong>' +
            esc(pour) +
            '</strong>';
        }
        if (msg) {
          s +=
            ' <span class="dedicace-sep">—</span> <span class="dedicace-label">' +
            esc(t('dedicace_message')) +
            '</span> <span class="dedicace-msg" dir="auto">' +
            esc(msg) +
            '</span>';
        }
        return s + '</span>';
      })
      .join(sep);

    /* On mesure UNE copie pour en répéter assez (jusqu'à 8) et couvrir
       l'écran : la boucle reste continue même sur un très grand écran. */
    bar.hidden = false;
    track.innerHTML = '<span class="ticker__copy">' + one + '</span>';
    const copyW = track.firstElementChild.offsetWidth || 1;
    const viewW = (track.parentElement ? track.parentElement.clientWidth : window.innerWidth) || 1;
    const copies = Math.min(8, Math.max(2, Math.ceil(viewW / copyW) + 1));
    let html = '';
    for (let i = 0; i < copies; i++) {
      html += '<span class="ticker__copy"' + (i > 0 ? ' aria-hidden="true"' : '') + '>' + one + '</span>';
    }
    track.innerHTML = html;
    track.style.setProperty('--copies', String(copies));
    /* Relance l'animation du début après un remplacement de contenu. */
    track.style.animation = 'none';
    void track.offsetWidth;
    track.style.animation = '';
    track.dataset.sig = sig;
    syncDedicaceHeight();
  } catch {
    /* bandeau purement informatif */
  }
}

/* ═══════════════════════ RECHERCHE ══════════════════════════ */
/* runSearch vit dans search.js : la fenêtre de recherche et la page
   /recherche partagent le même moteur. */

/** Invité inconnu du référentiel : la recherche reste le geste de repli. */
function searchFor(name) {
  openDialog('dlg-search');
  const input = document.getElementById('search-input');
  if (input) input.value = name;
  runSearch(name);
}

/* ═══════════════════════ DÉLÉGATION ═════════════════════════ */
function resolveTrack(el) {
  const type = el.dataset.type;
  const id = el.dataset.id;
  const token = el.dataset.list;
  const list = token ? getList(token) : null;
  if (list) {
    const found = list.find((x) => x.type === type && String(x.id) === String(id));
    if (found) return { track: found, list };
  }
  /* Repli : reconstruire la piste depuis la carte qui porte le bouton.
     Sans lui, un favori dont le jeton manque (liste vidée, rendu partiel)
     échouait SILENCIEUSEMENT — le bug « mettre en favori ne fonctionne plus ». */
  const card = el.closest('.card, .row-wrap, article, section');
  const title =
    el.dataset.title ||
    card?.querySelector('.card__title, .row-item__title, h1, h2')?.textContent?.trim() ||
    '';
  const image = card?.querySelector('.card__img, .row-item__img')?.getAttribute('src') || '';
  const artist = card?.querySelector('.card__sub')?.textContent?.trim() || '';
  const track = { id, type, title, artist, image, src: null, duration: '' };
  return { track, list: list || null };
}

/**
 * Partage : feuille native si disponible, sinon presse-papier, sinon le lien
 * est affiché — dans tous les cas l'utilisateur a un retour visible.
 */
async function sharePage(title) {
  const url = location.href;
  const label = title || document.title;
  if (navigator.share) {
    try {
      await navigator.share({ title: label, url });
      toast(t('share_ok'));
    } catch {
      /* l'utilisateur a annulé : on ne signale rien */
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(t('share_ok'));
  } catch {
    toast(t('share_copy') + ' : ' + url);
  }
}

/* ═══════════ COMPTEURS INTERACTIFS (vues, « j'aime ») ═══════════
   Un compteur n'est pas une décoration : les vues et les « j'aime » sont des
   gestes réels (API publique), et le chiffre affiché suit immédiatement. */

/** Réécrit le compteur partout où il apparaît dans le même bloc. */
function paintCount(el, role, value) {
  const box = el.closest('.card, .poem, .facet-hero, article, section') || document;
  box.querySelectorAll('[data-role="' + role + '"]').forEach((n) => {
    n.textContent = String(value);
  });
}

/** Cœur = « j'aime » PUBLIC (base de données), jamais le favori local. */
async function likeItem(el) {
  const type = el.dataset.type || 'qacidate';
  const id = el.dataset.id;
  if (!id || el.dataset.busy) return;
  el.dataset.busy = '1';
  try {
    /* Les qacidates vivent dans leur propre base : elles ont leur action. */
    const res = type === 'qacidate' ? await api.likeQacidate(id) : await api.likeItem(type, id);
    const n = Number(res && (res.likes != null ? res.likes : res.count));
    if (res && res.success && Number.isFinite(n)) {
      paintCount(el, 'likes', n);
      /* Contre le cache bord périmé : mémoriser l'incrément (5 min). */
      bumpCount(type, id, 'likes');
      document
        .querySelectorAll('[data-action="like-item"][data-id="' + id + '"]')
        .forEach((b) => {
          b.classList.add('is-active');
          b.setAttribute('aria-pressed', 'true');
        });
      toast(t('like_thanks'));
    } else {
      toast((res && res.error) || t('error'));
    }
  } catch {
    toast(t('error'));
  }
  delete el.dataset.busy;
}

/** Enregistre une vue (API) et mémorise l'incrément pour les listes en cache. */
async function recordView(type, id) {
  const res = type === 'qacidate' ? await api.trackQacidateView(id) : await api.trackView(type, id);
  const n = Number(res && res.views);
  if (!res || !res.success || !Number.isFinite(n)) return { ok: false, error: res && res.error };
  if (!res.deduped) bumpCount(type, id, 'views');
  return { ok: true, views: n, deduped: !!res.deduped };
}

/** Œil = une vue enregistrée (l'API dédoublonne sur 30 minutes). */
async function countView(el) {
  const type = el.dataset.type || 'qacidate';
  const id = el.dataset.id;
  if (!id || el.dataset.busy) return;
  el.dataset.busy = '1';
  try {
    const res = await recordView(type, id);
    if (res.ok) {
      paintCount(el, 'views', res.views);
      toast(res.deduped ? t('view_already') : t('view_counted'));
    } else {
      toast(res.error || t('error'));
    }
  } catch {
    toast(t('error'));
  }
  delete el.dataset.busy;
}

/** Réécrit le compteur de vues sur toutes les cartes du même média. */
function paintCardViews(type, id, value) {
  document
    .querySelectorAll('.card[data-type="' + type + '"][data-id="' + id + '"] [data-role="views"]')
    .forEach((n) => {
      n.textContent = String(value);
    });
}

/** Clic sur une carte : la vue est comptée et le compteur suit tout de suite. */
async function trackCardView(card) {
  if (!card || card.dataset.viewBusy === '1') return;
  const type = card.dataset.type;
  const id = card.dataset.id;
  if (!type || !id) return;
  card.dataset.viewBusy = '1';
  try {
    const res = await recordView(type, id);
    if (res.ok) paintCardViews(type, id, res.views);
  } catch {
    /* compteur informatif : un échec réseau ne casse rien */
  }
  delete card.dataset.viewBusy;
}

async function surprise() {
  try {
    const json = await api.topEcoutes(20);
    const tracks = toTracks(asList(json), 'chanson');
    if (!tracks.length) return;
    play(tracks[Math.floor(Math.random() * tracks.length)], tracks);
  } catch {
    toast(t('error'));
  }
}

async function onAction(action, el, event) {
  switch (action) {
    case 'toggle-theme':
      cycleTheme();
      break;
    case 'set-theme':
      if (el.dataset.theme) themeChanged(el.dataset.theme);
      el.closest('details.theme-menu')?.removeAttribute('open');
      break;
    case 'toggle-lang':
      toggleLanguage();
      break;
    case 'set-lang':
      if (el.dataset.lang) setLanguage(el.dataset.lang);
      el.closest('details.lang-menu')?.removeAttribute('open');
      break;
    case 'toggle-menu':
      toggleMenu();
      break;
    case 'player-toggle':
      toggle();
      break;
    case 'player-expand':
      openNP();
      break;
    case 'np-close':
      closeNP();
      break;
    case 'player-close':
      closeDock();
      break;
    case 'np-favorite': {
      /* Le favori de la vue agrandie porte sur la piste COURANTE : pas
         besoin de jeton de file, l'objet complet est déjà dans l'état. */
      const cur = snapshot().current;
      if (!cur) break;
      const on = toggleFavorite(cur);
      toast(t(on ? 'fav_added' : 'fav_removed'));
      break;
    }
    case 'player-next':
      next();
      break;
    case 'player-prev':
      prev();
      break;
    case 'player-shuffle':
      toggleShuffle();
      break;
    case 'player-repeat':
      cycleRepeat();
      break;
    case 'player-mute':
      toggleMute();
      break;
    case 'player-clear':
      /* Vider : on confirme — l'action purge file + piste courante. */
      if (confirm(t('player_clear_confirm'))) {
        clearQueue();
        toast(t('player_cleared'));
      }
      break;
    case 'player-sleep-set': {
      /* Minuteur de sommeil : 15, 30… 120 min, ou 0 pour l'arrêter.
         À l'échéance, la lecture se met en pause (player.js). */
      const mins = Number(el.dataset.min) || 0;
      sleep(mins);
      el.closest('details')?.removeAttribute('open');
      toast(mins > 0 ? t('sleep_set').replace('%s', String(mins)) : t('sleep_stop'));
      break;
    }
    case 'play': {
      const r = resolveTrack(el);
      dockClosed = false;
      if (r) play(r.track, r.list);
      break;
    }
    case 'open-artiste':
      /* Toute fiche est une page : le geste devient une navigation. */
      if (el.dataset.id) goTo('#/artistes/' + el.dataset.id);
      break;
    case 'favorite': {
      /* Le bouton porte un jeton de file : on récupère la piste complète
         (titre, artiste, image, source) pour la mémoriser dans « Ma radio ». */
      const r = resolveTrack(el);
      if (!r) break;
      const on = toggleFavorite(r.track);
      toast(t(on ? 'fav_added' : 'fav_removed'));
      break;
    }
    case 'share':
      sharePage(el.dataset.title || document.title);
      break;
    case 'like-item':
    case 'like-qacidate':
      likeItem(el);
      break;
    case 'count-view':
      countView(el);
      break;
    case 'search-guest':
    case 'open-guest':
      /* Un invité a sa page (notice bilingue + passages) ; on ne se rabat sur
         la recherche que depuis cette page, si l'invité est inconnu. */
      if (el.dataset.name) goTo('#/invites/' + encodeURIComponent(el.dataset.name.trim()));
      break;
    case 'search-for':
      searchFor(el.dataset.name || '');
      break;
    case 'clear-history':
      clearHistory();
      toast(t('history_cleared'));
      break;
    case 'clear-favorites':
      clearFavorites();
      toast(t('favorites_cleared'));
      break;
    case 'clear-library':
      /* Un seul geste : favoris ET historique. */
      clearFavorites();
      clearHistory();
      toast(t('library_cleared'));
      break;
    case 'reset-storage':
      /* Tout remettre à zéro sur cet appareil : vide le localStorage
         (favoris, historique, lecteur, thème, langue), le Cache Storage et
         le service worker, puis recharge. Sans le cache, l'ancien HTML/JS
         pouvait encore être servi après la remise à zéro. */
      if (confirm(t('reset_storage_confirm'))) {
        try {
          localStorage.clear();
        } catch {
          /* stockage indisponible : rien à effacer */
        }
        const done = () => location.reload();
        try {
          const jobs = [];
          if ('caches' in window) {
            jobs.push(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
          }
          if (navigator.serviceWorker) {
            jobs.push(
              navigator.serviceWorker.getRegistrations().then((regs) => Promise.all(regs.map((r) => r.unregister())))
            );
          }
          Promise.all(jobs).then(done, done);
        } catch {
          done();
        }
      }
      break;
    case 'rate-emission': {
      /* La note est un vote public côté API : un échec (déjà voté) doit
         s'afficher, pas passer inaperçu. */
      const id = el.dataset.id;
      const value = Number(el.dataset.rating);
      const row = el.closest('.stars-row');
      try {
        const res = await api.rateEmission(id, value);
        if (res && res.error) {
          toast(res.error === 'Vous avez déjà voté' ? t('already_rated') : res.error);
          break;
        }
        if (row) {
          row.querySelectorAll('.star-btn').forEach((b) =>
            b.classList.toggle('is-on', Number(b.dataset.rating) <= value)
          );
        }
        toast(t('rated_thanks'));
      } catch {
        toast(t('error'));
      }
      break;
    }
    case 'play-jingle': {
      play({
        id: 'live',
        type: 'live',
        title: t('jingle_title'),
        artist: 'Radio Chaabi',
        image: CONFIG.liveImage,
        src: CONFIG.jingle,
      });
      break;
    }
    case 'play-radio': {
      /* Le héros est rendu par la vue (remplace le bouton statique) : son
         data-src peut être vide. On relit alors le flux à la demande ; sans
         flux connu, on mène à « À l'antenne ». */
      let src = el.dataset.src || '';
      if (!src) {
        try {
          const j = await api.liveBar();
          src = (j && j.radio && j.radio.stream_url) || '';
        } catch { /* réseau indisponible : repli ci-dessous */ }
      }
      if (!src) {
        navigate('/onair');
        break;
      }
      play({
        id: 'live',
        type: 'live',
        title: el.dataset.title || 'Radio Chaabi',
        artist: 'Radio Chaabi',
        image: el.dataset.img || CONFIG.liveImage,
        src,
      });
      break;
    }
    case 'surprise':
      surprise();
      break;
    case 'random-qacidate': {
      /* Tirage côté serveur : le poème tiré est écoutable, on ouvre sa fiche. */
      try {
        const res = await api.qacidateHasard();
        const q = res && (res.qacidate || res.data);
        if (q && q.slug) navigate('/qacidates/' + q.slug);
        else toast(t('error'));
      } catch {
        toast(t('error'));
      }
      break;
    }
    case 'open-search':
      openDialog('dlg-search');
      break;
    case 'close-dialog':
      closeDialog(el.closest('.dialog')?.id);
      break;
    case 'top':
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    case 'install':
      installApp();
      break;
    default:
      break;
  }
}

function bindDelegation() {
  document.addEventListener('click', (e) => {
    const backdrop = e.target.closest('.dialog__backdrop');
    if (backdrop) {
      closeDialog(backdrop.closest('.dialog')?.id);
      return;
    }
    /* Tout clic sur un lien referme les menus (mobile et « Plus ») ; un clic
       ailleurs referme « Plus » aussi. À faire AVANT le retour anticipé :
       les liens n'ont pas de `data-action`. */
    const link = e.target.closest('a[href]');
    const nav = document.getElementById('mobile-nav');
    if (link && nav && !nav.hidden) toggleMenu();
    if (link || !e.target.closest('.nav-more')) {
      document.querySelectorAll('details.nav-more[open]').forEach((d) => d.removeAttribute('open'));
    }
    if (link || !e.target.closest('.lang-menu')) {
      document.querySelectorAll('details.lang-menu[open]').forEach((d) => d.removeAttribute('open'));
    }
    if (link || !e.target.closest('.theme-menu')) {
      document.querySelectorAll('details.theme-menu[open]').forEach((d) => d.removeAttribute('open'));
    }
    /* Clic sur une carte : la vue est comptée en direct, même sans le
       bouton œil (le cœur et l'œil gardent leurs propres actions). */
    const card = e.target.closest('.card[data-type][data-id]');
    if (
      card &&
      !e.target.closest('[data-action="like-item"], [data-action="count-view"], [data-action="favorite"]')
    ) {
      trackCardView(card);
    }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    /* Les liens (menus, cartes) suivent leur href : on ne les intercepte pas. */
    if (el.tagName === 'A' && el.getAttribute('href')) return;
    e.preventDefault();
    onAction(el.dataset.action, el, e);
  });

  /* Lien d'évitement : avec une <base>, un href « #main » déclencherait une
     navigation. On fait défiler et on donne le focus à la cible directement. */
  document.querySelectorAll('[data-skip-to]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = document.querySelector(a.getAttribute('data-skip-to'));
      if (!target) return;
      e.preventDefault();
      target.setAttribute('tabindex', '-1');
      target.focus();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* Barre de progression : dock ET vue agrandie — même geste, même
     seekRatio() borné ; le calcul tient compte du sens RTL. */
  document.querySelectorAll('#p-seek, #np-seek').forEach((seek) => {
    const setFromEvent = (ev) => {
      const rect = seek.getBoundingClientRect();
      const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const rtl = document.documentElement.getAttribute('dir') === 'rtl';
      let ratio = (clientX - rect.left) / rect.width;
      if (rtl) ratio = 1 - ratio;
      seekRatio(ratio);
    };
    seek.addEventListener('pointerdown', (ev) => {
      seek.setPointerCapture?.(ev.pointerId);
      setFromEvent(ev);
    });
    seek.addEventListener('pointermove', (ev) => {
      if (ev.buttons) setFromEvent(ev);
    });
    /* Clavier : un slider ARIA doit répondre aux flèches et à Home/End.
       seekRatio() borne le ratio ; l'événement timeupdate qui suit repasse
       par updatePlayerUI()/paintNP() pour réécrire aria-valuenow et
       aria-valuetext (« 1:23 / 4:56 ») — pas de pourcentage nu. */
    seek.addEventListener('keydown', (ev) => {
      const audio = document.getElementById('rc-audio');
      const dur = audio && Number.isFinite(audio.duration) ? audio.duration : 0;
      const cur = Number(seek.getAttribute('aria-valuenow')) || 0;
      let next;
      switch (ev.key) {
        case 'ArrowLeft':
          next = cur - (dur ? (5 / dur) * 100 : 5);
          break;
        case 'ArrowRight':
          next = cur + (dur ? (5 / dur) * 100 : 5);
          break;
        case 'Home':
          next = 0;
          break;
        case 'End':
          next = 100;
          break;
        default:
          return;
      }
      ev.preventDefault();
      seekRatio(Math.max(0, Math.min(100, next)) / 100);
    });
  });

  document.querySelectorAll('#p-volume, #np-volume').forEach((volume) => {
    volume.addEventListener('input', () => setVolume(Number(volume.value)));
  });

  /* Changer de page referme les fenêtres : un résultat cliqué ne doit pas
     laisser la recherche ouverte par-dessus la page demandée. On écoute
     l'événement de route (URLs propres) et, en repli, le hash hérité. */
  window.addEventListener('rc:route', closeAllDialogs);
  window.addEventListener('hashchange', closeAllDialogs);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      /* Échap referme le calque du dessus : le dialogue s'il est ouvert,
         sinon #np. Chaque fermeture rend le focus à son ouvreur. */
      const dlg = document.querySelector('.dialog:not([hidden])');
      const np = document.getElementById('np');
      if (dlg) closeAllDialogs();
      else if (np && !np.hidden) closeNP();
      document.querySelectorAll('details.nav-more[open], details.lang-menu[open], details.theme-menu[open]').forEach((d) => d.removeAttribute('open'));
    }
    if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      openDialog('dlg-search');
    }
  });

  const searchForm = document.getElementById('search-form');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runSearch(document.getElementById('search-input').value.trim());
    });
  }

  /* Recherche à la frappe (300 ms) : on n'attend plus que l'utilisateur
     devine qu'il faut valider le formulaire. */
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    let timer = 0;
    searchInput.addEventListener('input', () => {
      clearTimeout(timer);
      const value = searchInput.value.trim();
      if (value.length < 2) {
        runSearch('');
        return;
      }
      timer = setTimeout(() => runSearch(value), 300);
    });
  }
}

/* ═══════════════════════ PWA ════════════════════════════════ */
let deferredPrompt = null;

function installApp() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt = null;
  } else {
    toast(t('install'));
  }
}

/**
 * Un service worker DÉJÀ INSTALLÉ continue de servir ses fichiers : celui de la
 * v1 (à la racine du site) couvre le dossier v2 et peut donc renvoyer du code
 * périmé — c'est une cause classique de « ça ne marche pas » après un
 * correctif. On désenregistre les workers étrangers au dossier v2.
 */
function dropForeignServiceWorkers() {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      const here = new URL('./', location.href).pathname;
      regs.forEach((reg) => {
        const scope = new URL(reg.scope).pathname;
        /* scope ancêtre du nôtre = service worker d'une autre application */
        if (here.startsWith(scope) && scope !== here) {
          reg.unregister();
        }
      });
    })
    .catch(() => {});
}

function bindPWA() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const btn = document.querySelector('[data-action="install"]');
    if (btn) btn.hidden = false;
  });
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;

  dropForeignServiceWorkers();

  /* En local, un service worker sert des fichiers en cache : on l'évite pour
     ne pas travailler sur du code périmé. Il n'est actif qu'en production. */
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (!isLocal) navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* ═══════════════════════ DÉMARRAGE ══════════════════════════ */
function initFooter() {
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
  const globe = document.querySelector('[data-action="toggle-lang"] [data-i18n-text]');
  if (globe) globe.textContent = langButtonLabel();
}

/* ── Compteur de visites : un seul « hit » par onglet / 30 min ──
   Le total reste juste sans transformer chaque navigation en écriture
   serveur. `sendBeacon` part sans bloquer le rendu et ne demande pas de
   réponse ; on retombe sur `fetch keepalive` là où l'API manque. */
const HIT_KEY = 'rc2.hit';
const HIT_TTL = 30 * 60 * 1000;

function trackVisit() {
  let last = 0;
  try { last = Number(sessionStorage.getItem(HIT_KEY)) || 0; } catch { /* mode privé */ }
  if (last && Date.now() - last < HIT_TTL) return;
  try { sessionStorage.setItem(HIT_KEY, String(Date.now())); } catch { /* mode privé */ }

  let href;
  try {
    const url = new URL(CONFIG.visitorsApi, document.baseURI);
    url.searchParams.set('action', 'hit');
    href = url.href;
  } catch {
    href = CONFIG.visitorsApi + '?action=hit';
  }

  try {
    if (navigator.sendBeacon && navigator.sendBeacon(href)) return;
  } catch { /* sendBeacon indisponible : on tente fetch */ }
  try {
    fetch(href, { credentials: 'same-origin', cache: 'no-store', keepalive: true }).catch(() => {});
  } catch { /* hors ligne : on ignore */ }
}

export function start() {
  setTheme(store.get(CONFIG.storage.theme, currentTheme()) || currentTheme());
  initLanguage();
  initPlayer();
  initFooter();
  bindDelegation();
  bindPWA();

  initRouter();

  /* Changement de piste → la live-bar se met à jour IMMÉDIATEMENT (retour local
     immédiat), puis se réconcilie avec l'état serveur une fois la ligne écrite.
     Sans cela, il fallait attendre le prochain sondage (jusqu'à 30 s). */
  let liveKey = '';
  window.addEventListener('rc:player', (e) => {
    updatePlayerUI(e.detail);
    const cur = e.detail.current;
    const key = cur ? cur.type + ':' + cur.id : '';
    if (key === liveKey) return;
    liveKey = key;
    const track = document.getElementById('live-track');
    if (cur && track) {
      if (isJingleTrack(cur)) {
        track.dataset.sig = 'jingle:' + getLang();
        paintLiveRow(track, [jingleChip()]);
      } else {
        paintLiveRow(track, [liveChip({ type: cur.type, title: cur.title, artist: cur.artist })]);
      }
      syncLiveHeight();
    }
    /* Deux tentatives : la première dès que l'écriture serveur est probable,
       la seconde en filet de sécurité (réseau lent). */
    setTimeout(refreshLiveBar, 800);
    setTimeout(refreshLiveBar, 3000);
  });
  let liveResizeTimer = 0;
  window.addEventListener('resize', () => {
    syncPlayerHeight();
    syncHeaderHeight();
    syncLiveHeight();
    syncBottomNavHeight();
    syncDedicaceHeight();
    /* Rotation / changement de largeur : la rangée « En ce moment » se
       recalcule (défilement ou non) pour garder le jingle cliquable. */
    clearTimeout(liveResizeTimer);
    liveResizeTimer = setTimeout(() => {
      const t = document.getElementById('live-track');
      if (t) t.dataset.sig = '';
      refreshLiveBar();
    }, 200);
  });
  syncHeaderHeight();
  syncLiveHeight();
  syncDedicaceHeight();
  buildMobileNav();
  updatePlayerUI(snapshot());

  /* Barre basse : rehaussement à la rotation des vues + mesures initiales
     (l'événement de la toute première route est déjà parti derrière nous). */
  window.addEventListener('rc:route', (e) => highlightBottomNav(e && e.detail && e.detail.path));
  syncBottomNavHeight();
  highlightBottomNav(location.pathname);

  window.addEventListener('rc:lang', () => {
    refreshTitle();
    initFooter();
    /* La langue fait partie de la signature du ticker : forcer=true rejoue
       les pastilles « en ce moment » ET le libellé « auditeur(s) » dans
       la nouvelle langue, sans dépendre du prochain sondage (30 s). */
    refreshLiveBar();
    refreshPageListeners();
    /* Le CONTENU DYNAMIQUE (titres de cartes « Émission n°… », dates au bon
       format, libellés des panneaux, piles sauvegardées) est composé avec
       `t()` au moment du rendu : ne traduire que les nœuds [data-i18n] du
       document laissait tous ces textes dans la langue précédente (« juste
       certains textes sont traduits »). On rejoue la vue courante pour que
       tout repasse par le dictionnaire, et on rafraîchit le lecteur. */
    updatePlayerUI(snapshot());
    renderRoute();
    refreshDedicaceTicker(true);
  });

  /* Rafraîchissements périodiques : on garde les intervalles mais on
     suspend les appels réseau quand l'onglet est masqué (économie de ~4
     requêtes/minute/onglet), avec un rafraîchissement immédiat au retour. */
  const whenVisible = (fn) => () => { if (!document.hidden) fn(); };
  const liveTick = whenVisible(refreshLiveBar);
  const dedicaceTick = whenVisible(refreshDedicaceTicker);
  const listenersTick = whenVisible(refreshPageListeners);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      refreshLiveBar();
      refreshDedicaceTicker();
      refreshPageListeners();
    }
  });

  refreshLiveBar();
  setInterval(liveTick, CONFIG.liveInterval);
  refreshDedicaceTicker();
  setInterval(dedicaceTick, CONFIG.liveInterval);

  /* Compteur par page : à chaque entrée de vue, puis à chaque cycle 30 s —
     un POST léger qui compte des lignes fraîches d'active_tracks. */
  window.addEventListener('rc:route', refreshPageListeners);
  refreshPageListeners();
  setInterval(listenersTick, CONFIG.liveInterval);

  trackVisit();

  /* Amorce : le lecteur démarre masqué, la barre « en ce moment » se remplit. */
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();

