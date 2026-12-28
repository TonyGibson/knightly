<script lang="ts">
  import { t } from './i18n.svelte';
  import { untrack } from 'svelte';
  import {
    Check,
    ChevronDown,
    ChevronRight,
    Target,
    LibraryBig,
    PanelLeftClose,
    Shuffle,
    RotateCcw,
    ListChecks,
    BookOpen,
    History,
    ArrowRight
  } from '@lucide/svelte';
  import type { Color, Move } from 'chess.js';
  import { key, lessons, type Line } from './book';
  import { buildMix, type Mix } from './drills';
  import OpeningPicker from './OpeningPicker.svelte';
  import SkillList from './SkillList.svelte';
  import { tip } from './tooltip';
  import { describeMove } from './notation';
  let {
    all,
    line,
    side,
    mode,
    mix,
    activeTitle,
    completed,
    due,
    count,
    choose,
    mixLines,
    close,
    practice,
    library,
    review,
    options,
    preview,
    play,
    busy,
    gameMistakes
  }: {
    all: Line[];
    line: Line;
    side: Color;
    mode: string;
    mix?: Mix;
    activeTitle?: string;
    completed: Record<string, number>;
    due: { l: Line; color: Color; misses: number }[];
    count: number;
    choose: (line: Line, side: Color, drill: boolean) => void;
    mixLines: (mix: Mix) => void;
    close: () => void;
    practice: (kind: number | 'mix' | 'games') => void;
    library: () => void;
    review: () => void;
    options: { move: Move; label: string }[];
    preview: (m?: Move) => void;
    play: (m: Move) => void;
    busy: boolean;
    gameMistakes: number;
  } = $props();
  let exploring = $derived(mode === 'Explore');
  let tabs = $derived(exploring ? ['Moves', 'Lines', 'Skills'] : ['Lines', 'Skills', 'Review']);
  let tab = $state(untrack(() => tabs[0]));
  let family = $state(untrack(() => mix?.family ?? line.family));
  let families = $derived([...new Set(all.map((l) => l.family))]);
  let featured = $derived([...new Set(lessons.map((l) => l.family))]);
  let others = $derived(families.filter((f) => !featured.includes(f)).sort());
  let color = $derived(
    family === line.family ? side : (all.find((l) => l.family === family)?.side ?? side)
  );
  let guided = $derived(buildMix(all, family, color, 'guided'));
  let pool = $derived(
    mix?.family === family ? mix : guided.lines.length ? guided : buildMix(all, family, color, 'library')
  );
  let limit = $state(30);
  const label = (color: Color) => (color === 'w' ? 'White' : 'Black');
  let list: HTMLDivElement;
  $effect(() => {
    tab;
    family;
    limit = 30;
    if (list) list.scrollTop = 0;
  });
</script>

<div class="rail">
  <div class="heading">
    <ListChecks size={19} />
    <h3>{t('Practice list')}</h3>
    <button
      class="icon"
      aria-label={t('Hide practice list')}
      onclick={close}
      {@attach tip(['Hide practice list', 'Use the sidebar icon next to Knightly to bring it back.'])}
    >
      <PanelLeftClose />
    </button>
  </div>
  <div class="segmented" role="group" aria-label={t('Practice categories')}>
    {#each tabs as name}
      <button
        aria-pressed={tab === name}
        onclick={() => {
          tab = name;
          preview();
        }}
      >
        {t(name)}
      </button>
    {/each}
  </div>
  {#if tab === 'Lines'}
    <OpeningPicker bind:value={family} {featured} {others} />
  {/if}
  <div class="rail-scroll" bind:this={list}>
    {#if tab === 'Lines'}
      {#if pool.lines.length > 1}
        <button
          class={['item', 'mix-lines', { active: mix?.family === family }]}
          onclick={() => mixLines(pool)}
        >
          <span class="number"><Shuffle size={16} /></span>
          <span>
            {t('Mixed drill')}<small>{pool.lines.length} {t('lines ·')} {t(label(color))}</small>
          </span><ChevronRight size={15} />
        </button>
      {/if}
      <div class="sub">{t(mode === 'Drill' ? 'Drill one line' : 'Learn one line')}</div>
      {#each pool.lines.slice(0, limit) as l, i}
        {const active = $derived(
          !exploring &&
            mode !== 'Play' &&
            family === (mix?.family ?? line.family) &&
            (mix ? activeTitle === l.title : key(l) === key(line))
        )}
        <button
          class={['item', { active }]}
          aria-current={active ? 'step' : undefined}
          onclick={() => choose(l, color, mode === 'Drill')}
          {@attach tip([
            l.title,
            (mode === 'Drill' ? 'Drill' : 'Learn') + ' from move one as ' + label(color) + '.'
          ])}
        >
          <span class={['number', { done: !!completed[key(l)] }]}>
            {#if completed[key(l)]}<Check size={15} />{:else}{i + 1}{/if}
          </span>
          <span>
            {t(l.title)}<small>
              {l.code} · {Math.ceil(l.moves.length / 2)}
              {t(l.moves.length > 2 ? 'moves' : 'move')}{#if completed[key(l)]}
                · {completed[key(l)]}×{/if}
            </small>
          </span>
        </button>
      {:else}
        <p>{t('No lines for')} {t(label(color))} {t('here. Browse openings to pick another side.')}</p>
      {/each}
      {#if limit < pool.lines.length}<button class="link more" onclick={() => (limit += 30)}>
          {t('More lines')}
          <ChevronDown size={14} />
        </button>{/if}
      <button class="link more" onclick={library}>
        <LibraryBig size={15} />{t('Browse all openings')}
      </button>
    {:else if tab === 'Skills'}
      <div class="sub">{t('Practice a skill')}</div>
      <SkillList open={practice} />
      <button class="item" onclick={library}>
        <BookOpen size={17} /><span>{t('Opening library')}</span><ChevronRight size={14} />
      </button>
    {:else if tab === 'Review'}
      <div class="sub">{t('From your games')}</div>
      <button class="item" onclick={() => (gameMistakes ? practice('games') : review())}>
        <History size={17} /><span>
          {t(gameMistakes ? 'Retry mistakes' : 'Game history')}<small>
            {t(gameMistakes ? gameMistakes + ' to revisit' : 'View your progress')}
          </small>
        </span><ChevronRight size={14} />
      </button>
      <div class="sub">{t('Missed lines ·')} {due.length}</div>
      {#each due as entry}
        <button class="item" onclick={() => choose(entry.l, entry.color, true)}>
          <RotateCcw size={15} /><span>
            {t(entry.l.title)}<small>
              {t(entry.l.family)} · {t(label(entry.color))} · {entry.misses}
              {t(entry.misses === 1 ? 'miss' : 'misses')}
            </small>
          </span>
        </button>
      {:else}
        <p>{t('When you miss a move in Drill, that variation will appear here to practice again.')}</p>
      {/each}
    {:else}
      <div class="sub">{t('From this position')}</div>
      {#if options.length}<p>{t('Select a move to play it. Hover to see its path on the board.')}</p>{/if}
      {#each options as option}
        <button
          class="item branch"
          disabled={busy}
          onclick={() => {
            preview();
            play(option.move);
          }}
          onmouseenter={() => preview(option.move)}
          onmouseleave={() => preview()}
          onfocus={() => preview(option.move)}
          onblur={() => preview()}
        >
          <b>{option.move.san}</b><span>
            {t(option.label)}<small>{t(describeMove(option.move))}</small>
          </span>
        </button>
      {:else}
        <p>
          {t(
            busy
              ? 'Analyzing this position…'
              : 'No further moves here. Step back in the history to try another idea.'
          )}
        </p>
      {/each}
    {/if}
  </div>
  <button class="goal" onclick={() => practice('mix')}>
    <div>
      <Target size={17} />{t('Daily five')} <strong>{Math.min(count, 5)}/5</strong><ArrowRight
        size={15}
      />
    </div>
    <div class="track">
      {#each Array(5) as _, i}<span class={{ filled: i < count }}></span>{/each}
    </div>
  </button>
</div>

<style>
  .rail {
    height: 100%;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 12px;
    gap: 10px;
    color: var(--ink);
  }
  .heading,
  .goal div,
  .item {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .heading {
    padding-left: 4px;
    color: var(--primary);
  }
  .heading h3 {
    color: var(--ink);
    font-size: 17px;
    flex: 1;
  }
  .heading .icon {
    width: 30px;
    height: 30px;
  }
  .segmented {
    margin: 0;
  }
  :global(.small-rail) .heading {
    display: none;
  }
  .rail-scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--scroll-thumb) transparent;
    padding: 3px;
    margin: -3px;
    overscroll-behavior: contain;
  }
  .item {
    width: 100%;
    min-height: 47px;
    padding: 9px 8px;
    border-radius: 11px;
    font-size: 14px;
    font-weight: 690;
    line-height: 1.27;
    text-align: left;
    gap: 10px;
    color: var(--body-text);
    margin-bottom: 2px;
  }
  .item :global(svg) {
    flex-shrink: 0;
  }
  .item span:last-of-type {
    flex: 1;
    overflow-wrap: anywhere;
  }
  .item small {
    display: block;
    color: var(--muted);
    margin-top: 4px;
    font-weight: 520;
    font-size: 12px;
  }
  .item:hover,
  .mix-lines {
    background: var(--soft);
    color: var(--primary);
  }
  .mix-lines:hover {
    background: var(--selected);
  }
  .number,
  .branch b {
    display: grid;
    place-items: center;
    flex: none;
    min-width: 28px;
    height: 28px;
    border-radius: 9px;
    background: var(--soft);
    color: var(--muted);
    font-size: 13px;
  }
  .number.done,
  .mix-lines .number,
  .branch b {
    background: var(--selected);
    color: var(--primary);
  }
  .active {
    background: var(--selected);
    color: var(--primary);
  }
  .active small {
    color: var(--accent-text);
  }
  .active .number {
    color: white;
    background: #117756;
  }
  .sub {
    font-size: 11px;
    letter-spacing: 0.075em;
    text-transform: uppercase;
    color: var(--muted);
    font-weight: 780;
    margin: 15px 8px 7px;
  }
  .sub:first-child {
    margin-top: 6px;
  }
  p {
    font-size: 13px;
    color: var(--muted);
    padding: 5px 8px 10px;
  }
  .more {
    padding: 10px 7px;
    font-size: 13px;
  }
  .branch b {
    min-width: 44px;
    padding-inline: 5px;
  }
  .goal {
    background: var(--tint);
    border-radius: 12px;
    padding: 12px;
    color: var(--primary);
    font-size: 14px;
    font-weight: 720;
  }
  .goal:hover {
    background: var(--selected);
  }
  .goal strong {
    margin-left: auto;
    font-size: 13px;
  }
  .goal .track {
    gap: 4px;
    margin-top: 10px;
  }
  .track span {
    flex: 1;
    height: 5px;
    background: var(--tint-border);
    border-radius: 7px;
  }
  .track .filled {
    background: var(--primary);
  }
</style>
