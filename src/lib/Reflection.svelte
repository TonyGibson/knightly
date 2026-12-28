<script lang="ts">
  import { t } from './i18n.svelte';
  import { onMount } from 'svelte';
  import { Chess, type Color, type Move } from 'chess.js';
  import { ArrowRight, CirclePlay, Check, Lightbulb, RotateCcw, X } from '@lucide/svelte';
  import MoveReplay from './MoveReplay.svelte';
  import { buildReplay } from './replay';
  import Board from './Board.svelte';
  import { describeMove } from './notation';
  import type { Question } from './reflection';
  let {
    question: q,
    lesson,
    bottom,
    done,
    ask = $bindable(),
    canUndo = false
  }: {
    question: Question;
    lesson?: Move;
    bottom: Color;
    done: (undo: boolean) => void;
    ask: boolean;
    canUndo?: boolean;
  } = $props();
  let dialog: HTMLDialogElement;
  let watching = $state(false);
  let replay = $derived(buildReplay(q.played, q.feedback, lesson));
  let choice = $state<string>();
  let review = $state<'try' | 'reply' | 'better'>();
  let shown = $derived(
    review === 'reply' && q.reply ? q.reply : review === 'better' ? q.better : q.played
  );
  let solved = $derived(choice !== undefined);
  let replyFocus = $derived(q.focus === q.reply);
  let player = $derived(q.focus.color === 'w' ? 'White' : 'Black');
  let preview = $derived(solved ? shown : replyFocus ? q.played : undefined);
  let board = $derived.by(() => {
    const position = new Chess(q.played.before);
    if (preview) {
      if (preview === q.reply) position.move(q.played);
      position.move(preview);
    }
    return position;
  });
  let arrows = $derived.by(() => {
    if (!solved) return [{ from: q.focus.from, to: q.focus.to, color: '#086c91' }];
    if (shown === q.focus && q.target && board.attackers(q.target, shown.color).includes(shown.to))
      return [
        {
          from: shown.to,
          to: q.target,
          color: board.get(q.target)?.color === board.turn() ? '#bd3125' : '#087355'
        }
      ];
    return [{ from: shown.from, to: shown.to, color: shown === q.better ? '#087355' : '#b9452e' }];
  });
  let heading = $state<HTMLHeadingElement>();
  function answer(value: string) {
    choice = value;
    review = replyFocus ? 'reply' : 'better';
    heading?.focus({ preventScroll: true });
  }
  onMount(() => {
    dialog.showModal();
    return () => dialog.close();
  });
</script>

<dialog
  class="reflection"
  bind:this={dialog}
  aria-labelledby={watching ? undefined : 'question-title'}
  aria-label={watching ? t('Move replay') : undefined}
  oncancel={(e) => {
    e.preventDefault();
    done(false);
  }}
>
  <div class="title">
    <span>{q.played.san} · {t(q.feedback.grade)}</span>
    <strong>{t(q.feedback.change)}</strong>
    <button class="icon" aria-label={t('Close question')} onclick={() => done(false)}>
      <X size={19} />
    </button>
  </div>
  {#if watching && replay}
    <MoveReplay
      {replay}
      {bottom}
      close={() => (watching = false)}
      closeLabel={t('Back to explanation')}
    />
  {:else}
    <div class="content">
      <div class="diagram">
        <Board
          game={board}
          {bottom}
          diagram={arrows}
          coords={true}
          dots={false}
          disabled={true}
          attacks={false}
          onSelection={() => {}}
          play={() => {}}
        />
        <div class="caption">
          {t(
            solved
              ? describeMove(shown)
              : replyFocus
                ? 'After ' + q.played.san + ' · ' + player + ' to move'
                : 'Before ' + q.played.san + ' · ' + player + ' to move'
          )}
        </div>
      </div>
      <div class="explain">
        <h2 id="question-title" tabindex="-1" bind:this={heading}>
          {t(
            solved
              ? choice === q.correct
                ? 'You spotted it!'
                : choice
                  ? 'Look at ' + q.focus.san + ' again'
                  : 'Here’s the idea'
              : q.feedback.grade === 'Inaccuracy'
                ? 'Why was ' + q.played.san + ' inaccurate?'
                : 'What did ' + q.played.san + ' miss?'
          )}
        </h2>
        {#if !solved}
          <p>
            {#if q.feedback.book}<b>{t('You matched the lesson.')}</b>
              {t('The engine sees a stronger option.')}
            {/if}{t(q.prompt)}
          </p>
          <div class="options">
            {#each q.answers as option, i}
              <button onclick={() => answer(option)}><span>{'ABC'[i]}</span>{t(option)}</button>
            {/each}
          </div>
          <button class="link reveal" onclick={() => answer('')}>
            <Lightbulb size={16} />{t('Show explanation')}
          </button>
        {:else}
          <div class="reason" aria-live="polite">
            <strong><Check size={17} />{t(q.correct)}</strong>
            <p>{t(q.detail)}</p>
          </div>
          <p>
            {#if !replyFocus && q.reply}{t('After')} <b>{q.played.san}</b>, {t(
                q.reply.color === 'w' ? 'White' : 'Black'
              )}
              {t('can play')} <b>{q.reply.san}</b>.{:else}{t('Stockfish prefers')}
              <b>{q.better.san}</b>
              {t('over')}
              <b>{q.played.san}</b>.{/if}
            {t(q.feedback.swing)}
          </p>
          <div class="segmented" role="group" aria-label={t('Compare moves')}>
            <button aria-pressed={review === 'try'} onclick={() => (review = 'try')}>
              {t('Your move')}<br />{q.played.san}
            </button>
            {#if q.reply}<button aria-pressed={review === 'reply'} onclick={() => (review = 'reply')}>
                {t('Reply')}<br />{q.reply.san}
              </button>{/if}
            <button aria-pressed={review === 'better'} onclick={() => (review = 'better')}>
              {t('Better move')}<br />{q.better.san}
            </button>
          </div>
          {#if replay && q.reply}
            <button class="watch" onclick={() => (watching = true)}>
              <CirclePlay size={16} />{t('Watch')}
              {q.played.san} → {q.reply.san}
            </button>
          {/if}
          <div class="finish">
            {#if canUndo}<button class="secondary" onclick={() => done(true)}>
                <RotateCcw size={15} />{t('Take back')}
              </button>{/if}
            <button class="primary" onclick={() => done(false)}>
              {t(q.feedback.retry ? 'Try again' : 'Continue')}<ArrowRight size={16} />
            </button>
          </div>
        {/if}
        <button
          class="link min-h-9 justify-center"
          onclick={() => {
            ask = false;
            done(false);
          }}
        >
          {t('Turn off move questions')}
        </button>
      </div>
    </div>
  {/if}
</dialog>

<style>
  .reflection {
    width: min(880px, 94vw);
    padding: 18px 24px 24px;
  }
  .title {
    width: 100%;
    margin: 0 0 16px;
    display: flex;
    gap: 12px;
    align-items: center;
    font-size: 14px;
    font-weight: 750;
    color: var(--muted);
  }
  .title span {
    border-radius: 8px;
    padding: 6px 10px;
    background: var(--warning-bg);
    color: var(--warning);
  }
  .title button {
    margin-left: auto;
  }
  .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(315px, 44%);
    gap: 26px;
    align-items: center;
  }
  .diagram {
    width: 100%;
    max-width: 62dvh;
    margin: auto;
  }
  .caption {
    text-align: center;
    font-size: 13px;
    margin-top: 8px;
    color: var(--body-text);
    font-weight: 600;
  }
  .explain,
  .options {
    display: grid;
    gap: 12px;
    font-size: 15px;
    line-height: 1.45;
  }
  h2 {
    outline: none;
    line-height: 1.25;
  }
  .options {
    gap: 8px;
    margin-top: 5px;
  }
  .options button {
    border-radius: 11px;
    border: 1px solid var(--border);
    text-align: left;
    padding: 11px 12px;
    font-weight: 650;
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .options span {
    color: var(--primary);
    background: var(--tint);
    font-size: 13px;
    display: grid;
    place-items: center;
    border-radius: 7px;
    width: 27px;
    height: 27px;
    flex: none;
  }
  .options button:hover {
    background: var(--tint);
    border-color: #16906c;
  }
  .reveal {
    justify-content: center;
    padding: 8px;
  }
  .reason {
    background: var(--tint);
    padding: 13px;
    border-radius: 13px;
    color: var(--primary);
  }
  .reason strong {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-bottom: 5px;
  }
  .reason :global(svg) {
    flex: none;
  }
  .finish {
    display: flex;
    gap: 8px;
  }
  .finish button {
    flex: 1;
  }
  @media (max-width: 740px) {
    .reflection {
      padding: 10px 14px 15px;
      max-height: 95dvh;
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .diagram {
      max-width: min(35dvh, 340px);
    }
    .title {
      margin-bottom: 8px;
      font-size: 12px;
      gap: 6px;
    }
    .caption {
      margin-top: 5px;
      font-size: 12px;
    }
    .explain,
    .options {
      gap: 7px;
      font-size: 14px;
      width: 100%;
    }
    .options button {
      padding: 7px 10px;
    }
    h2 {
      font-size: 20px;
    }
    .reason {
      padding: 9px;
    }
    .finish button {
      font-size: 14px;
      padding: 0 6px;
    }
  }
</style>
