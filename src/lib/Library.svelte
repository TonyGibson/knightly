<script lang="ts">
  import { locale, t } from './i18n.svelte';
  import LineCard from './LineCard.svelte';
  import VariationGroups from './VariationGroups.svelte';
  import {
    indexFamilies,
    catalogSections,
    firstMoves,
    matchesFilters,
    simple,
    searchLines
  } from './catalog';
  import { tick, untrack } from 'svelte';
  import { Shuffle, Search, ArrowLeft, ChevronDown, ChevronRight, LibraryBig, X } from '@lucide/svelte';
  import { lessons, key, type Line } from './book';
  import type { Color } from 'chess.js';
  import { buildMix, inFamily, type Mix } from './drills';
  let {
    essentials,
    currentSide,
    currentSource,
    startMixed,
    book,
    choose,
    initial,
    done
  }: {
    book: Line[];
    choose: (l: Line, color: Color, drill: boolean) => void;
    essentials: boolean;
    currentSide?: Color;
    currentSource?: Mix['source'];
    startMixed: (mix: Mix) => void;
    initial: string;
    done: Record<string, number>;
  } = $props();
  let family = $state(untrack(() => initial));
  let query = $state('');
  const tabs = ['All openings', 'Essentials', 'Mates & traps'] as const;
  let collection = $state<(typeof tabs)[number]>(
    untrack(() => (essentials ? 'Essentials' : 'All openings'))
  );
  const goals: Record<string, string> = {
    'Caro-Kann Defense': 'Challenge e4 with …d5 and develop the light-squared bishop.',
    'French Defense': 'Build a solid center and challenge White’s pawn chain.',
    'Accelerated Dragon': 'Put the bishop on g7 and look for …d5.',
    'King’s Indian Defense': 'Castle early and attack White’s center.',
    'English Opening': 'Control d5 from the side with the c-pawn.',
    'Italian Game': 'Develop the bishop to c4 and watch f7.',
    'London System': 'Develop the bishop before playing e3.',
    'Scholar’s Mate': 'White’s queen and bishop target f7. Learn the attack and two ways to stop it.',
    'Barnes Opening': 'Recognize a weakened diagonal to the king.'
  };
  function sideFor(l: Line): Color {
    return l.moves.length === 1 ? 'w' : l.trap ? l.side : ((family ? chosenSide : undefined) ?? l.side);
  }

  const picks = [
    ['Italian Game', 'Giuoco Pianissimo'],
    ['London System', 'Classical setup'],
    ['English Opening', 'Reversed Sicilian'],
    ['Caro-Kann Defense', 'Advance Variation'],
    ['Caro-Kann Defense', 'Exchange Variation'],
    ['Caro-Kann Defense', 'Panov Attack'],
    ['King’s Indian Defense', 'Classical Variation'],
    ['French Defense', 'Advance Variation'],
    ['Accelerated Dragon', 'Modern Variation']
  ].map(([name, title]) => lessons.find((l) => l.family === name && l.title === title)!);
  let recommendations = $derived(collection === 'Essentials' ? picks : lessons.filter((l) => l.trap));
  let limit = $state(50);
  let catalogHead = $state<HTMLElement>();
  function resetResults() {
    limit = 50;
    // The sticky toolbar moves with the viewport. Its preceding banner stays in the document flow.
    const offset = catalogHead?.getBoundingClientRect().bottom;
    if (offset !== undefined && offset < 0) window.scrollBy(0, offset);
  }
  let all = $derived([...lessons, ...book]);
  let sideFilter = $state<Color | ''>('');
  let firstMove = $state('');
  let catalog = $derived(indexFamilies(all));
  let sections = $derived(catalogSections(catalog, sideFilter, firstMove));
  let filtering = $derived(!!(sideFilter || firstMove || query.trim()));
  let catalogScroll = 0;
  let catalogQuery = '';
  let matchingFamilies = $derived.by(() => {
    const term = simple(query).replaceAll(' ', '');
    if (family || curatedTab || term.length < 3) return [];
    return catalog
      .filter(
        ({ name, lines }) =>
          [name, t(name)].some((s) => simple(s).replaceAll(' ', '').includes(term)) &&
          lines.some((l) => matchesFilters(l, sideFilter, firstMove))
      )
      .sort((a, b) => b.lines.length - a.lines.length)
      .slice(0, 3);
  });
  function clearFilters() {
    query = '';
    sideFilter = '';
    firstMove = '';
    resetResults();
  }
  function browse(name: string) {
    catalogScroll = window.scrollY;
    catalogQuery = query;
    query = '';
    chosenSide = sideFilter || undefined;
    source = 'guided';
    collection = 'All openings';
    family = name;
    window.scrollTo(0, 0);
    limit = 50;
  }
  let chosenSide = $state<Color | undefined>(untrack(() => currentSide));
  let source = $state<Mix['source']>(untrack(() => currentSource ?? 'guided'));
  let first = $derived(all.find((l) => inFamily(l, family)));
  let scholar = $derived(family === 'Scholar’s Mate');
  let drillSide = $derived(scholar ? 'b' : (chosenSide ?? first?.side ?? 'w'));
  let guidedPool = $derived(buildMix(all, family, drillSide, 'guided'));
  let fullPool = $derived(buildMix(all, family, drillSide, 'library'));
  let pool = $derived(source === 'guided' && guidedPool.lines.length > 1 ? guidedPool : fullPool);
  let curatedTab = $derived(!family && collection !== 'All openings');
  let results = $derived.by(() => {
    const lines = (curatedTab ? recommendations : all).filter((l) =>
      family ? inFamily(l, family) : matchesFilters(l, sideFilter, firstMove)
    );
    return query.trim() ? searchLines(lines, query, t) : lines;
  });
  let lessonSections = $derived(
    (collection === 'Essentials'
      ? [
          { title: 'Build your opening as White', lines: results.filter((l) => l.side === 'w') },
          {
            title: 'Recognize the Caro-Kann variations',
            lines: results.filter((l) => l.family === 'Caro-Kann Defense')
          },
          {
            title: 'More defenses for Black',
            lines: results.filter((l) => l.side === 'b' && l.family !== 'Caro-Kann Defense')
          }
        ]
      : [
          {
            title: 'Spot the attack',
            lines: results.filter((l) => !l.title.startsWith('Defend') && !l.title.startsWith('Avoid'))
          },
          {
            title: 'Defend against the threat',
            lines: results.filter((l) => l.title.startsWith('Defend') || l.title.startsWith('Avoid'))
          }
        ]
    ).filter((group) => group.lines.length)
  );
  let guided = $derived(family ? results.filter((l) => l.notes) : []);
  let otherLines = $derived(family ? results.filter((l) => !l.notes) : results);
  let familyLessons = $derived(lessons.filter((l) => inFamily(l, family)));
  let finished = $derived(familyLessons.filter((l) => done[key(l)]).length);
</script>

{#snippet cards(lines: Line[])}
  <div class="cards">
    {#each lines as l (l)}
      <LineCard line={l} side={sideFor(l)} showFamily={!family} completed={done[key(l)] ?? 0} {choose} />
    {/each}
  </div>
{/snippet}

{#snippet search()}
  <label class="search">
    <Search size={19} /><input
      aria-label={t('Search openings and moves')}
      type="search"
      placeholder={family
        ? t('Search lines, ECO or moves…')
        : curatedTab
          ? t('Search') + ' ' + t(collection).toLowerCase() + '…'
          : t('Search openings, ECO or moves…')}
      bind:value={query}
      oninput={resetResults}
    />
  </label>
{/snippet}
{#if family}
  <section class="family-intro">
    <button
      class="back"
      onclick={() => {
        family = '';
        query = catalogQuery;
        limit = 50;
        tick().then(() => window.scrollTo(0, catalogScroll));
      }}
    >
      <ArrowLeft size={16} />{t('All openings')}
    </button>
    <h1>{t(family)}</h1>
    {#if goals[family]}<p>{t(goals[family])}</p>{/if}
    {#if familyLessons.length}
      <div class="completion">
        <progress value={finished} max={familyLessons.length} aria-label={t('Guided lines completed')}
        ></progress>
        {finished}
        {t('of')}
        {familyLessons.length}
        {t('guided')}
        {t(familyLessons.length === 1 ? 'line' : 'lines')}
        {t('completed')}
      </div>
    {/if}
  </section>
  {#if !scholar && (fullPool.lines.length > 1 || buildMix(all, family, drillSide === 'w' ? 'b' : 'w', 'library').lines.length > 1)}
    <div class="mix" role="group" aria-label={t('Randomized drills')}>
      <div class="mix-title">
        <Shuffle size={22} />
        <div>
          <strong>{t('Mixed drill')}</strong>
          <p>{t('Recognize the variation as your opponent plays.')}</p>
        </div>
      </div>
      {#if guidedPool.lines.length > 1}
        <select aria-label={t('Variation set')} bind:value={source}>
          <option value="guided">{t('Guided (')}{guidedPool.lines.length})</option>
          <option value="library">{t('All lines (')}{fullPool.lines.length})</option>
        </select>
      {/if}
      <select
        aria-label={t('Drill side')}
        value={drillSide}
        onchange={(e) => (chosenSide = e.currentTarget.value as Color)}
      >
        <option value="w">{t('As White')}</option><option value="b">{t('As Black')}</option>
      </select>
      <button class="primary" disabled={!pool.lines.length} onclick={() => startMixed(pool)}>
        <Shuffle size={17} />{t(
          pool.lines.length > 1 ? 'Mix ' + pool.lines.length + ' lines' : 'Drill this line'
        )}
      </button>
    </div>
  {/if}
  <div class="line-tools">
    <div>
      <h2>{t(guided.length ? 'Guided lessons' : 'Opening lines')}</h2>
      {#if guided.length}<p>
          {t('Select a move to preview the position. Learn with coaching or drill from memory.')}
        </p>{/if}
    </div>
    {@render search()}
  </div>
  {#if guided.length}{@render cards(guided)}{/if}
  {#if scholar && !query.trim()}
    <div class="mix" role="group" aria-label={t('Practice both defenses')}>
      <div class="mix-title">
        <Shuffle size={22} />
        <div>
          <strong>{t('Practice both defenses')}</strong>
          <p>{t('Play as Black. White will try Qh5 or Qf3 at random.')}</p>
        </div>
      </div>
      <button class="primary" onclick={() => startMixed(guidedPool)}>
        <Shuffle size={17} />{t('Mix')}
        {guidedPool.lines.length}
        {t('defenses')}
      </button>
    </div>
  {/if}
{:else}
  <section class="family-intro catalog-head" bind:this={catalogHead}>
    <div>
      <h1>{t('Openings')}</h1>
      <p>
        {lessons.length}
        {t('guided lessons ·')}
        {book.length.toLocaleString(locale.code)}
        {t('book lines')}
      </p>
    </div>
  </section>
  <div class="collections">
    <div class="segmented" role="group" aria-label={t('Browse openings')}>
      {#each tabs as tab}
        <button
          aria-pressed={collection === tab}
          onclick={() => {
            collection = tab;
            resetResults();
          }}
        >
          {t(tab)}
        </button>
      {/each}
    </div>
    <div class="filters">
      <label class={{ active: !!sideFilter }}>
        <select bind:value={sideFilter} aria-label={t('Recommended side')} onchange={resetResults}>
          <option value="">{t('Both sides')}</option>
          <option value="w">{t('As White')}</option>
          <option value="b">{t('As Black')}</option>
        </select>
        <ChevronDown size={16} />
      </label>
      <label class={{ active: !!firstMove }}>
        <select bind:value={firstMove} aria-label={t('White’s first move')} onchange={resetResults}>
          <option value="">{t('Any first move')}</option>
          {#each firstMoves as [value, label]}
            <option {value}>{t(value === 'other' ? 'Other moves' : '1.' + value + ' · ' + label)}</option>
          {/each}
        </select>
        <ChevronDown size={16} />
      </label>
    </div>
    {@render search()}
  </div>
{/if}

{#if !family}
  {#if filtering}
    <div class="collection-heading">
      <h2 aria-live="polite">
        {#if !query.trim() && !curatedTab}
          {const count = $derived(sections.reduce((n, s) => n + s.entries.length, 0))}
          {count}
          {t(count === 1 ? 'opening' : 'openings')}
        {:else}
          {results.length.toLocaleString(locale.code)} {t(results.length === 1 ? 'line' : 'lines')}
        {/if}
      </h2>
      <button class="link" onclick={clearFilters}><X size={15} />{t('Clear filters')}</button>
    </div>
  {/if}
  {#if matchingFamilies.length}
    <div class="shortcuts">
      {#each matchingFamilies as entry}
        <button class="secondary" onclick={() => browse(entry.name)}>
          <LibraryBig size={17} /><span>{t('Browse')} {t(entry.name)}</span><ChevronRight size={16} />
        </button>
      {/each}
    </div>
  {/if}
  {#if !query.trim() && !curatedTab}
    {#each sections as group, i (group.title)}
      <section class="shelf">
        <div class="collection-heading">
          <h2>{t(group.title)}</h2>
          {#if i === 0 && !filtering}
            <p>{t('Select an opening to see its variations. Select a move to preview it.')}</p>
          {/if}
        </div>
        <div class="cards">
          {#each group.entries as entry (entry.name)}
            <LineCard
              line={entry.line}
              side={entry.line.side}
              familyInfo={{
                count: entry.count,
                guided: entry.courses.length,
                goal:
                  entry.line.trap && entry.line.side === 'b' && entry.name !== 'Barnes Opening'
                    ? undefined
                    : goals[entry.name],
                browse: () => browse(entry.name)
              }}
              completed={entry.courses.length
                ? entry.courses.filter((l) => done[key(l)]).length
                : (done[key(entry.line)] ?? 0)}
              {choose}
            />
          {/each}
        </div>
      </section>
    {:else}
      <p>{t('No matching openings. Clear the filters to see all openings.')}</p>
    {/each}
  {:else if curatedTab && results.length}
    {#each lessonSections as group (group.title)}
      <section class="shelf">
        <div class="collection-heading"><h2>{t(group.title)}</h2></div>
        {@render cards(group.lines)}
      </section>
    {/each}
  {:else if results.length}
    {@render cards(results.slice(0, limit))}
  {:else}
    <p>
      {t('No matching lines.')}
      {#if curatedTab}{t('Try All openings to search the full library.')}{:else}{t(
          'Try a shorter name or move sequence.'
        )}{/if}
    </p>
  {/if}
{:else if otherLines.length}
  {#if guided.length}<h2 class="more">
      {t('Book lines ·')}
      {otherLines.length.toLocaleString(locale.code)}
    </h2>{/if}
  {#if otherLines.length > 12 && !query.trim()}
    <VariationGroups lines={otherLines} {cards} {done} />
  {:else}
    {@render cards(otherLines.slice(0, limit))}
  {/if}
{:else if !guided.length}
  <p>{t('No matching lines. Try a shorter name or move sequence.')}</p>
{/if}
{#if query.trim() && otherLines.length > limit}
  <button class="secondary my-3 w-full" onclick={() => (limit += 50)}>{t('Show more lines')}</button>
{/if}

<style>
  .family-intro.catalog-head {
    padding-block: 23px;
  }
  .family-intro.catalog-head p {
    max-width: none;
    font-size: 14px;
  }
  .collections,
  .collection-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .collections {
    position: sticky;
    top: 0;
    z-index: 5;
    padding: var(--space) 8px;
    margin-inline: -8px;
    background: var(--page-bg);
    background-attachment: fixed;
  }
  .collections ~ .cards :global(button),
  .collections ~ .shelf :global(button) {
    scroll-margin-top: calc(50px + 2 * var(--space));
  }
  .collections .segmented {
    width: clamp(345px, 34%, 440px);
    background: var(--tint-border);
    margin: 0;
  }
  .collections .search {
    flex: 1;
    min-width: 0;
    padding: 0 15px;
    align-self: stretch;
    background: var(--surface);
    box-shadow: var(--shadow);
  }
  .shortcuts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0 0 var(--space);
  }
  .shortcuts button {
    padding: 8px 14px;
    min-height: 40px;
    font-size: 14px;
    color: var(--primary);
    text-align: left;
  }
  .shortcuts button:hover {
    background: var(--tint);
  }
  .filters {
    display: flex;
    gap: 8px;
    align-self: stretch;
  }
  .filters label {
    position: relative;
    display: flex;
    align-items: center;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    color: var(--body-text);
    min-width: 0;
  }
  .filters select {
    width: 123px;
    padding: 0 30px 0 13px;
    appearance: none;
    height: 100%;
    min-height: 40px;
    font-weight: 650;
    font-size: 14px;
    cursor: pointer;
    text-overflow: ellipsis;
  }
  .filters label:last-child select {
    width: 176px;
  }
  .filters label :global(svg) {
    position: absolute;
    right: 10px;
    pointer-events: none;
  }
  .filters label.active {
    color: var(--primary);
    background: var(--tint);
    border-color: var(--primary);
  }
  .shelf + .shelf {
    margin-top: calc(var(--space) * 1.65);
  }
  .collection-heading {
    margin-bottom: 13px;
  }
  .collection-heading h2,
  .more {
    font-size: 21px;
    margin: 0;
  }
  .collection-heading p {
    font-size: 14px;
    margin: 0;
  }

  .more {
    margin: 22px 0 14px;
  }
  @media (max-width: 370px) {
    .collections .segmented button {
      font-size: 11.5px;
      white-space: nowrap;
    }
  }
  @media (max-width: 960px) {
    .family-intro.catalog-head {
      padding: 17px;
    }
    .filters label {
      flex: 1;
    }
    .filters label:last-child {
      flex: 1.5;
    }
    .filters select,
    .filters label:last-child select {
      width: 100%;
      min-width: 0;
      font-size: 13px;
      padding-left: 10px;
      min-height: 35px;
    }
    .collections {
      flex-direction: column;
      gap: 7px;
      padding-block: 9px;
    }
    .shelf .collection-heading {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }
    .collections ~ .cards :global(button),
    .collections ~ .shelf :global(button) {
      scroll-margin-top: 160px;
    }
    .collections .segmented,
    .collections .search {
      width: 100%;
    }
    .collections .search {
      min-height: 44px;
    }
    .search input {
      font-size: 16px;
    }
    .filters select,
    .filters label:last-child select {
      min-height: 40px;
    }
    .collection-heading {
      gap: 0;
    }
    .collection-heading p {
      font-size: 13px;
    }
  }
  .family-intro {
    background: #e7f2e5 url('/castle.svg') right center / 55% 100% no-repeat;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    padding: 20px clamp(18px, 2.2vw, 34px);
    color: #13382d;
  }
  :global(.dark) .family-intro {
    color: var(--ink);
    background:
      linear-gradient(90deg, #17362b 55%, #132e2440),
      url('/castle.svg') right center / 55% 100% no-repeat,
      #17362b;
  }
  .family-intro .back {
    margin: 0 0 10px;
    font-weight: 700;
  }
  .family-intro p {
    font-size: 15px;
    color: inherit;
    max-width: 64%;
  }
  .completion {
    display: flex;
    align-items: center;
    font-weight: 650;
    gap: 10px;
    font-size: 13px;
    margin-top: 14px;
  }
  progress {
    appearance: none;
    width: 100px;
    height: 6px;
    border-radius: 8px;
    overflow: hidden;
    border: 0;
    background: #7c998455;
  }
  progress::-webkit-progress-bar {
    background: transparent;
  }
  progress::-webkit-progress-value {
    background: var(--primary);
  }
  progress::-moz-progress-bar {
    background: var(--primary);
  }
  .mix {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: var(--space);
    padding: 16px 20px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
  .mix-title {
    display: flex;
    align-items: center;
    gap: 14px;
    flex: auto;
  }
  .mix-title :global(svg) {
    color: var(--primary);
    flex: none;
  }
  .mix-title p {
    margin: 1px 0 0;
  }
  .mix select {
    border: 1px solid var(--border);
    background: var(--soft);
    padding: 10px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 650;
    cursor: pointer;
  }
  .mix button {
    font-size: 14px;
    min-height: 42px;
    padding: 0 19px;
  }
  .line-tools {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin: 22px 1px 14px;
  }
  .line-tools .search {
    max-width: 35%;
    background: var(--surface);
    padding: 10px 13px;
  }
  .line-tools h2 {
    margin: 0;
    font-size: 21px;
  }
  .line-tools p {
    font-size: 14px;
    margin-top: 2px;
  }
  .cards {
    display: grid;
    gap: var(--space);
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @media (max-width: 1150px) {
    .cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 960px) {
    .mix {
      padding: 14px;
    }
    .mix-title {
      width: 100%;
    }
    .mix select,
    .mix button {
      flex: auto;
    }
    .family-intro {
      background-position: right bottom;
      background-image: linear-gradient(90deg, #e7f2e5 33%, transparent), url('/castle.svg');
      background-size:
        100% 100%,
        auto 100%;
    }
    :global(.dark) .family-intro {
      background-image: linear-gradient(90deg, #17362b 40%, #17362b80), url('/castle.svg');
    }
    .line-tools {
      align-items: stretch;
      flex-direction: column;
      margin-top: 15px;
    }
    .line-tools .search {
      max-width: 100%;
    }
  }
  @media (min-width: 665px) and (max-width: 960px) {
    .collections {
      display: grid;
      grid-template-columns: 1.1fr 1fr;
    }
    .collections .search {
      grid-column: 1/-1;
    }
    .collections ~ .cards :global(button),
    .collections ~ .shelf :global(button) {
      scroll-margin-top: 120px;
    }
  }
  @media (max-width: 719px) {
    .cards {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 600px) {
    .family-intro,
    :global(.dark) .family-intro {
      background-size:
        100% 100%,
        100% 100%;
      background-position: right bottom;
      background-image:
        linear-gradient(100deg, #e7f2e5 38%, #e7f2e5da 69%, #e7f2e51a), url('/castle.svg');
    }
    :global(.dark) .family-intro {
      background-image:
        linear-gradient(100deg, #17362b 38%, #17362bea 69%, #17362b45), url('/castle.svg');
    }
    .family-intro p {
      max-width: 77%;
      font-size: 14px;
    }
    .completion {
      flex-direction: column;
      align-items: start;
      font-size: 12px;
      gap: 5px;
    }
  }
  .search {
    display: flex;
    gap: 10px;
    background: var(--soft);
    border: 1px solid var(--border);
    border-radius: 12px;
    align-items: center;
    padding: 12px 15px;
    width: min(100%, 480px);
    color: var(--muted);
  }
  input {
    min-width: 0;
    width: 100%;
    outline: 0;
    color: var(--ink);
  }
  .search:focus-within {
    border-color: var(--primary);
  }
  p {
    font-size: 13px;
    color: var(--muted);
  }
  p {
    margin-top: 4px;
  }
  .back {
    font-size: 14px;
    color: var(--primary);
    display: flex;
    gap: 6px;
    align-items: center;
    margin: 12px 0;
  }
</style>
