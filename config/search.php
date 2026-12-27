<?php
/**
 * Recherche tolérante — Radio Chaabi
 *
 * Deux aides partagées par tous les points de recherche du site :
 *   - chaabi_search_clean()    : minuscules, sans accents latins, sans
 *                                diacritiques arabes (أ/إ/آ → ا, ى → ي…).
 *   - chaabi_search_skeleton() : squelette phonétique (consonnes) d'un nom
 *                                écrit en arabe OU en lettres latines.
 *                                « anka », « el anka », « العنقة » donnent le
 *                                même squelette ; « guerouabi », « gueroubi »
 *                                et « قروابي » se rejoignent aussi.
 *   - chaabi_search_match()    : vrai si le terme ressemble à l'un des champs
 *                                (squelette contenu, ou petite faute de frappe
 *                                acceptée selon la longueur).
 *
 * Exemples : « elanka », « el anka », « anka » → El Hadj Mohamed El Anka ;
 *            « gueroubi » → El Hachemi Guerouabi ;
 *            « العنقة » → El Hadj Mohamed El Anka (nom_ar العنقى) ;
 *            « قروابي » → El Hachemi Guerouabi.
 */
declare(strict_types=1);

if (!function_exists('chaabi_search_clean')) {

    /** Minuscules, accents et variantes de lettres retirés. */
    function chaabi_search_clean(string $text): string
    {
        $s = trim($text);
        if ($s === '') return '';
        /* Arabe : diacritiques (harakat), tatweel, variantes d'alif, alif maqsura, ta marbuta. */
        $s = (string)preg_replace('/[\x{064B}-\x{065F}\x{0670}\x{0640}]/u', '', $s);
        $s = strtr($s, [
            'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا',
            'ى' => 'ي', 'ة' => 'ه', 'ؤ' => 'و', 'ئ' => 'ي', 'ء' => '',
            'پ' => 'ب', 'چ' => 'ج', 'ڤ' => 'ف', 'گ' => 'ك', 'ژ' => 'ز',
            'ی' => 'ي', 'ک' => 'ك',
        ]);
        /* Latin : minuscules + accents tombés. */
        $s = mb_strtolower($s, 'UTF-8');
        $s = strtr($s, [
            'à' => 'a', 'á' => 'a', 'â' => 'a', 'ä' => 'a', 'ã' => 'a', 'å' => 'a',
            'ç' => 'c', 'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e',
            'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i',
            'ñ' => 'n', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'ö' => 'o', 'õ' => 'o', 'ø' => 'o',
            'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'ý' => 'y', 'ÿ' => 'y',
            'œ' => 'oe', 'æ' => 'ae', 'ß' => 'ss',
            'ğ' => 'g', 'ş' => 's', 'ı' => 'i', 'đ' => 'd', 'č' => 'c', 'š' => 's', 'ž' => 'z',
        ]);
        return $s;
    }

    /** Squelette phonétique (consonnes) d'un nom arabe ou latin. */
    function chaabi_search_skeleton(string $text): string
    {
        $s = chaabi_search_clean($text);
        if ($s === '') return '';
        /* Lettres arabes → lettres latines équivalentes (translittération). */
        $s = strtr($s, [
            'ا' => 'a', 'ب' => 'b', 'ت' => 't', 'ث' => 't', 'ج' => 'j', 'ح' => 'h',
            'خ' => 'kh', 'د' => 'd', 'ذ' => 'd', 'ر' => 'r', 'ز' => 'z', 'س' => 's',
            'ش' => 'sh', 'ص' => 's', 'ض' => 'd', 'ط' => 't', 'ظ' => 'z', 'ع' => 'a',
            'غ' => 'gh', 'ف' => 'f', 'ق' => 'k', 'ك' => 'k', 'ل' => 'l', 'م' => 'm',
            'ن' => 'n', 'ه' => 'h', 'و' => 'w', 'ي' => 'y', 'ه' => 'h',
        ]);
        /* Sons latins → même écriture que la translittération arabe. */
        $s = strtr($s, [
            'ch' => 'sh', 'dj' => 'j', 'ph' => 'f', 'th' => 't', 'ou' => 'w',
            'au' => 'w', 'eau' => 'w', 'qu' => 'k', 'gu' => 'k', 'gn' => 'ny',
            'c' => 'k', 'q' => 'k', 'x' => 'ks', 'g' => 'k', 'ç' => 's',
            'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'à' => 'a', 'â' => 'a',
        ]);
        /* Le i final (Guerouabi, Ezzahi) correspond au ي arabe → y. */
        $s = str_replace('i', 'y', $s);
        /* On garde les consonnes, y et w ; voyelles et reste retirés. */
        $s = (string)preg_replace('/[^a-z]/', '', $s);
        $s = (string)preg_replace('/[aeou]/', '', $s);
        return $s;
    }

    /** Un squelette contient l'autre, ou ne s'en écarte que d'une petite faute. */
    function chaabi_search_skeleton_match(string $qSkel, string $haySkel): bool
    {
        if ($qSkel === '' || $haySkel === '') return false;
        /* Moins de 3 consonnes : trop de faux amis (ex. « nk »), on s'abstient.
           Le texte brut (chaabi_search_match niveau 1) reste actif. */
        $n = strlen($qSkel);
        if ($n < 3) return false;
        if (strpos($haySkel, $qSkel) !== false) return true;
        $h = strlen($haySkel);
        if ($h < 3) return false;
        $max = $n <= 5 ? 1 : ($n <= 9 ? 2 : 3);
        for ($i = 0; $i + $n <= $h; $i++) {
            if (levenshtein($qSkel, substr($haySkel, $i, $n)) <= $max) return true;
        }
        return false;
    }

    /**
     * Le terme correspond-il à l'un des champs ?
     * 1. texte brut (sans accents ni diacritiques) contenu dans le champ ;
     * 2. squelette phonétique contenu (arabe ↔ latin) ;
     * 3. petite faute de frappe acceptée sur le squelette.
     *
     * @param string $query      terme saisi par l'utilisateur
     * @param array  $fields     valeurs texte de la fiche (nom, nom_ar, titre…)
     * @param string|null $qClean  cache interne (inutile de le fournir)
     * @param string|null $qSkel   cache interne
     */
    function chaabi_search_match(string $query, array $fields, ?string $qClean = null, ?string $qSkel = null): bool
    {
        $qClean = $qClean ?? chaabi_search_clean($query);
        if ($qClean === '') return false;
        $qSkel = $qSkel ?? chaabi_search_skeleton($query);
        foreach ($fields as $field) {
            $val = trim((string)$field);
            if ($val === '') continue;
            $c = chaabi_search_clean($val);
            if ($c !== '' && mb_strpos($c, $qClean, 0, 'UTF-8') !== false) return true;
            if ($qSkel !== '') {
                $s = chaabi_search_skeleton($val);
                if ($s !== '' && chaabi_search_skeleton_match($qSkel, $s)) return true;
            }
        }
        return false;
    }

    /**
     * Filtre des lignes déjà en mémoire et renvoie la page au format de
     * getPaginatedData() (data + pagination). Les petites tables du site
     * (≤ 450 lignes) le permettent sans requête supplémentaire.
     *
     * @param array  $rows   lignes complètes (ordre déjà voulu)
     * @param string $query  terme saisi
     * @param array  $fields noms des colonnes à comparer
     */
    function chaabi_search_paginate(array $rows, string $query, array $fields, int $offset, int $limit): array
    {
        $qClean = chaabi_search_clean($query);
        $qSkel = chaabi_search_skeleton($query);
        $kept = [];
        foreach ($rows as $row) {
            $values = [];
            foreach ($fields as $f) {
                if (isset($row[$f])) $values[] = $row[$f];
            }
            if (chaabi_search_match($query, $values, $qClean, $qSkel)) $kept[] = $row;
        }
        $total = count($kept);
        $limit = max(1, $limit);
        return [
            'data' => array_slice($kept, max(0, $offset), $limit),
            'pagination' => [
                'current_page' => (int)floor(max(0, $offset) / $limit) + 1,
                'total_pages'  => (int)max(1, (int)ceil($total / $limit)),
                'total_items'  => $total,
            ],
        ];
    }

    /**
     * Fusionne les résultats SQL (déjà dans le bon ordre) et les résultats
     * trouvés par squelette/faute de frappe, puis pagine. Les résultats SQL
     * (correspondance directe) restent en tête.
     */
    function chaabi_search_merge_paginate(array $sqlRows, array $candidates, string $query, array $fields, string $idKey, int $offset, int $limit): array
    {
        $merged = chaabi_search_append($sqlRows, $candidates, $query, $fields, $idKey, PHP_INT_MAX);
        $total = count($merged);
        $limit = max(1, $limit);
        return [
            'data' => array_slice($merged, max(0, $offset), $limit),
            'pagination' => [
                'current_page' => (int)floor(max(0, $offset) / $limit) + 1,
                'total_pages'  => (int)max(1, (int)ceil($total / $limit)),
                'total_items'  => $total,
            ],
        ];
    }

    /**
     * Pour la recherche globale : complète une liste de résultats SQL avec
     * les lignes trouvées par squelette/faute de frappe (sans doublon).
     *
     * @param array  $existing   résultats déjà trouvés par SQL
     * @param array  $candidates toutes les lignes de la table
     * @param string $idKey      colonne identifiant
     * @param array  $fields     colonnes à comparer
     */
    function chaabi_search_append(array $existing, array $candidates, string $query, array $fields, string $idKey, int $max): array
    {
        if (count($existing) >= $max) return array_slice($existing, 0, $max);
        $qClean = chaabi_search_clean($query);
        $qSkel = chaabi_search_skeleton($query);
        $seen = [];
        foreach ($existing as $row) {
            if (isset($row[$idKey])) $seen[(string)$row[$idKey]] = true;
        }
        foreach ($candidates as $row) {
            if (count($existing) >= $max) break;
            if (isset($row[$idKey]) && isset($seen[(string)$row[$idKey]])) continue;
            $values = [];
            foreach ($fields as $f) {
                if (isset($row[$f])) $values[] = $row[$f];
            }
            if (chaabi_search_match($query, $values, $qClean, $qSkel)) {
                $existing[] = $row;
                if (isset($row[$idKey])) $seen[(string)$row[$idKey]] = true;
            }
        }
        return $existing;
    }
}
