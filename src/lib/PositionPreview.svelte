<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Chess, type Color } from 'chess.js';
  import Piece from './Piece.svelte';
  import { tip } from './tooltip';
  let {
    moves,
    side,
    startAt,
    children
  }: {
    moves: string[];
    side: Color;
    startAt?: number;
    children: Snippet;
  } = $props();

  // Only build board positions for library cards near the viewport.
  let seen = $state(false);
  function observe(node: HTMLElement) {
    if (typeof IntersectionObserver === 'undefined') {
      seen = true;
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          seen = true;
          observer.disconnect();
        }
      },
      { rootMargin: '320px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }
  let frames = $derived.by(() => {
    const game = new Chess();
    const start = { move: undefined, squares: game.board().flat() };
    return [
      start,
      ...moves.map((san) => {
        const move = game.move(san);
        return { move, squares: game.board().flat() };
      })
    ];
  });
  let ply = $derived(startAt ?? moves.length);
  let current = $derived(frames[ply]);
  let squares = $derived(side === 'b' ? [...current.squares].reverse() : current.squares);
</script>

<div class="overview">
  <div class="diagram" {@attach observe}>
    {#if seen}
      <div
        class="mini"
        role="img"
        aria-label={current.move
          ? 'Position after ' + Math.ceil(ply / 2) + (ply % 2 ? '. ' : '…') + current.move.san
          : 'Starting position'}
      >
        {#each squares as piece, i}
          {const index = $derived(side === 'b' ? 63 - i : i)}
          {const square = $derived('abcdefgh'[index % 8] + (8 - Math.floor(index / 8)))}
          <div
            class={{
              green: (i + Math.floor(i / 8)) % 2 === 1,
              marked: square === current.move?.from || square === current.move?.to
            }}
          >
            {#if piece}<Piece type={piece.type} color={piece.color} />{/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
  <div class="description">{@render children()}</div>
  <div class="moves" role="group" aria-label="Preview a move">
    {#each Array(Math.ceil(moves.length / 2)) as _, turn}
      <div class="pair">
        <span>{turn + 1}.</span>
        {#each moves.slice(turn * 2, turn * 2 + 2) as san, offset}
          {const i = $derived(turn * 2 + offset + 1)}
          <button
            aria-pressed={ply === i}
            onclick={() => (ply = i)}
            {@attach tip(['Preview ' + san, 'Show the position after this move.'])}
          >
            {san}
          </button>
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  .overview {
    display: grid;
    grid-template-columns: 36% minmax(0, 1fr);
    grid-row: span 2;
    grid-template-rows: subgrid;
    align-items: center;
    column-gap: 16px;
  }
  .mini {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    grid-template-rows: repeat(8, 1fr);
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 8px;
    background: var(--light);
    box-shadow: 0 0 0 1px #243a2620;
  }
  .mini .green {
    background: var(--dark);
  }
  .mini .marked {
    background: #f7df78;
  }
  .mini :global(svg) {
    width: 100%;
    height: 100%;
  }
  .moves {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 2px;
    padding: 7px;
    border-radius: 10px;
    background: var(--soft);
    color: var(--body-text);
    font-size: 13px;
    font-weight: 650;
  }
  .pair {
    display: flex;
    align-items: center;
  }
  .moves span {
    color: var(--muted);
    margin-left: 4px;
    font-size: 12px;
  }
  .moves button {
    padding: 4px 5px;
    border-radius: 6px;
  }
  .moves button:hover,
  .moves button[aria-pressed='true'] {
    color: var(--primary);
    background: var(--selected);
  }

  .diagram {
    aspect-ratio: 1;
    background: var(--soft);
    border-radius: 8px;
  }
  .description {
    min-width: 0;
  }
  .moves {
    grid-column: 1/-1;
    align-self: stretch;
    align-content: center;
    position: relative;
    z-index: 1;
  }

  @media (max-width: 450px) {
    .overview {
      column-gap: 12px;
    }
  }
</style>
