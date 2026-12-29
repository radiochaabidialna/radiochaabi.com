/* =========================================================
   Radio Chaabi v2 — Internationalisation FR / AR
   Remplace les 8 dictionnaires et 6 détections `isAr` dupliqués.
   ========================================================= */

import { CONFIG, getLang, setLangCode, store } from './config.js?v=64';

const DICT = {
  fr: {
    skip: 'Aller au contenu',
    brand_sub: 'Radio',
    nav_home: 'Accueil',
    nav_onair: "À l'antenne",
    nav_chansons: 'Chansons',
    nav_artistes: 'Artistes',
    nav_emissions: 'Émissions',
    nav_interviews: 'Interviews',
    nav_bouqalla: 'Bouqalla',
    nav_top: 'Top écoutes',
    nav_dedicaces: 'Dédicaces',
    nav_commentaires: 'Commentaires',
    nav_contacts: 'Contact',
    nav_qacidates: 'Qacidates',
    nav_histoire: 'Mémoire',
    sec_qacidates: 'Qacidates',
    tag_emission: 'Émission',
    tag_interview: 'Interview',
    tag_artiste: 'Artiste',
    tag_qacidate: 'Qacidate',
    read_text: 'Lire le texte',
    open_show: 'Voir la fiche',
    guests: 'Invités',
    author: 'Auteur',
    interpreter: 'Interprète',
    the_text: 'Le texte',
    names_cited: 'Noms cités',
    prev: 'Précédent',
    next: 'Suivant',
    qacidate_none: 'Qacidate indisponible.',
    share_ok: 'Lien copié',
    share_copy: 'Copiez ce lien',
    share_fail: 'Partage indisponible',
    menu: 'Menu',
    search: 'Rechercher',
    search_close: 'Fermer',
    search_ph: 'Rechercher : titre, artiste, émission n°…',
    read_time: 'Temps de lecture estimé',
    search_ph_chansons: 'Rechercher : titre ou artiste…',
    search_ph_artistes: 'Rechercher un artiste…',
    search_ph_emissions: 'Rechercher : n° d’émission, titre ou invité…',
    search_ph_interviews: 'Rechercher un invité…',
    search_ph_qacidates: 'Rechercher : titre, poète ou interprète…',
    theme: 'Changer de thème',
    mq_en_direct: 'En direct',
    theme_vertige: 'Vertige (classique)',
    theme_dark: 'Sombre',
    theme_light: 'Clair',
    theme_ios: 'iOS',
    theme_glass: 'Verre',
    theme_nuit: 'Nuit chaâbi',
    theme_casbah: 'Casbah',
    theme_blanche: 'Alger la Blanche',
    mq_kicker: 'Alger · La Casbah · Depuis toujours',
    mq_badge_blanche: 'Radio Chaabi · Alger',
    mq_title_1: "L'Âme du",
    mq_title_2: 'Chaabi',
    mq_title_3: 'Algérien',
    mq_listen_now: 'À l’écoute en ce moment',
    mq_listen_now_lead: 'Les titres qui font vibrer la Casbah, sélectionnés pour vous.',
    mq_catalog: 'Tout le catalogue',
    mq_listen_radio: 'Écouter la radio',
    mq_artists_honor: 'Artistes à l’honneur',
    mq_artists_lead: 'Les grandes voix du chaabi algérien',
    mq_popular: 'Titres populaires',
    mq_popular_lead: 'Les plus écoutés cette semaine',
    mq_popular_all: 'Tout écouter',
    mq_podcasts: 'Podcasts du moment',
    mq_podcasts_lead: 'Pour chaque humeur, chaque quartier',
    mq_playlists_all: 'Toutes les émissions',
    mq_algiers: 'Alger la Blanche',
    mq_algiers_sub: 'Entre ruelles, mer et mélodies',
    mq_programs: 'Voir les émissions',
    lang: 'Changer de langue',
    listen: 'Écouter',
    favorite: 'Favori',
    like_it: 'J’aime',
    share: 'Partager',
    surprise: 'Surprends-moi',
    top: 'Haut de page',
    install: 'Installer l’application',
    hero_badge: 'Radio Chaabi · Patrimoine vivant',
    hero_title: "L'Âme du Chaabi Algérien",
    hero_desc: 'Chansons, émissions, interviews et qacidates du patrimoine chaâbi. Écoute en ligne.',
    hero_cta1: 'Écouter les émissions',
    hero_cta2: 'Voir les artistes',
    stat_chansons: 'Chansons',
    stat_emissions: 'Émissions',
    stat_artistes: 'Artistes',
    stat_interviews: 'Interviews',
    sec_alaune: 'À la une',
    sec_chansons: 'Chansons',
    sec_emissions: 'Émissions',
    sec_artistes: 'Artistes',
    sec_interviews: 'Interviews',
    sec_bouqalla: 'Bouqalla',
    sec_top: 'Top des écoutes',
    sec_dedicaces: 'Dernières dédicaces',
    sec_commentaires: 'Derniers commentaires',
    sec_contacts: 'Contact',
    see_all: 'Voir tout',
    pagination: 'Pagination',
    page_prev: 'Page précédente',
    page_next: 'Page suivante',
    paging_prev: 'Précédent',
    paging_next: 'Suivant',
    sort_label: 'Trier par',
    sort_recent: 'Récents',
    sort_popular: 'Populaires',
    sort_alpha: 'A → Z',
    filter_artiste: 'Artiste',
    filter_all_artistes: 'Tous les artistes',
    filter_invite: 'Invité',
    filter_all_invites: 'Tous les invités',
    filter_interprete: 'Interprète',
    filter_all_interpretes: 'Tous les interprètes',
    live_now: 'En ce moment',
    live_none: 'Aucune écoute en cours',
    infos_bar_region: 'Infos Radio Chaabi',
    infos_bar_label: '● EN CE MOMENT',
    qacidate: 'Qacidate',
    nav_principal: 'Navigation principale',
    nav_mobile: 'Navigation mobile',
    footer_region: 'Pied de page',
    player_region: 'Lecteur',
    bottom_nav: 'Navigation rapide',
    aside_region: 'À côté',
    sitemap_title: 'Sitemap',
    feed_title: 'Radio Chaabi — Émissions (podcast RSS)',
    jingle_title: 'Radio Chaabi · Bienvenue',
    mq_brand_name: 'Radio Chaabi',
    mq_brand_sub: "L'Âme du Chaabi",
    mq_medal_1: 'El Hachemi Guerouabi',
    mq_medal_2: 'Amar Ezzahi',
    mq_medal_3: 'El Hadj M’Hamed El Anka',
    page_listening_one: '1 personne écoute cette page',
    page_listening_many: 'personnes écoutent cette page',
    listeners: 'auditeur(s)',
    /* Pluriels fins (tN) : « 1 auditeur », « 3 auditeurs », « zéro auditeur ». */
    listeners_one: 'auditeur',
    listeners_many: 'auditeurs',
    bouqalla_of_day: 'Bouqalla du jour',
    dedicace_of_day: 'Dernière dédicace',
    comment_of_day: 'Dernier commentaire',
    for_person: 'Pour',
    loading: 'Chargement…',
    empty: 'Rien à afficher pour le moment.',
    error: 'Contenu indisponible. Réessayez dans un instant.',
    now_playing: 'Lecture en cours',
    np_dialog: 'Lecteur — en ce moment',
    player_hint: 'Choisissez un titre pour démarrer l’écoute.',
    resume: 'Reprendre',
    continue_listening: 'Continuer l’écoute',
    suggestions_for_you: 'Suggestions pour démarrer',
    suggestions_empty: 'Suggestions indisponibles pour le moment — passe à l’antenne pour découvrir des titres.',
    my_radio_hint: 'Ajoute un favori ou écoute un titre pour peupler ta radio.',
    volume: 'Volume',
    mute: 'Couper le son',
    offline: 'Hors ligne — certaines fonctions sont indisponibles',
    audio_unavailable: 'Audio indisponible pour ce titre',
    audio_error: 'Impossible de lire « %s »',
    audio_error_notitle: 'ce titre',
    search_results: 'Résultats',
    search_none: 'Aucun résultat.',
    views: 'écoutes',
    likes: 'j’aime',
    footer_about: 'À propos',
    footer_about_text: 'Radio Chaabi met en valeur le patrimoine musical chaâbi algérien : chansons, émissions, interviews et qacidates.',
    footer_nav: 'Navigation',
    footer_listen: 'Écouter',
    footer_discover: 'Découvrir',
    footer_qacidates: 'Qacidates',
    footer_radio: 'La radio',
    footer_legal: 'Radio Chaabi — patrimoine musical algérien.',
    footer_write_us: 'Nous écrire',
    lang_switch: 'العربية',
    nav_myradio: 'Ma radio',
    nav_more: 'Plus',
    emission_short: 'Émission',
    guest_of: 'invité',
    interview_of: 'Interview de',
    comment_sent: 'Commentaire envoyé ✓',
    comment_leave: 'Laisser un commentaire',
    my_favorites: 'Mes favoris',
    recent_played: 'Derniers écoutés',
    vr_recent: 'Ça vient de passer',
    vr_podcasts: 'Podcasts',
    vr_listen: 'Nous écouter',
    vr_listen_tagline: 'La radio chaâbi algérienne, en continu',
    vr_listen_live: 'Écouter en direct',
    upcoming_badge: 'À venir',
    upcoming_all: 'Toutes les infos',
    nav_infos: 'Infos',
    infos_lead: 'Toutes les infos et les rendez-vous de Radio Chaabi, avec leur date.',
    infos_empty: 'Aucune info pour le moment.',
    infos_past: 'Infos passées',
    infos_updated: 'Dernière mise à jour le',
    vr_all_podcasts: 'Voir tout',
    vr_recent_empty: 'Aucun titre dans les dernières 30 minutes.',
    my_radio_lead: 'Vos favoris et vos écoutes récentes — conservés sur cet appareil.',
    favorites_empty: 'Aucun favori pour l’instant. Touchez le signet d’un titre pour l’ajouter.',
    recent_empty: 'Aucune écoute récente.',
    clear_history: 'Vider l’historique',
    history_cleared: 'Historique vidé',
    my_data: 'Mes données',
    clear_library: 'Supprimer favoris et historique',
    library_cleared: 'Favoris et historique supprimés',
    reset_storage: 'Tout remettre à zéro',
    reset_storage_confirm: 'Effacer toutes les données enregistrées sur cet appareil (favoris, historique, thème, langue, lecteur, cache) ? La page va se recharger.',
    player_expand: 'Agrandir le lecteur',
    player_play: 'Lecture',
    player_pause: 'Pause',
    player_prev: 'Précédent',
    player_next: 'Suivant',
    player_shuffle: 'Aléatoire',
    player_repeat: 'Répéter',
    player_seek: 'Position de lecture',
    player_collapse: 'Réduire le lecteur',
    player_close: 'Fermer le lecteur',
    player_clear: 'Vider le lecteur',
    player_clear_confirm: 'Vider le lecteur ? La file d’attente sera purgée et la lecture s’arrêtera.',
    player_cleared: 'Lecteur vidé',
    player_sleep: 'Minuteur de sommeil',
    sleep_stop: 'Arrêter le minuteur',
    sleep_left: 'Reste %s min',
    sleep_set: 'Minuteur : %s min',
    sleep_done: 'Minuteur terminé : lecture en pause',
    fav_added: 'Ajouté aux favoris ✓',
    fav_removed: 'Retiré des favoris',
    dedicace_form: 'Envoyer une dédicace',
    form_name: 'Votre nom',
    form_for: 'Pour qui ?',
    form_message: 'Message',
    form_send: 'Envoyer',
    form_name_ar: 'Nom en arabe',
    form_for_ar: 'Destinataire en arabe',
    form_message_ar: 'Message en arabe',
    form_subject: 'Sujet',
    form_subject_ar: 'Sujet en arabe',
    form_ar_hint: 'Version arabe — pour celles et ceux qui écrivent en arabe.',
    form_en_hint: 'Version anglaise — facultative, pour les visiteurs anglophones.',
    form_ar_toggle: 'Ajouter une version en arabe',
    form_en_toggle: 'Ajouter une version en anglais',
    form_sending: 'Envoi…',
    contact_sent: 'Message envoyé ✓',
    contact_reply: 'Nous répondons sous 48 h ouvrées.',
    contact_links: 'Liens utiles',
    dedicaces_n: 'dédicace(s) publiée(s)',
    commentaires_n: 'commentaire(s) publié(s)',
    form_name_en: 'Nom (anglais)',
    form_for_en: 'Pour (anglais)',
    form_message_en: 'Message (anglais)',
    form_subject_en: 'Sujet (anglais)',
    form_email: 'E-mail',
    form_phone: 'Téléphone',
    form_rating: 'Note (1–5)',
    form_ph_name: 'ex. Ahmed Benali',
    form_ph_name_ar: 'الاسم بالحروف العربية',
    form_ph_for: 'ex. Ma mère, mon meilleur ami…',
    form_ph_for_ar: 'اسم المرسل إليه',
    form_ph_message: 'Écrivez ici votre message…',
    form_ph_message_ar: 'رسالتك بالعربية',
    form_ph_email: 'vous@exemple.com',
    form_ph_phone: 'ex. 0555 00 00 00',
    form_ph_subject: 'ex. Proposer une chanson',
    form_ph_subject_ar: 'الموضوع بالعربية',
    form_optional: 'facultatif',
    form_privacy: 'Vos coordonnées ne sont jamais publiées.',
    form_required: 'Champ obligatoire',
    dedicace_sent: 'Dédicace envoyée ✓',
    chansons_lead: 'Le répertoire chaâbi : écoutez les titres les plus demandés.',
    artistes_lead: 'Les voix du chaâbi algérien — portraits, répertoires et émissions.',
    emissions_lead: 'Nos émissions hebdomadaires : histoire, rencontres et musique.',
    interviews_lead: 'Paroles d’artistes, d’auteurs et de figures du chaâbi.',
    bouqalla_lead: 'Une bouqalla par jour — arabe, phonétique, français et anglais.',
    top_lead: 'Le classement des titres que nos auditeurs écoutent le plus.',
    top_note_stats: 'Classement établi à partir des écoutes des trente derniers jours.',
    top_note_views: 'À défaut de statistiques récentes, classement fondé sur les vues cumulées.',
    sec_other_episodes: 'Autres émissions',
    not_found_toast: 'Page introuvable — retour à l’accueil.',
    not_found_title: 'Page introuvable',
    not_found_lead: 'La page que vous cherchez n’existe pas ou a été déplacée. Vérifiez l’adresse ou revenez à l’accueil.',
    not_found_home: 'Retour à l’accueil',
    not_found_links: 'Pages utiles',
    dedicaces_lead: 'Envoyez un mot, une pensée, une chanson à ceux que vous aimez.',
    commentaires_lead: 'Ce que les auditeurs disent de Radio Chaabi.',
    contacts_lead: 'Une question, une suggestion ? Écrivez-nous.',
    onair_lead: 'Direct, sélection du moment et auditeurs connectés.',
    onair_stream_note: 'Titre annoncé par le flux audio en direct — « Radio Chaabi · Bienvenue » est le jingle d\'accueil.',
    chant: 'Chant',
    chapters: 'Chapitres',
    refrain_label: 'Refrain',
    manuscript: 'Manuscrit',
    manuscript_note: 'Texte arabe non saisi : le manuscrit original est affiché.',
    readmode_both: 'Bilingue',
    readmode_ar: 'العربية',
    readmode_fr: 'Français',
    readmode_en: 'English',
    fs_minus: 'Réduire le texte',
    fs_plus: 'Agrandir le texte',
    poem_text: 'Le poème',
    poem_by_author: 'Auteur',
    poem_by_interpreter: 'Interprète',
    guest_search: 'Rechercher cet invité',
    emission_no: 'Émission n°',
    comments: 'commentaire(s)',
    read: 'Lire',
    /* Rendez-vous du jour (accueil) */
    sec_daily: 'Le rendez-vous du jour',
    song_of_week: 'Coup de cœur de la semaine',
    glossary_home: 'Glossaire du chaâbi',
    glossary_all: 'Tout le glossaire',
    comment_none: 'Aucun commentaire publié pour le moment.',
    empty_comments: 'Aucun avis pour le moment — soyez le premier.',
    dedicace_none: 'Pas encore de dédicace — soyez le premier !',
    /* Qacidates : la grande moitié du fonds */
    qac_lead: 'Le fonds qacidate se parcourt aussi par interprète, par auteur, par thème et par mot — le texte compte autant que l’audio.',
    qac_interpretes: 'Interprètes',
    qac_auteurs: 'Auteurs',
    qac_themes: 'Thèmes',
    qac_glossaire: 'Glossaire',
    qac_list: 'Toutes les qacidates',
    random_qacidate: 'Qacidate au hasard',
    interpreter_count: 'interprète(s)',
    author_count: 'auteur(s)',
    theme_count: 'thème(s)',
    qacidates_count: 'qacidate(s)',
    no_interpreter: 'Sans interprète identifié',
    no_author: 'Sans auteur identifié',
    no_theme: 'Sans thème',
    biography: 'Biographie',
    notice_missing: 'Notice biographique non disponible pour le moment. Les qacidates ci-dessous lui sont toutefois attribuées.',
    his_qacidates: 'Ses qacidates',
    their_qacidates: 'Qacidates liées',
    interpreter_facet: 'Interprète',
    author_facet: 'Auteur',
    theme_facet: 'Thème',
    glossary_count: 'terme(s)',
    glossary_search_ph: 'Rechercher un terme…',
    glossary_index: 'Index alphabétique',
    glossary_none: 'Aucun terme ne correspond.',
    /* Fiche invité */
    guest_sheet: 'Fiche de l’invité',
    guest_emissions: 'Émissions où il est invité',
    guest_timeline: 'Parcours dans les émissions',
    guest_songs: 'Chansons',
    guest_notice: 'Notice biographique indisponible pour cet invité.',
    guest: 'Invité',
    artist_sheet: 'Fiche artiste',
    open_artist_sheet: 'Voir la fiche artiste',
    /* Favoris */
    clear_favorites: 'Vider les favoris',
    favorites_cleared: 'Favoris vidés',
    /* Compteur de visites : affiché à l'admin connecté uniquement */
    visitor_stats: 'Visites',
    visitor_today: 'aujourd’hui',
    visitor_total: 'visites',
    visitor_unique: 'visiteurs',
    /* Avis sur une émission */
    your_rating: 'Votre note',
    not_rated: 'Pas encore notée.',
    votes: 'vote(s)',
    rated_thanks: 'Merci pour votre note ✓',
    already_rated: 'Vous avez déjà noté cette émission.',
    /* Signatures : commentaires et dédicaces portent un nom */
    by: 'Par',
    dedicace: 'Dédicace',
    dedicace_lead_label: 'Les dédicaces',
    dedicace_lead: 'Chaque dédicace porte le nom de la personne qui l’envoie.',
    /* Bandeau défilant : les 5 dernières dédicaces */
    dedicace_ticker_title: 'Dédicaces',
    dedicace_de: 'De',
    dedicace_pour: 'Pour',
    dedicace_message: 'Message',
    /* Notices d’auteurs : trois sources possibles, on dit laquelle */
    century: 'Siècle',
    region: 'Région',
    cited_verse: 'Vers cité',
    notice_source: 'Source de la notice :',
    notice_missing_artist: 'Notice biographique non disponible pour le moment.',
    repertoire_lead: 'Répertoire traditionnel : ces qacidates appartiennent à la tradition orale, sans auteur identifié.',
    /* Compteurs cliquables (vues et « j’aime ») */
    count_view: 'Enregistrer une vue',
    view_counted: 'Vue enregistrée ✓',
    view_already: 'Vue déjà comptée pour cette session',
    like_thanks: 'Merci ! Votre « j’aime » est enregistré.',
    /* Recherche globale */
    results: 'résultat(s)',
    search_hint: 'Entrez un titre, un artiste ou un poème : la recherche se lance pendant la frappe. Pour une émission par son numéro exact, tapez #9 (le # évite de confondre 9 avec 19).',
    search_number_tip: 'Pour viser une émission par son numéro exact, préfixez avec # — par exemple #9.',
    guest_none: 'Cet invité n’est référencé dans aucune de nos sources.',
    search_catalog: 'Chercher dans le catalogue',
    artiste_none: 'Fiche artiste introuvable.',
  },
  ar: {
    skip: 'الانتقال إلى المحتوى',
    brand_sub: 'إذاعة',
    nav_home: 'الرئيسية',
    nav_onair: 'على الهواء',
    nav_chansons: 'أغاني',
    nav_artistes: 'فنانون',
    nav_emissions: 'برامج',
    nav_interviews: 'حوارات',
    nav_bouqalla: 'بوقالة',
    nav_top: 'الأكثر استماعًا',
    nav_dedicaces: 'إهداءات',
    nav_commentaires: 'تعليقات',
    nav_contacts: 'اتصل بنا',
    nav_qacidates: 'قصائد',
    nav_histoire: 'الذاكرة',
    sec_qacidates: 'قصائد',
    tag_emission: 'برنامج',
    tag_interview: 'حوار',
    tag_artiste: 'فنان',
    tag_qacidate: 'قصيدة',
    read_text: 'اقرأ النص',
    open_show: 'عرض البطاقة',
    guests: 'الضيوف',
    author: 'المؤلف',
    interpreter: 'المؤدي',
    the_text: 'النص',
    names_cited: 'الأسماء المذكورة',
    prev: 'السابق',
    next: 'التالي',
    qacidate_none: 'القصيدة غير متاحة.',
    share_ok: 'تم نسخ الرابط',
    share_copy: 'انسخ هذا الرابط',
    share_fail: 'المشاركة غير متاحة',
    menu: 'القائمة',
    search: 'بحث',
    search_close: 'إغلاق',
    search_ph: 'ابحث: عنوان، فنان، رقم حلقة…',
    read_time: 'زمن القراءة التقديري',
    search_ph_chansons: 'ابحث: عنوان أو فنان…',
    search_ph_artistes: 'ابحث عن فنان…',
    search_ph_emissions: 'ابحث: رقم الحلقة، العنوان أو الضيف…',
    search_ph_interviews: 'ابحث عن ضيف…',
    search_ph_qacidates: 'ابحث: عنوان، شاعر أو مغنٍّ…',
    theme: 'تغيير السمة',
    mq_en_direct: 'مباشر',
    theme_vertige: 'Vertige (كلاسيكي)',
    theme_dark: 'داكن',
    theme_light: 'فاتح',
    theme_ios: 'iOS',
    theme_glass: 'زجاجي',
    theme_nuit: 'ليلة شعبي',
    theme_casbah: 'القصبة',
    theme_blanche: 'الجزائر البيضاء',
    mq_kicker: 'الجزائر · القصبة · منذ الأزل',
    mq_badge_blanche: 'راديو الشعبي · الجزائر',
    mq_title_1: 'روح',
    mq_title_2: 'الشعبي',
    mq_title_3: 'الجزائري',
    mq_listen_now: 'على مسمع من الآن',
    mq_listen_now_lead: 'أجمل ما يهزّ القصبة، مختار لكم.',
    mq_catalog: 'كل الفهرس',
    mq_listen_radio: 'استمع إلى الراديو',
    mq_artists_honor: 'فنانون في الواجهة',
    mq_artists_lead: 'أصوات الشعبي الكبرى',
    mq_popular: 'الأغاني الشعبية',
    mq_popular_lead: 'الأكثر استماعًا هذا الأسبوع',
    mq_popular_all: 'استمع للكل',
    mq_podcasts: 'بودكاست اللحظة',
    mq_podcasts_lead: 'لكل مزاج وكل حيّ',
    mq_playlists_all: 'كل الحلقات',
    mq_algiers: 'الجزائر البيضاء',
    mq_algiers_sub: 'بين الأزقة والبحر والألحان',
    mq_programs: 'عرض البرامج',
    lang: 'تغيير اللغة',
    listen: 'استماع',
    favorite: 'مفضّل',
    like_it: 'إعجاب',
    share: 'مشاركة',
    surprise: 'فاجئني',
    top: 'أعلى الصفحة',
    install: 'تثبيت التطبيق',
    hero_badge: 'راديو الشعبي · تراث حيّ',
    hero_title: 'روح الشعبي الجزائري',
    hero_desc: 'أغاني وبرامج وحوارات وقصائد من التراث الشعبي. استمع على الإنترنت.',
    hero_cta1: 'استمع للبرامج',
    hero_cta2: 'تصفح الفنانون',
    stat_chansons: 'أغاني',
    stat_emissions: 'برامج',
    stat_artistes: 'فنانون',
    stat_interviews: 'حوارات',
    sec_alaune: 'الأبرز',
    sec_chansons: 'أغاني',
    sec_emissions: 'برامج',
    sec_artistes: 'فنانون',
    sec_interviews: 'حوارات',
    sec_bouqalla: 'بوقالة',
    sec_top: 'ترتيب الأكثر استماعًا',
    sec_dedicaces: 'آخر الإهداءات',
    sec_commentaires: 'آخر التعليقات',
    sec_contacts: 'اتصل بنا',
    see_all: 'عرض الكل',
    pagination: 'ترقيم الصفحات',
    page_prev: 'الصفحة السابقة',
    page_next: 'الصفحة التالية',
    paging_prev: 'السابق',
    paging_next: 'التالي',
    sort_label: 'ترتيب حسب',
    sort_recent: 'الأحدث',
    sort_popular: 'الأكثر استماعًا',
    sort_alpha: 'أ → ي',
    filter_artiste: 'الفنان',
    filter_all_artistes: 'كل الفنانين',
    filter_invite: 'الضيف',
    filter_all_invites: 'كل الضيوف',
    filter_interprete: 'المؤدي',
    filter_all_interpretes: 'كل المؤدين',
    live_now: 'الآن',
    live_none: 'لا يوجد بث حالياً',
    infos_bar_region: 'أخبار راديو الشعبي',
    infos_bar_label: '● الآن',
    qacidate: 'قصيدة',
    nav_principal: 'التنقل الرئيسي',
    nav_mobile: 'تنقل الهاتف',
    footer_region: 'تذييل الصفحة',
    player_region: 'المشغّل',
    bottom_nav: 'تنقل سريع',
    aside_region: 'محتوى جانبي',
    sitemap_title: 'خريطة الموقع',
    feed_title: 'راديو الشعبي — البرامج (بودكاست RSS)',
    jingle_title: 'راديو الشعبي · مرحباً بكم',
    mq_brand_name: 'راديو الشعبي',
    mq_brand_sub: 'روح الشعبي الجزائري',
    mq_medal_1: 'الحاج الهاشمي قروابي',
    mq_medal_2: 'أعمر الزاهي',
    mq_medal_3: 'الحاج محمد العنقة',
    page_listening_one: 'شخص واحد يستمع لهذه الصفحة',
    page_listening_many: 'أشخاص يستمعون لهذه الصفحة',
    listeners: 'مستمع',
    /* Pluriels arabes complets (6 formes) via Intl.PluralRules('ar-DZ'). */
    listeners_zero: 'لا يوجد مستمعين',
    listeners_one: 'مستمع واحد',
    listeners_two: 'مستمعان',
    listeners_few: '%n مستمعين',
    listeners_many: '%n مستمعاً',
    bouqalla_of_day: 'بوقالة اليوم',
    dedicace_of_day: 'آخر إهداء',
    comment_of_day: 'آخر تعليق',
    for_person: 'إلى',
    loading: 'جار التحميل…',
    empty: 'لا يوجد محتوى حالياً.',
    error: 'المحتوى غير متاح. أعد المحاولة بعد قليل.',
    now_playing: 'يُشغّل الآن',
    np_dialog: 'المشغّل — الآن',
    player_hint: 'اختر عنواناً لبدء الاستماع.',
    resume: 'متابعة',
    continue_listening: 'متابعة الاستماع',
    suggestions_for_you: 'اقتراحات للبداية',
    suggestions_empty: 'الاقتراحات غير متوفرة حالياً — انتقل إلى البث لاكتشاف العناوين.',
    my_radio_hint: 'أضف مفضّلة أو استمع لعنوان لتعبئة راديوك.',
    volume: 'الصوت',
    mute: 'كتم الصوت',
    offline: 'غير متصل — بعض الميزات غير متاحة',
    audio_unavailable: 'الصوت غير متاح لهذا العنوان',
    audio_error: 'تعذّر تشغيل « %s »',
    audio_error_notitle: 'هذا العنوان',
    search_results: 'النتائج',
    search_none: 'لا نتائج.',
    views: 'استماع',
    likes: 'إعجاب',
    footer_about: 'حول الموقع',
    footer_about_text: 'يبرز راديو الشعبي التراث الموسيقي الجزائري: أغاني، برامج، حوارات وقصائد.',
    footer_nav: 'التنقل',
    footer_listen: 'استماع',
    footer_discover: 'اكتشف',
    footer_qacidates: 'القصائد',
    footer_radio: 'الإذاعة',
    footer_legal: 'راديو الشعبي — التراث الموسيقي الجزائري.',
    footer_write_us: 'راسلنا',
    lang_switch: 'Français',
    nav_myradio: 'راديوي',
    nav_more: 'المزيد',
    emission_short: 'برنامج',
    guest_of: 'ضيف',
    interview_of: 'حوار مع',
    comment_sent: 'تم إرسال التعليق ✓',
    comment_leave: 'اترك تعليقًا',
    my_favorites: 'مفضّلاتي',
    recent_played: 'آخر ما استمعت',
    vr_recent: 'كان يُبثّ للتو',
    vr_podcasts: 'بودكاست',
    vr_listen: 'استمع إلينا',
    vr_listen_tagline: 'راديو الشعبي الجزائري، على مدار الساعة',
    vr_listen_live: 'استمع مباشرة',
    upcoming_badge: 'قريباً',
    upcoming_all: 'كل الأخبار',
    nav_infos: 'أخبار',
    infos_lead: 'كل أخبار ومواعيد راديو الشعبي، مع تاريخها.',
    infos_empty: 'لا توجد أخبار حالياً.',
    infos_past: 'أخبار سابقة',
    infos_updated: 'آخر تحديث في',
    vr_all_podcasts: 'عرض الكل',
    vr_recent_empty: 'لا توجد عناوين في آخر 30 دقيقة.',
    my_radio_lead: 'مفضّلاتك واستماعاتك الأخيرة — محفوظة على هذا الجهاز.',
    favorites_empty: 'لا مفضّلات بعد. اضغط على أيقونة الحفظ لإضافة عنوان.',
    recent_empty: 'لا استماعات حديثة.',
    clear_history: 'إفراغ السجل',
    history_cleared: 'تم إفراغ السجل',
    my_data: 'بياناتي',
    clear_library: 'حذف المفضّلة والسجل',
    library_cleared: 'تم حذف المفضّلة والسجل',
    reset_storage: 'إعادة تعيين كل شيء',
    reset_storage_confirm: 'هل تريد حذف كل البيانات المحفوظة على هذا الجهاز (المفضّلة، السجل، الثيم، اللغة، المشغّل، ذاكرة التخزين المؤقت)؟ ستُعاد الصفحة إلى التحميل.',
    player_expand: 'توسيع المشغّل',
    player_play: 'تشغيل',
    player_pause: 'إيقاف مؤقت',
    player_prev: 'السابق',
    player_next: 'التالي',
    player_shuffle: 'تشغيل عشوائي',
    player_repeat: 'تكرار',
    player_seek: 'موضع التشغيل',
    player_collapse: 'تصغير المشغّل',
    player_close: 'إغلاق المشغّل',
    player_clear: 'إفراغ المشغّل',
    player_clear_confirm: 'إفراغ المشغّل؟ ستُفرغ قائمة الانتظار وتتوقف القراءة.',
    player_cleared: 'تم إفراغ المشغّل',
    player_sleep: 'مؤقت النوم',
    sleep_stop: 'إيقاف المؤقت',
    sleep_left: 'المتبقي %s دقيقة',
    sleep_set: 'المؤقت: %s دقيقة',
    sleep_done: 'انتهى المؤقت: توقفت القراءة',
    fav_added: 'أُضيف إلى المفضّلة ✓',
    fav_removed: 'أُزيل من المفضّلة',
    dedicace_form: 'أرسل إهداءً',
    form_name: 'اسمك',
    form_for: 'لمن؟',
    form_message: 'الرسالة',
    form_send: 'إرسال',
    form_name_ar: 'الاسم بالعربية',
    form_for_ar: 'المرسل إليه بالعربية',
    form_message_ar: 'الرسالة بالعربية',
    form_subject: 'الموضوع',
    form_subject_ar: 'الموضوع بالعربية',
    form_ar_hint: 'النسخة العربية — لمن يكتبون بالعربية.',
    form_en_hint: 'النسخة الإنجليزية — اختيارية، للزوار الناطقين بالإنجليزية.',
    form_ar_toggle: 'إضافة نسخة بالعربية',
    form_en_toggle: 'إضافة نسخة بالإنجليزية',
    form_sending: 'جارٍ الإرسال…',
    contact_sent: 'تم إرسال الرسالة ✓',
    contact_reply: 'نجيب عادةً خلال 48 ساعة عمل.',
    contact_links: 'روابط مفيدة',
    dedicaces_n: 'إهداء منشور',
    commentaires_n: 'تعليق منشور',
    form_name_en: 'الاسم (بالإنجليزية)',
    form_for_en: 'إلى (بالإنجليزية)',
    form_message_en: 'الرسالة (بالإنجليزية)',
    form_subject_en: 'الموضوع (بالإنجليزية)',
    form_email: 'البريد الإلكتروني',
    form_phone: 'الهاتف',
    form_rating: 'التنقيط (1–5)',
    form_ph_name: 'مثال: أحمد بن علي',
    form_ph_name_ar: 'الاسم بالحروف العربية',
    form_ph_for: 'مثال: أمي، صديقي…',
    form_ph_for_ar: 'اسم المرسل إليه',
    form_ph_message: 'اكتب رسالتك هنا…',
    form_ph_message_ar: 'رسالتك بالعربية',
    form_ph_email: 'you@example.com',
    form_ph_phone: 'مثال: 0555 00 00 00',
    form_ph_subject: 'مثال: اقتراح أغنية',
    form_ph_subject_ar: 'الموضوع بالعربية',
    form_optional: 'اختياري',
    form_privacy: 'لا تُنشر بياناتك أبدًا.',
    form_required: 'حقل إلزامي',
    dedicace_sent: 'تم إرسال الإهداء ✓',
    chansons_lead: 'ذخيرة الشعبي: استمع إلى أكثر الأغاني طلبًا.',
    artistes_lead: 'أصوات الشعبي الجزائري — صور، ذخائر وبرامج.',
    emissions_lead: 'برامجنا الأسبوعية: تاريخ، لقاءات وموسيقى.',
    interviews_lead: 'كلمات الفنانين والكتّاب وأعلام الشعبي.',
    bouqalla_lead: 'بقّالة كل يوم — بالعربية والنطق والفرنسية والإنجليزية.',
    top_lead: 'ترتيب الأغاني الأكثر استماعًا لدى جمهورنا.',
    top_note_stats: 'ترتيب مبني على عمليات الاستماع خلال الثلاثين يومًا الأخيرة.',
    top_note_views: 'في غياب إحصاءات حديثة، الترتيب مبني على مجموع المشاهدات.',
    sec_other_episodes: 'برامج أخرى',
    not_found_toast: 'الصفحة غير موجودة — العودة إلى الرئيسية.',
    not_found_title: 'الصفحة غير موجودة',
    not_found_lead: 'الصفحة التي تبحث عنها غير موجودة أو تم نقلها. تحقّق من العنوان أو ارجع إلى الرئيسية.',
    not_found_home: 'العودة إلى الرئيسية',
    not_found_links: 'صفحات مفيدة',
    dedicaces_lead: 'أرسل كلمة أو خاطرة أو أغنية إلى من تحب.',
    commentaires_lead: 'ما يقوله المستمعون عن راديو الشعبي.',
    contacts_lead: 'سؤال أو اقتراح؟ اكتب إلينا.',
    onair_lead: 'البث المباشر، اختيار اللحظة والمستمعون.',
    onair_stream_note: 'العنوان المعلن من البث المباشر — « Radio Chaabi · Bienvenue » هو جينغل الاستقبال.',
    chant: 'مقطع',
    chapters: 'المقاطع',
    refrain_label: 'اللازمة',
    manuscript: 'المخطوط',
    manuscript_note: 'لا يوجد نص عربي مطبوع — تُعرض النسخة المخطوطة.',
    readmode_both: 'ثنائي اللغة',
    readmode_ar: 'العربية',
    readmode_fr: 'الفرنسية',
    readmode_en: 'الإنجليزية',
    fs_minus: 'تصغير النص',
    fs_plus: 'تكبير النص',
    poem_text: 'القصيدة',
    poem_by_author: 'المؤلف',
    poem_by_interpreter: 'المؤدي',
    guest_search: 'ابحث عن هذا الضيف',
    emission_no: 'الحلقة رقم',
    comments: 'تعليق',
    read: 'اقرأ',
    sec_daily: 'موعد اليوم',
    song_of_week: 'أغنية الأسبوع',
    glossary_home: 'قاموس الشعبي',
    glossary_all: 'القاموس كاملاً',
    comment_none: 'لا تعليقات منشورة بعد.',
    empty_comments: 'لا آراء بعد — كن الأول.',
    dedicace_none: 'لا إهداءات بعد — كن الأول!',
    qac_lead: 'يمكنك تصفح القصائد أيضاً حسب المؤدي والمؤلف والموضوع والمفردة — النص يهم بقدر الصوت.',
    qac_interpretes: 'المؤدّون',
    qac_auteurs: 'المؤلفون',
    qac_themes: 'المواضيع',
    qac_glossaire: 'القاموس',
    qac_list: 'كل القصائد',
    random_qacidate: 'قصيدة عشوائية',
    interpreter_count: 'مؤدٍّ',
    author_count: 'مؤلف',
    theme_count: 'موضوع',
    qacidates_count: 'قصيدة',
    no_interpreter: 'بدون مؤدٍّ محدد',
    no_author: 'بدون مؤلف محدد',
    no_theme: 'بدون موضوع',
    biography: 'السيرة',
    notice_missing: 'لا تتوفر ترجمة حالياً، لكن القصائد أدناه منسوبة إليه.',
    by: 'بقلم',
    dedicace: 'إهداء',
    dedicace_lead_label: 'الإهداءات',
    dedicace_lead: 'كل إهداء يحمل اسم صاحبه.',
    dedicace_ticker_title: 'إهداءات',
    dedicace_de: 'من',
    dedicace_pour: 'إلى',
    dedicace_message: 'الرسالة',
    century: 'القرن',
    region: 'المنطقة',
    cited_verse: 'بيت مذكور',
    notice_source: 'مصدر الترجمة:',
    notice_missing_artist: 'لا تتوفر ترجمة حالياً.',
    repertoire_lead: 'من التراث الشفهي: هذه القصائد بلا مؤلف محدد.',
    count_view: 'سجّل مشاهدة',
    view_counted: 'تم تسجيل المشاهدة ✓',
    view_already: 'المشاهدة مسجّلة في هذه الجلسة',
    like_thanks: 'شكراً! تم تسجيل إعجابك.',
    results: 'نتيجة',
    search_hint: 'اكتب عنواناً أو فناناً أو قصيدة: يبدأ البحث أثناء الكتابة. للبحث عن حلقة برقمها بالضبط اكتب #9 (الـ # يمنع الخلط بين 9 و19).',
    search_number_tip: 'للبحث عن حلقة برقمها بالضبط، أضف # قبل الرقم — مثلاً #9.',
    guest_none: 'هذا الضيف غير مسجّل في مصادرنا.',
    search_catalog: 'ابحث في الفهرس',
    artiste_none: 'لا توجد بطاقة لهذا الفنان.',
    his_qacidates: 'قصائده',
    their_qacidates: 'قصائد مرتبطة',
    interpreter_facet: 'المؤدي',
    author_facet: 'المؤلف',
    theme_facet: 'الموضوع',
    glossary_count: 'مصطلح',
    glossary_search_ph: 'ابحث عن مصطلح…',
    glossary_index: 'الفهرس الأبجدي',
    glossary_none: 'لا يوجد مصطلح مطابق.',
    guest_sheet: 'بطاقة الضيف',
    guest_emissions: 'برامج استضافته',
    guest_timeline: 'المسار في البرامج',
    guest_songs: 'أغاني',
    guest_notice: 'لا تتوفر ترجمة لهذا الضيف.',
    guest: 'ضيف',
    artist_sheet: 'بطاقة الفنان',
    open_artist_sheet: 'عرض بطاقة الفنان',
    clear_favorites: 'إفراغ المفضّلة',
    favorites_cleared: 'تم إفراغ المفضّلة',
    visitor_stats: 'زيارات',
    visitor_today: 'اليوم',
    visitor_total: 'زيارة',
    visitor_unique: 'زائر',
    your_rating: 'تقييمك',
    not_rated: 'لم يُقيَّم بعد.',
    votes: 'صوت',
    rated_thanks: 'شكراً على تقييمك ✓',
    already_rated: 'لقد قيّمت هذا البرنامج من قبل.',
  },
  en: {
    skip: 'Skip to content',
    brand_sub: 'Radio',
    nav_home: 'Home',
    nav_onair: 'On air',
    nav_chansons: 'Songs',
    nav_artistes: 'Artists',
    nav_emissions: 'Shows',
    nav_interviews: 'Interviews',
    nav_bouqalla: 'Bouqalla',
    nav_top: 'Top plays',
    nav_dedicaces: 'Dedications',
    nav_commentaires: 'Comments',
    nav_contacts: 'Contact',
    nav_qacidates: 'Qacidates',
    nav_histoire: 'Heritage',
    sec_qacidates: 'Qacidates',
    tag_emission: 'Show',
    tag_interview: 'Interview',
    tag_artiste: 'Artist',
    tag_qacidate: 'Qacidate',
    read_text: 'Read the text',
    open_show: 'View details',
    guests: 'Guests',
    author: 'Author',
    interpreter: 'Performer',
    the_text: 'The text',
    names_cited: 'Names mentioned',
    prev: 'Previous',
    next: 'Next',
    qacidate_none: 'Qacidate unavailable.',
    share_ok: 'Link copied',
    share_copy: 'Copy this link',
    share_fail: 'Sharing unavailable',
    menu: 'Menu',
    search: 'Search',
    search_close: 'Close',
    search_ph: 'Search: title, artist, show no.…',
    read_time: 'Estimated reading time',
    search_ph_chansons: 'Search: title or artist…',
    search_ph_artistes: 'Search for an artist…',
    search_ph_emissions: 'Search: show no., title or guest…',
    search_ph_interviews: 'Search for a guest…',
    search_ph_qacidates: 'Search: title, poet or performer…',
    theme: 'Change theme',
    mq_en_direct: 'Live',
    theme_vertige: 'Vertige (classic)',
    theme_dark: 'Dark',
    theme_light: 'Light',
    theme_ios: 'iOS',
    theme_glass: 'Glass',
    theme_nuit: 'Chaabi night',
    theme_casbah: 'Casbah',
    theme_blanche: 'Alger la Blanche',
    mq_kicker: 'Algiers · The Casbah · Since always',
    mq_badge_blanche: 'Radio Chaabi · Algiers',
    mq_title_1: 'The Soul of',
    mq_title_2: 'Algerian',
    mq_title_3: 'Chaabi',
    mq_listen_now: 'Playing now',
    mq_listen_now_lead: 'The songs that make the Casbah move, picked for you.',
    mq_catalog: 'Full catalogue',
    mq_listen_radio: 'Listen to the radio',
    mq_artists_honor: 'Featured artists',
    mq_artists_lead: 'The great voices of Algerian chaabi',
    mq_popular: 'Popular songs',
    mq_popular_lead: 'Most played this week',
    mq_popular_all: 'Play all',
    mq_podcasts: 'Podcasts of the moment',
    mq_podcasts_lead: 'For every mood, every neighbourhood',
    mq_playlists_all: 'All shows',
    mq_algiers: 'Alger la Blanche',
    mq_algiers_sub: 'Streets, sea and melodies',
    mq_programs: 'See the shows',
    lang: 'Change language',
    listen: 'Listen',
    favorite: 'Favorite',
    like_it: 'Like',
    share: 'Share',
    surprise: 'Surprise me',
    top: 'Back to top',
    install: 'Install the app',
    hero_badge: 'Radio Chaabi · Living heritage',
    hero_title: 'The Soul of Algerian Chaabi',
    hero_desc: 'Songs, shows, interviews and qacidates from the chaabi heritage. Listen online.',
    hero_cta1: 'Listen to the shows',
    hero_cta2: 'Browse the artists',
    stat_chansons: 'Songs',
    stat_emissions: 'Shows',
    stat_artistes: 'Artists',
    stat_interviews: 'Interviews',
    sec_alaune: 'Featured',
    sec_chansons: 'Songs',
    sec_emissions: 'Shows',
    sec_artistes: 'Artists',
    sec_interviews: 'Interviews',
    sec_bouqalla: 'Bouqalla',
    sec_top: 'Top plays',
    sec_dedicaces: 'Latest dedications',
    sec_commentaires: 'Latest comments',
    sec_contacts: 'Contact',
    see_all: 'See all',
    pagination: 'Pagination',
    page_prev: 'Previous page',
    page_next: 'Next page',
    paging_prev: 'Previous',
    paging_next: 'Next',
    sort_label: 'Sort by',
    sort_recent: 'Recent',
    sort_popular: 'Popular',
    sort_alpha: 'A → Z',
    filter_artiste: 'Artist',
    filter_all_artistes: 'All artists',
    filter_invite: 'Guest',
    filter_all_invites: 'All guests',
    filter_interprete: 'Performer',
    filter_all_interpretes: 'All performers',
    live_now: 'On now',
    live_none: 'Nothing playing right now',
    infos_bar_region: 'Radio Chaabi news',
    infos_bar_label: '● ON NOW',
    qacidate: 'Qacidate',
    nav_principal: 'Main navigation',
    nav_mobile: 'Mobile navigation',
    footer_region: 'Footer',
    player_region: 'Player',
    bottom_nav: 'Quick navigation',
    aside_region: 'Sidebar',
    sitemap_title: 'Sitemap',
    feed_title: 'Radio Chaabi — Shows (RSS podcast)',
    jingle_title: 'Radio Chaabi · Welcome',
    mq_brand_name: 'Radio Chaabi',
    mq_brand_sub: 'The Soul of Chaabi',
    mq_medal_1: 'El Hachemi Guerouabi',
    mq_medal_2: 'Amar Ezzahi',
    mq_medal_3: 'El Hadj M’Hamed El Anka',
    page_listening_one: '1 person listening on this page',
    page_listening_many: 'people listening on this page',
    listeners: 'listener(s)',
    listeners_one: 'listener',
    listeners_many: 'listeners',
    bouqalla_of_day: 'Bouqalla of the day',
    dedicace_of_day: 'Latest dedication',
    comment_of_day: 'Latest comment',
    for_person: 'For',
    loading: 'Loading…',
    empty: 'Nothing to show right now.',
    error: 'Content unavailable. Please try again in a moment.',
    now_playing: 'Now playing',
    np_dialog: 'Player — now playing',
    player_hint: 'Pick a track to start listening.',
    resume: 'Resume',
    continue_listening: 'Continue listening',
    suggestions_for_you: 'Suggestions to get started',
    suggestions_empty: 'Suggestions unavailable right now — tune in to the live stream to discover tracks.',
    my_radio_hint: 'Add a favorite or play a track to fill up your radio.',
    volume: 'Volume',
    mute: 'Mute',
    offline: 'Offline — some features are unavailable',
    audio_unavailable: 'Audio unavailable for this track',
    audio_error: 'Cannot play “%s”',
    audio_error_notitle: 'this track',
    search_results: 'Results',
    search_none: 'No results.',
    views: 'plays',
    likes: 'likes',
    footer_about: 'About',
    footer_about_text: 'Radio Chaabi showcases Algeria’s chaabi musical heritage: songs, shows, interviews and qacidates.',
    footer_nav: 'Navigation',
    footer_listen: 'Listen',
    footer_discover: 'Discover',
    footer_qacidates: 'Qacidates',
    footer_radio: 'The radio',
    footer_legal: 'Radio Chaabi — Algerian musical heritage.',
    footer_write_us: 'Write to us',
    lang_switch: 'Français',
    nav_myradio: 'My radio',
    nav_more: 'More',
    emission_short: 'Show',
    guest_of: 'guest',
    interview_of: 'Interview with',
    comment_sent: 'Comment sent ✓',
    comment_leave: 'Leave a comment',
    my_favorites: 'My favorites',
    recent_played: 'Recently played',
    vr_recent: 'Just played',
    vr_podcasts: 'Podcasts',
    vr_listen: 'Listen to us',
    vr_listen_tagline: 'Algerian chaabi radio, non-stop',
    vr_listen_live: 'Listen live',
    upcoming_badge: 'Upcoming',
    upcoming_all: 'All news',
    nav_infos: 'News',
    infos_lead: 'All Radio Chaabi news and events, with their date.',
    infos_empty: 'No news for now.',
    infos_past: 'Past news',
    infos_updated: 'Last updated',
    vr_all_podcasts: 'See all',
    vr_recent_empty: 'No titles in the last 30 minutes.',
    my_radio_lead: 'Your favorites and recent listens — kept on this device.',
    favorites_empty: 'No favorites yet. Tap the bookmark on a track to add it.',
    recent_empty: 'No recent listens.',
    clear_history: 'Clear history',
    history_cleared: 'History cleared',
    my_data: 'My data',
    clear_library: 'Delete favorites and history',
    library_cleared: 'Favorites and history deleted',
    reset_storage: 'Reset everything',
    reset_storage_confirm: 'Delete all data saved on this device (favorites, history, theme, language, player, cache)? The page will reload.',
    player_expand: 'Expand player',
    player_play: 'Play',
    player_pause: 'Pause',
    player_prev: 'Previous',
    player_next: 'Next',
    player_shuffle: 'Shuffle',
    player_repeat: 'Repeat',
    player_seek: 'Playback position',
    player_collapse: 'Minimize player',
    player_close: 'Close the player',
    player_clear: 'Clear the player',
    player_clear_confirm: 'Clear the player? The queue will be purged and playback will stop.',
    player_cleared: 'Player cleared',
    player_sleep: 'Sleep timer',
    sleep_stop: 'Stop the timer',
    sleep_left: '%s min left',
    sleep_set: 'Timer: %s min',
    sleep_done: 'Sleep timer ended: playback paused',
    fav_added: 'Added to favorites ✓',
    fav_removed: 'Removed from favorites',
    dedicace_form: 'Send a dedication',
    form_name: 'Your name',
    form_for: 'For whom?',
    form_message: 'Message',
    form_send: 'Send',
    form_name_ar: 'Name in Arabic',
    form_for_ar: 'Recipient in Arabic',
    form_message_ar: 'Message in Arabic',
    form_subject: 'Subject',
    form_subject_ar: 'Subject in Arabic',
    form_ar_hint: 'Arabic version — for those who write in Arabic.',
    form_en_hint: 'English version — optional, for English-speaking visitors.',
    form_ar_toggle: 'Add an Arabic version',
    form_en_toggle: 'Add an English version',
    form_sending: 'Sending…',
    contact_sent: 'Message sent ✓',
    contact_reply: 'We usually reply within 48 working hours.',
    contact_links: 'Useful links',
    dedicaces_n: 'published dedication(s)',
    commentaires_n: 'published comment(s)',
    form_name_en: 'Name (English)',
    form_for_en: 'For (English)',
    form_message_en: 'Message (English)',
    form_subject_en: 'Subject (English)',
    form_email: 'Email',
    form_phone: 'Phone',
    form_rating: 'Rating (1–5)',
    form_ph_name: 'e.g. Ahmed Benali',
    form_ph_name_ar: 'الاسم بالحروف العربية',
    form_ph_for: 'e.g. My mother, my best friend…',
    form_ph_for_ar: 'اسم المرسل إليه',
    form_ph_message: 'Write your message here…',
    form_ph_message_ar: 'رسالتك بالعربية',
    form_ph_email: 'you@example.com',
    form_ph_phone: 'e.g. 0555 00 00 00',
    form_ph_subject: 'e.g. Suggest a song',
    form_ph_subject_ar: 'الموضوع بالعربية',
    form_optional: 'optional',
    form_privacy: 'Your details are never published.',
    form_required: 'Required field',
    dedicace_sent: 'Dedication sent ✓',
    chansons_lead: 'The chaabi repertoire: listen to the most requested tracks.',
    artistes_lead: 'The voices of Algerian chaabi — portraits, repertoires and shows.',
    emissions_lead: 'Our weekly shows: history, encounters and music.',
    interviews_lead: 'Words from chaabi artists, authors and figures.',
    bouqalla_lead: 'One bouqalla a day — Arabic, phonetics, French and English.',
    top_lead: 'The ranking of the tracks our listeners play the most.',
    top_note_stats: 'Ranking based on listens over the past 30 days.',
    top_note_views: 'No recent stats yet — ranking based on lifetime views.',
    sec_other_episodes: 'More shows',
    not_found_toast: 'Page not found — back to home.',
    not_found_title: 'Page not found',
    not_found_lead: 'The page you are looking for does not exist or has moved. Check the address or go back to home.',
    not_found_home: 'Back to home',
    not_found_links: 'Useful pages',
    dedicaces_lead: 'Send a word, a thought, a song to those you love.',
    commentaires_lead: 'What listeners say about Radio Chaabi.',
    contacts_lead: 'A question, a suggestion? Write to us.',
    onair_lead: 'Live stream, now-playing selection and connected listeners.',
    onair_stream_note: 'Title announced by the live stream — “Radio Chaabi · Bienvenue” is the welcome jingle.',
    chant: 'Verse',
    chapters: 'Chapters',
    refrain_label: 'Refrain',
    manuscript: 'Manuscript',
    manuscript_note: 'Arabic text not entered: the original manuscript is shown.',
    readmode_both: 'Bilingual',
    readmode_ar: 'العربية',
    readmode_fr: 'Français',
    readmode_en: 'English',
    fs_minus: 'Decrease text size',
    fs_plus: 'Increase text size',
    poem_text: 'The poem',
    poem_by_author: 'Author',
    poem_by_interpreter: 'Performer',
    guest_search: 'Search for this guest',
    emission_no: 'Show no.',
    comments: 'comment(s)',
    read: 'Read',
    sec_daily: 'Today’s pick',
    song_of_week: 'Pick of the week',
    glossary_home: 'Chaabi glossary',
    glossary_all: 'Full glossary',
    comment_none: 'No comment published yet.',
    empty_comments: 'No reviews yet — be the first.',
    dedicace_none: 'No dedication yet — be the first!',
    qac_lead: 'The qacidate repertoire can also be browsed by performer, author, theme and word — the text matters as much as the audio.',
    qac_interpretes: 'Performers',
    qac_auteurs: 'Authors',
    qac_themes: 'Themes',
    qac_glossaire: 'Glossary',
    qac_list: 'All qacidates',
    random_qacidate: 'Random qacidate',
    interpreter_count: 'performer(s)',
    author_count: 'author(s)',
    theme_count: 'theme(s)',
    qacidates_count: 'qacidate(s)',
    no_interpreter: 'No identified performer',
    no_author: 'No identified author',
    no_theme: 'No theme',
    biography: 'Biography',
    notice_missing: 'Biographical note not available yet. The qacidates below are nonetheless attributed to this person.',
    his_qacidates: 'Their qacidates',
    their_qacidates: 'Related qacidates',
    interpreter_facet: 'Performer',
    author_facet: 'Author',
    theme_facet: 'Theme',
    glossary_count: 'term(s)',
    glossary_search_ph: 'Search a term…',
    glossary_index: 'Alphabetical index',
    glossary_none: 'No matching term.',
    guest_sheet: 'Guest page',
    guest_emissions: 'Shows they appear in',
    guest_timeline: 'Appearances',
    guest_songs: 'Songs',
    guest_notice: 'Biographical note unavailable for this guest.',
    guest: 'Guest',
    artist_sheet: 'Artist page',
    open_artist_sheet: 'View artist page',
    clear_favorites: 'Clear favorites',
    favorites_cleared: 'Favorites cleared',
    visitor_stats: 'Visits',
    visitor_today: 'today',
    visitor_total: 'visits',
    visitor_unique: 'visitors',
    your_rating: 'Your rating',
    not_rated: 'Not rated yet.',
    votes: 'vote(s)',
    rated_thanks: 'Thanks for your rating ✓',
    already_rated: 'You have already rated this show.',
    by: 'By',
    dedicace: 'Dedication',
    dedicace_lead_label: 'Dedications',
    dedicace_lead: 'Each dedication carries the name of the person sending it.',
    dedicace_ticker_title: 'Dedications',
    dedicace_de: 'From',
    dedicace_pour: 'To',
    dedicace_message: 'Message',
    century: 'Century',
    region: 'Region',
    cited_verse: 'Cited verse',
    notice_source: 'Notice source:',
    notice_missing_artist: 'Biographical note not available yet.',
    repertoire_lead: 'Traditional repertoire: these qacidates belong to oral tradition, with no identified author.',
    count_view: 'Record a view',
    view_counted: 'View recorded ✓',
    view_already: 'View already counted for this session',
    like_thanks: 'Thanks! Your like has been recorded.',
    results: 'result(s)',
    search_hint: 'Enter a title, an artist or a poem: search runs as you type. For a show by its exact number, type #9 (the # avoids confusing 9 with 19).',
    search_number_tip: 'To target a show by its exact number, prefix with # — for example #9.',
    guest_none: 'This guest is not referenced in any of our sources.',
    search_catalog: 'Search the catalog',
    artiste_none: 'Artist page not found.',
  },
};

export function t(key) {
  const dict = DICT[getLang()] || DICT.fr;
  return dict[key] != null ? dict[key] : DICT.fr[key] != null ? DICT.fr[key] : key;
}

/**
 * t avec PLURIELS (inspiré du rapport, réécrit au format maison).
 * L'arabe possède SIX formes (zéro, un, deux, peu, beaucoup, autres) —
 * Intl.PluralRules les gère nativement : zéro « لا يوجد », un « مستمع واحد »,
 * deux « مستمعان », 3-10 « مستمعين », 11+ « مستمعاً ». Le FR tiendra avec
 * 0/one/other, l'EN avec one/other.
 * Clé convention : la k' = `key_one` / `key_many` (format historique du
 * DICT) ou `key_[règle]` pour toute forme fine (key_zero, key_two,
 * key_few…). Repli documentaire : t() simple si aucune variante.
 */
export function tN(key, n) {
  const value = Number(n) || 0;
  /* Cas n = 0 TRAITÉ EN PREMIER : Intl.PluralRules('fr'|'en').select(0)
     renvoie 'one' (particularité linguistique), on ne veut pourtant pas
     « auditeur » nu à la place de « 0 auditeurs ». Les clés _zero AR sont
     servies ici aussi (rule zero existe bien en arabe). */
  if (value === 0) {
    const zero = t(key + '_zero');
    if (zero !== key + '_zero') return zero.replace('%n', '0');
    /* Nombre préfixé plutôt que sobriquet nu : « 0 auditeurs ». */
    const one = t(key + '_one');
    if (one !== key + '_one') return '0 ' + (t(key + '_many') !== key + '_many' ? t(key + '_many') : one);
    return t(key).replace('%n', '0');
  }
  const rule = IntlPlural(value);
  /* 1) clé fine key_[règle] (one/two/few/many/other) — le plus précis.
     NB InvalidOperationException : t() renvoie la CLÉ si absente, on teste
     exactement ça pour savoir si la variante existe. */
  const fine = t(key + '_' + rule);
  const hasFine = fine !== key + '_' + rule;
  if (hasFine) return fine.replace('%n', String(value));
  /* 2) format historique key_one/key_many (nombre cité à part).
     Singletones plaisants : « 1 auditeur » sans chiffre quand n=1 (lisible
     partout) — et le n=0 FR/EN affiche « 0 auditeurs » (nombre visible)
     plutôt qu'un sobriquet nu. */
  const one = t(key + '_one');
  const has = one !== key + '_one';
  if (has) {
    const many = t(key + '_many');
    if (value === 1) return one;
    if (many !== key + '_many') return String(value) + ' ' + many;
    return String(value) + ' ' + one; /* 0 : nombre préfixé, jamais nu */
  }
  /* 3) repli : t(key) tout court (aucune variante déclarée) */
  return t(key).replace('%n', String(value));
}

function IntlPlural(n) {
  try {
    /* 'ar' a 6 règles, 'fr'/'en' 2 : on laisse Intl décider. */
    return new Intl.PluralRules(getLang() === 'ar' ? 'ar-DZ' : getLang()).select(n);
  } catch {
    return n === 1 ? 'one' : 'other';
  }
}

/**
 * Libellé d'un média, identique PARTOUT (lecteur et barre « en ce moment »).
 * Format demandé : "Artiste — Titre", "Émission n°N - invité X",
 * "Interview de X". Type d'emoji INCLUS (dans le lecteur comme dans la
 * live-bar) : 🎵 chanson · 📻 émission · 🎤 interview · 📜 qacidate.
 */
export function mediaLabel(item) {
  if (!item) return '';
  const type = item.media_type || item.type || '';
  const title = item.title || item.titre || '';
  const artist = item.artist || item.artiste_nom || '';
  if (type === 'emission') {
    const num = item.numero != null && item.numero !== '' ? item.numero : item.numero_emission;
    const inv = item.invite || item.invites_noms || '';
    /* Un invité à moitié traduit (ar/en manquant) : on repart du FR. */
    const invFr = item.invites_noms || inv;
    const invAr = item.invites_noms_ar || item.invite_ar || '';
    const invEn = item.invites_noms_en || item.invite_en || '';
    const lang = getLang();
    const invCur = lang === 'ar' ? (invAr || invFr) : lang === 'en' ? (invEn || invFr) : invFr;
    const base = '📻 ' + t('emission_short') + (num != null && num !== '' ? ' n°' + num : '');
    return invCur ? base + ' - ' + t('guest_of') + ' ' + invCur : base;
  }
  /* Le nom bilingue de l'interrogé vit dans la piste : `artiste_nom` (FR)
     + `artiste_nom_ar` (AR) côté cards.js, `artist_ar` côté live-bar serveur.
     On recompose dans la langue COURANTE sans recharger l'API (« RADIA
     ADDA » restait affiché en mode arabe). Sans ces champs (anciens objets),
     repli sur title/artiste déjà traduits. « Interviews » exclu : c'est le
     LIBELLÉ, pas un nom. */
  if (type === 'interview') {
    const rawFr = item.artiste_nom || item.artiste_nom_fr || '';
    const rawAr = item.artiste_nom_ar || item.artist_ar || '';
    const rawEn = item.artiste_nom_en || item.artist_en || '';
    const lang = getLang();
    const nom = lang === 'ar' && rawAr ? rawAr
      : lang === 'en' && rawEn ? rawEn
      : rawFr || [artist, title].find((x) => x && x !== 'Interviews') || '';
    return '🎤 ' + t('interview_of') + ' ' + (nom || '—');
  }
  if (type === 'qacidate' || type === 'qacida') return '📜 ' + [artist, title].filter(Boolean).join(' — ');
  if (type === 'live') return '📻 ' + (title || artist);
  /* Chansons (ET tout autre type) : le serveur renvoie TITRE_AR et ARTIST_AR
     (get_live_bar, get_chansons…) mais le cas était sans sélection bilingue :
     en AR le lecteur, la live-bar et « متابعة الاستماع » restaient en
     FR (« Elhadj el anka — Youm El Djemaa »). Même mécanisme que le bloc
     interview : on recompose dans la langue COURANTE ; repli FR si _ar absent. */
  const rawFrTitle = item.titre || item.title || '';
  const rawArTitle = item.titre_ar || item.title_ar || '';
  const rawEnTitle = item.titre_en || item.title_en || '';
  const rawFrArtist = item.artist || item.artiste_nom || item.artiste || '';
  const rawArArtist = item.artiste_nom_ar || item.artist_ar || '';
  const rawEnArtist = item.artiste_nom_en || item.artist_en || '';
  if (getLang() === 'ar') {
    const tT = rawArTitle || rawFrTitle;
    const tA = rawArArtist || rawFrArtist;
    return '🎵 ' + [tA, tT].filter(Boolean).join(' — ');
  }
  if (getLang() === 'en') {
    /* EN : recomposition depuis titre_en / artiste_nom_en (API corrigée
       25/10/2026 — ces colonnes n'étaient pas renvoyées), repli FR. */
    const tT = rawEnTitle || rawFrTitle;
    const tA = rawEnArtist || rawFrArtist;
    return '🎵 ' + [tA, tT].filter(Boolean).join(' — ');
  }
  return '🎵 ' + [rawFrArtist, rawFrTitle].filter(Boolean).join(' — ');
}

/** Remplit tous les [data-i18n], [data-i18n-ph] et [data-i18n-title] d'un sous-arbre. */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const isTextOnly = el.children.length === 0;
    if (isTextOnly) el.textContent = t(key);
    else {
      /* Cas des boutons avec icône : on ne remplace que le nœud texte. */
      const holder = el.querySelector('[data-i18n-text]');
      if (holder) holder.textContent = t(key);
      else el.setAttribute('aria-label', t(key));
    }
  });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  });
  /* Libellé ARIA seul (régions, nav, lecteur) : le texte visible ou le
     contenu reste tel quel, seul aria-label suit la langue active. */
  root.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const label = t(el.getAttribute('data-i18n-title'));
    /* Le libellé est reposé À CHAQUE passage : sans ça, un aria-label écrit
       en dur en français restait figé après un changement de langue. Tous
       les [data-i18n-title] du site portent le même sens que leur
       aria-label, la réécriture est donc toujours correcte. */
    el.setAttribute('aria-label', label);
    /* Info-bulle explicite : les icônes COMPACTES reçoivent une bulle stylée
       (data-tip) — rapide et lisible au survol comme au focus clavier. Les
       autres zones (média de carte rogné par `overflow`, pastilles d'invités)
       gardent le `title` natif, rendu hors du conteneur donc jamais rogné. */
    if (el.matches('.btn--icon, .btn--round, .btn--mini, .stat-btn, .menu-toggle')) {
      el.setAttribute('data-tip', label);
      el.removeAttribute('title');
    } else {
      el.setAttribute('title', label);
    }
  });
  /* Libellé précis : verbe traduit + nom du média (« Écouter : Hassen Elkaoune »).
     data-i18n-title seul écrasait l'aria-label avec le verbe nu. */
  root.querySelectorAll('[data-i18n-label]').forEach((el) => {
    const label = t(el.getAttribute('data-i18n-label'));
    const name = el.getAttribute('data-label-name') || '';
    const full = name ? label + ' : ' + name : label;
    el.setAttribute('aria-label', full);
    if (el.matches('.btn--icon, .btn--round, .btn--mini, .stat-btn, .menu-toggle')) {
      el.setAttribute('data-tip', full);
      el.removeAttribute('title');
    } else {
      el.setAttribute('title', label);
    }
  });
  /* Le <title> est géré par le routeur (une page = un titre), pas ici. */
}

export function currentLang() {
  return getLang();
}

/** Applique une langue : <html lang/dir>, dictionnaire, événement. */
/* Les trois langues et leur nom natif : le bouton d'en-tête annonce la
   langue SUIVANTE (fr → ar → en → fr), jamais un code technique. */
export const LANGS = ['fr', 'ar', 'en'];
const LANG_NATIVE = { fr: 'Français', ar: 'العربية', en: 'English' };

export function nextLang(code) {
  const i = LANGS.indexOf(code);
  return LANGS[(i < 0 ? 0 : i + 1) % LANGS.length];
}

/** Langue par défaut : le français (source du site), tant que le visiteur
 *  n'a pas choisi une autre langue dans le menu. */
export function detectLang() {
  return 'fr';
}

/** Charge Noto Naskh (police arabe) seulement quand la langue active est
 *  l'arabe. En français ou en anglais, les quelques mots arabes (ligne du
 *  héros, bouton « العربية ») utilisent la police de secours du système.
 *  Le lien est ajouté par JS : il ne bloque jamais le premier rendu. */
function ensureArabicFont(lang) {
  if (typeof document === 'undefined' || lang !== 'ar') return;
  if (document.getElementById('rc-ar-css')) return;
  const link = document.createElement('link');
  link.id = 'rc-ar-css';
  link.rel = 'stylesheet';
  link.href = new URL('assets/css/fonts-ar.css?v=20261222a', document.baseURI).href;
  document.head.appendChild(link);
}

/** Charge Amiri (titres arabes) uniquement quand la langue active est l'arabe. */
function ensureAmiriFont(lang) {
  if (lang !== 'ar' || typeof document === 'undefined') return;
  if (document.getElementById('rc-amiri-css')) return;
  const link = document.createElement('link');
  link.id = 'rc-amiri-css';
  link.rel = 'stylesheet';
  link.href = new URL('assets/css/fonts-amiri.css?v=20261227a', document.baseURI).href;
  document.head.appendChild(link);
}

/** Nom natif de la langue proposée par le bouton (la suivante dans le cycle). */
export function langButtonLabel() {
  return LANG_NATIVE[nextLang(getLang())];
}

/** Met à jour l'état du menu de langue (marque la langue active). */
function paintLangMenu() {
  document.querySelectorAll('.lang-menu__item[data-lang]').forEach((b) => {
    if (b.dataset.lang === getLang()) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
  /* Compatibilité : ancien bouton cyclique, s'il subsiste quelque part. */
  const btn = document.querySelector('[data-action="toggle-lang"] [data-i18n-text]');
  if (btn) btn.textContent = langButtonLabel();
}

export function setLanguage(code) {
  setLangCode(code);
  const lang = getLang();
  ensureArabicFont(lang);
  ensureAmiriFont(lang);
  const root = document.documentElement;
  root.setAttribute('lang', lang);
  root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  store.set(CONFIG.storage.lang, lang);
  applyI18n(document);
  paintLangMenu();
  window.dispatchEvent(new CustomEvent('rc:lang', { detail: { lang } }));
}

export function initLanguage() {
  const saved = store.get(CONFIG.storage.lang, null);
  setLangCode(saved || detectLang());
  const lang = getLang();
  ensureArabicFont(lang);
  ensureAmiriFont(lang);
  const root = document.documentElement;
  root.setAttribute('lang', lang);
  root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
  applyI18n(document);
  paintLangMenu();
}

export function toggleLanguage() {
  setLanguage(nextLang(getLang()));
}

