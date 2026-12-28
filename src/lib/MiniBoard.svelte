<script lang="ts">
  import { t } from './i18n.svelte';
  import type { Chess, Color, Move } from 'chess.js';
  import Piece from './Piece.svelte';
  let {
    squares,
    side,
    move,
    label
  }: { squares: ReturnType<Chess['board']>[number]; side: Color; move?: Move; label: string } = $props();
</script>

<div class="mini" role="img" aria-label={t(label)}>
  {#each squares as piece, i}
    {const index = $derived(side === 'b' ? 63 - i : i)}
    {const square = $derived('abcdefgh'[index % 8] + (8 - Math.floor(index / 8)))}
    <div
      class={{
        green: (i + Math.floor(i / 8)) % 2 === 1,
        marked: square === move?.from || square === move?.to
      }}
    >
      {#if piece}<Piece type={piece.type} color={piece.color} />{/if}
    </div>
  {/each}
</div>

<style>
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
</style>
