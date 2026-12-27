/* Barre d'infos Radio Chaabi — défilante, dynamique, trilingue et sécurisée.
   - Le titre fixe « Infos » et le texte qui défile suivent la langue active
     (bouton de langue du site, événement « rc:lang »).
   - infos-barre.json porte chaque info en trois langues :
       { "fr": "…", "ar": "…", "en": "…" }
     (un texte simple en français reste accepté, pour les anciens fichiers).
   - Fichier externe : respecte la CSP stricte du site (script-src 'self').
   - Va chercher les infos dans infos-barre.json, sur le même site,
     en lecture seule (connect-src 'self'), sans aucune clé secrète.
   - Les infos sont insérées avec textContent : du texte simple,
     jamais interprété comme du code.
   - Si le fichier est absent ou illisible, les infos de secours
     ci-dessous restent affichées : la barre ne casse jamais la page.
   - Chaque semaine, seul infos-barre.json est remplacé (même nom, racine).
   - Allégée : le fichier est gardé en cache local pendant l'heure en cours
     (un seul appel par heure, plus un par page), le défilement est coupé
     quand le texte tient dans la barre, et l'animation se met en pause
     quand l'onglet est masqué ou avec « réduire les animations ». */
(function () {
  "use strict";

  var TEXTES = {
    fr: { titre: "Infos", region: "Infos Radio Chaabi" },
    ar: { titre: "أخبار", region: "أخبار راديو الشعبي" },
    en: { titre: "News", region: "Radio Chaabi news" }
  };

  var SECOURS = {
    toujours: [
      {
        fr: "433 chansons, 88 émissions, 112 artistes à écouter",
        ar: "433 أغنية، 88 حصة، 112 فناناً للاستماع",
        en: "433 songs, 88 programmes, 112 artists to listen to"
      },
      {
        fr: "radiochaabi.com — L'Âme du Chaabi Algérien",
        ar: "radiochaabi.com — روح الشعبي الجزائري",
        en: "radiochaabi.com — The Soul of Algerian Chaabi"
      }
    ],
    parDate: {}
  };

  var track = document.getElementById("rc-info-track");
  if (!track) return;
  var bar = track.closest ? track.closest(".rc-info-bar") : null;
  var viewport = bar ? bar.querySelector(".rc-info-bar__viewport") : null;
  var labelEl = bar ? bar.querySelector(".rc-info-bar__label-text") : null;

  /* Langue active : lue sur <html lang> (posé par theme-boot et i18n.js),
     puis dans le stockage local, puis français. */
  function langue() {
    var l = (document.documentElement.getAttribute("lang") || "").slice(0, 2).toLowerCase();
    if (TEXTES[l]) return l;
    try {
      var s = (localStorage.getItem("rc2.lang") || "").slice(0, 2).toLowerCase();
      if (TEXTES[s]) return s;
    } catch (e) {}
    return "fr";
  }

  function texteSur(v, lang) {
    if (typeof v === "string") return v.slice(0, 200);
    if (v && typeof v === "object") {
      var s = v[lang] || v.fr || v.en || v.ar;
      return typeof s === "string" ? s.slice(0, 200) : null;
    }
    return null;
  }
  function listeSure(v, lang) {
    if (!Array.isArray(v)) return [];
    return v
      .map(function (x) {
        return texteSur(x, lang);
      })
      .filter(Boolean)
      .slice(0, 10);
  }

  var donnees = SECOURS;

  /* Cache local : une entrée pour l'heure en cours. Le fichier remplacé
     chaque semaine est relu dès que l'heure change. */
  var CLE_CACHE = "rc2.infosBarre";
  var heure = Math.floor(Date.now() / (3600 * 1000));

  function lireCache() {
    try {
      var raw = localStorage.getItem(CLE_CACHE);
      if (!raw) return null;
      var j = JSON.parse(raw);
      if (!j || j.h !== heure || !j.data || typeof j.data !== "object") return null;
      return j.data;
    } catch (e) {
      return null;
    }
  }
  function ecrireCache(data) {
    try {
      localStorage.setItem(CLE_CACHE, JSON.stringify({ h: heure, data: data }));
    } catch (e) {}
  }

  function build(infos) {
    var frag = document.createDocumentFragment();
    infos.forEach(function (info) {
      var sep = document.createElement("span");
      sep.className = "rc-info-sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "✦";
      frag.appendChild(sep);
      var span = document.createElement("span");
      /* Chaque info garde son propre sens de lecture (arabe ou latin). */
      span.setAttribute("dir", "auto");
      span.textContent = info;
      frag.appendChild(span);
    });
    var sepFin = document.createElement("span");
    sepFin.className = "rc-info-sep";
    sepFin.setAttribute("aria-hidden", "true");
    sepFin.textContent = "✦";
    frag.appendChild(sepFin);
    return frag;
  }

  function mouvementReduit() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  var signature = "";

  function afficher(force) {
    var lang = langue();
    var txt = TEXTES[lang] || TEXTES.fr;
    var now = new Date();
    var cle =
      now.getFullYear() +
      "-" +
      String(now.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(now.getDate()).padStart(2, "0");
    var duJour = donnees && donnees.parDate ? listeSure(donnees.parDate[cle], lang) : [];
    var toujours = listeSure(donnees && donnees.toujours, lang);
    if (!toujours.length) toujours = listeSure(SECOURS.toujours, lang);
    var infos = duJour.concat(toujours);

    var sig = lang + "|" + infos.length + "|" + infos.join("|");
    if (!force && sig === signature) return;
    signature = sig;

    /* Le défilement va toujours vers la gauche, même en arabe. */
    track.setAttribute("dir", "ltr");
    track.setAttribute("lang", lang);
    track.textContent = "";
    track.appendChild(build(infos));

    /* Défilement seulement si le texte dépasse la barre (et si l'utilisateur
       n'a pas demandé moins d'animations). Un seul exemplaire sinon. */
    var defile = false;
    if (!mouvementReduit()) {
      defile = viewport ? track.scrollWidth > viewport.clientWidth + 2 : true;
    }
    if (bar) bar.classList.toggle("is-scrolling", defile);
    if (defile) {
      /* Doublé pour un défilement sans couture ; la 2e copie est masquée aux
         lecteurs d'écran. */
      var second = build(infos);
      Array.prototype.forEach.call(second.childNodes, function (n) {
        if (n.setAttribute) n.setAttribute("aria-hidden", "true");
      });
      track.appendChild(second);
    }

    if (labelEl) labelEl.textContent = txt.titre;
    if (bar) {
      bar.setAttribute("lang", lang);
      bar.setAttribute("aria-label", txt.region);
    }
  }

  var cache = lireCache();
  if (cache) donnees = cache;
  afficher(true);

  window.addEventListener("rc:lang", function () {
    afficher(true);
  });

  /* Pause de l'animation quand l'onglet est masqué (économie de batterie). */
  function pause() {
    if (bar) bar.classList.toggle("is-paused", document.hidden === true);
  }
  document.addEventListener("visibilitychange", pause);
  pause();

  /* La largeur change (rotation, redimensionnement) : refaire le calcul
     « défile ou non ». */
  var resizeT = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      afficher(true);
    }, 200);
  });

  if (cache) return; /* déjà à jour pour cette heure : aucun appel réseau */

  /* Le paramètre « h » (numéro d'heure) change l'URL à chaque heure et
     « no-store » interdit la copie en cache HTTP : le fichier remplacé
     chaque semaine est relu sans purger aucun cache ni toucher au code.
     La copie locale (ci-dessus) évite de le relire à chaque page. */
  fetch("infos-barre.json?h=" + heure, { credentials: "omit", cache: "no-store" })
    .then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    })
    .then(function (data) {
      if (data && typeof data === "object") {
        donnees = data;
        ecrireCache(data);
      }
      afficher(true);
    })
    .catch(function () {
      /* on garde les infos de secours */
    });
})();
