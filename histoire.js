/* =========================================================
   Radio Chaabi — histoire.html (Mémoire du Chaâbi)
   Sélecteur FR / عربي / EN.
   - Langue par défaut = celle du site principal (localStorage « rc2.lang »)
   - Le choix est mémorisé dans la même clé : les deux restent synchrones.
   - RTL automatique pour l'arabe (dir sur <html>).
   CSP-safe : aucun code inline, ce fichier est servi en « self ».
   ========================================================= */
(function () {
  'use strict';

  var LANGS = ['fr', 'ar', 'en'];
  var KEY = 'rc2.lang';
  /* Les trois blocs de langue vivent dans un unique <main> : on ne rend
     visible que celui de la langue courante (un seul repère pour les lecteurs
     d'écran, et plus de contenu arabe/en tabulable quand on est en FR). */
  var blocks = document.querySelectorAll('[data-lang-block]');

  function readStored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function writeStored(lang) {
    try { localStorage.setItem(KEY, lang); } catch (e) { /* mode privé */ }
  }

  function apply(lang) {
    if (LANGS.indexOf(lang) === -1) lang = 'fr';
    document.body.setAttribute('data-lang', lang);
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    for (var j = 0; j < blocks.length; j++) {
      blocks[j].hidden = blocks[j].getAttribute('data-lang-block') !== lang;
    }
    var btns = document.querySelectorAll('.lang-switch [data-set-lang]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-set-lang') === lang;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  var saved = readStored();
  apply(saved || 'fr');

  document.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== document.body && !(t.getAttribute && t.getAttribute('data-set-lang'))) {
      t = t.parentNode;
    }
    if (!t || t === document.body) return;
    var lang = t.getAttribute('data-set-lang');
    apply(lang);
    writeStored(lang);
  });

  /* Lien d'évitement : même geste que sur index.html — on donne le focus à
     <main> plutôt que de seulement défiler. */
  var skip = document.querySelector('[data-skip-to]');
  if (skip) {
    skip.addEventListener('click', function (e) {
      var target = document.querySelector(skip.getAttribute('data-skip-to'));
      if (!target) return;
      e.preventDefault();
      target.setAttribute('tabindex', '-1');
      target.focus();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
})();

/* ── Thème ──────────────────────────────────────────────
   Fusion de l'ancien histoire-theme.js : le bouton est désormais une balise
   HTML statique dans histoire.html, ce bloc ne gère que le comportement.
   Mêmes clés que theme-boot.js / app.js (dont le thème « nuit »). */
(function () {
  'use strict';

  var THEMES = ['vertige', 'dark', 'light', 'ios', 'glass', 'nuit', 'casbah', 'blanche'];
  var KEY = 'rc2.theme';
  var root = document.documentElement;
  var btn = document.querySelector('[data-theme-toggle]');

  function read() {
    try { return (localStorage.getItem(KEY) || '').replace(/^"|"$/g, ''); } catch (e) { return ''; }
  }
  /* Même format que app.js (store.set) : chaîne JSON entre guillemets. */
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function isDark(v) {
    return v === 'dark' || v === 'glass' || v === 'nuit' || v === 'casbah';
  }
  function current() {
    var v = root.getAttribute('data-theme');
    return THEMES.indexOf(v) === -1 ? 'vertige' : v;
  }
  function apply(v, save) {
    if (THEMES.indexOf(v) === -1) v = 'vertige';
    root.setAttribute('data-theme', v);
    var colors = window.RC_THEME_COLORS || { vertige: '#1e3a5f', dark: '#10131a', light: '#f2f7f5' };
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', colors[v] || colors.vertige);
    if (save) write(v);
    if (btn) {
      var dark = isDark(v);
      btn.title = dark ? 'Passer en clair' : 'Passer en sombre';
      var label = btn.querySelector('[data-theme-label]');
      if (label) label.textContent = dark ? 'Clair' : 'Sombre';
    }
  }

  if (btn) {
    btn.addEventListener('click', function () {
      apply(isDark(current()) ? 'light' : 'dark', true);
    });
  }
  window.addEventListener('storage', function (e) {
    if (e.key === KEY && e.newValue) apply(String(e.newValue).replace(/^"|"$/g, ''), false);
  });

  /* Ne pas écraser une préférence valide posée par theme-boot.js. */
  var saved = read();
  apply(THEMES.indexOf(saved) !== -1 ? saved : current(), false);
})();
