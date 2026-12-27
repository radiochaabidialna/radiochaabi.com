(function () {
  var input = document.getElementById('gloss-filter');
  var sections = document.getElementById('gloss-sections');
  var empty = document.getElementById('gloss-empty');
  var countEl = document.getElementById('gloss-count');
  if (!sections) return;
  var cards = Array.prototype.slice.call(sections.querySelectorAll('.gloss-card'));
  var letterBlocks = Array.prototype.slice.call(sections.querySelectorAll('.gloss-letter'));
  var alphaLinks = Array.prototype.slice.call(document.querySelectorAll('.alpha-index__letter'));
  function applyFilter() {
    var q = (input && input.value ? input.value : '').trim().toLowerCase();
    var visible = 0;
    cards.forEach(function (card) {
      var mot = card.getAttribute('data-mot') || '';
      var ex = card.getAttribute('data-ex') || '';
      var ok = !q || mot.indexOf(q) !== -1 || ex.indexOf(q) !== -1;
      card.hidden = !ok;
      if (ok) visible++;
    });
    letterBlocks.forEach(function (block) {
      var any = block.querySelectorAll('.gloss-card:not([hidden])').length > 0;
      block.hidden = !any;
      var letter = block.getAttribute('data-letter');
      alphaLinks.forEach(function (a) {
        if (a.getAttribute('data-letter') === letter) a.classList.toggle('is-disabled', !any);
      });
    });
    if (empty) empty.hidden = visible > 0;
    if (countEl) countEl.textContent = visible + ' terme' + (visible > 1 ? 's' : '') + (q ? ' (filtre)' : '');
  }
  if (input) {
    var t;
    input.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(applyFilter, 120);
    });
  }
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var letter = en.target.getAttribute('data-letter');
        alphaLinks.forEach(function (a) {
          a.classList.toggle('is-active', a.getAttribute('data-letter') === letter);
        });
      });
    }, { rootMargin: '-20% 0px -60% 0px', threshold: 0 });
    letterBlocks.forEach(function (b) { obs.observe(b); });
  }
})();
