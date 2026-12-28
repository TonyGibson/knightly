<script lang="ts">
  import { locale, t } from './i18n.svelte';
  import {
    CheckCircle2,
    ChevronRight,
    Flame,
    History,
    Puzzle,
    RotateCcw,
    Shuffle,
    Target,
    BookOpen
  } from '@lucide/svelte';
  import type { Color } from 'chess.js';
  import { key, type Line } from './book';
  import type { DrillRecord, Mix } from './drills';
  import type { SavedGame, Stats } from './progress';
  import LineCard from './LineCard.svelte';
  import { tip } from './tooltip';

  let {
    stats,
    streak,
    today,
    due,
    all,
    currentMix,
    prioritize = $bindable(),
    choose,
    startMixed,
    practice,
    reviewGame,
    resumeGame
  }: {
    stats: Stats;
    streak: number;
    today: string;
    due: (DrillRecord & { l: Line; color: Color })[];
    all: Line[];
    currentMix: Mix;
    prioritize: boolean;
    choose: (l: Line, c: Color, drill: boolean) => void;
    startMixed: (mix: Mix) => void;
    practice: () => void;
    reviewGame: (g: SavedGame) => void;
    resumeGame: (g: SavedGame) => void;
  } = $props();

  let limit = $state(4);
  let solved = $derived(stats.practice.day === today ? stats.practice.today.length : 0);
  let finishes = $derived(Object.values(stats.completed).reduce((a, b) => a + b, 0));
  let completed = $derived.by(() => {
    const index = new Map<string, Line>();
    for (const l of all) if (!index.has(key(l))) index.set(key(l), l);
    return Object.entries(stats.completed)
      .flatMap(([id, n]) => {
        const l = index.get(id);
        return l ? [{ l, n }] : [];
      })
      .sort((a, b) => b.n - a.n);
  });
</script>

<section class="summary">
  <h1>{t('Progress')}</h1>
  <div class="stats">
    <div><Flame size={20} /><b>{streak}</b><span>{t('Day streak')}</span></div>
    <div>
      <Target size={20} /><b>
        {stats.attempts ? Math.round((100 * stats.correct) / stats.attempts) + '%' : '—'}
      </b><span>{t('Book accuracy')}</span>
    </div>
    <div><CheckCircle2 size={20} /><b>{finishes}</b><span>{t('Line finishes')}</span></div>
    <div><RotateCcw size={20} /><b>{due.length}</b><span>{t('To revisit')}</span></div>
  </div>
</section>

<div class="dashboard">
  <section class="needs-practice">
    <div class="heading">
      <h2>{t(due.length ? 'Needs practice' : 'Ready to drill')}</h2>
    </div>
    <p class="intro">
      {#if due.length}
        {t(
          'Select a move to preview it. Finish a drill without hints or mistakes to lower its review priority.'
        )}
      {:else}
        {t('You’re caught up. Try a drill below and any lines you miss will appear here.')}
      {/if}
    </p>
    <div
      class={[
        'line-grid',
        { single: due.length === 1 || (!due.length && currentMix.lines.length === 1) }
      ]}
    >
      {#each due.slice(0, limit) as entry (entry)}
        <LineCard
          line={entry.l}
          side={entry.color}
          showFamily
          review={entry}
          completed={stats.completed[key(entry.l)]}
          {choose}
        />
      {:else}
        {#each currentMix.lines.slice(0, 2) as l}
          <LineCard
            line={l}
            side={currentMix.side}
            showFamily
            completed={stats.completed[key(l)]}
            {choose}
          />
        {/each}
      {/each}
    </div>
    {#if due.length > limit}
      <button class="secondary more" onclick={() => (limit += 6)}>
        {t('Show more lines (')}{due.length - limit}
        {t('left)')}
      </button>
    {/if}
  </section>
  <div class="sidebar">
    <section class="page-card">
      <h2>{t('Training')}</h2>
      <button class="game" onclick={practice}>
        <Puzzle size={19} />
        <div class="grow text-left">
          <strong>{t('Practice ·')} {solved} {t('solved today')}</strong>
          <p>
            {stats.practice.clean}
            {t('of')}
            {stats.practice.attempts}
            {t('attempts solved without help')}
          </p>
        </div>
        <ChevronRight size={18} />
      </button>
      {#if currentMix.lines.length}
        <button
          class="game"
          onclick={() => startMixed(currentMix)}
          {@attach tip([
            'Practice ' + currentMix.family,
            'Play as ' + (currentMix.side === 'w' ? 'White' : 'Black') + ' from the first move.'
          ])}
        >
          <Shuffle size={19} /><span class="grow text-left">
            {t(currentMix.lines.length > 1 ? 'Mixed drill' : 'Drill')} · {t(currentMix.family)}
          </span><ChevronRight size={18} />
        </button>
      {/if}
      <label class="setting">
        {t('Prioritize missed variations')}<input type="checkbox" bind:checked={prioritize} />
      </label>
      <p>
        {t(
          prioritize
            ? 'Missed lines come up more often in mixed drills.'
            : 'Mixed drills shuffle evenly. We’ll still track missed lines here.'
        )}
      </p>
    </section>
    <section class="page-card">
      <h2><History size={19} />{t('Recent bot games')}</h2>
      <div class="entries">
        {#each stats.games as g}
          {const count = $derived(Object.values(g.feedback).filter((f) => f.bad).length)}
          <div class="flex items-center gap-3">
            <button class="game" onclick={() => reviewGame(g)}>
              <div class="grow text-left">
                <strong>{t(g.side === 'w' ? 'White' : 'Black')} · {t(g.result)}</strong>
                <p>
                  {new Date(g.date).toLocaleDateString(locale.code)} · {t(
                    g.free ? 'Free play' : g.line.family
                  )}{#if count}
                    · {count} {t('to revisit')}{/if}
                </p>
              </div>
              <span class="link">{t('Review')}</span>
            </button>
            {#if g.result === 'In progress'}<button class="link" onclick={() => resumeGame(g)}>
                {t('Resume')}
              </button>{/if}
          </div>
        {:else}
          <p>{t('Your last 20 bot games will appear here for review on this device.')}</p>
        {/each}
      </div>
    </section>
    <section class="page-card completed-lines">
      <h2><BookOpen size={19} />{t('Completed lines')}</h2>
      <div class="entries">
        {#each completed as { l, n }}
          <button
            class="game"
            onclick={() => choose(l, l.moves.length === 1 ? 'w' : l.side, true)}
            {@attach tip(['Drill again', 'Repeat this line from move one.'])}
          >
            <div class="grow text-left">
              <strong>{t(l.title === 'Starting position' ? l.family : l.title)}</strong>
              <p>{t(l.title === 'Starting position' ? l.code : l.family)}</p>
            </div>
            {n}× <RotateCcw size={16} />
          </button>
        {:else}
          <p>{t('Finish a line in Learn or Drill to track your repetitions here.')}</p>
        {/each}
      </div>
    </section>
  </div>
</div>

<style>
  .summary {
    background:
      linear-gradient(90deg, #e7f2e5 46%, transparent 75%),
      #e7f2e5 url('/castle.svg') right center / 55% 100% no-repeat;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 20px clamp(18px, 2.2vw, 34px);
  }
  :global(.dark) .summary {
    background:
      linear-gradient(90deg, #17362b 46%, #132e2440),
      #17362b url('/castle.svg') right center / 55% 100% no-repeat;
  }
  .stats,
  .stats div,
  h2,
  .heading {
    display: flex;
    align-items: center;
  }
  .stats {
    margin-top: 12px;
  }
  .stats div {
    display: grid;
    grid-template-columns: 20px auto;
    gap: 0 7px;
    color: var(--primary);
    padding-inline: clamp(20px, 2.6vw, 42px);
    border-left: 1px solid color-mix(in srgb, var(--primary) 20%, transparent);
  }
  .stats div:first-child {
    border: 0;
    padding-left: 0;
  }
  .stats b {
    font:
      800 23px/1.25 'Manrope Variable',
      sans-serif;
    color: var(--ink);
  }
  .stats span {
    grid-column: span 2;
    font-size: 13px;
    font-weight: 650;
    color: var(--body-text);
  }
  .dashboard,
  .line-grid,
  .sidebar {
    display: grid;
    gap: var(--space);
    align-content: start;
    min-width: 0;
  }
  .dashboard {
    margin-top: var(--space);
    grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
  }
  .line-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .single {
    grid-template-columns: minmax(0, 1fr);
  }
  .single :global(.overview) {
    grid-template-columns: min(36%, 180px) minmax(0, 1fr);
  }
  .more {
    width: 100%;
    margin-top: var(--space);
  }
  h2 {
    gap: 8px;
  }
  .heading {
    justify-content: space-between;
    gap: 5px 12px;
    flex-wrap: wrap;
  }
  .heading h2 {
    font-size: 23px;
    margin: 0;
  }
  p {
    font-size: 14px;
    color: var(--muted);
    line-height: 1.45;
    font-weight: 450;
  }
  .intro {
    margin: 5px 0 var(--space);
  }
  .page-card {
    padding: 18px 20px;
  }
  .page-card h2 {
    font-size: 18px;
    margin-bottom: 9px;
  }
  .page-card :global(svg) {
    color: var(--primary);
    flex-shrink: 0;
  }
  .entries {
    max-height: 270px;
    overflow: auto;
  }
  .entries p,
  .game p,
  .setting + p {
    font-size: 13px;
  }
  .game {
    overflow-wrap: anywhere;
  }
  .setting {
    font-size: 14px;
    gap: 8px;
    cursor: pointer;
    padding-bottom: 4px;
  }
  .setting input {
    flex-shrink: 0;
  }
  @media (max-width: 1150px) {
    .line-grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .line-grid :global(.overview) {
      grid-template-columns: min(36%, 165px) minmax(0, 1fr);
    }
  }
  @media (max-width: 960px) {
    .dashboard {
      grid-template-columns: minmax(0, 1fr);
    }
    .summary {
      background-size:
        100% 100%,
        55% 100%;
      padding: 16px;
    }
    .stats {
      justify-content: space-between;
      margin-top: 20px;
    }
    .stats div {
      padding: 0;
      border: 0;
    }
    .stats b {
      font-size: 19px;
    }
    .stats span {
      font-size: 12px;
    }
    .stats :global(svg) {
      width: 17px;
    }
    .summary,
    :global(.dark) .summary {
      background-position: right top;
      background-size:
        100% 52px,
        55% 52px;
      background-repeat: no-repeat;
    }
  }
  @media (min-width: 720px) and (max-width: 960px) {
    .line-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 525px) {
    .stats {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .stats div {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
    }
    .stats span {
      width: 100%;
    }
    .heading h2 {
      font-size: 20px;
    }
    .page-card {
      padding: 15px;
    }
  }
</style>
