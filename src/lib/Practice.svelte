<script lang="ts">
  import { t } from './i18n.svelte';
  import EndgameMenu from './EndgameMenu.svelte';
  import { endings, endgameLessons, reachesGoal, explainEnding } from './endgames';
  import SkillList from './SkillList.svelte';
  import { reportFailure } from './diagnostics';
  import Reflection from './Reflection.svelte';
  import { questionFor, type Question } from './reflection';
  import { onMount, untrack, type Snippet } from 'svelte';
  import { Chess, type Move } from 'chess.js';
  import {
    ArrowRight,
    ChevronRight,
    Eye,
    Lightbulb,
    Undo2,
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
  import { purpose } from './lineInsight';
  import { describeMove } from './notation';
  import {
    boardAt,
    endgameIndex,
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
    ask = $bindable(),
    showTips,
    tipsToggle,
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
    showTips: boolean;
    tipsToggle: Snippet;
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
    if (busy || handled === next || !visible) return;
    if (next.exercise !== endgameIndex && !next.puzzle && (loading || loadError)) return;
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

  let choosingEnding = $state(false);
  let coaching = $state(true);
  let count = $derived(stats.day === today ? stats.today.length : 0);
  let due = $derived(
    [...puzzles, ...saved, ...endgameLessons].filter(
      (p) => (stats.log[p.id]?.due ?? Infinity) <= Date.now()
    ).length
  );
  let queue = $state.raw<Puzzle[]>([]);
  let index = $state(0);
  let item = $derived(queue[index]);
  let ply = $state(0);
  let result = $state.raw<Move>();
  let lesson = $derived(item?.lesson);
  let branch = $state.raw<string[]>();
  let board = $derived.by(() => {
    if (result) return new Chess(result.after);
    const game = item ? boardAt(item, ply) : new Chess();
    for (const move of branch ?? []) game.move(move);
    return game;
  });
  let outcome = $derived(branch ? explainEnding(board) : '');
  let bottom = $derived(item ? boardAt(item, item.mistake || lesson ? 0 : 1).turn() : 'w');
  let expected = $state.raw<Move>();
  let baseline = $state.raw<Evaluation>();
  let busy = $state(false);
  let error = $state(false);
  let assisted = $state(false);
  let attempt = $state.raw<{ move: Move; bad: boolean }>();
  let hint = $state.raw<Move>();
  let pieceHint = $state(false);
  let detail = $state('');
  let selection = $state('');
  let misses = $state.raw<Puzzle[]>([]);
  let correct = $state(0);
  let token = 0;
  let sessionName = $state('');
  let puzzleBoard = $state<HTMLDivElement>();
  let firstPly = $derived(item?.mistake || lesson ? 0 : 1);
  let prompt = $derived(
    lesson
      ? lesson.title
      : item?.mistake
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
    branch = undefined;
    question = undefined;
    token++;
    engine.close();
    busy = false;
    error = false;
    result = undefined;
    baseline = undefined;
    attempt = undefined;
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
    ply = firstPly;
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
      if (groups[n].guided) return endgameLessons.length + ' lessons · ' + pool.length + ' puzzles';
      return tried.length
        ? tried.filter((p) => stats.log[p.id].streak > 0).length + ' of ' + tried.length + ' unaided'
        : pool.length + ' puzzles';
    })
  );
  // Switching topics in an open practice session preserves the exact puzzle and any help used.
  function snapshot() {
    return {
      branch,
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
      attempt,
      hint,
      pieceHint,
      detail
    };
  }
  const paused = new Map<string, ReturnType<typeof snapshot>>();
  function saveSet() {
    if (item && !busy && !error) paused.set(sessionName, snapshot());
  }
  function showEndgames() {
    back();
    choosingEnding = true;
    window.scrollTo(0, 0);
  }
  function selectSet(group: SetKey, randomEndgames = false) {
    if (group === endgameIndex && !randomEndgames) return showEndgames();
    const name =
      typeof group === 'number'
        ? groups[group].name
        : group === 'games'
          ? 'Game review'
          : group === 'review'
            ? 'Review'
            : 'Mixed practice';
    openSet(name, () =>
      session(group === 'review' ? [...puzzles, ...endgameLessons] : puzzles, saved, stats, group)
    );
  }
  function openEnding(set: (typeof endings)[number], at?: number) {
    if (at !== undefined) paused.delete(set.name);
    openSet(set.name, () => (at === undefined ? set.positions : [set.positions[at]]));
  }
  function openSet(name: string, items: () => Puzzle[]) {
    choosingEnding = false;
    menu = false;
    if (item && name === sessionName) return;
    window.scrollTo(0, 0);
    saveSet();
    const stored = paused.get(name);
    if (stored) {
      paused.delete(name);
      reset();
      sessionName = name;
      ({
        branch,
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
        attempt,
        hint,
        pieceHint,
        detail
      } = stored);
    } else start(name, items());
  }
  function start(name: string, items: Puzzle[]) {
    choosingEnding = false;
    sessionName = name;
    queue = items;
    index = 0;
    correct = 0;
    misses = [];
    void setup();
  }
  function back() {
    choosingEnding = false;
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
  function revealBoard() {
    if (puzzleBoard && puzzleBoard.getBoundingClientRect().top < 0)
      puzzleBoard.scrollIntoView({ block: 'nearest' });
  }
  function undoStep() {
    if (busy || result || !item || (!attempt && ply === firstPly)) return;
    // An incorrect attempt is already rolled back. Preserve the previous correct move.
    if (!attempt) ply -= 2;
    setBranch();
    selection = '';
    if (!item.mistake) expected = asMove(board, item.moves[ply]);
    revealBoard();
  }
  function show(reveal: boolean) {
    if (!expected || busy || result || branch) return;
    if (reveal ? !!hint : pieceHint) {
      hint = undefined;
      pieceHint = false;
      detail = '';
      return;
    }
    revealBoard();
    mark();
    attempt = undefined;
    pieceHint = !reveal;
    hint = reveal ? expected : undefined;
    detail = reveal
      ? 'Play ' + expected.san + ' from ' + expected.from + ' to ' + expected.to + '.'
      : 'Look at the ' +
        names[expected.piece] +
        ' on ' +
        expected.from +
        '. ' +
        (lesson?.steps[ply / 2] ??
          motifs[topic] ??
          focusHint ??
          'Consider checks, captures and threats.');
  }
  function next() {
    if (!result) mark();
    index++;
    void setup();
  }
  function setBranch(moves?: string[]) {
    token++;
    engine.close();
    branch = moves;
    busy = false;
    error = false;
    hint = undefined;
    pieceHint = false;
    attempt = undefined;
    detail = '';
  }
  function explore() {
    const move = attempt?.move;
    setBranch([]);
    if (move) void playBranch(move);
  }
  async function playBranch(move: Move) {
    if (!branch || busy || outcome) return;
    const id = token;
    branch = [...branch, move.lan];
    sound(!!move.captured);
    if (board.isGameOver()) return;
    busy = true;
    try {
      const [reply] = await engine.search(board.fen(), 13);
      if (id !== token) return;
      const answer = asMove(board, reply.pv[0]);
      if (!answer) throw Error('Missing reply');
      branch = [...branch, answer.lan];
      sound(!!answer.captured);
    } catch {
      if (id === token) error = true;
    } finally {
      if (id === token) busy = false;
    }
  }
  async function play(m: Move) {
    if (branch) return playBranch(m);
    if (!expected || busy || result) return;
    const id = token;
    busy = true;
    hint = undefined;
    pieceHint = false;
    attempt = undefined;
    detail = '';
    let accepted = m.lan === expected.lan || (lesson ? reachesGoal(m) : m.san.endsWith('#'));
    // A stored continuation can only advance from its own position. Check
    // alternatives separately before recording a miss or sounding a warning.
    let bad = false;
    if (!accepted && !baseline) {
      const next = new Chess(m.after);
      const capture = lesson && next.moves({ verbose: true }).find((reply) => reply.captured);
      if (next.isDraw()) {
        bad = true;
        detail = lesson ? explainEnding(next) : 'That ends the game in a draw. Look for a win.';
      } else if (capture) {
        bad = true;
        detail = 'The king can capture your ' + names[capture.captured!] + ' on ' + capture.to + '.';
      } else if (!lesson && item.themes.includes('mateIn1')) {
        bad = true;
        detail = 'Your opponent still has a legal reply. Find a check that ends the game here.';
      } else {
        try {
          const [before] = await engine.search(m.before);
          if (id !== token) return;
          const [after] = await engine.search(m.after);
          if (id !== token) return;
          const score = review(m, before, after);
          bad = !!score.bad;
          detail = bad ? score.consequence || score.text : score.grade + '. ' + purpose(m);
        } catch {
          if (id !== token) return;
          detail = 'Stockfish is unavailable, so this move won’t be graded.';
        }
        if (!bad)
          detail += lesson
            ? ' Follow the lesson from the same position or play out your idea.'
            : ' Find the puzzle continuation from the same position.';
      }
    }
    if (baseline) {
      try {
        const after = new Chess(m.after).isGameOver() ? undefined : (await engine.search(m.after))[0];
        if (id !== token) return;
        const score = review(m, baseline, after);
        accepted = accepted || !score.bad;
        bad = !accepted;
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
      if (bad) mark();
      attempt = { move: m, bad };
      busy = false;
      sound(!!m.captured, bad);
      return;
    }
    sound(!!m.captured);
    if (
      !item.mistake &&
      ply + 1 < item.moves.length &&
      !m.san.endsWith('#') &&
      !(lesson && m.promotion)
    ) {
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
        (lesson &&
          (m.lan === expected.lan
            ? lesson.takeaway
            : m.promotion
              ? 'Your promotion is safe. The king cannot capture your new piece.'
              : explainEnding(board))) ||
        (motifs[topic] ??
          focusHint ??
          'Trace the moves again. Notice what changed after each check, capture or threat.');
  }
</script>

{#if visible}
  <main class="practice-view" style:--light={palette[0]} style:--dark={palette[1]}>
    {#if question}<Reflection {bottom} {question} bind:ask done={() => (question = undefined)} />{/if}
    <div class={['practice', { 'in-session': item || summary, menu, choosingEnding }]}>
      <aside class="topics" aria-label={t('Practice topics')}>
        <div class="list-heading">
          <ListChecks size={19} />
          <h3>{t('Practice list')}</h3>
        </div>
        {#if item || summary || choosingEnding}
          <button
            class="topic"
            disabled={busy || loading || loadError}
            aria-pressed={sessionName === 'Mixed practice' && !!item}
            onclick={() => selectSet('mix')}
          >
            <Target size={17} />{t('Daily five')}
          </button>
          {#if saved.length}<button
              class="topic"
              disabled={busy}
              aria-pressed={sessionName === 'Game review' && !!item}
              onclick={() => selectSet('games')}
            >
              <History size={17} />{t('Your mistakes')}
            </button>{/if}
          {#if due || sessionName === 'Review'}<button
              class="topic"
              disabled={busy || !due}
              aria-pressed={sessionName === 'Review' && !!item}
              onclick={() => selectSet('review')}
            >
              <RotateCcw size={17} />{t('Due for review')}
            </button>{/if}
        {/if}
        <h4>{t('Focus on a skill')}</h4>
        <SkillList
          open={selectSet}
          active={choosingEnding || lesson ? 'Endgames' : item ? sessionName : ''}
          details={skillDetails}
          disabled={loading || busy || loadError}
        />
        {#if item || summary || choosingEnding}<button
            class="link overview"
            disabled={busy}
            onclick={back}
          >
            {t('‹ Practice menu')}
          </button>{/if}
      </aside>
      <div class="practice-main">
        {#if choosingEnding}
          <button class="link change-topic" onclick={back}>{t('‹ Practice menu')}</button>
          <EndgameMenu
            {stats}
            open={openEnding}
            count={puzzles.filter((p) => matchingGroup(p, endgameIndex)).length}
            resume={(name) => paused.has(name)}
            puzzles={() => selectSet(endgameIndex, true)}
          />
        {:else if item}
          <div class="workspace">
            <div class="puzzle-board" bind:this={puzzleBoard}>
              <div class="session-bar">
                <button class="link change-topic" disabled={busy} onclick={() => (menu = !menu)}>
                  {t(menu ? 'Hide list' : 'Switch skill')}
                </button>
                {#if lesson}<button class="link" disabled={busy} onclick={showEndgames}>
                    {t('‹ Endgames')}
                  </button>
                {:else}<strong>{t('Position')} {index + 1} {t('of')} {queue.length}</strong>{/if}
                <span>
                  <button
                    class={['icon', { lit: attacks }]}
                    aria-pressed={attacks}
                    aria-label={t('Toggle attacks')}
                    onclick={() => (attacks = !attacks)}
                  >
                    <Crosshair />
                  </button>
                  <button
                    class="icon"
                    aria-label={t('Flip board')}
                    onclick={() => (reversed = !reversed)}
                  >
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
                missedMove={attempt?.bad ? attempt.move : undefined}
                {hint}
                hintSquare={pieceHint ? expected?.from : undefined}
                {attacks}
                onSelection={(message) => (selection = message)}
                disabled={busy || !!result || !expected || error || !!outcome}
              />
              <div class="board-bottom">
                <strong>
                  <i class={{ black: bottom === 'b' }}></i>{#if result || outcome || busy}
                    {t(bottom === 'w' ? 'White' : 'Black')}
                    {#if busy && !result && !outcome}
                      {t('· thinking…')}{/if}
                  {:else}
                    {t(bottom === 'w' ? 'White to move' : 'Black to move')}
                  {/if}
                </strong>
                <span>
                  {t(
                    selection && !result
                      ? selection
                      : result
                        ? 'Solved'
                        : branch
                          ? 'Free play'
                          : lesson
                            ? lesson.goal === 'mate'
                              ? 'Goal · Checkmate'
                              : 'Promote safely'
                            : item.mistake
                              ? 'From your game'
                              : 'Difficulty ' + item.rating
                  )}
                </span>
              </div>
            </div>
            <div class="instructions">
              <div class="hero">
                <h2 class="set-name">
                  {t(sessionName === 'Mixed practice' ? 'Daily five' : sessionName)}
                </h2>
                <div class={['progress', { duplicate: !lesson }]}>
                  {t('Position')}
                  {index + 1}
                  {t('of')}
                  {queue.length}
                </div>
              </div>
              <div class="set-content">
                <div class="steps" aria-label={t('Set progress')}>
                  {#each queue as _, i}<span
                      class={{
                        filled: i < index || (i === index && !!result),
                        current: i === index && !result
                      }}
                    ></span>{/each}
                </div>

                {#if branch}
                  <div class="feedback-heading">
                    <h2 class="prompt">
                      {t(
                        error
                          ? 'Analysis unavailable'
                          : outcome
                            ? board.isCheckmate()
                              ? 'Checkmate'
                              : 'Draw'
                            : busy
                              ? 'Stockfish is thinking…'
                              : 'Play it out'
                      )}
                    </h2>
                    {#if outcome}{@render tipsToggle()}{/if}
                  </div>
                  {#if !outcome || showTips}
                    <div class="explanation" aria-live="polite">
                      <img src="/coach.svg" alt="" />
                      <p>
                        {t(
                          error
                            ? 'Undo your move to try again, or return to the guided example.'
                            : outcome ||
                                'Try any legal move against Stockfish. Your lesson is paused and your score stays the same.'
                        )}
                      </p>
                    </div>
                  {/if}
                  <p class="moves">{board.history().slice(-10).join(' ')}</p>
                  <div class="branch-actions move-controls">
                    <button class="primary" onclick={() => setBranch()}>{t('Back to lesson')}</button>
                    <button
                      class="secondary"
                      disabled={!branch.length}
                      onclick={() => {
                        setBranch(branch?.slice(0, Math.floor((branch.length - 1) / 2) * 2));
                        revealBoard();
                      }}
                    >
                      {t('Undo move')}
                    </button>
                  </div>
                {:else}
                  <div class="feedback-heading">
                    <h2 class="prompt">
                      {t(
                        error
                          ? 'Analysis unavailable'
                          : result
                            ? result.san + (result.san.endsWith('#') ? ' · Checkmate' : ' · Solved')
                            : attempt
                              ? (attempt.bad ? 'Try again · ' : 'Different line · ') + attempt.move.san
                              : busy
                                ? 'Thinking…'
                                : prompt
                      )}
                    </h2>
                    {#if result}{@render tipsToggle()}{/if}
                  </div>
                  {#if lesson && !result}<div class="lesson-step">
                      <strong class="progress">
                        {t('Step')}
                        {Math.floor(ply / 2) + 1}
                        {t('of')}
                        {lesson.steps.length}{t(
                          last && !busy
                            ? ' · ' + (last.color === 'b' ? 'Black' : 'White') + ' played ' + last.san
                            : ''
                        )}
                      </strong>
                      <button class="link" aria-pressed={coaching} onclick={() => (coaching = !coaching)}>
                        {t(coaching ? 'Hide coaching' : 'Show coaching')}
                      </button>
                    </div>{:else if !item.mistake}
                    <p class="moves">{logMoves.join(' ')}{result ? ' ' + result.san : ''}</p>
                  {/if}
                  {#if !result || showTips}
                    <div class={['explanation', { miss: attempt?.bad }]} aria-live="polite">
                      <img src="/coach.svg" alt="" />
                      <div>
                        {#if result}<strong>
                            {t(lesson ? lesson.title : item.mistake ? 'Game review' : label(topic))}
                          </strong>{/if}
                        <p dir="auto">
                          {t(
                            error
                              ? 'Try the local engine again or skip this position.'
                              : detail ||
                                  (lesson
                                    ? coaching
                                      ? lesson.steps[Math.floor(ply / 2)]
                                      : lesson.goal === 'mate'
                                        ? 'Find the moves that force checkmate. Watch the king’s escape squares.'
                                        : 'Promote to a queen or rook that the king cannot take.'
                                    : '') ||
                                  (item.mistake
                                    ? 'You had a better option here. What is your opponent threatening?'
                                    : (last ? describeMove(last) + ' ' : '') +
                                      (focusHint ?? 'Check both sides for checks, captures and threats.'))
                          )}
                        </p>
                      </div>
                    </div>
                  {/if}
                  {#if result}
                    <p class="muted">
                      {t(assisted ? 'Saved for another try.' : 'Solved without help.')}
                      {correct}
                      {t('of')}
                      {index + 1}
                      {t('without help.')}
                    </p>
                    <button class="primary w-full" onclick={next}>
                      {t(index + 1 < queue.length ? 'Next position' : 'See results')}<ArrowRight
                        size={17}
                      />
                    </button>
                  {:else}
                    {#if error}<button class="secondary" onclick={setup}>{t('Retry analysis')}</button>
                    {:else}
                      <div class="flex gap-2 move-controls">
                        <button
                          class="secondary quick-undo"
                          aria-label={t(
                            attempt?.bad
                              ? 'Retry this position'
                              : attempt
                                ? 'Resume training'
                                : 'Undo move'
                          )}
                          disabled={busy || (!attempt && ply === firstPly)}
                          onclick={undoStep}
                        >
                          <Undo2 size={17} />{t(attempt?.bad ? 'Retry' : attempt ? 'Resume' : 'Undo')}
                        </button>
                        <button
                          class="secondary flex-1"
                          aria-pressed={pieceHint}
                          disabled={busy}
                          onclick={() => show(false)}
                        >
                          <Lightbulb size={16} />{t(pieceHint ? 'Hide hint' : 'Hint')}
                        </button>
                        <button
                          class="primary flex-1"
                          aria-pressed={!!hint}
                          disabled={busy}
                          onclick={() => show(true)}
                        >
                          <Eye size={16} />{t(hint ? 'Hide move' : 'Show move')}
                        </button>
                      </div>
                    {/if}
                    {#if lesson}
                      <button class="secondary" disabled={busy} onclick={explore}>
                        {t(attempt ? 'Play out ' + attempt.move.san : 'Play it out')}
                        {t('against Stockfish')}
                      </button>
                    {/if}
                    <button class="link" disabled={busy} onclick={next}>
                      {t('Skip and review later')}
                      <ChevronRight size={15} />
                    </button>
                  {/if}
                {/if}
              </div>
              <div class="set-footer">
                <span>{t('Today')}</span><strong>{count} {t('solved')}</strong><span>
                  {correct}
                  {t('unaided this set')}
                </span>
              </div>
            </div>
          </div>
        {:else if summary}
          <div class="summary">
            <div class="eyebrow">{t(sessionName)} {t('complete')}</div>
            <h2>{correct} {t('of')} {queue.length} {t('without help')}</h2>
            {#if showTips}
              <p>
                {t(
                  misses.length
                    ? 'Replay the positions you missed or solved with help.'
                    : 'Good work. Now try the same thinking process in a game.'
                )}
              </p>
            {/if}
            {#if misses.length}
              <button class="primary" onclick={() => start('Retry', misses)}>
                <RotateCcw size={17} />{t('Retry')}
                {misses.length}
                {t(misses.length === 1 ? 'position' : 'positions')}
              </button>
            {/if}
            {#if queue.some((p) => p.lesson)}
              <button class="primary" onclick={showEndgames}>
                {t('Choose another endgame')}
                <ArrowRight size={17} />
              </button>
            {/if}
            <button class="secondary" onclick={playBot}>
              {t('Play a bot')}
              <ArrowRight size={17} />
            </button>
            <button class="link" onclick={back}>{t('Practice menu')}</button>
          </div>
        {:else}
          <div class="daily">
            <div class="eyebrow"><Target size={16} />{t('Daily five')}</div>
            <h2>{t(count >= 5 ? 'Daily goal reached' : count + ' of 5 positions solved')}</h2>
            <div class="steps">
              {#each Array(5) as _, i}<span class={{ filled: i < count }}></span>{/each}
            </div>
            <p>
              {t(
                'Mix tactics, endgames and past mistakes. Difficulty adapts as you solve without hints.'
              )}
            </p>
            {#if loadError}
              <button class="secondary" onclick={load}>{t('Retry loading puzzles')}</button>
            {:else}
              <button class="primary" disabled={loading} onclick={() => selectSet('mix')}>
                {t(loading ? 'Loading…' : count >= 5 ? 'Another five' : 'Start practice')}<ArrowRight
                  size={17}
                />
              </button>
            {/if}
          </div>
          <div class="practice-menu">
            <button class="game" onclick={() => (saved.length ? selectSet('games') : playBot())}>
              <History size={19} />
              <div>
                <strong>{t(saved.length ? 'Your mistakes · ' + saved.length : 'Play a bot')}</strong>
                <p>
                  {t(
                    saved.length
                      ? 'Find a better move in your saved games.'
                      : 'Play a bot to collect missed opportunities.'
                  )}
                </p>
              </div>
              <ChevronRight size={18} />
            </button>
            {#if due}<button class="game" onclick={() => selectSet('review')}>
                <RotateCcw size={18} />
                <div>
                  <strong>{t('Due for review ·')} {due}</strong>
                  <p>{t('Missed positions and spaced repetitions.')}</p>
                </div>
                <ChevronRight size={18} />
              </button>
            {/if}<button class="game" onclick={openings}>
              <BookOpen size={19} />
              <div>
                <strong>{t('Opening essentials')}</strong>
                <p>{t('Learn setups, early traps and their defenses.')}</p>
              </div>
              <ChevronRight size={18} />
            </button>
          </div>
          <p class="muted mt-3">
            {t('Switch between skills to pause a set. Your place is saved while this page stays open.')}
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
  .practice.choosingEnding .practice-main {
    height: auto;
    overflow: visible;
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
  .lesson-step {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 13px;
  }
  .lesson-step .link {
    padding: 0;
    white-space: nowrap;
    font-size: 13px;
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
  .branch-actions {
    display: grid;
    gap: 10px;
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
    .practice:not(.in-session):not(.choosingEnding) .topics,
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
    .instructions {
      --pad: 12px;
      padding: 0 var(--pad);
      overflow: clip;
      gap: 10px;
    }
    .set-content {
      display: contents;
    }
    .hero,
    .set-footer {
      margin-inline: calc(-1 * var(--pad));
    }
    .instructions:has(.move-controls) .hero {
      margin-top: -5px;
    }
    .hero .progress.duplicate {
      display: none;
    }
    .topics {
      order: 0;
    }
    .hero {
      height: auto;
      min-height: 52px;
      padding-block: 9px;
      gap: 4px;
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
      width: 36px;
      height: 38px;
    }
    .session-bar .link {
      min-height: 40px;
    }
    .puzzle-board {
      padding-inline: 10px;
      --player: 40px;
    }
  }
  @media (max-width: 960px) and (orientation: portrait) {
    .puzzle-board {
      width: min(100%, max(285px, 100dvh - 238px));
      margin-inline: auto;
    }
  }
  @media (min-width: 568px) and (max-width: 960px) and (orientation: landscape) {
    .practice.in-session {
      display: grid;
      grid-template-columns: var(--side-board) minmax(0, 1fr);
      align-items: start;
    }
    .session-bar .link {
      font-size: 12px;
      padding-inline: 0;
    }
    .session-bar,
    .session-bar span {
      gap: 2px;
    }
    .puzzle-board {
      position: sticky;
      top: 4px;
    }
  }
  @media (max-width: 1199px), (pointer: coarse) {
    .move-controls.branch-actions {
      display: flex;
    }
  }
</style>
