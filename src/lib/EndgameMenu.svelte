<script lang="ts">
  import { t } from './i18n.svelte';
  import { Chess } from 'chess.js';
  import { ChevronRight, Puzzle } from '@lucide/svelte';
  import MiniBoard from './MiniBoard.svelte';
  import { endings } from './endgames';
  import type { PracticeStats } from './practice';

  let {
    stats,
    open,
    puzzles,
    count,
    resume
  }: {
    stats: PracticeStats;
    open: (set: (typeof endings)[number], index?: number) => void;
    puzzles: () => void;
    count: number;
    resume: (name: string) => boolean;
  } = $props();
</script>

<div class="intro">
  <h2>{t('Endgames')}</h2>
  <p>{t('Learn the finish one move at a time, then play it out against Stockfish.')}</p>
</div>
<div class="sets">
  {#each endings as set}
    {const example = $derived(new Chess(set.positions[0].fen))}
    {const clean = $derived(set.positions.filter((p) => stats.log[p.id]?.streak > 0).length)}
    <article>
      <button class="start" onclick={() => open(set)}>
        <MiniBoard squares={example.board().flat()} side="w" label={set.name} />
        <span>
          <small>
            {t(resume(set.name) ? 'Resume · ' : '')}{clean}
            {t('of')}
            {set.positions.length}
            {t('without hints')}
          </small>
          <strong>{t(set.name)}</strong>{t(set.plan)}
        </span><ChevronRight size={17} />
      </button>
      <div class="scenarios">
        {#each set.positions as p, i}
          <button onclick={() => open(set, i)}>
            <b class={{ done: stats.log[p.id]?.streak > 0 }}>
              {stats.log[p.id]?.streak > 0 ? '✓' : i + 1}
            </b>{t(p.lesson?.title ?? '')}<ChevronRight size={14} />
          </button>
        {/each}
      </div>
    </article>
  {/each}
  <article class="extra">
    <button class="start" onclick={puzzles} disabled={!count}>
      <span class="icon-box"><Puzzle size={34} /></span>
      <span>
        <small>{count} {t('positions')}</small><strong>{t('Endgame puzzles')}</strong>{t(
          'Test yourself in five positions from real games.'
        )}
      </span><ChevronRight size={17} />
    </button>
    <p>
      {t(
        'A lone bishop or knight with your king can’t mate a bare king. With both pieces, aim for a corner the bishop can reach.'
      )}
    </p>
  </article>
</div>

<style>
  .intro {
    margin-bottom: 18px;
  }
  h2 {
    font-size: 26px;
  }
  p {
    color: var(--muted);
  }
  .sets {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
    gap: 14px;
  }
  article {
    border: 1px solid var(--border);
    border-radius: 16px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  button {
    width: 100%;
    text-align: left;
    color: var(--body-text);
  }
  button:hover {
    background: var(--tint);
  }
  .start {
    display: grid;
    grid-template-columns: clamp(80px, 7vw, 108px) 1fr 18px;
    gap: 14px;
    align-items: center;
    padding: 15px;
    font-size: 13px;
    font-weight: 500;
    flex: 1;
  }
  strong,
  small {
    display: block;
  }
  strong {
    font-size: 18px;
    color: var(--ink);
    margin: 2px 0;
  }
  small {
    font-size: 12px;
    color: var(--primary);
    font-weight: 700;
  }
  .scenarios {
    border-top: 1px solid var(--border);
    padding: 5px;
  }
  .scenarios button {
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 9px;
    border-radius: 8px;
    padding: 7px 10px;
    font-weight: 600;
    font-size: 13px;
  }
  @media (min-width: 720px) and (max-width: 960px) {
    .sets {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .scenarios :global(svg) {
    margin-left: auto;
    color: var(--muted);
  }
  b {
    width: 21px;
    line-height: 21px;
    text-align: center;
    font-size: 12px;
    border-radius: 6px;
    background: var(--soft);
  }
  .done,
  .icon-box {
    background: var(--selected);
    color: var(--primary);
  }
  .icon-box {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 10px;
  }
  .extra p {
    background: var(--soft);
    padding: 16px;
    margin: 8px;
    border-radius: 10px;
    font-size: 13px;
  }
  @media (max-width: 450px) {
    .start {
      gap: 10px;
      padding: 12px;
      grid-template-columns: 72px 1fr 14px;
    }
  }
</style>
