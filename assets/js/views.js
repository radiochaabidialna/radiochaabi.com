/* =========================================================
   Radio Chaabi v2 — TABLE DE ROUTES (module léger)
   Les vues sont chargées à la demande via import() dynamique :
   le bundle initial ne contient plus les ~124 Ko de views.js.
   ========================================================= */

const load = (chunk, name) => () => import(`./views-${chunk}.js?v=125`).then((m) => m[name]);

export const routes = {
  '/': { load: load('home', 'renderHome'), title: 'nav_home', desc: 'hero_desc' },
  '/onair': { load: load('home', 'renderOnair'), title: 'nav_onair', desc: 'onair_lead' },
  '/infos': { load: load('home', 'renderInfos'), title: 'nav_infos', desc: 'infos_lead' },
  '/recherche': { load: load('home', 'renderRecherche'), title: 'search', desc: 'search_hint' },
  '/chansons': { load: load('lists', 'renderChansons'), title: 'nav_chansons', desc: 'chansons_lead' },
  '/top': { load: load('home', 'renderTopEcoutes'), title: 'nav_top', desc: 'top_lead' },
  '/artistes': { load: load('lists', 'renderArtistes'), title: 'nav_artistes', desc: 'artistes_lead' },
  '/artistes/:id': { load: load('people', 'renderArtiste'), title: 'nav_artistes', desc: 'artistes_lead' },
  '/invites/:nom': { load: load('people', 'renderInvite'), title: 'nav_emissions', desc: 'emissions_lead' },
  '/emissions': { load: load('lists', 'renderEmissions'), title: 'nav_emissions', desc: 'emissions_lead' },
  '/emissions/:id': { load: load('emissions', 'renderEmission'), title: 'nav_emissions', desc: 'emissions_lead' },
  '/interviews': { load: load('lists', 'renderInterviews'), title: 'nav_interviews', desc: 'interviews_lead' },
  '/qacidates': { load: load('lists', 'renderQacidates'), title: 'nav_qacidates', desc: 'qac_lead' },
  '/qacidates/interpretes': { load: load('qacidates', 'renderQacInterpretes'), title: 'qac_interpretes', desc: 'qac_lead' },
  '/qacidates/interpretes/:slug': { load: load('qacidates', 'renderQacInterprete'), title: 'qac_interpretes', desc: 'qac_lead' },
  '/qacidates/auteurs': { load: load('qacidates', 'renderQacAuteurs'), title: 'qac_auteurs', desc: 'qac_lead' },
  '/qacidates/auteurs/:slug': { load: load('qacidates', 'renderQacAuteur'), title: 'qac_auteurs', desc: 'qac_lead' },
  '/qacidates/themes': { load: load('qacidates', 'renderQacThemes'), title: 'qac_themes', desc: 'qac_lead' },
  '/qacidates/themes/:slug': { load: load('qacidates', 'renderQacTheme'), title: 'qac_themes', desc: 'qac_lead' },
  '/qacidates/glossaire': { load: load('qacidates', 'renderQacGlossaire'), title: 'qac_glossaire', desc: 'qac_lead' },
  '/qacidates/:slug': { load: load('qacidates', 'renderQacidate'), title: 'nav_qacidates', desc: 'qac_lead' },
  '/bouqalla': { load: load('home', 'renderBouqalla'), title: 'nav_bouqalla', desc: 'bouqalla_lead' },
  '/dedicaces': { load: load('home', 'renderDedicaces'), title: 'nav_dedicaces', desc: 'dedicaces_lead' },
  '/ma-radio': { load: load('home', 'renderMaRadio'), title: 'nav_myradio', desc: 'my_radio_lead' },
  '/commentaires': { load: load('home', 'renderCommentaires'), title: 'nav_commentaires', desc: 'commentaires_lead' },
  '/contacts': { load: load('home', 'renderContacts'), title: 'nav_contacts', desc: 'contacts_lead' },
  '/404': { load: load('home', 'renderNotFound'), title: 'not_found_title', desc: 'not_found_lead' },
};

