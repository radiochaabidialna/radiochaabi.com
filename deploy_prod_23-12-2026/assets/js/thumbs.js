/* =========================================================
   Radio Chaabi v2 — miniatures WebP des cartes
   Les originaux (jusqu'à plusieurs Mo) ne sont plus chargés dans
   les cartes : tools/cards_thumbs.py génère des variantes légères
   dans media/t/<dossier>/<fichier>-<largeur>.webp.

   Le nom reprend le chemin d'origine (sans media/) :
     media/img_artistes/abdelhamid ababsa.webp
       → media/t/img_artistes/abdelhamid ababsa.webp-320.webp
     media/img_qacidates/<slug>.webp
       → media/t/img_qacidates/<slug>.webp-320.webp
   Les manuscrits (img_qacidates/…) gardent leurs originaux.
   ========================================================= */

export function thumbPath(path, w = 320) {
  if (!path) return '';
  const rel = String(path).trim().replace(/^\/+/, '');
  if (!rel || /^(https?:|data:)/i.test(rel)) return '';
  /* Manuscrits et miniatures déjà ciblées : on ne touche pas. */
  if (rel.startsWith('img_qacidates/') || rel.startsWith('media/t/')) return '';
  const clean = rel.replace(/^(music|media)\//, '');
  if (!/\.(jpe?g|png|gif|webp)$/i.test(clean)) return '';
  return 'media/t/' + clean + '-' + w + '.webp';
}

/* Chaque URL de srcset est encodée : un nom de fichier avec espace
   (« abdelhamid ababsa.webp-320.webp ») cassait la liste (le navigateur
   lisait « abdelhamid » puis « ababsa.webp-320.webp 320w » comme un
   descripteur inconnu et ignorait l'image). */
function encodePath(url) {
  return url.split('/').map(encodeURIComponent).join('/');
}

export function thumbSrcset(path, widths = [160, 320, 640]) {
  if (!thumbPath(path, 320)) return '';
  return widths.map((w) => encodePath(thumbPath(path, w)) + ' ' + w + 'w').join(', ');
}

/* Une miniature absente (nouvelle image pas encore convertie) : on
   réessaie UNE fois avec l'original (data-fallback), puis on laisse
   le gestionnaire des cartes afficher la vignette de repli. */
if (typeof document !== 'undefined') {
  document.addEventListener(
    'error',
    (e) => {
      const t = e.target;
      if (!t || t.tagName !== 'IMG') return;
      const fb = t.getAttribute('data-fallback');
      if (!fb) return;
      t.removeAttribute('data-fallback');
      t.removeAttribute('srcset');
      t.src = fb;
      e.stopImmediatePropagation();
    },
    true
  );
}
