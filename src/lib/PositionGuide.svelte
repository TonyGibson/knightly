<script lang="ts">
  import { t } from './i18n.svelte';
  import { untrack } from 'svelte';
  import { Chess, type Color, type Move, type Square } from 'chess.js';
  import { ArrowLeft, ArrowRight, ScanSearch, ChevronRight, Lightbulb } from '@lucide/svelte';
  import Board from './Board.svelte';
  import { inspectSquare, targets, continuation, material, otherColor } from './positionGuide';
  import { describeMove } from './notation';
  import { names } from './book';
  type Tab = 'Last move' | 'Inspect' | 'Plan' | 'Your try';
  let {
    game,
    bottom,
    notation,
    lesson,
    explanation,
    attempt,
    consequence,
    score,
    close,
    onHelp,
    initial
  }: {
    game: Chess;
    bottom: Color;
    notation: string[];
    lesson: boolean;
    explanation: string;
    attempt?: Move;
    consequence?: string;
    score: string;
    close: () => void;
    onHelp: () => void;
    initial?: Tab;
  } = $props();
  const color = (c: Color) => (c === 'w' ? 'White' : 'Black');
  const green = '#087656',
    red = '#cc3e38',
    blue = '#176ea6';
  let last = $derived(game.history({ verbose: true }).at(-1));
  let suggestions = $derived(continuation(game, notation));
  let tab = $state<Tab>(
    untrack(() => initial ?? (attempt ? 'Your try' : game.history().length ? 'Last move' : 'Inspect'))
  );
  let selected = $state<Square>();
  let outgoing = $state(false);
  let before = $state(false);
  let step = $state(0);
  let current = $derived(
    tab === 'Last move'
      ? last
      : tab === 'Your try'
        ? attempt
        : tab === 'Plan'
          ? suggestions[step]
          : undefined
  );
  let board = $derived(current ? new Chess(before ? current.before : current.after) : game);
  function list(game: Chess, squares: Square[]) {
    return squares
      .map((s) => {
        const p = game.get(s);
        return p ? names[p.type] + ' on ' + s : s;
      })
      .join(', ');
  }
  function meaning(m: Move) {
    const after = new Chess(m.after);
    if (after.isCheckmate()) return 'The king is in check. No legal move gets it out of danger.';
    if (after.isStalemate())
      return 'There is no legal move for the side to play, but its king is safe. This is a draw.';
    if (after.isCheck())
      return color(after.turn()) + ' must get out of check before doing anything else.';
    if (m.isKingsideCastle() || m.isQueensideCastle())
      return 'The king moved two squares and the rook jumped across it. The rook is now nearer the center.';
    const info = inspectSquare(after, m.to);
    const name = names[m.promotion ?? m.piece];
    if (info.targets.length)
      return (
        'From ' +
        m.to +
        ' the ' +
        name +
        ' attacks the ' +
        list(after, info.targets.slice(0, 2)) +
        '. Check whether a defender can take back.'
      );
    if (info.opponents.length)
      return (
        'The ' +
        name +
        ' on ' +
        m.to +
        ' is attacked by the ' +
        list(after, info.opponents) +
        '. ' +
        (info.defenders.length
          ? 'It is guarded by the ' + list(after, info.defenders) + '.'
          : 'No friendly piece guards it.')
      );
    const center = info.empty.filter((s) => ['d4', 'e4', 'd5', 'e5'].includes(s));
    if (center.length)
      return 'From ' + m.to + ' the ' + name + ' controls ' + center.join(' and ') + ', near the center.';
    if (m.piece === 'p' && info.empty.length)
      return (
        'The pawn now controls ' +
        info.empty.join(' and ') +
        '. Pawns move forward but capture diagonally.'
      );
    if (info.protectedSquares.length)
      return (
        'From ' +
        m.to +
        ' the ' +
        name +
        ' guards the ' +
        list(after, info.protectedSquares.slice(0, 2)) +
        '.'
      );
    return 'See which squares the ' + name + ' now covers by selecting it on the board.';
  }
  function inspect(s: Square) {
    if (current && !before && current.after !== game.fen()) {
      // Inspect the preview itself instead of silently switching back to the real position.
      frozen = new Chess(current.after);
    } else if (current && before && current.before !== game.fen()) frozen = new Chess(current.before);
    else if (tab !== 'Inspect') frozen = undefined;
    selected = s;
    outgoing = false;
    tab = 'Inspect';
  }
  let frozen = $state.raw<Chess>();
  let view = $derived(tab === 'Inspect' && frozen ? frozen : board);
  let balance = $derived(material(view));
  let info = $derived(selected ? inspectSquare(view, selected) : undefined);
  let atRisk = $derived(targets(view, view.turn()));
  let canAttack = $derived(targets(view, otherColor(view.turn())));
  let diagram = $derived.by(() => {
    if (tab === 'Inspect' && selected && info) {
      const s = selected;
      if (outgoing)
        return [
          ...info.targets.map((to) => ({ from: s, to, color: red })),
          ...info.protectedSquares.map((to) => ({ from: s, to, color: green }))
        ];
      return [
        ...info.opponents.map((from) => ({ from, to: s, color: red })),
        ...info.defenders.map((from) => ({ from, to: s, color: green }))
      ];
    }
    if (current)
      return [
        {
          from: current.from,
          to: current.to,
          color: tab === 'Your try' ? red : tab === 'Last move' ? blue : green
        }
      ];
    return atRisk
      .slice(0, 2)
      .flatMap((row) => row.attackers.map((from) => ({ from, to: row.square, color: red })));
  });
  function open(next: Tab) {
    tab = next;
    step = 0;
    selected = undefined;
    frozen = undefined;
    before = next === 'Plan';
    outgoing = false;
    if (tab === 'Plan') onHelp();
  }
</script>

<div class="walk">
  <div class="summary">
    <span>{t(view.isGameOver() ? 'Game over' : color(view.turn()) + ' to move')}</span>
    <span>
      {t(
        balance === 0
          ? 'Equal material'
          : (balance > 0 ? 'White' : 'Black') + ' +' + Math.abs(balance) + ' material'
      )}
    </span>
    <span>{t(view.fen() === game.fen() ? score : 'Preview · game unchanged')}</span>
  </div>
  <div class="layout">
    <div class="diagram">
      <Board
        game={view}
        {bottom}
        {diagram}
        covered={tab === 'Inspect' && outgoing ? info?.empty : undefined}
        {inspect}
        spotlight={selected ?? (current ? (before ? current.from : current.to) : undefined)}
        disabled={false}
        coords={true}
        dots={false}
        attacks={false}
        play={() => {}}
        onSelection={() => {}}
      />
      <div class="caption">
        <ScanSearch size={16} />{#if frozen}{t('Preview · select a square to inspect')}{:else}{t(
            'Tap any piece or square to inspect it'
          )}{/if}
      </div>
    </div>
    <div class="reader">
      <div class="tabs" role="group" aria-label={t('Position tools')}>
        {#each ['Last move', 'Inspect', 'Your try', 'Plan'] as name}
          {#if (name !== 'Last move' || last) && (name !== 'Your try' || attempt) && (name !== 'Plan' || !game.isGameOver())}
            <button aria-pressed={tab === name} onclick={() => open(name as Tab)}>{t(name)}</button>
          {/if}
        {/each}
      </div>
      <div class="copy" aria-live="polite">
        {#if tab === 'Inspect'}
          {#if selected && info}
            <h3>
              {t(info.piece ? color(info.color) + ' ' + names[info.piece.type] : 'Empty square')} · {selected}
            </h3>
            {#if info.piece}
              <div class="tabs mini">
                <button aria-pressed={!outgoing} onclick={() => (outgoing = false)}>
                  {t('Who targets it?')}
                </button>
                <button aria-pressed={outgoing} onclick={() => (outgoing = true)}>
                  {t('What it covers')}
                </button>
              </div>
            {/if}
            {#if outgoing}
              <p><b class="red">{t('Attacks')}</b> {t(list(view, info.targets) || 'No enemy pieces')}</p>
              <p>
                <b class="green">{t('Guards')}</b>
                {t(list(view, info.protectedSquares) || 'No friendly pieces')}
              </p>
              <p><b>{t('Empty squares')}</b> {t(info.empty.join(', ') || 'None')}</p>
            {:else}
              <p>
                <b class="red">
                  {t(info.piece ? 'Attacked by' : color(otherColor(info.color)) + ' controls')}
                </b>
                {t(list(view, info.opponents) || 'None')}
              </p>
              <p>
                <b class="green">{t(info.piece ? 'Defended by' : color(info.color) + ' controls')}</b>
                {t(list(view, info.defenders) || 'None')}
              </p>
              {#if info.piece && info.color === view.turn()}
                <p>
                  <b>{t('Legal destinations')}</b>
                  {t([...new Set(info.legal.map((m) => m.to))].join(', ') || 'No legal move')}
                </p>
              {/if}
            {/if}
            <small>
              {t('Arrows show how pieces cover squares. A pinned piece may be unable to move.')}
            </small>
            <button class="link" onclick={() => open('Inspect')}>
              <ArrowLeft size={14} />{t('All targets on the current board')}
            </button>
          {:else}
            <h3>{t(view.isCheck() ? 'The king is in check' : 'What’s under attack?')}</h3>
            {#each [atRisk, canAttack] as pieces, i}
              <div>
                <b class={i ? 'green' : 'red'}>
                  {t(color(i ? otherColor(view.turn()) : view.turn()))}
                  {t('pieces under attack')}
                </b>
                <div class="chips">
                  {#each pieces as row}
                    <button onclick={() => inspect(row.square)}>
                      {t(list(view, [row.square]))}
                      <ChevronRight size={14} />
                    </button>
                  {:else}<p>{t('None')}</p>{/each}
                </div>
              </div>
            {/each}
            <small>
              {t('Check the defenders before capturing. An attacked piece can still be safe.')}
            </small>
          {/if}
        {:else if current}
          <div class="kicker">
            {tab === 'Your try'
              ? 'What if you played this?'
              : tab === 'Last move'
                ? 'What changed'
                : (lesson ? 'Lesson line' : 'Stockfish line') +
                  ' · ' +
                  (step + 1) +
                  ' of ' +
                  suggestions.length}
          </div>
          <h3>{t(color(current.color))} · {current.san}</h3>
          <p>{t(describeMove(current))}</p>
          <div class="idea">
            <Lightbulb size={17} />
            <p>
              {t(
                tab === 'Plan' && !step && explanation
                  ? explanation
                  : tab === 'Your try' && consequence
                    ? consequence
                    : meaning(current)
              )}
            </p>
          </div>
          <div class="tabs">
            <button aria-pressed={before} onclick={() => (before = true)}>{t('Before')}</button>
            <button aria-pressed={!before} onclick={() => (before = false)}>{t('After')}</button>
          </div>
          {#if tab === 'Plan'}
            <div class="paging">
              <button
                class="link"
                disabled={!step}
                onclick={() => {
                  step--;
                  before = true;
                }}
              >
                <ArrowLeft size={15} />{t('Previous')}
              </button>
              <button
                class="link"
                disabled={step + 1 >= suggestions.length}
                onclick={() => {
                  step++;
                  before = true;
                }}
              >
                {t('Next move')}<ArrowRight size={15} />
              </button>
            </div>
          {:else if !game.isGameOver()}
            <button class="link" onclick={() => open('Plan')}>
              {t('See the plan')}
              <ArrowRight size={16} />
            </button>
          {/if}
        {:else}
          <h3>{t('No continuation available')}</h3>
          <p>{t('Use Inspect to check which pieces are attacked and defended.')}</p>
        {/if}
      </div>
      <button class="primary w-full" onclick={close}>
        {t('Back to board')}
        <ArrowRight size={17} />
      </button>
    </div>
  </div>
</div>

<style>
  .walk {
    overflow: auto;
    font-size: 14px;
    line-height: 1.5;
    padding: 2px;
  }
  .summary,
  .tabs,
  .caption,
  .paging,
  .chips,
  .chips button,
  .idea {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .summary {
    color: var(--body-text);
    font-weight: 700;
    flex-wrap: wrap;
    font-size: 13px;
    margin: 4px 0 16px;
    gap: 6px 18px;
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(310px, 39%);
    gap: 24px;
  }
  .diagram {
    max-width: 62dvh;
    margin: auto;
    width: 100%;
  }
  .caption {
    font-size: 13px;
    color: var(--muted);
    justify-content: center;
    margin-top: 9px;
  }
  .reader,
  .copy {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .copy {
    flex: 1;
    gap: 11px;
  }
  .kicker {
    font-size: 12px;
    letter-spacing: 0.04em;
    font-weight: 750;
    color: var(--primary);
  }
  .tabs {
    background: var(--soft);
    border-radius: 11px;
    padding: 4px;
    gap: 3px;
  }
  .tabs button {
    flex: 1;
    padding: 7px 0;
    border-radius: 8px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 700;
  }
  .tabs button[aria-pressed='true'] {
    color: var(--primary);
    background: var(--surface);
    box-shadow: 0 1px 3px #14392a26;
  }
  .mini button {
    font-size: 12px;
  }
  h3 {
    font-size: 20px;
  }
  .paging {
    justify-content: space-between;
  }
  .chips {
    flex-wrap: wrap;
    margin-top: 6px;
  }
  .chips button {
    padding: 6px 10px;
    background: var(--soft);
    border-radius: 9px;
    font-weight: 650;
  }
  .chips button:hover {
    background: var(--tint);
  }
  .red,
  .green,
  b {
    display: block;
    font-weight: 750;
  }
  .red {
    color: var(--danger);
  }
  .green {
    color: var(--primary);
  }
  small {
    font-size: 13px;
    color: var(--muted);
  }
  .idea {
    align-items: flex-start;
    background: var(--tint);
    padding: 13px;
    border-radius: 12px;
  }
  .idea :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--primary);
  }
  @media (max-width: 740px) {
    .walk {
      line-height: 1.36;
    }
    .layout {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .diagram {
      max-width: min(32dvh, 380px);
    }
    .summary {
      font-size: 12px;
      gap: 4px 10px;
      margin: 0 0 10px;
    }
    .reader,
    .copy {
      gap: 8px;
    }
    h3 {
      font-size: 17px;
    }
    .caption {
      font-size: 12px;
    }
    .tabs button {
      font-size: 12px;
    }
    .idea {
      padding: 9px;
    }
  }
</style>
