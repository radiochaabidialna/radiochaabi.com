/**
 * Actions cartes qacidates : vue, like, favori, partage
 * Sans dépendre du site principal.
 */
(function () {
  function apiUrl(action) {
    // relative to poemes/ → ../api if exists, else local no-op
    var base = (document.body && document.body.getAttribute('data-api')) || '../api/radiochaabi.php';
    return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'action=' + encodeURIComponent(action);
  }

  function post(action, data) {
    var body = new URLSearchParams();
    Object.keys(data || {}).forEach(function (k) { body.set(k, data[k]); });
    return fetch(apiUrl(action), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: body.toString(),
      credentials: 'same-origin'
    }).then(function (r) { return r.json().catch(function () { return null; }); }).catch(function () { return null; });
  }

  function favKey(type, id) { return type + ':' + id; }

  function getFavs() {
    try { return JSON.parse(localStorage.getItem('chaabi_favs') || '[]'); } catch (e) { return []; }
  }
  function setFavs(arr) {
    try { localStorage.setItem('chaabi_favs', JSON.stringify(arr)); } catch (e) {}
  }

  function onClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var type = btn.getAttribute('data-type') || 'qacidate';
    var id = btn.getAttribute('data-id');
    if (!id) return;

    if (action === 'count-view') {
      e.preventDefault();
      e.stopPropagation();
      var n = btn.querySelector('[data-role="views"]');
      post('view_media', { type: type, id: id }).then(function (res) {
        if (n && res && (res.views != null || (res.data && res.data.views != null))) {
          n.textContent = String(res.views != null ? res.views : res.data.views);
        } else if (n) {
          n.textContent = String((parseInt(n.textContent, 10) || 0) + 1);
        }
      });
      return;
    }

    if (action === 'like-item') {
      e.preventDefault();
      e.stopPropagation();
      var pressed = btn.getAttribute('aria-pressed') === 'true';
      btn.setAttribute('aria-pressed', pressed ? 'false' : 'true');
      var n = btn.querySelector('[data-role="likes"]');
      post('like_media', { type: type, id: id, delta: pressed ? -1 : 1 }).then(function (res) {
        if (n && res && (res.likes != null || (res.data && res.data.likes != null))) {
          n.textContent = String(res.likes != null ? res.likes : res.data.likes);
        } else if (n) {
          var cur = parseInt(n.textContent, 10) || 0;
          n.textContent = String(Math.max(0, cur + (pressed ? -1 : 1)));
        }
      });
      return;
    }

    if (action === 'favorite') {
      e.preventDefault();
      e.stopPropagation();
      var key = favKey(type, id);
      var favs = getFavs();
      var i = favs.indexOf(key);
      if (i >= 0) {
        favs.splice(i, 1);
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = '☆';
      } else {
        favs.push(key);
        btn.setAttribute('aria-pressed', 'true');
        btn.textContent = '★';
      }
      setFavs(favs);
      return;
    }

    if (action === 'share') {
      e.preventDefault();
      e.stopPropagation();
      var url = btn.getAttribute('data-url') || location.href;
      var title = btn.getAttribute('data-title') || document.title;
      if (navigator.share) {
        navigator.share({ title: title, url: url }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          var t = btn.textContent;
          btn.textContent = '✓';
          setTimeout(function () { btn.textContent = t; }, 1200);
        });
      } else {
        prompt('Lien :', url);
      }
    }
  }

  function syncFavs() {
    var favs = getFavs();
    document.querySelectorAll('[data-action="favorite"]').forEach(function (btn) {
      var key = favKey(btn.getAttribute('data-type') || 'qacidate', btn.getAttribute('data-id'));
      var on = favs.indexOf(key) >= 0;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '★' : '☆';
    });
  }

  document.addEventListener('click', onClick);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncFavs);
  } else {
    syncFavs();
  }
})();
