/* VUES — listings simples (chansons, artistes, émissions, interviews, qacidates). Chargé à la demande par router.js. */

import { CONFIG, field, esc, humanDate, mediaUrl, store, getLang, slugify } from './config.js?v=64';
import { t, applyI18n } from './i18n.js?v=90';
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
} from './cards.js?v=75';
import { favoritesList, historyList } from './player.js?v=67';
import { toast } from './ui.js?v=64';
import { bioHTML, bylineHTML, commentHTML, emitMeta, fill, head, isArabic, isRepertoire, lines, loadGrid, mount, pageHeroHTML, pickBio, pickLang, qacNavHTML, renderBrowse, sectionBlock, statChip } from './views-core.js?v=112';

export const renderChansons = (c) =>
  renderBrowse(c, {
    titleKey: 'sec_chansons',
    kind: 'chanson',
    fetcher: (p, limit, q, o) => api.chansons(p, limit, q, o.sort, o.filter),
    limit: 16,
    heroImg: 'news_hero/chansons.webp',
    leadKey: 'chansons_lead',
    searchPhKey: 'search_ph_chansons',
    tools: {
      filter: {
        labelKey: 'filter_artiste',
        allKey: 'filter_all_artistes',
        options: async () => asList(await api.chansonsArtistes()).map((a) => ({ value: a.id, label: field(a, 'nom') })),
      },
    },
  });
export const renderArtistes = (c) =>
  renderBrowse(c, {
    titleKey: 'sec_artistes',
    kind: 'artiste',
    fetcher: api.artistes,
    limit: 16,
    heroImg: 'news_hero/artistes.webp',
    leadKey: 'artistes_lead',
    searchPhKey: 'search_ph_artistes',
  });
export const renderEmissions = (c) =>
  renderBrowse(c, {
    titleKey: 'sec_emissions',
    kind: 'emission',
    fetcher: (p, limit, q, o) => api.emissions(p, limit, q, '', o.sort, o.filter),
    limit: 16,
    heroImg: 'news_hero/emissions.webp',
    leadKey: 'emissions_lead',
    searchPhKey: 'search_ph_emissions',
    tools: {
      filter: {
        labelKey: 'filter_invite',
        allKey: 'filter_all_invites',
        options: async () => asList(await api.emissionInvites()).map((n) => ({ value: n, label: n })),
      },
    },
  });
export const renderInterviews = (c) =>
  renderBrowse(c, {
    titleKey: 'sec_interviews',
    kind: 'interview',
    fetcher: api.interviews,
    limit: 16,
    heroImg: 'news_hero/interviews.webp',
    leadKey: 'interviews_lead',
    searchPhKey: 'search_ph_interviews',
  });

/* ═══════════════════════ TOP ÉCOUTES ═══════════════════════ */
/* Classement des titres les plus écoutés : l'API renvoie les écoutes réelles
   des trente derniers jours et, en attendant la masse critique, les vues
   cumulées. La source est annoncée au visiteur — pas de faux « top ». */
export async function renderQacidates(container) {
  await renderBrowse(container, {
    titleKey: 'nav_qacidates',
    kind: 'qacidate',
    fetcher: (p, limit, q, o) => api.qacidates(p, limit, q, o.sort, o.filter),
    limit: 24,
    heroImg: 'news_hero/qacidates.webp',
    ar: 'القصائد',
    leadKey: 'qac_lead',
    searchPhKey: 'search_ph_qacidates',
    tools: {
      filter: {
        labelKey: 'filter_interprete',
        allKey: 'filter_all_interpretes',
        options: async () => {
          const f = await api.qacidateFacets();
          return (f.interpretes || []).map((x) => ({ value: x.nom, label: field(x, 'nom') }));
        },
      },
    },
    extraTop:
      qacNavHTML('qac_list') +
      /* Le tirage sert d'invitation : une qacidate écoutable, au hasard. */
      '<div class="row"><button type="button" class="btn btn--ghost btn--sm" data-action="random-qacidate">' +
      icon('sparkles', 'ic--sm') +
      '<span data-i18n="random_qacidate"></span></button></div>',
  });
}


