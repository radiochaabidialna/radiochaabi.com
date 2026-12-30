/* VUES — fiches émissions. Chargé à la demande par router.js. */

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

function ratingHTML(e) {
  const r = e.rating_stats || {};
  const avg = Number(r.avg) || 0;
  const votes = Number(r.total_votes) || 0;
  const rounded = Math.round(avg);
  const stars = [1, 2, 3, 4, 5]
    .map(
      (i) =>
        '<button type="button" class="star-btn' +
        (i <= rounded ? ' is-on' : '') +
        '" data-action="rate-emission" data-id="' +
        esc(e.id) +
        '" data-rating="' +
        i +
        '" aria-label="' +
        i +
        '/5">★</button>'
    )
    .join('');
  return (
    '<article class="panel"><p class="panel__label" data-i18n="your_rating"></p>' +
    '<div class="stars-row" role="group" aria-label="' +
    esc(t('your_rating')) +
    '">' +
    stars +
    '</div>' +
    '<p class="quote__meta">' +
    (votes ? esc(avg + '/5') + ' · ' + votes + ' ' + esc(t('votes')) : esc(t('not_rated'))) +
    '</p></article>'
  );
}

/** Formulaire d'avis sur une émission (`add_emission_comment`). */
function emissionCommentFormHTML(id) {
  return (
    '<form class="panel stack" data-role="emission-comment" data-id="' +
    esc(id) +
    '">' +
    '<p class="panel__label" data-i18n="comment_leave"></p>' +
    '<div class="form-grid">' +
    '<div class="field"><label for="e-nom"><span data-i18n="form_name"></span><span class="req" aria-hidden="true">*</span></label>' +
    '<input class="input" id="e-nom" name="nom" data-i18n-ph="form_ph_name" required maxlength="80"></div>' +
    '<div class="field"><label for="e-email"><span data-i18n="form_email"></span></label>' +
    '<input class="input" id="e-email" name="email" type="email" data-i18n-ph="form_ph_email" maxlength="120"></div>' +
    '<div class="field field--full"><label for="e-msg"><span data-i18n="form_message"></span><span class="req" aria-hidden="true">*</span></label>' +
    '<textarea class="textarea" id="e-msg" name="message" rows="3" data-i18n-ph="form_ph_message" required maxlength="1000"></textarea></div>' +
    '<p class="form-group-label"><span data-i18n="form_ar_hint"></span></p>' +
    '<div class="field"><label for="e-nom-ar"><span data-i18n="form_name_ar"></span></label>' +
    '<input class="input" id="e-nom-ar" name="nom_ar" dir="rtl" lang="ar" data-i18n-ph="form_ph_name_ar" maxlength="80"></div>' +
    '<div class="field field--full"><label for="e-msg-ar"><span data-i18n="form_message_ar"></span></label>' +
    '<textarea class="textarea" id="e-msg-ar" name="message_ar" dir="rtl" lang="ar" rows="3" data-i18n-ph="form_ph_message_ar" maxlength="1000"></textarea></div>' +
    '</div>' +
    '<input type="text" name="website" tabindex="-1" autocomplete="off" class="sr-only" aria-hidden="true">' +
    '<div class="form-actions"><button type="submit" class="btn btn--primary">' +
    icon('chat', 'ic--sm') +
    '<span data-i18n="form_send"></span></button></div>' +
    '<p class="form-privacy">' +
    icon('lock', 'ic--sm') +
    '<span data-i18n="form_privacy"></span></p>' +
    '</form>'
  );
}

function emissionDetailHTML(e, token) {
  const rating = e.rating_stats || {};
  const invites = Array.isArray(e.invites) ? e.invites : [];
  const comments = Array.isArray(e.comments) ? e.comments : [];
  const desc = field(e, 'description');
  let html =
    '<section class="section"><div class="page stack">' +
    '<div class="hero-fiche hero-fiche--compact">' +
    '<img class="hero-fiche__cover" src="' +
    esc(thumbPath(e.image, 640) || mediaUrl(e.image)) +
    (thumbPath(e.image, 640) ? '" data-fallback="' + esc(mediaUrl(e.image)) : '') +
    '" alt="" width="440" height="440" loading="lazy" decoding="async">' +
    '<div>' +
    '<span class="chip chip--accent">' +
    icon('mic', 'ic--sm') +
    '<span data-i18n="tag_emission"></span></span>' +
    /* Le titre d'une émission hebdomadaire est toujours le même : on affiche
       le NUMÉRO, qui seul identifie l'épisode. */
    '<h1 class="hero-fiche__title">' +
    esc(t('emission_short') + (e.numero_emission ? ' n°' + e.numero_emission : '')) +
    '</h1>' +
    (field(e, 'titre_ar') ? '<p class="hero-fiche__ar" dir="rtl">' + esc(field(e, 'titre_ar')) + '</p>' : '') +
    '<p class="hero-fiche__sub">' + esc(humanDate(e.date_emission)) + '</p>' +
    /* Vues et « j’aime » cliquables : le compteur de la fiche réagit comme
       celui des cartes (même API, même retour visuel). */
    '<div class="row mt-3">' +
    countersHTML(e, 'emission') +
    (rating.total_votes
      ? '<span class="badge">' + starsHTML(rating.avg) + ' ' + esc(rating.avg) + '</span>'
      : '') +
    '</div>' +
    '</div>' +
    '</div>' +
    /* ── Bandeau d'écoute PLEINE LARGEUR (30/10, layout « recommandée ») :
       le hero IDENTIFIE l'épisode (couv + n° + date + compteurs), la lecture
      immédiate ouvre juste en dessous sa propre section — le bouton
       « Écouter » n'est plus noyé dans le hero mais reste au-dessus de la
       ligne de flottaison. Suivent la description puis les invités. ── */
    '<div class="fiche-listen">' +
    (token
      ? '<button type="button" class="btn btn--primary" data-action="play" data-type="emission" data-id="' +
        esc(e.id) +
        '" data-list="' +
        token +
        '">' +
        icon('play', 'ic--sm') +
        '<span data-i18n="listen"></span></button>'
      : '') +
    '<button type="button" class="btn btn--ghost" data-action="favorite" data-type="emission" data-id="' +
    esc(e.id) +
    '"' +
    (token ? ' data-list="' + token + '"' : '') +
    ' data-i18n-title="favorite">' +
    icon('bookmark', 'ic--sm') +
    '<span data-i18n="favorite"></span></button>' +
    '<button type="button" class="btn btn--ghost" data-action="share" data-title="' +
    esc(field(e, 'titre')) +
    '">' +
    icon('share', 'ic--sm') +
    '<span data-i18n="share"></span></button>' +
    '</div>' +
    /* Un descriptif d'émission peut lui aussi contenir plusieurs paragraphes. */
    (desc ? '<div class="muted mt-4">' + bioHTML(desc, 'ltr') + '</div>' : '') +
    '</div></section>';

  /* Invités : chaque nom est cliquable — il ouvre la fiche de l'artiste
     quand elle existe, sinon relance une recherche pré-remplie. */
  let guestsHTML = '';
  if (invites.length) {
    guestsHTML = invites
      .map((g) => {
        const name = field(g, 'artiste_nom') || g.invite_externe_nom || '';
        const nameAr = g.artiste_nom_ar || g.invite_externe_nom_ar || '';
        const img = g.artiste_image || g.invite_externe_image || '';
        const views = Number(g.views) || 0;
        const likes = Number(g.likes) || 0;
        /* Chaque invité mène à sa page : fiche artiste s'il est référencé,
           page d'invité (notice + passages) sinon. */
        const href = g.artiste_id
          ? '#/artistes/' + esc(g.artiste_id)
          : esc(guestHref(name));
        return (
          '<a class="name-card name-card--link" href="' + href + '">' +
          (img
            ? '<img class="name-card__img" src="' + esc(thumbPath(img, 160) || mediaUrl(img)) + '" alt="" loading="lazy" decoding="async" width="40" height="40">'
            : '<span class="name-card__emoji" aria-hidden="true">🎙️</span>') +
          '<span class="name-card__main"><span class="name-card__fr">' + esc(name) + '</span>' +
          (nameAr ? '<span class="name-card__ar" dir="rtl" lang="ar">' + esc(nameAr) + '</span>' : '') +
          (views || likes
            ? '<span class="name-card__desc">' + (views ? '👁️ ' + views : '') + (likes ? ' · ❤️ ' + likes : '') + '</span>'
            : '') +
          '</span></a>'
        );
      })
      .join('');
  } else if (field(e, 'invites_noms')) {
    guestsHTML = String(field(e, 'invites_noms'))
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map(
        (n) =>
          '<a class="name-card name-card--link" href="' + esc(guestHref(n)) + '">' +
          '<span class="name-card__emoji" aria-hidden="true">🎙️</span><span class="name-card__main"><span class="name-card__fr">' +
          esc(n) + '</span></span></a>'
      )
      .join('');
  }
  if (guestsHTML) {
    html +=
      '<section class="section section--tint"><div class="page stack"><div class="section__head"><h2 class="section__title" data-i18n="guests"></h2></div><div class="names-grid">' +
      guestsHTML +
      '</div></div></section>';
  }

  /* « Autres émissions » : après un replay, retenir le visiteur d'un clic
     vers les derniers épisodes — la case se remplit en asynchrone. */
  html +=
    '<section class="section section--tint"><div class="page stack">' +
    head('sec_other_episodes', '#/emissions') +
    '<div id="emission-related">' +
    skeletonHTML(4) +
    '</div></div></section>';

  /* Avis : noter ET commenter, comme sur la v1 — sans quoi la note affichée
     dans l'en-tête restait figée et personne ne pouvait participer. */
  html +=
    '<section class="section"><div class="page stack">' +
    '<div class="section__head"><h2 class="section__title" data-i18n="sec_commentaires"></h2></div>' +
    '<div class="grid-panels">' +
    ratingHTML(e) +
    emissionCommentFormHTML(e.id) +
    '</div>' +
    (comments.length
      ? '<div class="grid-panels">' + comments.map(commentHTML).join('') + '</div>'
      : emptyHTML(t('empty_comments'))) +
    '</div></section>';
  return html;
}

export async function renderEmission(container, params) {
  mount(container, '<section class="section"><div class="page stack">' + skeletonHTML(1) + '</div></section>');
  try {
    const e = await api.emissionComplet(params.id);
    if (!e || e.error || !e.id) {
      renderNotFoundView(container);
      return;
    }
    const track = toTrack(e, 'emission');
    const token = track ? registerList([track]) : '';
    mount(container, emissionDetailHTML(e, token));
    mountEmissionExtras(container);
    /* Les « autres épisodes » ne doivent pas bloquer la fiche : chargés en
       parallèle, ils remplacent le squelette quand l'API répond. */
    (async () => {
      try {
        const json = await api.emissions(1, 6);
        const others = asList(json)
          .filter((x) => String(x.id) !== String(e.id))
          .slice(0, 4);
        fill('emission-related', others.length ? gridHTML(others, 'emission', 4) : emptyHTML());
      } catch {
        fill('emission-related', '');
      }
    })();
    if (field(e, 'titre')) {
      window.dispatchEvent(new CustomEvent('rc:title', { detail: { title: field(e, 'titre') } }));
    }
    emitMeta(field(e, 'description') || field(e, 'titre'), e.image, 'article');
  } catch (err) {
    if (isNotFoundError(err)) renderNotFoundView(container);
    else mount(container, '<section class="section"><div class="page">' + emptyHTML(t('error')) + '</div></section>');
  }
}

/** Branche le formulaire d'avis d'une fiche émission. */
function mountEmissionExtras(container) {
  const form = container.querySelector('[data-role="emission-comment"]');
  if (!form) return;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    data.emission_id = Number(form.dataset.id);
    try {
      const res = await api.addEmissionComment(data);
      if (res && res.success) {
        toast(t('comment_sent'));
        form.reset();
      } else {
        toast((res && res.error) || t('error'));
      }
    } catch {
      toast(t('error'));
    }
  });
}

/* ═══════════════════════ QACIDATES ════════════════════════ */
/* Une qacidate est un POÈME. On affiche donc le texte avant l'audio :
   titre arabe dominant, sommaire des chants, refrain, feuillets bilingues.
   L'écoute reste possible, mais c'est une action secondaire. */

