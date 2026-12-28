<script lang="ts">
  import { t } from './i18n.svelte';
  import { onMount } from 'svelte';
  import type { Color } from 'chess.js';
  import { ArrowLeft, ArrowRight, Pause, RotateCcw, GitBranch, CirclePlay } from '@lucide/svelte';
  import { replayFrame, type Replay } from './replay';
  import Board from './Board.svelte';
  import { describeMove } from './notation';

  let {
    replay,
    bottom,
    close,
    closeLabel = 'Back to board',
    playOut,
    onCompare
  }: {
    replay: Replay;
    bottom: Color;
    close: () => void;
    closeLabel?: string;
    playOut?: () => void;
    onCompare?: () => void;
  } = $props();
  let index = $state(0);
  let running = $state(false);
  let frame = $derived(replayFrame(replay, index));
  let move = $derived(frame.move);
  let reply = $derived(replay.moves[1]);
  function jump(step: number) {
    running = false;
    index = step;
    if (step === -1) onCompare?.();
  }
  function play() {
    index = 0;
    running = !!reply;
  }
  onMount(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) index = reply ? 1 : 0;
    else play();
  });
  $effect(() => {
    if (!running) return;
    const timer = setTimeout(() => jump(1), 1650);
    return () => clearTimeout(timer);
  });
</script>

<div class="replay">
  <div class="position">
    <Board
      game={frame.board}
      {bottom}
      diagram={frame.arrows}
      emphasis={{ square: frame.target, kind: frame.kind }}
      disabled={true}
      coords={true}
      attacks={false}
      dots={false}
      play={() => {}}
      onSelection={() => {}}
    />
    <div class="caption">{t(describeMove(move))}</div>
  </div>
  <div class="steps">
    <div class="row-title">
      <span>{t('Stockfish preview')}</span>
      {#if replay.change}<strong>{t(replay.change)}</strong>{/if}
    </div>
    <div class="sequence" role="group" aria-label={t('Replay steps')}>
      {#each replay.moves as m, i}
        <button aria-pressed={index === i} onclick={() => jump(i)}>
          <span>
            {t(i === 0 ? 'Your move' : i === 1 ? 'Reply' : m.color === 'w' ? 'White' : 'Black')}
          </span>
          <b>{m.san}</b>
        </button>
      {/each}
    </div>
    <div class={['note', frame.kind]} aria-live="polite">
      <h3>
        {t(
          index === -1
            ? replay.book
              ? 'Lesson move'
              : 'Stockfish’s choice'
            : index === 0
              ? 'Your move'
              : index === 1
                ? 'Possible reply'
                : 'Continuation'
        )} · {move.san}
      </h3>
      <p>{t(frame.text)}</p>
    </div>
    <div class="controls">
      <button
        class="icon"
        aria-label={t('Previous step')}
        disabled={index === 0}
        onclick={() => jump(Math.max(index - 1, 0))}
      >
        <ArrowLeft size={18} />
      </button>
      {#if reply}
        <button class="link" onclick={() => (running ? jump(index) : play())}>
          {#if running}<Pause size={15} />{t('Pause')}{:else}<CirclePlay size={17} />{t(
              'Play both moves'
            )}{/if}
        </button>
      {/if}
      <button
        class="icon"
        aria-label={t('Next step')}
        disabled={index >= replay.moves.length - 1}
        onclick={() => jump(index + 1)}
      >
        <ArrowRight size={18} />
      </button>
    </div>
    {#if replay.alternative}
      <button class="secondary" aria-pressed={index === -1} onclick={() => jump(index === -1 ? 0 : -1)}>
        {#if index === -1}<RotateCcw size={16} />{t('Return to')} {replay.moves[0].san}
        {:else}<GitBranch size={16} />{t('Compare')}
          {t(replay.book ? 'lesson move' : 'best move')} · {replay.alternative.san}{/if}
      </button>
    {/if}
    {#if playOut}<button class="primary" onclick={playOut}>
        {t('Play it out')}
        <ArrowRight size={17} />
      </button>{/if}
    <button class={playOut ? 'secondary' : 'primary'} onclick={close}>
      {t(closeLabel)}
      <ArrowRight size={17} />
    </button>
  </div>
</div>

<style>
  .replay {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(328px, 41%);
    gap: 24px;
    align-items: center;
    margin-top: 14px;
    overflow: auto;
    padding: 3px;
  }
  .position {
    width: 100%;
    max-width: 62dvh;
    margin: auto;
  }
  .caption {
    font-size: 13px;
    color: var(--body-text);
    font-weight: 600;
    text-align: center;
    margin-top: 10px;
  }
  .steps {
    display: grid;
    gap: 12px;
  }
  .row-title,
  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 14px;
    color: var(--muted);
    font-weight: 650;
  }
  .sequence {
    display: flex;
    gap: 6px;
  }
  .sequence button {
    flex: 1 1 0;
    padding: 7px 2px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
    color: var(--body-text);
  }
  .sequence button:hover {
    background: var(--tint);
  }
  .sequence span {
    display: block;
    font-weight: 600;
    font-size: 12px;
  }
  .sequence button[aria-pressed='true'] {
    background: var(--blue-bg);
    color: var(--blue-text);
    border-color: var(--blue-border);
  }
  .note {
    background: var(--blue-bg);
    border-radius: 12px;
    padding: 15px;
    color: var(--blue-text);
  }
  .note.risk {
    background: var(--danger-bg);
    color: var(--danger);
  }
  .note.guard {
    background: var(--tint);
    color: var(--primary);
  }
  .note p {
    font-size: 15px;
    line-height: 1.45;
    margin-top: 5px;
  }
  .controls {
    padding: 0 2px;
  }
  .controls .icon {
    background: var(--soft);
    border-radius: 9px;
  }
  @media (max-width: 740px) {
    .replay {
      grid-template-columns: 1fr;
      gap: 8px;
      margin-top: 4px;
    }
    .position {
      max-width: min(36dvh, 380px);
    }
    .caption {
      font-size: 12px;
      margin-top: 6px;
    }
    .steps {
      gap: 7px;
    }
    .note {
      padding: 10px;
    }
    .note p {
      font-size: 14px;
      margin-top: 2px;
    }
    .sequence button {
      padding: 4px 1px;
    }
    .steps .primary,
    .steps .secondary {
      min-height: 40px;
    }
  }
</style>
