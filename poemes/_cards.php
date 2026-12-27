<?php

/** Helpers d’affichage cartes / héros (design SPA) */
declare(strict_types=1);

function qac_card(array $r): void
{
    if (!function_exists('qac_pick') && is_file(__DIR__ . '/_lang.php')) {
        require_once __DIR__ . '/_lang.php';
    }
    $slug = (string) ($r['slug'] ?? '');
    $id = (int) ($r['id'] ?? 0);
    $titre = function_exists('qac_pick') ? qac_pick($r, 'titre') : (string) ($r['titre'] ?? $slug);
    if ($titre === '') {
        $titre = (string) ($r['titre'] ?? $slug);
    }
    $titreAr = (string) ($r['titre_ar'] ?? '');
    $auteur = function_exists('qac_pick') ? qac_pick($r, 'auteur') : (string) ($r['auteur'] ?? '');
    $interp = function_exists('qac_pick') ? qac_pick($r, 'interprete') : (string) ($r['interprete'] ?? '');
    $theme = (string) ($r['theme'] ?? '');
    $lang = function_exists('qac_lang') ? qac_lang() : 'fr';
    $img = media_thumb(qacidate_image($r), 320);
    $nb = (int) ($r['nb_sections'] ?? 0);
    $audio = trim((string) ($r['audio'] ?? ''));
    $views = (int) ($r['views'] ?? 0);
    $likes = (int) ($r['likes'] ?? 0);
    $href = page_url('q/' . rawurlencode($slug));
    if (function_exists('qac_lang') && qac_lang() !== 'fr') {
        $href .= '?lang=' . rawurlencode(qac_lang());
    }
    ?>
    <article class="card card--compact" data-type="qacidate" data-id="<?= $id ?>">
      <a class="card__link" href="<?= h($href) ?>">
        <div class="card__thumb">
          <?php if ($img): ?>
            <img src="<?= h($img) ?>" alt="" loading="lazy" decoding="async" width="68" height="68">
          <?php else: ?>
            <span class="card__thumb-fallback" aria-hidden="true">📜</span>
          <?php endif; ?>
          <?php if ($audio !== ''): ?>
            <span class="card__audio" title="Audio" aria-hidden="true">▶</span>
          <?php endif; ?>
        </div>
        <div class="card__body">
          <h2 class="card__title"><?= h($titre) ?></h2>
          <?php if ($lang !== 'ar' && $titreAr !== ''): ?>
            <p class="card__ar" dir="rtl" lang="ar"><?= h($titreAr) ?></p>
          <?php endif; ?>
          <p class="card__sub">
            <?php
              $bits = [];
              if ($auteur !== '') { $bits[] = $auteur; }
              if ($interp !== '') { $bits[] = $interp; }
              if ($nb > 0) { $bits[] = $nb . ' ch.'; }
              echo h(implode(' · ', $bits));
            ?>
          </p>
          <?php if ($theme !== ''): ?>
            <span class="card__theme"><?= h($theme) ?></span>
          <?php endif; ?>
        </div>
      </a>
      <div class="card__foot">
        <span class="card__stats">
          <button type="button" class="stat-btn" data-action="count-view" data-type="qacidate" data-id="<?= $id ?>"
                  title="Vue" aria-label="Enregistrer une vue">
            <span class="stat-btn__ic" aria-hidden="true">👁</span>
            <span class="stat-btn__n" data-role="views"><?= $views ?></span>
          </button>
          <button type="button" class="stat-btn stat-btn--like" data-action="like-item" data-type="qacidate" data-id="<?= $id ?>"
                  title="J’aime" aria-label="J’aime" aria-pressed="false">
            <span class="stat-btn__ic" aria-hidden="true">♥</span>
            <span class="stat-btn__n" data-role="likes"><?= $likes ?></span>
          </button>
        </span>
        <span class="card__actions">
          <button type="button" class="btn btn--mini" data-action="favorite" data-type="qacidate" data-id="<?= $id ?>"
                  data-title="<?= h($titre) ?>" title="Favori" aria-label="Favori" aria-pressed="false">☆</button>
          <button type="button" class="btn btn--mini" data-action="share" data-type="qacidate" data-id="<?= $id ?>"
                  data-title="<?= h($titre) ?>" data-url="<?= h($href) ?>" title="Partager" aria-label="Partager">↗</button>
        </span>
      </div>
    </article>
    <?php
}


function qac_hero_image_url(?string $path = null): string
{
    $path = $path !== null ? trim((string) $path) : '';
    if ($path === '') $path = 'assets/divers.png';
    if (preg_match('#^https?://#i', $path)) {
        return $path;
    }
    return media_public($path) ?? '';
}

/**
 * @param array<int,array{value?:string,label?:string}> $stats
 * @param string|null $image URL ou chemin hero (défaut /assets/divers.png)
 */
function qac_hero(string $kicker, string $title, string $lead = '', array $stats = [], ?string $image = 'assets/divers.png'): void
{
    $img = $image !== null && $image !== '' ? qac_hero_image_url($image) : '';
    $hasImg = $img !== '';
    ?>
    <header class="hero-panel<?= $hasImg ? ' hero-panel--photo' : '' ?>">
      <?php if ($hasImg): ?>
        <div class="hero-panel__media" aria-hidden="true">
          <img src="<?= h($img) ?>" alt="" width="1200" height="400" loading="eager" decoding="async">
        </div>
        <div class="hero-panel__scrim" aria-hidden="true"></div>
      <?php endif; ?>
      <div class="hero-panel__content">
        <?php if ($kicker !== ''): ?><p class="hero-kicker"><?= h($kicker) ?></p><?php endif; ?>
        <h1 class="poem__title-fr"><?= h($title) ?></h1>
        <?php if ($lead !== ''): ?><p class="hero-lead"><?= $lead ?></p><?php endif; ?>
        <?php if ($stats): ?>
        <div class="hero-stats">
          <?php foreach ($stats as $s): ?>
            <span class="hero-stat"><b><?= h((string) ($s['value'] ?? '')) ?></b> <?= h((string) ($s['label'] ?? '')) ?></span>
          <?php endforeach; ?>
        </div>
        <?php endif; ?>
      </div>
    </header>
    <?php
}


function qac_tile(string $href, string $title, string $sub = '', string $emoji = '•', $badge = null, ?string $img = null): void
{
    ?>
    <a class="tile" href="<?= h($href) ?>">
      <?php if ($img): ?>
        <img class="tile__img" src="<?= h($img) ?>" alt="" loading="lazy" width="44" height="44">
      <?php else: ?>
        <span class="tile__em" aria-hidden="true"><?= h($emoji) ?></span>
      <?php endif; ?>
      <span class="tile__body">
        <b><?= h($title) ?></b>
        <?php if ($sub !== ''): ?><small><?= h($sub) ?></small><?php endif; ?>
      </span>
      <?php if ($badge !== null): ?><span class="tile__badge"><?= h((string)$badge) ?></span><?php endif; ?>
    </a>
    <?php
}


/** Barre de pagination (conserve les filtres GET). */
function qac_pagination(int $page, int $pages, int $total, array $query = [], ?string $base = null): void
{
    if ($pages <= 1) {
        return;
    }
    $base = $base !== null && $base !== '' ? $base : page_url();
    $mk = static function (int $p) use ($base, $query): string {
        $q = $query;
        $q['page'] = $p;
        // nettoyer vides
        $q = array_filter($q, static fn($v) => $v !== null && $v !== '' && $v !== false);
        $sep = str_contains($base, '?') ? '&' : '?';
        return $base . $sep . http_build_query($q);
    };
    $from = ($page - 1) * max(1, (int)($query['_per'] ?? 12)) + 1;
    $to = min($total, $page * max(1, (int)($query['_per'] ?? 12)));
    unset($query['_per']);
    ?>
    <nav class="pager" aria-label="Pagination">
      <p class="pager__info muted"><?= (int)$from ?>–<?= (int)$to ?> sur <?= (int)$total ?></p>
      <div class="pager__links">
        <?php if ($page > 1): ?>
          <a class="pager__btn" href="<?= h($mk($page - 1)) ?>" rel="prev">← Précédent</a>
        <?php else: ?>
          <span class="pager__btn is-disabled">← Précédent</span>
        <?php endif; ?>

        <?php
        $window = 2;
        $start = max(1, $page - $window);
        $end = min($pages, $page + $window);
        if ($start > 1) {
            echo '<a class="pager__num" href="' . h($mk(1)) . '">1</a>';
            if ($start > 2) echo '<span class="pager__gap">…</span>';
        }
        for ($p = $start; $p <= $end; $p++) {
            if ($p === $page) {
                echo '<span class="pager__num is-current" aria-current="page">' . $p . '</span>';
            } else {
                echo '<a class="pager__num" href="' . h($mk($p)) . '">' . $p . '</a>';
            }
        }
        if ($end < $pages) {
            if ($end < $pages - 1) echo '<span class="pager__gap">…</span>';
            echo '<a class="pager__num" href="' . h($mk($pages)) . '">' . $pages . '</a>';
        }
        ?>

        <?php if ($page < $pages): ?>
          <a class="pager__btn" href="<?= h($mk($page + 1)) ?>" rel="next">Suivant →</a>
        <?php else: ?>
          <span class="pager__btn is-disabled">Suivant →</span>
        <?php endif; ?>
      </div>
    </nav>
    <?php
}


/**
 * Pagination d’un tableau en mémoire (listes auteurs / interprètes / thèmes).
 * @return array{items:array,total:int,page:int,pages:int,per_page:int}
 */
function qac_slice_page(array $items, int $page = 1, int $perPage = 24): array
{
    $perPage = max(1, min(100, $perPage));
    $total = count($items);
    $pages = max(1, (int) ceil($total / $perPage));
    $page = max(1, min($page, $pages));
    $offset = ($page - 1) * $perPage;
    return [
        'items' => array_slice($items, $offset, $perPage),
        'total' => $total,
        'page' => $page,
        'pages' => $pages,
        'per_page' => $perPage,
    ];
}
