<script lang="ts">
  import SkillList from './SkillList.svelte';
  import { reportFailure } from './diagnostics';
  import Reflection from './Reflection.svelte';
  import { questionFor, type Question } from './reflection';
  import { onMount, untrack } from 'svelte';
  import { Chess, type Move } from 'chess.js';
  import {
    ArrowRight,
    ChevronRight,
    Eye,
    Lightbulb,
    RotateCcw,
    History,
    Target,
    ListChecks,
    ArrowDownUp,
    Crosshair,
    BookOpen
  } from '@lucide/svelte';
  import Board from './Board.svelte';
  import { Engine, asMove, review, type Evaluation } from './engine';
  import { names } from './book';
  import { describeMove } from './notation';
  import {
    boardAt,
    gamePositions,
    groups,
    label,
    matchingGroup,
    motifs,
    session,
    themeFor,
    type PracticeStats,
    type Puzzle
  } from './practice';
  let {
    request,
    visible,
    palette,
    ask,
    games,
    stats,
    today,
    onAttempt,
    onFinish,
    sound,
    coords,
    dots,
    openings,
    playBot
  }: {
    request: { exercise?: number | 'games' | 'mix'; puzzle?: Puzzle };
    visible: boolean;
    palette: string[];
    ask: boolean;
    games: Parameters<typeof gamePositions>[0];
    stats: PracticeStats;
    today: string;
    onAttempt: (p: Puzzle, clean: boolean) => void;
    onFinish: (p: Puzzle) => void;
    sound: (capture?: boolean, retry?: boolean) => void;
    coords: boolean;
    dots: boolean;
    openings: () => void;
    playBot: () => void;
  } = $props();
  const engine = new Engine();
  let question = $state.raw<Question>();
  let puzzles = $state.raw<Puzzle[]>([]);
  let saved = $derived(gamePositions(games));
  let loadError = $state(false);
  let loading = $state(true);
  async function load() {
    loadError = false;
    loading = true;
    try {
      const res = await fetch('/puzzles.json');
      if (!res.ok) throw Error();
      puzzles = await res.json();
    } catch {
      reportFailure('puzzles-error');
      loadError = true;
    } finally {
      loading = false;
    }
  }
  onMount(() => {
    void load();

    return () => {
      token++;
      engine.close();
    };
  });
  let reversed = $state(false),
    attacks = $state(false);
  let handled: typeof request | undefined;
  $effect(() => {
    const next = request;
    if (loading || busy || handled === next || !visible || (loadError && !next.puzzle)) return;
    handled = next;
    untrack(() => {
      if (next.puzzle) {
        saveSet();
        start('Retry move', [next.puzzle]);
      } else if (next.exercise !== undefined) selectSet(next.exercise);
    });
  });
  export function shortcut(key: string) {
    if (key === 'a') attacks = !attacks;
    if (key === 'f') reversed = !reversed;
    if (key === 'h') show(false);
    if (key === 'escape') {
      menu = false;
      if (hint || pieceHint) show(!!hint);
    }
  }
  let count = $derived(stats.day === today ? stats.today.length : 0);
  let due = $derived(
    [...puzzles, ...saved].filter((p) => (stats.log[p.id]?.due ?? Infinity) <= Date.now()).length
  );
  let queue = $state.raw<Puzzle[]>([]);
  let index = $state(0);
  let item = $derived(queue[index]);
  let ply = $state(0);
  let result = $state.raw<Move>();
  let board = $derived(result ? new Chess(result.after) : item ? boardAt(item, ply) : new Chess());
  let bottom = $derived(item ? boardAt(item, item.mistake ? 0 : 1).turn() : 'w');
  let expected = $state.raw<Move>();
  let baseline = $state.raw<Evaluation>();
  let busy = $state(false);
  let error = $state(false);
  let assisted = $state(false);
  let failed = $state.raw<Move>();
  let hint = $state.raw<Move>();
  let pieceHint = $state(false);
  let detail = $state('');
  let selection = $state('');
  let misses = $state.raw<Puzzle[]>([]);
  let correct = $state(0);
  let token = 0;
  let sessionName = $state('');
  let prompt = $derived(
    item?.mistake
      ? 'Improve your move'
      : item?.themes.includes('mateIn1')
        ? 'Find mate in one'
        : ply > 1
          ? 'Finish the sequence'
          : 'Find the best move'
  );
  let topic = $derived(item ? themeFor(item) : '');
  let summary = $derived(queue.length > 0 && !item);
  let logMoves = $derived(item ? boardAt(item, ply).history() : []);
  let last = $derived(board.history({ verbose: true }).at(-1));
  let focusHint = $derived(groups.find((g) => g.name === sessionName)?.hint);
  function reset() {
    question = undefined;
    token++;
    engine.close();
    busy = false;
    error = false;
    result = undefined;
    baseline = undefined;
    failed = undefined;
    hint = undefined;
    pieceHint = false;
    expected = undefined;
    detail = '';
    selection = '';
    assisted = false;
  }
  async function setup() {
    reset();
    reversed = false;
    attacks = false;
    if (!item) return;
    ply = item.mistake ? 0 : 1;
    if (!item.mistake) {
      expected = asMove(board, item.moves[ply]);
      return;
    }
    const id = token;
    busy = true;
    try {
      const [line] = await engine.search(item.fen);
      if (id !== token) return;
      baseline = line;
      expected = asMove(board, line.pv[0]);
      if (!expected) error = true;
    } catch {
      if (id === token) error = true;
    } finally {
      if (id === token) busy = false;
    }
  }
  type SetKey = number | 'mix' | 'games' | 'review';
  let menu = $state(false);
  const skillDetails = $derived(
    groups.map((_, n) => {
      const pool = puzzles.filter((p) => matchingGroup(p, n));
      const tried = pool.filter((p) => stats.log[p.id]);
      return tried.length
        ? tried.filter((p) => stats.log[p.id].streak > 0).length + ' of ' + tried.length + ' unaided'
        : pool.length + ' puzzles';
    })
  );
  // Switching topics in an open practice session preserves the exact puzzle and any help used.
  function snapshot() {
    return {
      reversed,
      attacks,
      queue,
      index,
      misses,
      correct,
      ply,
      expected,
      baseline,
      result,
      assisted,
      failed,
      hint,
      pieceHint,
      detail
    };
  }
  const paused = new Map<string, ReturnType<typeof snapshot>>();
  function saveSet() {
    if (item && !busy && !error) paused.set(sessionName, snapshot());
  }
  function selectSet(group: SetKey) {
    const name =
      typeof group === 'number'
        ? groups[group].name
        : group === 'games'
          ? 'Game review'
          : group === 'review'
            ? 'Review'
            : 'Mixed practice';
    menu = false;
    if (item && name === sessionName) return;
    saveSet();
    const stored = paused.get(name);
    if (stored) {
      paused.delete(name);
      reset();
      sessionName = name;
      ({
        reversed,
        attacks,
        queue,
        index,
        misses,
        correct,
        ply,
        expected,
        baseline,
        result,
        assisted,
        failed,
        hint,
        pieceHint,
        detail
      } = stored);
    } else start(name, session(puzzles, saved, stats, group));
  }
  function start(name: string, items: Puzzle[]) {
    sessionName = name;
    queue = items;
    index = 0;
    correct = 0;
    misses = [];
    void setup();
  }
  function back() {
    saveSet();
    menu = false;
    reset();
    queue = [];
  }
  function mark() {
    if (!assisted) {
      assisted = true;
      onAttempt(item, false);
      misses = [...misses, item];
    }
  }
  function show(reveal: boolean) {
    if (!expected || busy || result) return;
    if (reveal ? !!hint : pieceHint) {
      hint = undefined;
      pieceHint = false;
      detail = '';
      return;
    }
    mark();
    failed = undefined;
    pieceHint = !reveal;
    hint = reveal ? expected : undefined;
    detail = reveal
      ? 'Play ' + expected.san + ' from ' + expected.from + ' to ' + expected.to + '.'
      : 'Look at the ' +
        names[expected.piece] +
        ' on ' +
        expected.from +
        '. ' +
        (motifs[topic] ?? focusHint ?? 'Consider checks, captures and threats.');
  }
  function next() {
    if (!result) mark();
    index++;
    void setup();
  }
  async function play(m: Move) {
    if (!expected || busy || result) return;
    const id = token;
    busy = true;
    hint = undefined;
    pieceHint = false;
    failed = undefined;
    detail = '';
    let accepted = m.lan === expected.lan || m.san.endsWith('#');
    if (baseline) {
      try {
        const after = new Chess(m.after).isGameOver() ? undefined : (await engine.search(m.after))[0];
        if (id !== token) return;
        const score = review(m, baseline, after);
        accepted = accepted || !score.bad;
        if (!accepted && ask) question = questionFor(m, { ...score, retry: true }, baseline, after);
        detail = accepted
          ? 'In the game you played ' + item.mistake + '. ' + score.text
          : score.consequence || 'Look for a stronger move.';
      } catch {
        if (id === token) {
          busy = false;
          error = true;
        }
        return;
      }
    }
    if (!accepted) {
      mark();
      failed = m;
      busy = false;
      sound(false, true);
      if (!detail) {
        const next = new Chess(m.after);
        detail = next.isDraw()
          ? 'That ends the game in a draw. Look for a win.'
          : 'Check what your opponent can do after ' + m.san + '. Try a different move.';
        if (!next.isGameOver()) {
          try {
            const [reply] = await engine.search(m.after, 9);
            const response = asMove(next, reply.pv[0]);
            if (token === id && failed === m && response)
              detail =
                'One possible reply to ' +
                m.san +
                ' is ' +
                response.san +
                '. ' +
                describeMove(response) +
                ' Try again.';
          } catch {
            /* The stored solution still works without analysis. */
          }
        }
      }
      return;
    }
    sound(!!m.captured);
    if (!item.mistake && ply + 1 < item.moves.length && !m.san.endsWith('#')) {
      ply++;
      expected = undefined;
      await new Promise((resolve) => setTimeout(resolve, 450));
      if (id !== token) return;
      ply++;
      expected = asMove(board, item.moves[ply]);
      sound(!!board.history({ verbose: true }).at(-1)?.captured);
      busy = false;
      return;
    }
    if (!assisted) {
      onAttempt(item, true);
      correct++;
    }
    onFinish(item);
    result = m;
    busy = false;
    if (!detail)
      detail =
        motifs[topic] ??
        focusHint ??
        'Trace the moves again. Notice what changed after each check, capture or threat.';
  }
</script>

{#if visible}
  <main class="practice-view" style:--light={palette[0]} style:--dark={palette[1]}>
    {#if question}<Reflection {bottom} {question} done={() => (question = undefined)} />{/if}
    <div class={['practice', { 'in-session': item || summary, menu }]}>
      <aside class="topics" aria-label="Practice topics">
        <div class="list-heading">
          <ListChecks size={19} />
          <h3>Practice list</h3>
        </div>
        {#if item || summary}
          <button
            class="topic"
            disabled={busy || loading}
            aria-pressed={sessionName === 'Mixed practice' && !!item}
            onclick={() => selectSet('mix')}
          >
            <Target size={17} />Daily five
          </button>
          {#if saved.length}<button
              class="topic"
              disabled={busy}
              aria-pressed={sessionName === 'Game review' && !!item}
              onclick={() => selectSet('games')}
            >
              <History size={17} />Your mistakes
            </button>{/if}
          {#if due || sessionName === 'Review'}<button
              class="topic"
              disabled={busy || !due}
              aria-pressed={sessionName === 'Review' && !!item}
              onclick={() => selectSet('review')}
            >
              <RotateCcw size={17} />Due for review
            </button>{/if}
        {/if}
        <h4>Focus on a skill</h4>
        <SkillList
          open={selectSet}
          active={item ? sessionName : ''}
          details={skillDetails}
          disabled={loading || busy}
        />
        {#if item || summary}<button class="link overview" disabled={busy} onclick={back}>
            ‹ Practice menu
          </button>{/if}
      </aside>
      <div class="practice-main">
        {#if item}
          <div class="workspace">
            <div class="puzzle-board">
              <div class="session-bar">
                <button class="link change-topic" disabled={busy} onclick={() => (menu = !menu)}>
                  {menu ? 'Hide list' : 'Switch skill'}
                </button>
                <strong>Position {index + 1} of {queue.length}</strong>
                <span>
                  <button
                    class={['icon', { lit: attacks }]}
                    aria-pressed={attacks}
                    aria-label="Toggle attacks"
                    onclick={() => (attacks = !attacks)}
                  >
                    <Crosshair />
                  </button>
                  <button class="icon" aria-label="Flip board" onclick={() => (reversed = !reversed)}>
                    <ArrowDownUp />
                  </button>
                </span>
              </div>
              <Board
                game={board}
                bottom={reversed ? (bottom === 'w' ? 'b' : 'w') : bottom}
                {coords}
                {dots}
                {play}
                missedMove={failed}
                {hint}
                hintSquare={pieceHint ? expected?.from : undefined}
                {attacks}
                onSelection={(message) => (selection = message)}
                disabled={busy || !!result || !expected || error}
              />
              <div class="board-bottom">
                <strong>
                  <i class={{ black: bottom === 'b' }}></i>{bottom === 'w' ? 'White' : 'Black'}
                  {result ? '' : 'to move'}
                </strong>
                <span>
                  {selection && !result
                    ? selection
                    : result
                      ? 'Solved'
                      : item.mistake
                        ? 'From your game'
                        : 'Difficulty ' + item.rating}
                </span>
              </div>
            </div>
            <div class="instructions">
              <div class="hero">
                <h2 class="set-name">{sessionName === 'Mixed practice' ? 'Daily five' : sessionName}</h2>
                <div class="progress">Position {index + 1} of {queue.length}</div>
              </div>
              <div class="set-content">
                <div class="steps" aria-label="Set progress">
                  {#each queue as _, i}<span
                      class={{
                        filled: i < index || (i === index && !!result),
                        current: i === index && !result
                      }}
                    ></span>{/each}
                </div>

                <h2 class="prompt">
                  {error
                    ? 'Analysis unavailable'
                    : result
                      ? result.san + (result.san.endsWith('#') ? ' · Checkmate' : ' · Solved')
                      : failed
                        ? 'Try again · ' + failed.san
                        : busy
                          ? 'Thinking…'
                          : prompt}
                </h2>
                {#if !item.mistake}
                  <p class="moves">{logMoves.join(' ')}{result ? ' ' + result.san : ''}</p>
                {/if}
                <div class={['explanation', { miss: !!failed }]} aria-live="polite">
                  <img src="/coach.svg" alt="" />
                  <div>
                    {#if result}<strong>{item.mistake ? 'Game review' : label(topic)}</strong>{/if}
                    <p>
                      {error
                        ? 'Try the local engine again or skip this position.'
                        : detail ||
                          (item.mistake
                            ? 'You had a better option here. What is your opponent threatening?'
                            : (last ? describeMove(last) + ' ' : '') +
                              (focusHint ?? 'Check both sides for checks, captures and threats.'))}
                    </p>
                  </div>
                </div>

                {#if result}
                  <p class="muted">
                    {assisted ? 'Saved for another try.' : 'Solved without help.'}
                    {correct} of {index + 1} without help.
                  </p>
                  <button class="primary w-full" onclick={next}>
                    {index + 1 < queue.length ? 'Next position' : 'See results'}<ArrowRight size={17} />
                  </button>
                {:else}
                  {#if error}<button class="secondary" onclick={setup}>Retry analysis</button>
                  {:else}
                    <div class="flex gap-2">
                      <button
                        class="secondary flex-1"
                        aria-pressed={pieceHint}
                        disabled={busy}
                        onclick={() => show(false)}
                      >
                        <Lightbulb size={16} />{pieceHint ? 'Hide hint' : 'Hint'}
                      </button>
                      <button
                        class="primary flex-1"
                        aria-pressed={!!hint}
                        disabled={busy}
                        onclick={() => show(true)}
                      >
                        <Eye size={16} />{hint ? 'Hide move' : 'Show move'}
                      </button>
                    </div>
                  {/if}
                  <button class="link" disabled={busy} onclick={next}>
                    Skip and review later <ChevronRight size={15} />
                  </button>
                {/if}
              </div>
              <div class="set-footer">
                <span>Today</span><strong>{count} solved</strong><span>{correct} unaided this set</span>
              </div>
            </div>
          </div>
        {:else if summary}
          <div class="summary">
            <div class="eyebrow">{sessionName} complete</div>
            <h2>{correct} of {queue.length} without help</h2>
            <p>
              {misses.length
                ? 'Replay the positions you missed or solved with help.'
                : 'Good work. Now try the same thinking process in a game.'}
            </p>
            {#if misses.length}
              <button class="primary" onclick={() => start('Retry', misses)}>
                <RotateCcw size={17} />Retry {misses.length}
                {misses.length === 1 ? 'position' : 'positions'}
              </button>
            {/if}
            <button class="secondary" onclick={playBot}>Play a bot <ArrowRight size={17} /></button>
            <button class="link" onclick={back}>Practice menu</button>
          </div>
        {:else}
          <div class="daily">
            <div class="eyebrow"><Target size={16} />Daily five</div>
            <h2>{count >= 5 ? 'Daily goal reached' : count + ' of 5 positions solved'}</h2>
            <div class="steps">
              {#each Array(5) as _, i}<span class={{ filled: i < count }}></span>{/each}
            </div>
            <p>Mix tactics, endgames and past mistakes. Difficulty adapts as you solve without hints.</p>
            {#if loadError}
              <button class="secondary" onclick={load}>Retry loading puzzles</button>
            {:else}
              <button class="primary" disabled={loading} onclick={() => selectSet('mix')}>
                {loading ? 'Loading…' : count >= 5 ? 'Another five' : 'Start practice'}<ArrowRight
                  size={17}
                />
              </button>
            {/if}
          </div>
          <div class="practice-menu">
            <button class="game" onclick={() => (saved.length ? selectSet('games') : playBot())}>
              <History size={19} />
              <div>
                <strong>{saved.length ? 'Your mistakes · ' + saved.length : 'Play a bot'}</strong>
                <p>
                  {saved.length
                    ? 'Find a better move in your saved games.'
                    : 'Play a bot to collect missed opportunities.'}
                </p>
              </div>
              <ChevronRight size={18} />
            </button>
            {#if due}<button class="game" onclick={() => selectSet('review')}>
                <RotateCcw size={18} />
                <div>
                  <strong>Due for review · {due}</strong>
                  <p>Missed positions and spaced repetitions.</p>
                </div>
                <ChevronRight size={18} />
              </button>
            {/if}<button class="game" onclick={openings}>
              <BookOpen size={19} />
              <div>
                <strong>Opening essentials</strong>
                <p>Learn setups, early traps and their defenses.</p>
              </div>
              <ChevronRight size={18} />
            </button>
          </div>
          <p class="muted mt-3">
            Switch between skills to pause a set. Your place is saved while this page stays open.
          </p>
        {/if}
      </div>
    </div>
  </main>
{/if}

<style>
  main.practice-view {
    display: block;
  }
  .practice {
    --columns: var(--rail) calc(var(--size) + var(--frame)) minmax(0, 1fr);
    display: grid;
    grid-template-columns: var(--columns);
    gap: var(--space);
    font-size: 14px;
    line-height: 1.5;
  }
  .practice-main,
  .workspace {
    display: contents;
  }
  .topics,
  .puzzle-board,
  .instructions,
  .practice:not(.in-session) .practice-main,
  .summary {
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow);
    min-width: 0;
    height: calc(var(--size) + 2 * var(--player) + 2px);
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--scroll-thumb) transparent;
  }
  .practice:not(.in-session) .practice-main,
  .summary {
    display: block;
    grid-column: 2/-1;
    padding: 28px;
  }
  .summary {
    align-content: center;
    justify-items: center;
    height: auto;
  }
  .topics {
    padding: 14px 12px;
  }
  .list-heading,
  .board-bottom,
  .board-bottom strong,
  .session-bar span,
  .set-footer {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .list-heading {
    margin: 4px 8px 18px;
    color: var(--primary);
  }
  .list-heading h3 {
    color: var(--ink);
  }
  .puzzle-board {
    padding-inline: calc((var(--frame) - 2px) / 2);
  }
  .board-bottom,
  .session-bar {
    justify-content: space-between;
    height: var(--player);
    font-size: 15px;
  }
  .board-bottom span {
    font-size: 13px;
    color: var(--primary);
    font-weight: 650;
  }
  .instructions {
    display: flex;
    flex-direction: column;
    --pad: clamp(16px, 1.6vw, 24px);
  }
  .hero h2 {
    font-size: clamp(21px, 1.8vw, 27px);
    line-height: 1.2;
    max-width: 72%;
  }
  .progress {
    color: var(--primary);
    font-weight: 700;
  }
  .set-content {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: var(--pad);
    font-size: 15px;
  }
  .set-content h2 {
    font-size: 22px;
  }
  .set-footer {
    margin-top: auto;
    border-top: 1px solid var(--border);
    padding: 17px var(--pad);
    font-size: 13px;
    color: var(--muted);
  }
  .set-footer span:last-child {
    margin-left: auto;
  }
  .steps .current {
    background: #73b896;
  }
  h4 {
    margin: 14px 0 8px 8px;
  }
  h4:first-child {
    margin-top: 4px;
  }
  .topic {
    display: flex;
    align-items: center;
    width: 100%;
    gap: 10px;
    padding: 10px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 680;
  }
  .topic:hover {
    background: var(--tint);
  }
  .topic[aria-pressed='true'] {
    background: var(--selected);
    color: var(--primary);
  }
  .overview {
    margin: 8px;
  }
  .change-topic {
    display: none;
  }
  .daily,
  .summary {
    border: 1px solid var(--border);
    background: var(--coach-bg);
    padding: 20px;
    border-radius: 16px;
    display: grid;
    gap: 10px;
  }
  .eyebrow,
  .session-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--primary);
    font-weight: 750;
  }
  .eyebrow {
    text-transform: uppercase;
    letter-spacing: 0.05em;
    font-size: 12px;
  }
  .steps {
    display: flex;
    gap: 5px;
  }
  .steps span {
    height: 6px;
    flex: 1;
    border-radius: 10px;
    background: var(--tint-border);
  }
  .steps .filled {
    background: var(--primary);
  }
  .practice-menu {
    margin-top: 14px;
  }
  .game {
    display: grid;
    grid-template-columns: 22px 1fr 18px;
    gap: 10px;
    text-align: left;
    color: var(--primary);
    width: 100%;
  }
  .game p {
    font-size: 13px;
    color: var(--muted);
    font-weight: 500;
  }
  .game:hover:enabled {
    background: var(--tint);
  }
  .session-bar {
    font-size: 15px;
    color: var(--ink);
  }
  .session-bar span {
    gap: 2px;
  }
  .moves {
    font-weight: 700;
    word-spacing: 5px;
    color: var(--body-text);
  }
  .explanation {
    padding: 14px;
    background: var(--tint);
    border-radius: 12px;
    display: flex;
    align-items: flex-start;
    gap: 11px;
  }
  .explanation img {
    width: 40px;
  }
  .explanation.miss {
    background: var(--danger-bg);
    color: var(--danger);
  }
  .instructions button {
    padding-inline: 8px;
    font-size: 14px;
  }
  @media (max-width: 1199px) {
    .practice {
      grid-template-columns: calc(var(--size) + var(--frame)) minmax(0, 1fr);
    }
    .topics {
      display: none;
      grid-column: 1/-1;
      height: auto;
    }
    .practice:not(.in-session) .topics,
    .menu .topics {
      display: block;
      max-height: 38dvh;
    }
    .practice:not(.in-session) .practice-main,
    .summary {
      grid-column: 1/-1;
      height: auto;
    }
    .change-topic {
      display: flex;
    }
  }
  @media (max-width: 960px) {
    .practice {
      display: flex;
      flex-direction: column;
    }
    .puzzle-board,
    .instructions {
      height: auto;
    }
    .topics {
      order: 0;
    }
    .hero {
      height: 82px;
      min-height: 82px;
      gap: 4px;
    }
    .set-content {
      gap: 10px;
    }
    .session-bar,
    .board-bottom {
      font-size: 13px;
    }
    .set-content h2 {
      font-size: 19px;
    }
    .explanation {
      font-size: 14px;
      padding: 10px;
    }
    .explanation img {
      width: 32px;
    }
    .session-bar strong {
      font-size: 12px;
    }
    .practice:not(.in-session) .practice-main,
    .summary {
      padding: 15px;
    }
    .session-bar .icon {
      width: 28px;
    }
  }
</style>
