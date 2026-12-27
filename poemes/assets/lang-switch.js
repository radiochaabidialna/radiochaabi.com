/**
 * Switch langue poemes — cookie + ?lang= + reload
 */
(function () {
  function setCookie(name, value, days) {
    var max = days ? ';max-age=' + (days * 86400) : '';
    document.cookie = name + '=' + encodeURIComponent(value) + max + ';path=/;SameSite=Lax';
  }
  function apply(lang) {
    lang = String(lang || 'fr').toLowerCase().slice(0, 2);
    if (['fr', 'ar', 'en'].indexOf(lang) < 0) lang = 'fr';
    setCookie('chaabi_lang', lang, 365);
    try { localStorage.setItem('chaabi_lang', lang); } catch (e) {}
    try {
      var u = new URL(window.location.href);
      u.searchParams.set('lang', lang);
      // Force navigation (évite cache bfcache)
      window.location.replace(u.toString());
    } catch (e2) {
      window.location.search = 'lang=' + lang;
    }
  }
  function boot() {
    document.querySelectorAll('[data-qac-lang]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        apply(btn.getAttribute('data-qac-lang'));
      });
    });
    // Debug console
    try {
      var m = document.cookie.match(/(?:^|; )chaabi_lang=([^;]*)/);
      console.info('[poemes] cookie langue=', m ? decodeURIComponent(m[1]) : '(aucun)',
        'url lang=', new URLSearchParams(location.search).get('lang'));
    } catch (e3) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
