/* =========================================================
   Radio Chaabi v2 — SEO par page
   Met à jour, à chaque route et dans la langue active :
   <title>, description, canonical, hreflang, Open Graph,
   Twitter et les données structurées JSON-LD.
   ========================================================= */

import { t } from './i18n.js?v=91';
import { getLang } from './config.js?v=64';

/* URL publique de production : les URLs propres du site y seront servies. */
/* www explicite : c'est l'hôte réellement servi (non-www → 301 www).
   Un canonical qui pointe vers une URL qui redirige ferait choisir à
   Google l'autre variante (« Autre page avec balise canonique correcte »). */
export const SITE_URL = 'https://www.radiochaabi.com/';
const SITE_NAME = 'Radio Chaabi';
/* .webp (existant sur le disque) : l'ancien .png renvoyait une 404, ce qui
   privait les partages sociaux et le logo JSON-LD d'image. */
const DEFAULT_IMAGE = SITE_URL + 'music/images/chaabidialna.webp';
const LOCALE = { fr: 'fr_FR', ar: 'ar_DZ', en: 'en_GB' };
const OG_LOCALE = { fr: 'fr_FR', ar: 'ar_DZ', en: 'en_GB' };
const LANGS = ['fr', 'ar', 'en'];

/* Le site sera déployé à la racine : une route « /chansons » devient
   https://www.radiochaabi.com/chansons. */
export function routeUrl(path) {
  const base = SITE_URL.replace(/\/$/, '');
  return path === '/' || !path ? base + '/' : base + path;
}

/** Transforme un chemin média (« /music/x.jpg ») en URL absolue. */
function absoluteImage(src) {
  if (!src) return DEFAULT_IMAGE;
  if (/^https?:\/\//i.test(src)) return src;
  return SITE_URL.replace(/\/$/, '') + (src.charAt(0) === '/' ? src : '/' + src);
}

function setMeta(attr, key, content) {
  if (content == null) return;
  let el = document.head.querySelector('meta[' + attr + '="' + key + '"]');
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', String(content));
}

function setLink(rel, href, extra) {
  let sel = 'link[rel="' + rel + '"]' + (extra ? '[hreflang="' + extra + '"]' : '');
  let el = document.head.querySelector(sel);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (extra) el.setAttribute('hreflang', extra);
    if (extra) el.setAttribute('data-seo-hreflang', '1');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/** t() renvoie la clé elle-même quand la traduction manque : on l'ignore. */
function tr(key) {
  if (!key) return '';
  const v = t(key);
  return v === key ? '' : v;
}

function renderJsonLd(path, data) {
  const lang = getLang();
  const graph = [];

  if (path === '/') {
    graph.push({
      '@type': 'WebSite',
      '@id': SITE_URL + '#website',
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: ['Radio Chaabi Dialna', 'راديو الشعبي'],
      description: tr('footer_about_text') || data.desc,
      inLanguage: LANGS,
      potentialAction: {
        '@type': 'SearchAction',
        target: routeUrl('/chansons') + '?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    });
    graph.push({
      '@type': 'Organization',
      '@id': SITE_URL + '#organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: DEFAULT_IMAGE },
      sameAs: [
        'https://x.com/chaabiradio',
        'https://www.instagram.com/chaabiradio/',
        'https://www.facebook.com/radiochaabidialna/',
        'https://www.youtube.com/@mahfoud8027',
      ],
    });
    graph.push({
      '@type': 'RadioStation',
      name: SITE_NAME,
      url: SITE_URL,
      image: DEFAULT_IMAGE,
      genre: ['Chaabi', 'Musique algérienne', 'Musique traditionnelle'],
      inLanguage: LANGS,
    });
  } else {
    graph.push({
      '@type': 'WebPage',
      '@id': data.url + '#webpage',
      url: data.url,
      name: data.title,
      description: data.desc,
      inLanguage: lang,
      isPartOf: { '@id': SITE_URL + '#website' },
      primaryImageOfPage: { '@type': 'ImageObject', url: data.image },
    });
    /* Fil d'Ariane : Accueil → section(s) → page. */
    const segs = path.split('/').filter(Boolean);
    if (segs.length) {
      const items = [{ name: tr('nav_home') || 'Accueil', item: routeUrl('/') }];
      let acc = '';
      segs.forEach((s, i) => {
        acc += '/' + s;
        const isLast = i === segs.length - 1;
        items.push({
          name: isLast ? data.title.replace(' — ' + SITE_NAME, '') : decodeURIComponent(s).replace(/-/g, ' '),
          item: routeUrl(acc),
        });
      });
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: items.map((it, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: it.name,
          item: it.item,
        })),
      });
    }
    if (data.jsonLd) graph.push(...(Array.isArray(data.jsonLd) ? data.jsonLd : [data.jsonLd]));
  }

  const ld = { '@context': 'https://schema.org', '@graph': graph };
  let script = document.getElementById('ld-page');
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'ld-page';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(ld);
}

/**
 * Applique toutes les métadonnées d'une page.
 * @param {string} path  route normalisée (« /chansons », « /artistes/12 »…)
 * @param {object} meta  { title, description, image, type, jsonLd, descKey,
 *                         canonical, noindex }
 *   canonical : URL absolue de remplacement quand la page a une « vraie »
 *   version ailleurs (les qacidates du SPA dupliquent /poemes/) — posée par
 *   router.js. noindex : pages personnelles (ma-radio…).
 */
export function applySeo(path, meta = {}) {
  const lang = getLang();
  const label = (meta.title || tr('nav_home') || SITE_NAME).trim();
  const fullTitle = label + ' — ' + SITE_NAME;
  const desc = (meta.description || tr(meta.descKey) || tr('hero_desc') || '').trim();
  const url = routeUrl(path);
  const image = absoluteImage(meta.image);

  document.title = fullTitle;

  setMeta('name', 'description', desc);
  setMeta('property', 'og:title', fullTitle);
  setMeta('property', 'og:description', desc);
  setMeta('property', 'og:image', image);
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:type', meta.type || 'website');
  setMeta('property', 'og:locale', OG_LOCALE[lang] || 'fr_FR');
  setMeta('property', 'og:site_name', SITE_NAME);
  setMeta('name', 'twitter:title', fullTitle);
  setMeta('name', 'twitter:description', desc);
  setMeta('name', 'twitter:image', image);

  setLink('canonical', meta.canonical || url);
  const robots = meta.noindex
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large, max-snippet:-1';
  setMeta('name', 'robots', robots);
  setMeta('name', 'googlebot', meta.noindex ? 'noindex, follow' : 'index, follow');
  /* HREFLANG DÉSACTIVÉS (audit 25/10/2026) : fr/ar/en partagent la MÊME URL
     (la langue est en localStorage, pas dans l'adresse). Un groupe hreflang
     dont toutes les entrées pointent vers la même page est ignoré par
     Google — pire, il signale une intention multilingue non tenue. À
     réactiver quand chaque langue aura sa propre URL. */

  renderJsonLd(path, { title: fullTitle, desc, url, image, jsonLd: meta.jsonLd });
}

