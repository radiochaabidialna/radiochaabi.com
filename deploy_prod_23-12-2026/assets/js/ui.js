/* =========================================================
   Radio Chaabi v2 — UTILITAIRES D'INTERFACE
   Toast et dialogues : une seule implémentation pour tout le site
   (avant : 3 systèmes concurrents et des styles inline).
   ========================================================= */

let toastHandle = null;

/** Affiche un message bref en bas d'écran. */
export function toast(message) {
  const host = document.getElementById('toast');
  if (!host) return;
  host.innerHTML = '<span class="toast__msg"></span>';
  host.querySelector('.toast__msg').textContent = message;
  host.hidden = false;
  host.setAttribute('role', 'status');
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => {
    host.hidden = true;
    host.innerHTML = '';
  }, 3200);
}

/* ── Dialogues et calques modaux ────────────────────────
   Deux calques : les dialogues (.dialog : recherche, etc.) et la vue
   « En ce moment » (#np). Chacun a le même traitement : piège de focus
   (Tab / Maj+Tab restent dedans), Échap referme, et le focus revient au
   bouton qui a ouvert le calque. Le reste de la page n'est pas tabulable
   pendant ce temps (inert). */
let lastFocused = null;
let activeDialog = null;
let npOpener = null;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root) {
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter((el) => !el.hidden && el.getClientRects().length);
}

/** Éléments du fond rendus inertes quand un calque est ouvert : tout le
    corps sauf les calques (#np, .dialog), le toast et les scripts. */
function setInert(on) {
  Array.from(document.body.children).forEach((el) => {
    if (el.tagName === 'SCRIPT' || el.id === 'np' || el.id === 'toast' || el.classList.contains('dialog')) return;
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  });
}

/** Calque modal du dessus : le dialogue ouvert, sinon #np. */
function activeLayer() {
  if (activeDialog) return document.getElementById(activeDialog);
  const np = document.getElementById('np');
  return np && !np.hidden ? np : null;
}

/* Piège de focus : Tab / Maj+Tab bouclent dans le calque actif. Le focus
   peut être sur <body> ou sur le fond inerte (inert ne déplace pas toujours
   le focus) : on le renvoie alors au premier élément. */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const layer = activeLayer();
  if (!layer) return;
  const items = focusables(layer);
  if (!items.length) {
    e.preventDefault();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  const inside = layer.contains(active);
  if (!inside || (e.shiftKey ? active === first : active === last)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
});

export function openDialog(id) {
  const dlg = document.getElementById(id);
  if (!dlg) return;
  lastFocused = document.activeElement;
  activeDialog = id;
  dlg.hidden = false;
  document.body.classList.add('has-dialog');
  setInert(true);
  const focusable = dlg.querySelector('[autofocus]') || focusables(dlg)[0];
  if (focusable) focusable.focus();
}

/** Ferme tous les dialogues et rend le focus à leur ouvreur. */
function finishDialogs() {
  activeDialog = null;
  document.body.classList.remove('has-dialog');
  const np = document.getElementById('np');
  if (!np || np.hidden) setInert(false);
  const back = lastFocused;
  lastFocused = null;
  if (back && back.isConnected && back.focus) back.focus();
}

export function closeDialog(id) {
  const dlg = id ? document.getElementById(id) : document.querySelector('.dialog:not([hidden])');
  if (!dlg || dlg.hidden) return;
  dlg.hidden = true;
  finishDialogs();
}

export function closeAllDialogs() {
  const open = document.querySelectorAll('.dialog:not([hidden])');
  if (!open.length) {
    /* Aucun dialogue ouvert : on ne touche pas au focus (Échap peut
       fermer #np en même temps). */
    return;
  }
  open.forEach((d) => { d.hidden = true; });
  finishDialogs();
}

/* ── Vue « En ce moment » (#np) : même piège, même retour du focus ── */
export function openModalLayer(el, opener) {
  if (!el) return;
  npOpener = opener || document.activeElement;
  el.hidden = false;
  document.documentElement.classList.add('np-open');
  setInert(true);
}
export function closeModalLayer(el) {
  if (!el || el.hidden) return;
  el.hidden = true;
  document.documentElement.classList.remove('np-open');
  if (!activeDialog) setInert(false);
  const back = npOpener;
  npOpener = null;
  if (back && back.isConnected && back.focus) back.focus();
}
