/* =========================================================
   Radio Chaabi v2 — Amorçage du thème et de la langue
   Script CLASSIQUE (non module), placé dans <head> avant la
   première peinture : évite le « flash » de thème clair/sombre.
   Aucun style inline n'est injecté, donc compatible CSP stricte.
   ========================================================= */
(function () {
  'use strict';

  var THEMES = ['vertige', 'dark', 'light', 'ios', 'casbah', 'blanche'];
  var root = document.documentElement;

  function read(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v ? v.replace(/^"|"$/g, '') : fallback;
    } catch (e) {
      return fallback;
    }
  }

  /* Défaut : « vertige », le thème classique Radio Chaabi (rouge / bleu marine). */
  var theme = read('rc2.theme', 'vertige');
  if (THEMES.indexOf(theme) === -1) theme = 'vertige';
  root.setAttribute('data-theme', theme);

  var lang = read('rc2.lang', 'fr');
  if (lang !== 'ar' && lang !== 'en') lang = 'fr';
  root.setAttribute('lang', lang);
  root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');

  /* Couleur de la barre d'adresse aux couleurs du thème actif.
     Table publique = source unique pour app.js (setTheme) : plus deux valeurs
     divergentes pour un même thème. Alignée sur tokens.css (--bg). */
  var COLORS = {
    vertige: '#1e3a5f', dark: '#10131a', light: '#f2f7f5', ios: '#eef1fb',
    casbah: '#0a1b31', blanche: '#fbf8f0'
  };
  window.RC_THEME_COLORS = COLORS;
  /* Liste publique = source unique pour app.js (menu, cycle de thème). */
  window.RC_THEMES = THEMES;
  var meta =     document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', COLORS[theme] || COLORS.vertige);

  /* Feuille des thèmes « maquettes » (Casbah, Alger la Blanche) : chargée
     seulement pour ces deux thèmes. Hors du bundle site.css, elle ne pèse
     plus sur le premier rendu des thèmes classiques. Toutes ses règles sont
     préfixées par data-theme, et le lien arrive après site.css dans l'ordre
     de cascade. app.js réutilise cette fonction via window.RC_LOAD_MAQUETTES. */
  function chargerMaquettes() {
    if (document.getElementById('rc-mq-css')) return;
    var l = document.createElement('link');
    l.id = 'rc-mq-css';
    l.rel = 'stylesheet';
    l.href = 'assets/css/theme-maquettes.css?v=20261228h';
    document.head.appendChild(l);
  }
  window.RC_LOAD_MAQUETTES = chargerMaquettes;
  if (theme === 'casbah' || theme === 'blanche') chargerMaquettes();

  /* Image LCP du héros de démarrage : celle de heroHTML() (accueil-cafe), préchargée
     seulement quand ce héros peut s'afficher. Casbah et Blanche ont leur propre
     héros et masquent celui-ci : inutile de télécharger cette image chez eux. */
  if (theme !== 'casbah' && theme !== 'blanche') {
    var pl = document.createElement('link');
    pl.rel = 'preload';
    pl.as = 'image';
    pl.href = 'media/news_hero/accueil-cafe-1280.webp';
    pl.setAttribute('imagesrcset', 'media/news_hero/accueil-cafe-640.webp 640w, media/news_hero/accueil-cafe-1280.webp 1280w, media/news_hero/accueil-cafe.webp 1600w');
    pl.setAttribute('imagesizes', '100vw');
    pl.setAttribute('fetchpriority', 'high');
    document.head.appendChild(pl);
  }
})();
