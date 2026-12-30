/* VUES — fiches qacidates et facettes. Chargé à la demande par router.js. */

import { CONFIG, field, esc, humanDate, mediaUrl, store, getLang, slugify } from './config.js?v=64';
import { thumbPath } from './thumbs.js?v=3';
import { t, applyI18n } from './i18n.js?v=92';
import { api, asList, pagination, fireAndForget } from './api.js?v=54';
import {
  gridHTML,
  emptyHTML,
  skeletonHTML,
  starsHTML,
  icon,
  toTrack,
  toTracks,
  rowHTML,
  cardHTML,
  countersHTML,
  guestHref,
  registerList,
} from './cards.js?v=76';
import { favoritesList, historyList } from './player.js?v=68';
import { toast } from './ui.js?v=64';
import { bioHTML, bylineHTML, commentHTML, emitMeta, fill, head, isArabic, isNotFoundError, isRepertoire, lines, loadGrid, mount, pageHeroHTML, pickBio, pickLang, qacNavHTML, renderBrowse, renderNotFoundView, sectionBlock, statChip } from './views-core.js?v=116';

const FACT_ICON = {
  'fa-feather': '🪶', 'fa-dove': '🕊️', 'fa-music': '🎵', 'fa-guitar': '🎸',
  'fa-users': '👥', 'fa-user': '👤', 'fa-balance-scale': '⚖️', 'fa-clock': '🕰️',
  'fa-heart': '❤️', 'fa-fire': '🔥', 'fa-book': '📖', 'fa-scroll': '📜',
  'fa-star': '⭐', 'fa-moon': '🌙', 'fa-sun': '☀️', 'fa-crown': '👑',
  'fa-language': '🔤', 'fa-map': '🗺️', 'fa-quote-right': '❞', 'fa-lightbulb': '💡',
};

function iconFor(name) {
  return FACT_ICON[String(name || '').trim()] || '❖';
}

function factsHTML(facts) {
  if (!Array.isArray(facts) || !facts.length) return '';
  return (
    '<div class="facts">' +
    facts
      .map(
        (f) =>
          '<div class="panel"><p class="fact__label">' +
          esc(iconFor(f.icone)) +
          ' ' +
          esc(f.titre || '') +
          '</p><p class="fact__value">' +
          esc(f.valeur || '') +
          '</p></div>'
      )
      .join('') +
    '</div>'
  );
}

/** Découpe un texte en lignes non vides (les vers d'un poème). */
function segBlocks(sec, lang) {
  const parsed = Array.isArray(sec['contenu_' + lang + '_parsed']) ? sec['contenu_' + lang + '_parsed'] : [];
  const blocks = [];
  /* Un même bloc peut contenir plusieurs paragraphes : les textes anglais sont
     enregistrés avec des séparateurs CRLF, les français avec des lignes vides.
     Sans ce découpage, `chantHTML` écrit un seul <p> par bloc et le navigateur
     recolle tous les paragraphes en un pavé. `lines()` normalise déjà CRLF → LF
     puis coupe sur les retours à la ligne (les lignes vides disparaissent). */
  const push = (type, text) => {
    lines(text).forEach((p) => blocks.push({ type, text: p }));
  };
  parsed.forEach((b) => {
    if (typeof b === 'string') {
      push('normal', b);
      return;
    }
    if (!b) return;
    push(b.type === 'refrain' ? 'refrain' : 'normal', b.texte || b.text || '');
  });
  if (!blocks.length) {
    push('normal', sec['contenu_' + lang + '_text']);
  }
  return blocks;
}

/** Blocs français (raccourci : très utilisé). */
function frBlocks(sec) {
  return segBlocks(sec, 'fr');
}

/** Sommaire cliquable — des boutons : le routeur v2 occupe déjà le hash. */
function chapitresHTML(sections) {
  if (!Array.isArray(sections) || sections.length < 2) return '';
  return (
    '<nav class="chapitres" aria-label="' + esc(t('chapters')) + '">' +
    '<span class="chapitres__lead">' + esc(t('chapters')) + '</span>' +
    sections
      .map((s, i) => {
        const num = s.numero || i + 1;
        const picked = pickLang(s, 'label');
        const lbl = String((picked && picked.text) || s.label_ar || '').trim() || t('chant') + ' ' + num;
        return (
          '<button type="button" class="chap-btn" data-target="chant-' + esc(num) + '" title="' + esc(lbl) + '">' +
          '<span class="chap-btn__num">' + (i + 1) + '</span>' +
          '<span class="chap-btn__t truncate">' + esc(lbl) + '</span></button>'
        );
      })
      .join('') +
    '</nav>'
  );
}

/**
 * Refrain : arabe (dominant) puis la TRADUCTION dans la langue active.
 * L'arabe reste toujours affiché (c'est le texte source) ; la seconde colonne
 * suit la langue courante — français par défaut, anglais en anglais.
 */
function refrainHTML(q) {
  const ar = lines(q.refrain_ar);
  /* On n'affiche jamais l'arabe en double : la traduction est FR ou EN. */
  const order = getLang() === 'en' ? ['refrain_en', 'refrain_fr'] : ['refrain_fr', 'refrain_en'];
  let labelKey = 'readmode_fr';
  let tr = [];
  for (const key of order) {
    const v = q[key];
    if (v && String(v).trim()) {
      tr = lines(v);
      labelKey = key === 'refrain_en' ? 'readmode_en' : 'readmode_fr';
      break;
    }
  }
  if (!ar.length && !tr.length) return '';
  let html =
    '<section class="refrain" aria-label="' + esc(t('refrain_label')) + '">' +
    '<p class="refrain__label">' + esc(t('refrain_label')) + '</p><div class="refrain__grid' +
    /* Refrain non traduit : une seule colonne, la carte reste pleine largeur. */
    (ar.length && tr.length ? '' : ' refrain__grid--single') +
    '">';
  if (ar.length) {
    /* `--ar` : marqueur qui fixe l'arabe à DROITE en multi-colonnes (CSS). */
    html +=
      '<div class="refrain__col refrain__col--ar"><h3>' + esc(t('readmode_ar')) + '</h3><div class="refrain__ar" dir="rtl" lang="ar">' +
      ar.map((l) => '<p>' + esc(l) + '</p>').join('') + '</div></div>';
  }
  if (tr.length) {
    html +=
      /* La traduction est toujours FR/EN (langues LTR) : on force `dir` pour
         que la ponctuation ne soit pas inversée par un contexte RTL. */
      '<div class="refrain__col refrain__col--tr"><h3>' + esc(t(labelKey)) + '</h3><div class="refrain__fr" dir="ltr">' +
      tr.map((l) => '<p>' + esc(l) + '</p>').join('') + '</div></div>';
  }
  return html + '</div></section>';
}

/** Un chant : feuillet arabe (texte ou manuscrit) + feuillet français. */
function chantHTML(sec, index) {
  const num = sec.numero || index + 1;
  const arLines = lines(sec.contenu_ar);
  const fr = frBlocks(sec);
  const imgs = Array.isArray(sec.images) ? sec.images : [];
  /* Scans joints à part par l'API quand le texte arabe existe : le manuscrit
     reste consultable, replié sous les feuillets. */
  const manus = Array.isArray(sec.manuscripts) ? sec.manuscripts : [];
  const arIsImage = !!sec.ar_is_image || (!arLines.length && imgs.length);

  /* Vignettes de manuscrit — même gabarit pour le feuillet « scan seul » et
     pour le bloc replié. */
  const manuscriptHTML = (list) =>
    !list.length
      ? ''
      : '<div class="leaf__manuscript">' +
        list
          .map((im, k) => {
            const src = typeof im === 'string' ? im : im.src || im.url || '';
            return (
              '<figure><img src="' + esc(mediaUrl(src)) + '" alt="" loading="lazy" decoding="async"><figcaption>' +
              (k + 1) + '/' + list.length + '</figcaption></figure>'
            );
          })
          .join('') +
        '</div>';
  const imgsHTML = manuscriptHTML(imgs);

  let head = '<div class="chant__head"><span class="chant__num">' + esc(t('chant')) + ' ' + num + '</span>';
  if (sec.label_ar) head += '<p class="chant__label-ar" dir="rtl" lang="ar">' + esc(sec.label_ar) + '</p>';
  /* Libellé de section dans la langue active (anglais → label_en). */
  const labelAlt = getLang() === 'en' ? sec.label_en || sec.label_fr : sec.label_fr;
  if (labelAlt) head += '<h3 class="chant__label-fr">' + esc(labelAlt) + '</h3>';
  head += '</div>';

  let arLeaf;
  if (arLines.length) {
    arLeaf =
      '<div class="leaf leaf--ar"><span class="leaf__tag">العربية</span><div class="leaf__body" dir="rtl" lang="ar">' +
      arLines.map((l) => '<p>' + esc(l) + '</p>').join('') +
      '</div></div>';
  } else if (arIsImage) {
    arLeaf =
      '<div class="leaf leaf--ar is-empty"><span class="leaf__tag">' + esc(t('manuscript')) + '</span>' +
      '<p class="manuscript-note">' + esc(t('manuscript_note')) + '</p>' + imgsHTML + '</div>';
  } else {
    arLeaf =
      '<div class="leaf leaf--ar is-empty"><span class="leaf__tag">العربية</span><p class="leaf__empty">النص العربي غير متوفر.</p></div>';
  }
  /* Manuscrit : affiché SEUL quand le texte arabe n'a pas été saisi, et
     REPLIÉ sous les feuillets quand les deux existent — la saisie de l'arabe
     ne doit pas faire disparaître le scan d'origine, pas plus qu'elle ne doit
     doubler la hauteur du feuillet arabe. */
  const manuscriptBlock =
    arLines.length && manus.length
      ? '<details class="chant__manuscript"><summary>' + esc(t('manuscript')) +
        '</summary>' + manuscriptHTML(manus) + '</details>'
      : '';

  const frLeaf = fr.length
    ? '<div class="leaf leaf--fr"><span class="leaf__tag">' + esc(t('readmode_fr')) + '</span><div class="leaf__body" dir="ltr">' +
      fr.map((b) => '<p>' + esc(b.text) + '</p>').join('') + '</div></div>'
    : '<div class="leaf leaf--fr is-empty"><span class="leaf__tag">' + esc(t('readmode_fr')) + '</span><p class="leaf__empty">' + esc(t('empty')) + '</p></div>';

  /* Troisième feuillet : anglais, présent seulement si la section est traduite. */
  const en = segBlocks(sec, 'en');
  const enLeaf = en.length
    ? '<div class="leaf leaf--en"><span class="leaf__tag">' + esc(t('readmode_en')) + '</span><div class="leaf__body" dir="ltr" lang="en">' +
      en.map((b) => '<p>' + esc(b.text) + '</p>').join('') + '</div></div>'
    : '';

  return (
    '<section class="chant" id="chant-' + esc(num) + '">' + head + '<div class="leaves' + (enLeaf ? ' leaves--3' : '') + '">' + arLeaf + frLeaf + enLeaf + '</div>' + manuscriptBlock + '</section>'
  );
}

function namesHTML(noms) {
  if (!Array.isArray(noms) || !noms.length) return '';
  const lang = getLang();
  const ar = lang === 'ar';
  return (
    '<div class="names-grid">' +
    noms
      .map((n) => {
        const name = ar ? n.nom_ar || n.nom_fr : n.nom_fr || n.nom_ar;
        const alt = ar ? n.nom_fr : n.nom_ar;
        const desc = ar
          ? n.description_ar || n.description_fr
          : lang === 'en'
          ? n.description_en || n.description_fr || n.description_ar
          : n.description_fr || n.description_ar;
        return (
          '<div class="name-card"><span class="name-card__emoji" aria-hidden="true">' +
          esc(n.emoji || '❖') +
          '</span><span class="name-card__main"><span class="name-card__fr">' +
          esc(name || '') +
          (alt && alt !== name ? ' · ' + esc(alt) : '') +
          '</span>' +
          (desc ? '<span class="name-card__desc"> ' + esc(desc) + '</span>' : '') +
          '</span></div>'
        );
      })
      .join('') +
    '</div>'
  );
}

function pagerHTML(nav) {
  if (!nav || (!nav.prev_slug && !nav.next_slug)) return '';
  let html = '<div class="pager">';
  html += nav.prev_slug
    ? '<a class="pager__link" href="#/qacidates/' +
      esc(nav.prev_slug) +
      '"><span class="pager__dir" data-i18n="prev"></span><span class="pager__title truncate">' +
      esc(nav.prev_titre || '') +
      '</span></a>'
    : '<span></span>';
  html += nav.next_slug
    ? '<a class="pager__link pager__link--next" href="#/qacidates/' +
      esc(nav.next_slug) +
      '"><span class="pager__dir" data-i18n="next"></span><span class="pager__title truncate">' +
      esc(nav.next_titre || '') +
      '</span></a>'
    : '<span></span>';
  html += '</div>';
  return html;
}

/** Estimation du temps de lecture (≈ 180 mots/min) : un repère simple pour
   savoir si le poème se lit en cinq minutes ou en une demi-heure. */
function readingMinutes(q) {
  const chunks = [];
  const sections = Array.isArray(q.sections) ? q.sections : [];
  sections.forEach((s) => {
    if (!s || typeof s !== 'object') return;
    if (s.contenu_ar) chunks.push(String(s.contenu_ar));
    /* Le français est déjà découpé en blocs par l'API : on réutilise
       `frBlocks` pour ne pas compter le JSON brut des sections. */
    frBlocks(s).forEach((b) => {
      if (b && b.text) chunks.push(b.text);
    });
  });
  if (q.refrain_ar) chunks.push(String(q.refrain_ar));
  if (q.refrain_fr) chunks.push(String(q.refrain_fr));
  const words = chunks.join(' ').trim().split(/\s+/).filter(Boolean).length;
  return words ? Math.max(1, Math.round(words / 180)) : 0;
}

function qacidateDetailHTML(q, token) {
  const hasAudio = !!q.audio;
  const sections = Array.isArray(q.sections) ? q.sections : [];
  const titleFr = q.titre || '';
  const titleAr = q.titre_ar || q.titre || '';
  const auteur = q.auteur || '';
  const auteurAr = q.auteur_ar || '';
  const interprete = q.interprete || '';
  const interpreteAr = q.interprete_ar || '';
  const portrait = q.image || q.thumbnail || '';
  const readMin = readingMinutes(q);

  /* Auteur et interprète mènent à leur facette : le poème est le point de
     départ d'un parcours, pas une impasse. */
  const auteurHref = auteur ? '#/qacidates/auteurs/' + slugify(auteur) : '';
  const interpHref = interprete ? '#/qacidates/interpretes/' + slugify(interprete) : '';

  const persons = [];
  if (auteur || auteurAr) {
    const inner =
      '<div><span>' + esc(t('poem_by_author')) + '</span><strong>' +
      esc(auteur || auteurAr) + '</strong>' +
      (auteurAr && auteurAr !== auteur ? '<em dir="rtl" lang="ar">' + esc(auteurAr) + '</em>' : '') +
      '</div>';
    persons.push(
      auteurHref
        ? '<a class="poem__person poem__person--link" href="' + esc(auteurHref) + '">' + inner + '</a>'
        : '<div class="poem__person">' + inner + '</div>'
    );
  }
  if (interprete || interpreteAr) {
    const inner =
      (portrait
        ? '<img src="' + esc(thumbPath(portrait, 160) || mediaUrl(portrait)) + '" alt="" loading="lazy" decoding="async" width="52" height="52">'
        : '') +
      '<div><span>' + esc(t('poem_by_interpreter')) + '</span><strong>' + esc(interprete || interpreteAr) + '</strong>' +
      (interpreteAr && interpreteAr !== interprete ? '<em dir="rtl" lang="ar">' + esc(interpreteAr) + '</em>' : '') +
      '</div>';
    persons.push(
      interpHref
        ? '<a class="poem__person poem__person--link" href="' + esc(interpHref) + '">' + inner + '</a>'
        : '<div class="poem__person">' + inner + '</div>'
    );
  }

  const actions =
    (hasAudio
      ? '<button type="button" class="btn btn--ghost" data-action="play" data-type="qacidate" data-id="' +
        esc(q.id) +
        '"' +
        (token ? ' data-list="' + token + '"' : '') +
        '>' +
        icon('play', 'ic--sm') +
        '<span data-i18n="listen"></span></button>'
      : '') +
    /* Cœur = « j’aime » public (compteur côté API) ; signet = favori local
       (Ma radio). Deux gestes, deux icônes, aucune ambiguïté. */
    '<button type="button" class="btn btn--ghost" data-action="like-qacidate" data-id="' +
    esc(q.id) +
    '">' +
    icon('heart', 'ic--sm') +
    '<span data-i18n="like_it"></span></button>' +
    '<button type="button" class="btn btn--ghost" data-action="favorite" data-type="qacidate" data-id="' +
    esc(q.id) +
    '"' +
    (token ? ' data-list="' + token + '"' : '') +
    ' data-i18n-title="favorite">' +
    icon('bookmark', 'ic--sm') +
    '<span data-i18n="favorite"></span></button>' +
    '<button type="button" class="btn btn--ghost" data-action="share" data-title="' +
    esc(titleFr) +
    '">' +
    icon('share', 'ic--sm') +
    '<span data-i18n="share"></span></button>';

  /* Le mode par défaut est « bilingue » : arabe (texte source) + la langue
     ACTIVE. Sans le repère `data-lang`, le mode bilingue affichait les trois
     feuillets d'un coup, quelle que soit la langue du site — « les trois
     versions sont affichées ». */
  let html =
    '<section class="section"><div class="page"><div class="poem mode-both" id="poem" data-lang="' +
    getLang() +
    '">';
  /* Repère de lecture : une barre fine qui suit le défilement du poème. */
  html += '<div class="read-progress" aria-hidden="true"><span data-role="read-fill"></span></div>';
  html += '<a class="poem__back" href="#/qacidates">← ' + esc(t('nav_qacidates')) + '</a>';
  html +=
    '<header class="poem__hero">' +
    (q.theme ? '<p class="poem__theme">' + esc(q.theme) + '</p>' : '') +
    '<h1 class="poem__title-ar" dir="rtl" lang="ar">' + esc(titleAr) + '</h1>' +
    (titleFr && titleFr !== titleAr ? '<p class="poem__title-fr">' + esc(titleFr) + '</p>' : '') +
    (() => {
      const sub = pickLang(q, 'sous_titre');
      return sub ? '<p class="poem__sub">' + esc(sub.text) + '</p>' : '';
    })() +
    (persons.length ? '<div class="poem__by">' + persons.join('') + '</div>' : '') +
    '<div class="poem__actions">' + actions + '</div>' +
    /* Compteurs cliquables : une vue se compte d'un clic, un « j'aime » aussi. */
    '<div class="poem__stats">' +
    countersHTML(q, 'qacidate') +
    (q.duree ? '<span class="badge">' + esc(q.duree) + '</span>' : '') +
    (readMin ? '<span class="badge" data-i18n-title="read_time">≈ ' + readMin + ' min</span>' : '') +
    '</div></header>';

  html += chapitresHTML(sections);
  html += refrainHTML(q);
  html += factsHTML(q.facts);
  if (sections.length) html += sections.map(chantHTML).join('');
  if (Array.isArray(q.noms) && q.noms.length) {
    html +=
      '<div class="section__head"><h2 class="section__title">' + esc(t('names_cited')) + '</h2></div>' +
      namesHTML(q.noms);
  }
  html += pagerHTML(q.navigation);
  html +=
    '<div class="reader-bar"><div class="reader-bar__inner">' +
    '<div class="readmode" role="group" aria-label="' + esc(t('the_text')) + '">' +
    '<button type="button" class="readmode__btn" data-mode="both" aria-pressed="true">' + esc(t('readmode_both')) + '</button>' +
    '<button type="button" class="readmode__btn" data-mode="ar" aria-pressed="false">' + esc(t('readmode_ar')) + '</button>' +
    '<button type="button" class="readmode__btn" data-mode="fr" aria-pressed="false">' + esc(t('readmode_fr')) + '</button>' +
    /* Le bouton anglais n'apparaît que si TOUTES les sections du poème sont
       traduites : sinon il ouvrirait sur des feuillets vides. */
    (sections.length &&
    sections.some((s) => segBlocks(s, 'en').length) &&
    sections.every((s) => !frBlocks(s).length || segBlocks(s, 'en').length)
      ? '<button type="button" class="readmode__btn" data-mode="en" aria-pressed="false">' + esc(t('readmode_en')) + '</button>'
      : '') +
    '</div><span class="reader-bar__sep" aria-hidden="true"></span>' +
    '<button type="button" data-fs="-1" aria-label="' + esc(t('fs_minus')) + '">A−</button>' +
    '<button type="button" data-fs="0" aria-label="A">A</button>' +
    '<button type="button" data-fs="1" aria-label="' + esc(t('fs_plus')) + '">A+</button>' +
    '</div></div>';

  return html + '</div></div></section>';
}

/** Branche les outils de lecture : modes bilingue/arabe/français, taille du texte, sommaire. */
function mountPoemTools(container) {
  const poem = container.querySelector('#poem');
  if (!poem) return;

  const FS_KEY = CONFIG.storage.poemFs;
  let fs = Number(store.get(FS_KEY, 1));
  if (!Number.isFinite(fs) || fs <= 0) fs = 1;
  const applyFs = () => poem.style.setProperty('--poem-fs', String(fs));
  applyFs();

  const bar = container.querySelector('.reader-bar');
  if (bar) {
    bar.addEventListener('click', (e) => {
      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) {
        /* « mode-both » n'est plus l'absence de classe : le mode bilingue a sa
           propre règle (arabe + langue active), il doit donc être explicite. */
        poem.classList.remove('mode-both', 'mode-ar', 'mode-fr', 'mode-en');
        poem.classList.add('mode-' + modeBtn.dataset.mode);
        bar.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b === modeBtn)));
        return;
      }
      const fsBtn = e.target.closest('[data-fs]');
      if (fsBtn) {
        const dir = Number(fsBtn.dataset.fs);
        fs = dir === 0 ? 1 : Math.max(0.85, Math.min(1.6, Math.round((fs + dir * 0.12) * 100) / 100));
        store.set(FS_KEY, fs);
        applyFs();
      }
    });
  }

  container.querySelectorAll('.chap-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* Chapitre courant : le bouton de la barre collée marque le chant qui
     occupe l'écran (IntersectionObserver, très léger : 1 par fiche, self-:
     déconnexion quand la vue change). */
  const chapBtns = Array.from(poem.querySelectorAll('.chap-btn'));
  if (chapBtns.length && 'IntersectionObserver' in window) {
    const chapTargets = chapBtns
      .map((b) => document.getElementById(b.dataset.target))
      .filter(Boolean);
    const markActive = (id) => {
      chapBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.target === id));
    };
    const io = new IntersectionObserver(
      (entries) => {
        /* Intersecting, top le plus proche du haut de la zone visible. */
        const ready = entries.filter((en) => en.isIntersecting);
        if (ready.length) {
          ready.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          const t = ready[0].target;
          if (t) markActive(t.id);
        }
      },
      /* rootMargin : la zone de détection démarre SOUS la barre chapitres
         collée (header + live-bar + barre) ; tout chant la traversant devient
         « courant » dès que son haut l'atteint. */
      { rootMargin: '-170px 0px -60% 0px', threshold: 0 }
    );
    chapTargets.forEach((s) => io.observe(s));
    /* Auto-nettoyage (même schéma que la barre de progression ci-dessous) :
       à la première notification post-démontage, l'observer se retire.
       On n'écoute PAS rc:route/hashchange en once:true : le routeur peut
       re-dispatcher APRÈS le montage et tuer un observer encore utile. */
    const selfCheck = () => {
      if (!poem.isConnected) {
        io.disconnect();
        window.removeEventListener('scroll', selfCheck);
        window.removeEventListener('rc:route', selfCheck);
      }
    };
    window.addEventListener('scroll', selfCheck, { passive: true });
    window.addEventListener('rc:route', selfCheck);
  }

  /* Barre de progression de lecture. Le listener se retire de lui-même quand la
     vue est détachée (même schéma d'auto-nettoyage que les autres abonnements
     `window` de ce fichier). */
  const fill = poem.querySelector('.read-progress > span');
  if (fill) {
    const onScroll = () => {
      if (!poem.isConnected) {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        return;
      }
      const total = poem.scrollHeight - window.innerHeight;
      const scrolled = Math.min(Math.max(-poem.getBoundingClientRect().top, 0), Math.max(total, 0));
      const ratio = total > 0 ? scrolled / total : 0;
      fill.style.width = Math.round(Math.min(1, Math.max(0, ratio)) * 100) + '%';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }
}

/* ═══════════ QACIDATES : LA GRANDE MOITIÉ ═════════════════
   Une qacidate s'aborde aussi par son interprète, son auteur, son thème ou
   un mot de glossaire. Ces facettes viennent d'un agrégat serveur : aucune
   liste figée dans le code. */

const QAC_FACET_NONE = 'aucun';

/** Un lien par entrée du fonds qacidate : les 5 portes d'entrée. */
function tilesHTML(items) {
  if (!items || !items.length) return emptyHTML();
  return (
    '<div class="tiles">' +
    items
      .map(
        (it) =>
          '<a class="tile" href="' +
          esc(it.href) +
          '">' +
          (it.image
            ? '<img class="tile__img" src="' +
              esc(thumbPath(it.image, 320) || mediaUrl(it.image)) +
              '" alt="" loading="lazy" decoding="async" width="120" height="120">'
            : '<span class="tile__emoji" aria-hidden="true">' + esc(it.emoji || '❖') + '</span>') +
          '<span class="tile__name">' +
          esc(it.title) +
          '</span>' +
          (it.titleAr ? '<span class="tile__ar" dir="rtl" lang="ar">' + esc(it.titleAr) + '</span>' : '') +
          (it.sub ? '<span class="tile__sub">' + esc(it.sub) + '</span>' : '') +
          '</a>'
      )
      .join('') +
    '</div>'
  );
}

/** Charge une liste de facettes et la rend en tuiles. */
async function renderFacetGrid(container, cfg) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: cfg.titleKey, img: cfg.heroImg, ar: 'الشعبي', leadKey: 'qac_lead' }) +
      qacNavHTML(cfg.titleKey) +
      '<div id="qac-facets">' +
      skeletonHTML(6) +
      '</div></div></section>'
  );
  try {
    const f = await api.qacidateFacets();
    const list = Array.isArray(f[cfg.key]) ? f[cfg.key] : [];
    const items = list.map((x) => ({
      href: cfg.hrefBase + '/' + x.slug,
      title: x.nom,
      titleAr: x.nom_ar,
      image: cfg.image ? x.image : null,
      emoji: cfg.emoji,
      sub: (x.count || 0) + ' ' + t('qacidates_count'),
    }));
    const noneKey = cfg.noneKey;
    if (noneKey && f[noneKey]) {
      items.push({
        href: cfg.hrefBase + '/' + QAC_FACET_NONE,
        title: t(cfg.noneLabel),
        emoji: '❔',
        sub: f[noneKey] + ' ' + t('qacidates_count'),
      });
    }
    fill('qac-facets', tilesHTML(items));
    applyI18n(document.getElementById('qac-facets') || document);
  } catch {
    fill('qac-facets', emptyHTML(t('error')));
  }
}

export const renderQacInterpretes = (c) =>
  renderFacetGrid(c, {
    key: 'interpretes',
    titleKey: 'qac_interpretes',
    heroImg: 'news_hero/qac-interpretes.webp',
    hrefBase: '#/qacidates/interpretes',
    image: true,
    emoji: '🎙️',
    noneKey: 'sans_interprete',
    noneLabel: 'no_interpreter',
  });

export const renderQacAuteurs = (c) =>
  renderFacetGrid(c, {
    key: 'auteurs',
    titleKey: 'qac_auteurs',
    heroImg: 'news_hero/qac-auteurs.webp',
    hrefBase: '#/qacidates/auteurs',
    emoji: '✒️',
    noneKey: 'sans_auteur',
    noneLabel: 'no_author',
  });

export const renderQacThemes = (c) =>
  renderFacetGrid(c, {
    key: 'themes',
    titleKey: 'qac_themes',
    heroImg: 'news_hero/qac-themes.webp',
    hrefBase: '#/qacidates/themes',
    emoji: '🎼',
    noneKey: 'sans_theme',
    noneLabel: 'no_theme',
  });

/** Fiche d'une facette : portrait, notice bilingue et ses qacidates. */
async function renderFacetDetail(container, cfg) {
  mount(container, '<section class="section"><div class="page stack">' + skeletonHTML(1) + '</div></section>');
  try {
    const d = await cfg.fetcher();
    const p = (cfg.pick && cfg.pick(d)) || {};
    const name = p.nom || '';
    const nameAr = p.nom_ar || '';
    const items = Array.isArray(d.qacidates) ? d.qacidates : [];
    const display = name || (cfg.noneLabel ? t(cfg.noneLabel) : cfg.emoji);

    let html =
      '<section class="section"><div class="page stack">' +
      '<a class="poem__back" href="' +
      cfg.listHref +
      '">← ' +
      esc(t(cfg.listKey)) +
      '</a>' +
      '<header class="facet-hero">' +
      (cfg.image && p[cfg.image]
        ? '<img class="facet-hero__img" src="' +
          esc(thumbPath(p[cfg.image], 320) || mediaUrl(p[cfg.image])) +
          '" alt="" decoding="async" width="140" height="140">'
        : '<span class="facet-hero__emoji" aria-hidden="true">' + esc(cfg.emoji || '❖') + '</span>') +
      '<div class="facet-hero__body">' +
      '<p class="facet-hero__kicker">' +
      esc(t(cfg.kicker)) +
      '</p>' +
      '<h1 class="facet-hero__title">' +
      esc(display) +
      '</h1>' +
      (nameAr && nameAr !== name ? '<p class="facet-hero__ar" dir="rtl" lang="ar">' + esc(nameAr) + '</p>' : '') +
      '<div class="row mt-3"><span class="badge">' +
      icon('book', 'ic--sm') +
      items.length +
      ' ' +
      esc(t('qacidates_count')) +
      '</span>' +
      /* Un interprète de qacidate renvoie à la fiche artiste (une page). */
      (p.artiste_id
        ? '<a class="btn btn--ghost btn--sm" href="#/artistes/' +
          esc(p.artiste_id) +
          '">' +
          icon('users', 'ic--sm') +
          '<span data-i18n="open_artist_sheet"></span></a>'
        : '') +
      '</div></div></header>';

    /* Siècle, région, vers cité : la notice de la v1 les portait déjà et ils
       situent un poète mieux qu'un paragraphe de prose. */
    const meta = [
      [t('century'), p.siecle],
      [t('region'), p.region],
      [t('cited_verse'), p.vers],
    ].filter(([, v]) => v && String(v).trim());
    if (meta.length) {
      html +=
        '<div class="facts">' +
        meta
          .map(([label, value]) => {
            const ar = isArabic(value);
            return (
              '<div class="panel"><p class="fact__label">' +
              esc(label) +
              '</p><p class="fact__value"' +
              (ar ? ' dir="rtl" lang="ar"' : '') +
              '>' +
              esc(value) +
              '</p></div>'
            );
          })
          .join('') +
        '</div>';
    }

    /* Un thème est une catégorie, pas une personne ; une pseudo-facette
       (« sans interprète ») non plus : dans les deux cas, pas de notice. */
    const withBio = cfg.showBio !== false && !!name;
    const picked = withBio ? pickBio(p) : null;
    if (withBio) {
      html += '<div class="section__head"><h2 class="section__title" data-i18n="biography"></h2></div>';
    }
    if (picked) {
      html += '<div class="biography">';
      html +=
        '<div class="biography__col"><span class="leaf__tag">' +
        esc(t(picked.label)) +
        '</span>' +
        bioHTML(picked.bio, picked.rtl ? 'rtl' : 'ltr', picked.rtl ? 'ar' : '') +
        '</div>';
      html += '</div>';
      /* Transparence : on dit d'où vient la notice (trois sources possibles). */
      if (p.notice_source) {
        html += '<p class="quote__meta">' + esc(t('notice_source')) + ' ' + esc(p.notice_source) + '</p>';
      }
    } else if (withBio) {
      /* « Traditionnel » n'est pas un poète : mieux vaut le dire qu'annoncer
         une notice manquante pour un auteur qui n'en aura jamais. */
      html += '<p class="muted">' + esc(t(isRepertoire(name) ? 'repertoire_lead' : 'notice_missing')) + '</p>';
    }

    html +=
      '<div class="section__head"><h2 class="section__title" data-i18n="' +
      cfg.itemsTitle +
      '"></h2></div>' +
      gridHTML(items, 'qacidate', 4) +
      '</div></section>';

    mount(container, html);
    if (name) {
      window.dispatchEvent(new CustomEvent('rc:title', { detail: { title: name } }));
      emitMeta((picked && picked.bio) || name, cfg.image && p[cfg.image] ? mediaUrl(p[cfg.image]) : undefined, 'profile');
    }
  } catch (err) {
    if (isNotFoundError(err)) renderNotFoundView(container);
    else mount(container, '<section class="section"><div class="page">' + emptyHTML(t('error')) + '</div></section>');
  }
}

export const renderQacInterprete = (c, params) =>
  renderFacetDetail(c, {
    fetcher: () => api.qacidateInterprete(params.slug),
    pick: (d) => d.interpreter,
    listKey: 'qac_interpretes',
    listHref: '#/qacidates/interpretes',
    kicker: 'interpreter_facet',
    itemsTitle: 'his_qacidates',
    image: 'image',
    emoji: '🎙️',
    noneLabel: 'no_interpreter',
  });

export const renderQacAuteur = (c, params) =>
  renderFacetDetail(c, {
    fetcher: () => api.qacidateAuteur(params.slug),
    pick: (d) => d.author,
    listKey: 'qac_auteurs',
    listHref: '#/qacidates/auteurs',
    kicker: 'author_facet',
    itemsTitle: 'their_qacidates',
    image: 'photo',
    emoji: '✒️',
    noneLabel: 'no_author',
  });

export const renderQacTheme = (c, params) =>
  renderFacetDetail(c, {
    fetcher: () => api.qacidateTheme(params.slug),
    pick: (d) => ({ nom: d.theme || '' }),
    listKey: 'qac_themes',
    listHref: '#/qacidates/themes',
    kicker: 'theme_facet',
    itemsTitle: 'their_qacidates',
    emoji: '🎼',
    noneLabel: 'no_theme',
    showBio: false,
  });

/* ── Glossaire chaâbi : 157 termes, index alphabétique + recherche ── */
function glossLetter(word) {
  const s = String(word || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const c = s.charAt(0);
  return /[A-Z]/.test(c) ? c : '#';
}

export async function renderQacGlossaire(container) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      pageHeroHTML({ titleKey: 'qac_glossaire', img: 'news_hero/glossaire.webp', ar: 'المعجم', leadKey: 'qac_lead' }) +
      qacNavHTML('qac_glossaire') +
      '<form class="row" data-role="gloss-form" role="search">' +
      '<input class="input flex-1" type="search" data-role="gloss-q" data-i18n-ph="glossary_search_ph">' +
      '<button type="submit" class="btn btn--primary">' +
      icon('search', 'ic--sm') +
      '<span data-i18n="search"></span></button>' +
      '</form>' +
      '<div id="gloss-count" class="muted"></div>' +
      '<div id="gloss-index"></div>' +
      '<div id="gloss-list">' +
      skeletonHTML(3) +
      '</div></div></section>'
  );

  let items = [];
  try {
    const json = await api.qacidateGlossaire();
    items = Array.isArray(json.items) ? json.items : [];
  } catch {
    fill('gloss-list', emptyHTML(t('error')));
    return;
  }

  const form = container.querySelector('[data-role="gloss-form"]');
  const input = container.querySelector('[data-role="gloss-q"]');
  const index = container.querySelector('#gloss-index');
  const listBox = container.querySelector('#gloss-list');
  const countBox = container.querySelector('#gloss-count');

  function paint(query) {
    const q = String(query || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    /* Recherche multilingue : translittération, arabe et définition courante. */
    const kept = items.filter((it) => {
      if (!q) return true;
      const hay = (it.mot_latin + ' ' + it.mot + ' ' + (it.mot_ar || '') + ' ' + it.explication)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return hay.includes(q);
    });

    countBox.textContent = kept.length + ' ' + t('glossary_count');

    if (!kept.length) {
      index.innerHTML = '';
      listBox.innerHTML = emptyHTML(t('glossary_none'));
      return;
    }

    /* Groupes alphabétiques : sur la translittération latine (mot_latin),
       pour que les termes arabes (Sanaâ, Djahah…) soient indexés A-Z même
       quand l'interface est en arabe. Des boutons, l'ancre `#/…` appartient
       au routeur. */
    const groups = new Map();
    kept.forEach((it) => {
      const letter = glossLetter(it.mot_latin || it.mot);
      if (!groups.has(letter)) groups.set(letter, []);
      groups.get(letter).push(it);
    });
    const letters = [...groups.keys()].sort();

    index.innerHTML = q
      ? ''
      : '<p class="panel__label">' +
        esc(t('glossary_index')) +
        '</p><div class="gloss-index">' +
        letters
          .map(
            (l) =>
              '<button type="button" class="gloss-index__btn" data-target="gloss-g-' + esc(l) + '">' + esc(l) + '</button>'
          )
          .join('') +
        '</div>';

    listBox.innerHTML = letters
      .map(
        (l) =>
          '<section class="gloss-group" id="gloss-g-' +
          esc(l) +
          '"><h3 class="gloss-group__title">' +
          esc(l) +
          '</h3><dl class="gloss-list">' +
          groups
            .get(l)
            .map(
              (it) =>
                '<div class="gloss-item"><dt class="gloss-item__mot">' +
                esc(it.mot) +
                '</dt><dd class="gloss-item__def">' +
                esc(it.explication) +
                '</dd></div>'
            )
            .join('') +
          '</dl></section>'
      )
      .join('');
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      paint(input ? input.value : '');
    });
    if (input) {
      input.addEventListener('input', () => paint(input.value));
    }
  }
  if (index) {
    index.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-target]');
      if (!btn) return;
      const target = document.getElementById(btn.dataset.target);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  paint('');
}

export async function renderQacidate(container, params) {
  mount(
    container,
    '<section class="section"><div class="page stack">' +
      skeletonHTML(1) +
      '</div></section>'
  );
  try {
    const q = await api.qacidateBySlug(params.slug);
    if (!q || q.error || !q.id) {
      renderNotFoundView(container);
      return;
    }
    const track = toTrack(q, 'qacidate');
    const token = track ? registerList([track]) : '';
    mount(container, qacidateDetailHTML(q, token));
    mountPoemTools(container);
    if (field(q, 'titre')) {
      window.dispatchEvent(new CustomEvent('rc:title', { detail: { title: field(q, 'titre') } }));
    }
    emitMeta(
      [t('qacidate'), field(q, 'interprete'), field(q, 'auteur'), field(q, 'theme')].filter(Boolean).join(' — '),
      q.image || q.theme_image,
      'article'
    );
    fireAndForget(api.trackQacidateView(q.id));
  } catch (err) {
    if (isNotFoundError(err)) renderNotFoundView(container);
    else mount(container, '<section class="section"><div class="page">' + emptyHTML(t('qacidate_none')) + '</div></section>');
  }
}

/* ═══════════════ FICHES ARTISTE ET INVITÉ (des pages) ═══════════
   Une fiche de détail est une DESTINATION, pas une fenêtre : URL partageable,
   bouton retour du navigateur, ouverture dans un nouvel onglet. Les anciennes
   modales empilaient deux dialogues et recollaient les paragraphes de notice
   dans un seul bloc (d'où les « textes collés » signalés). */

/** Chapeau de fiche : portrait, nom bilingue, type d'invité, compteurs. */

