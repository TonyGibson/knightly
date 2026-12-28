<script lang="ts">
  import { onMount, tick } from 'svelte';
  import LanguagePicker from '../lib/LanguagePicker.svelte';
  import { detectLanguage, languageName, preference } from '../lib/language';
  import { activate, locale, t } from '../lib/i18n.svelte';
  import { Chess, type Color, type Move } from 'chess.js';
  import {
    GraduationCap,
    CirclePlay,
    PanelLeftOpen,
    LibraryBig,
    ChartNoAxesColumn,
    Settings,
    Globe,
    Moon,
    Sun,
    Volume2,
    VolumeX,
    Flame,
    Crosshair,
    ArrowDownUp,
    Maximize,
    Minimize,
    ChevronDown,
    BookOpen,
    Target,
    Puzzle,
    Swords,
    Compass,
    Lightbulb,
    ArrowRight,
    RotateCcw,
    ChevronFirst,
    ChevronLeft,
    ChevronRight,
    ChevronLast,
    X,
    History,
    Undo2,
    CornerUpLeft,
    ArrowUpRight,
    Shuffle,
    Eye,
    Flag,
    Star,
    CircleAlert,
    GitBranch,
    Info,
    CircleHelp,
    ListRestart,
    ScanSearch,
    MousePointer2
  } from '@lucide/svelte';
  import { tip } from '../lib/tooltip';
  import { monitorPage, reportFailure } from '../lib/diagnostics';
  import { identifyLine, purpose } from '../lib/lineInsight';
  import { moveLabel, describeMove } from '../lib/notation';
  import Board from '../lib/Board.svelte';
  import Welcome from '../lib/Welcome.svelte';
  import PositionGuide from '../lib/PositionGuide.svelte';
  import MoveReplay from '../lib/MoveReplay.svelte';
  import { buildReplay, replyColor, replayFrame, type Replay } from '../lib/replay';
  import Reflection from '../lib/Reflection.svelte';
  import { questionFor, type Question } from '../lib/reflection';
  import Progress from '../lib/Progress.svelte';
  import type { Stats, SavedGame } from '../lib/progress';
  import PracticeRail from '../lib/PracticeRail.svelte';
  import Practice from '../lib/Practice.svelte';
  import {
    endgameIndex,
    gamePuzzle,
    gamePositions,
    type Puzzle as TrainingPuzzle,
    newPractice,
    record
  } from '../lib/practice';
  import Library from '../lib/Library.svelte';
  import { lessons, position, parseBook, key, explain, names, type Line } from '../lib/book';
  import {
    Engine,
    asMove,
    botChoice,
    formatEval,
    whiteScore,
    review,
    type Evaluation,
    type Feedback
  } from '../lib/engine';

  import {
    buildMix,
    recognizeVariation,
    preferredMix,
    drillId,
    DrillPicker,
    DrillRound,
    type Mix,
    type DrillStats
  } from '../lib/drills';

  const modes = [
    { label: 'Learn', icon: BookOpen, help: 'Follow a guided line with explanations and hints.' },
    { label: 'Drill', icon: Target, help: 'Practice your moves from memory. Hints are optional.' },
    { label: 'Play', icon: Swords, help: 'Choose your side, bot strength and starting position.' },
    {
      label: 'Explore',
      icon: Compass,
      help: 'Try moves for either side, then return to your original position.'
    }
  ] as const;
  type Mode = (typeof modes)[number]['label'];
  type Panel =
    | 'Position guide'
    | 'Move replay'
    | 'Practice list'
    | 'Settings'
    | 'Language'
    | 'New game'
    | 'Training side'
    | 'Study guides'
    | 'Trainer guide'
    | 'Resign game?'
    | 'Position evaluation';
  const engine = new Engine();
  const picker = new DrillPicker();
  let round = new DrillRound();
  let mixed = $state.raw<Mix>();
  let attemptedMove = $state.raw<Move>();
  let estimate = $state.raw<Evaluation>();
  let scoreError = $state(false);
  let book = $state.raw<Line[]>([]),
    error = $state('');
  let line = $state.raw(lessons[0]),
    mode = $state<Mode>('Learn'),
    side = $state<Color>('b');
  let moves = $state<string[]>(lessons[0].moves.slice(0, 5)),
    ply = $state(5);
  let newSide = $state<Color>('b');
  let panel = $state<Panel>(),
    dialog: HTMLDialogElement;
  let browserLanguage = $state('en');
  let settings = $state({
    language: 'auto',
    dark: false,
    sidebar: true,
    prioritize: true,
    reflection: true,
    betweenGameTips: true,
    sound: true,
    vibration: false,
    dots: true,
    coords: true,
    level: 0,
    palette: 1,
    themeVersion: 2
  });
  let stats = $state<Stats>({
    practice: newPractice(),
    drills: {},
    completed: {},
    attempts: 0,
    correct: 0,
    days: [],
    games: []
  });
  let practiceDay = $state('');
  type Screen = 'Home' | 'Trainer' | 'Practice' | 'Openings' | 'Progress';
  let screen = $state<Screen>('Home');
  let hasBoard = $state(false);
  const firstLesson = lessons.find(
    (l) => l.family === 'Italian Game' && l.title === 'Giuoco Pianissimo'
  )!;
  let practicing = $derived(screen === 'Practice');
  let library = $state.raw<{
    family: string;
    essentials: boolean;
    side?: Color;
    source?: Mix['source'];
  }>();
  let libraryScroll = 0;
  function navigate(next: Screen) {
    panel = undefined;
    if (next === screen) return;
    if (screen === 'Openings') libraryScroll = window.scrollY;
    if (next === 'Trainer') hasBoard = true;
    screen = next;
    branchPreview = undefined;
    focus = false;
    tick().then(() => window.scrollTo(0, next === 'Openings' ? libraryScroll : 0));
  }
  function openLibrary(target: 'browse' | 'variations' | 'essentials' = 'browse') {
    if (!library || target !== 'browse') {
      libraryScroll = 0;
      library = {
        family: target === 'variations' ? (activeMix?.family ?? (detected ?? line).family) : '',
        side: target === 'variations' ? side : undefined,
        source: target === 'variations' ? activeMix?.source : undefined,
        essentials: target === 'essentials'
      };
    }
    navigate('Openings');
  }
  let request = $state.raw<{ exercise?: number | 'mix' | 'games'; puzzle?: TrainingPuzzle }>({});
  let practiceKeys: { shortcut: (key: string) => void } | undefined = $state();
  let archive = $state.raw<SavedGame>();
  let mistakes = $derived(
    archive
      ? Object.keys(archive.feedback)
          .map(Number)
          .filter((i) => archive?.feedback[i]?.bad)
          .sort((a, b) => a - b)
      : []
  );

  let gameMistakes = $derived(gamePositions(stats.games).length);
  function openPractice(exercise?: number | 'games' | 'mix', puzzle?: TrainingPuzzle) {
    if (exercise !== undefined || puzzle || !practiceDay)
      request = { exercise: exercise ?? (puzzle ? undefined : 'mix'), puzzle };
    practiceDay = day(new Date());
    navigate('Practice');
  }
  let ready = $state(false);
  let supportsVibration = $state(false);
  let selection = $state(''),
    selectionWarning = $state(false);
  function onSelection(message: string, warning: boolean) {
    selection = message;
    selectionWarning = warning;
  }
  let reversed = $state(false),
    attacks = $state(false),
    focus = $state(false);
  let question = $state.raw<Question>();
  function finishQuestion(takeBack: boolean) {
    const q = question;
    question = undefined;
    if (!q || q.feedback.retry) return;
    if (takeBack) {
      undo();
    } else if (!over && !completed && mode !== 'Explore' && !ourTurn) reply();
  }
  let busy = $state(false),
    hint = $state.raw<Move>(),
    feedback = $state<Feedback>();
  let comments = $state<Record<number, Feedback>>({});
  let saved = $state.raw<{
    mode: Mode;
    moves: string[];
    ply: number;
    line: Line;
    side: Color;
    comments: Record<number, Feedback>;
    finished: boolean;
    free: boolean;
    mixed: Mix | undefined;
    attempt?: { move: Move; feedback: Feedback; replay?: Replay };
  }>();
  let playout = $derived(saved?.attempt);
  let finished = $state(false),
    free = $state(false),
    credited = false;
  let evaluation = $state(''),
    engineMove = $state.raw<Move>();
  let currentGameId = '',
    epoch = 0;
  let historyBox = $state<HTMLDivElement>();
  let historyHeight = $state(0);
  const palettes = [
    ['#f2effc', '#a69ad5'],
    ['#f0f2dc', '#81a67c'],
    ['#f5e4c9', '#bc906c'],
    ['#e7eff6', '#859fbe']
  ];
  const colorName = (c: Color) => (c === 'w' ? 'White' : 'Black');
  const other = (c: Color) => (c === 'w' ? 'b' : 'w');
  const match = (a: string[], b: string[]) => a.every((m, i) => b[i] === m);
  let game = $derived(position(moves.slice(0, ply)));
  let timeline = $derived(position(moves).history({ verbose: true }));
  let reviewing = $derived(mode !== 'Explore' && ply < moves.length);
  let currentLabel = $derived(ply ? moveLabel(timeline[ply - 1], ply) : 'Starting position');
  let reviewText = $derived(
    ply ? describeMove(timeline[ply - 1]) : 'This is the position before the first move.'
  );
  let showingHint = $derived(feedback?.title === 'Hint' || !!hint);
  let boardWrap = $state<HTMLDivElement>();
  let all = $derived([...lessons, ...book]);
  let activeMix = $derived(mode === 'Drill' ? mixed : undefined);
  let currentMix = $derived(activeMix ?? preferredMix(all, line, side));
  let due = $derived.by(() => {
    const pending = Object.entries(stats.drills).filter(([, r]) => r.priority > 0);
    if (!pending.length) return [];
    const index = new Map<string, Line>();
    for (const l of all)
      for (const c of ['w', 'b'] as const) {
        const id = drillId(l, c);
        if (!index.has(id)) index.set(id, l);
      }
    return pending
      .sort(([, a], [, b]) => b.priority - a.priority || b.misses - a.misses)
      .flatMap(([id, r]) => {
        const l = index.get(id);
        return l ? [{ l, color: id[0] as Color, ...r }] : [];
      });
  });
  function modeHelp(label: Mode, help: string) {
    if (label === 'Drill' && mode === 'Drill' && !mixed)
      return 'Practice this variation from memory. Use the variation menu to change lines.';
    if (label === 'Drill' && currentMix.lines.length > 1)
      return (
        'Mix ' +
        currentMix.lines.length +
        ' lines as ' +
        colorName(side) +
        (side === 'w'
          ? '. The header shows which variation to play.'
          : '. The name appears when the moves identify the variation.')
      );
    if (label === 'Explore' && mode === 'Explore')
      return 'Play either side. A new move here replaces the following moves in this exploration.';
    return help;
  }
  let bottom = $derived(reversed ? other(side) : side);
  let guided = $derived(mode === 'Learn' || mode === 'Drill');
  let over = $derived(game.isGameOver());
  let onBook = $derived(match(moves.slice(0, ply), line.moves));
  let expected = $derived(onBook && line.moves[ply] ? asSan(game, line.moves[ply]) : undefined);
  let departure = $derived(
    attemptedMove ? identifyLine(all, moves.slice(0, ply), attemptedMove) : undefined
  );
  // A different lesson move is a neutral choice until the engine has assessed it.
  let mistake = $derived(!!attemptedMove && !!feedback?.bad);
  let soundAlternative = $derived(!!attemptedMove && !!feedback?.grade && !feedback.bad);
  let otherOpening = $derived(departure && departure.family !== line.family);
  let replay = $derived.by(() => {
    if (!feedback?.replay || (!attemptedMove && !feedback.bad)) return;
    const m =
      attemptedMove ??
      (comments[ply] === feedback
        ? timeline[ply - 1]
        : comments[ply - 1] === feedback
          ? timeline[ply - 2]
          : undefined);
    return m ? buildReplay(m, feedback, attemptedMove ? expected : undefined) : undefined;
  });
  let previewReply = $derived(
    mistake && !attacks && !selection && !showingHint ? replay?.moves[1] : undefined
  );
  let replyFrame = $derived(
    playout?.replay?.moves[1] && saved && ply === saved.ply + 2
      ? replayFrame(playout.replay, 1)
      : undefined
  );
  let hintSquare = $derived(showingHint && !hint ? (guided ? expected : engineMove)?.from : undefined);
  let ourTurn = $derived(game.turn() === side || mode === 'Explore');
  let completed = $derived(guided && ply === line.moves.length);
  let atResult = $derived(!archive && !reviewing && (completed || over || finished));
  let boardLocked = $derived(busy || over || finished || !ourTurn || completed || reviewing);
  let undoFloor = $derived(mode === 'Explore' ? 0 : playout ? saved!.ply + 2 : side === 'b' ? 1 : 0);
  let undoDisabled = $derived(busy || reviewing || finished || ply <= undoFloor);
  let canRetry = $derived(reviewing && ourTurn && !finished && !over && (!playout || ply > saved!.ply));
  let mixing = $derived(!!activeMix && !completed);
  let blind = $derived(mixing && side === 'b');
  let recognized = $derived(
    blind && activeMix ? recognizeVariation(activeMix, all, moves.slice(0, ply)) : undefined
  );
  let centipawns = $derived(
    over
      ? game.isCheckmate()
        ? game.turn() === 'w'
          ? -10000
          : 10000
        : 0
      : estimate
        ? whiteScore(estimate, game)
        : 0
  );
  let whiteShare = $state(50);
  $effect(() => {
    if (estimate || over) whiteShare = 50 + 50 * Math.tanh(centipawns / 540);
    else if (scoreError) whiteShare = 50;
  });
  let marker = $derived.by(() => {
    if (!feedback?.grade || !feedback.played || feedback.retry) return;
    const recent = game.history({ verbose: true }).slice(-2).reverse();
    const m = recent.find((m) => m.san === feedback?.played && (mode === 'Explore' || m.color === side));
    if (m && game.get(m.to)?.color === m.color) return { square: m.to, grade: feedback.grade };
  });
  let advantage = $derived(
    over
      ? game.isCheckmate()
        ? colorName(other(game.turn())) + ' wins'
        : 'Draw'
      : !estimate
        ? scoreError
          ? 'Offline'
          : 'Evaluating…'
        : estimate.mate
          ? formatEval(estimate, game)
          : Math.abs(centipawns) < 15
            ? 'Even'
            : centipawns > 0
              ? 'White ahead'
              : 'Black ahead'
  );
  let matching = $derived(book.filter((l) => match(moves.slice(0, ply), l.moves)));
  let detected = $derived.by(() => {
    if (guided || playout || (!free && onBook && mode !== 'Explore')) return line;
    const arr = moves.slice(0, ply);
    let best: Line | undefined;
    for (const l of book) if (l.moves.length > (best?.moves.length ?? 0) && match(l.moves, arr)) best = l;
    return best;
  });
  let displayed = $derived(blind ? recognized : detected);
  let branches = $derived.by(() => {
    const options = new Map<string, Line>();
    for (const l of [...lessons, ...matching])
      if (l.moves[ply] && match(moves.slice(0, ply), l.moves) && !options.has(l.moves[ply]))
        options.set(l.moves[ply], l);
    return [...options];
  });
  let wide = $state(false);
  let railVisible = $derived(wide && settings.sidebar && !focus);
  let branchPreview = $state.raw<Move>();
  let previewMove = $derived(
    railVisible && mode === 'Explore' && !busy && branchPreview?.before === game.fen()
      ? branchPreview
      : undefined
  );
  let railOptions = $derived.by(() => {
    if (mode !== 'Explore' || archive || over || busy) return [];
    const legal = game.moves({ verbose: true });
    const choices = branches.flatMap(([san, l]) => {
      const move = legal.find((m) => m.san === san);
      return move ? [{ move, label: ply < 2 ? l.family : l.title }] : [];
    });
    if (engineMove && !choices.some((c) => c.move.lan === engineMove?.lan))
      choices.unshift({ move: engineMove, label: 'Stockfish’s choice' });
    return choices;
  });
  let note = $derived(
    expected
      ? (game.turn() === line.side && line.notes?.[Math.floor(ply / 2)]) || explain(game, expected)
      : ''
  );
  let alternative = $derived(
    mode === 'Learn' && ourTurn && !busy && !completed && !reviewing && ply >= 3
      ? lessons.find(
          (l) =>
            l.family === line.family &&
            l.moves.length > ply &&
            match(moves.slice(0, ply - 1), l.moves) &&
            l.moves[ply - 1] !== moves[ply - 1]
        )
      : undefined
  );
  let streak = $derived.by(() => {
    let n = 0;
    const d = new Date();
    while (stats.days.includes(day(d))) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  });
  function day(d: Date) {
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
  }
  function asSan(g: Chess, san: string) {
    return g.moves({ verbose: true }).find((m) => m.san === san);
  }
  function remember(target: typeof settings | Stats, name: string) {
    try {
      localStorage.setItem('knightly-' + name, JSON.stringify(target));
    } catch {
      reportFailure('storage-error');
    }
  }
  onMount(() => {
    const stopMonitoring = monitorPage();
    supportsVibration = typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
    try {
      const options = JSON.parse(localStorage.getItem('knightly-settings') || '{}');
      Object.assign(settings, options);
      if (!options.themeVersion && options.palette === 0) settings.palette = 1;
      Object.assign(stats, JSON.parse(localStorage.getItem('knightly-stats') || '{}'));
    } catch {}
    settings.language = preference(settings.language);
    const detect = () => {
      browserLanguage = detectLanguage(
        navigator.languages?.length ? navigator.languages : [navigator.language]
      );
    };
    detect();
    window.addEventListener('languagechange', detect);
    const viewport = matchMedia('(min-width:1200px)');
    const resize = () => {
      wide = viewport.matches;
      branchPreview = undefined;
      if (wide && panel === 'Practice list') panel = undefined;
    };
    resize();
    viewport.addEventListener('change', resize);
    const today = day(new Date());
    if (!stats.days.includes(today)) stats.days.push(today);
    ready = true;
    fetch('/openings.tsv')
      .then((r) => {
        if (!r.ok) throw Error();
        return r.text();
      })
      .then((t) => (book = parseBook(t)))
      .catch(() => {
        reportFailure('openings-error');
        error = 'The local opening library failed to load. Reload the page to retry.';
      });
    return () => {
      stopMonitoring();
      window.removeEventListener('languagechange', detect);
      void activate('en');
      viewport.removeEventListener('change', resize);
      epoch++;
      engine.close();
      audio?.close();
    };
  });
  $effect(() => {
    if (!ready) return;
    const code = settings.language === 'auto' ? browserLanguage : settings.language;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' || code === 'he' ? 'rtl' : 'ltr';
    void activate(code);
  });
  $effect(() => {
    if (ready) {
      document.documentElement.classList.toggle('dark', settings.dark);
      remember(settings, 'settings');
      remember(stats, 'stats');
    }
  });
  $effect(() => {
    if (panel) {
      if (panel === 'New game') newSide = screen === 'Home' ? 'w' : side;
      dialog?.showModal();
    } else dialog?.close();
  });
  $effect(() => {
    if (screen !== 'Trainer') return;
    const index = ply,
      height = historyHeight;
    tick().then(() => {
      const item = historyBox?.querySelector<HTMLElement>('[data-ply="' + index + '"]');
      if (item && historyBox)
        historyBox.scrollTop = Math.max(0, item.offsetTop - height + item.offsetHeight + 6);
      else if (historyBox) historyBox.scrollTop = 0;
    });
  });
  // Use the review cache when the displayed position was just analyzed.
  // Never publish a result after a move, takeback, or change of mode.
  $effect(() => {
    if (screen !== 'Trainer') return;
    const current = game;
    if (over) {
      estimate = undefined;
      return;
    }
    if (busy) return;
    let active = true;
    scoreError = false;
    engine
      .search(current.fen())
      .then(([e]) => {
        if (active) estimate = e;
      })
      .catch(() => {
        if (active) scoreError = true;
      });
    return () => {
      active = false;
    };
  });
  let audio: AudioContext | undefined;
  function moveFeedback(capture = false, retry = false) {
    if (settings.vibration && supportsVibration && !document.hidden) {
      try {
        navigator.vibrate(retry ? [18, 45, 18] : capture ? 25 : 12);
      } catch {
        // Some embedded browsers expose vibration but block it.
        supportsVibration = false;
      }
    }
    sound(capture, retry);
  }
  function sound(capture = false, retry = false) {
    if (!settings.sound || !window.AudioContext) return;
    const ctx = (audio ??= new AudioContext());
    if (ctx.state === 'suspended') void ctx.resume();
    const tone = ctx.createOscillator(),
      gain = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.value = retry ? 235 : capture ? 380 : 540;
    tone.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + (retry ? 0.17 : 0.055));
    gain.gain.value = 0.24;
    const end = ctx.currentTime + (retry ? 0.23 : 0.082);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(end);
  }
  function clear() {
    branchPreview = undefined;
    question = undefined;
    attemptedMove = undefined;
    epoch++;
    if (busy) engine.close();
    busy = false;
    feedback = undefined;
    hint = undefined;
    engineMove = undefined;
    evaluation = '';
  }
  function start(
    l: Line,
    next: Mode = mode,
    c: Color = l.side,
    from: string[] = [],
    open = false,
    shuffle?: Mix
  ) {
    navigate('Trainer');
    archive = undefined;
    mixed = shuffle;
    round = new DrillRound();
    estimate = undefined;
    if ((next === 'Learn' || next === 'Drill') && l.moves.length === 1) c = 'w';
    clear();
    line = l;
    side = c;
    reversed = false;
    mode = next;
    free = open;
    comments = {};
    credited = false;
    finished = false;
    saved = undefined;
    currentGameId = '';
    moves = [...from];
    ply = moves.length;
    panel = undefined;
    if (next === 'Play') currentGameId = new Date().toISOString();
    if (next === 'Explore') analyse();
    else if (over || completed) complete();
    else if (!ourTurn) reply(true);
  }
  function priorities(): DrillStats {
    return settings.prioritize ? stats.drills : {};
  }
  function startMixed(mix: Mix) {
    if (!mix.lines.length) return;
    start(
      picker.draw(mix, priorities()),
      'Drill',
      mix.side,
      [],
      false,
      mix.lines.length > 1 ? mix : undefined
    );
  }
  function enterDrill() {
    if (currentMix.lines.length > 1 && (mixed || mode !== 'Drill')) startMixed(currentMix);
    else start(line, 'Drill', side);
  }
  function choose(l: Line, color: Color, drill: boolean) {
    start(l, drill ? 'Drill' : 'Learn', color);
  }
  function savePosition(attempt?: NonNullable<typeof saved>['attempt']) {
    if (mode === 'Drill') round.assisted = true;
    saved = {
      mode,
      moves: [...moves],
      ply,
      side,
      line,
      comments: { ...comments },
      finished,
      free,
      mixed,
      attempt
    };
  }

  function playOut() {
    if (!guided || !attemptedMove || !feedback || busy) return;
    savePosition({ move: attemptedMove, feedback, replay });
    panel = undefined;
    mode = 'Play';
    free = true;
    restartPlayout();
  }

  function restartPlayout() {
    if (!saved || !playout) return;
    clear();
    moves = saved.moves.slice(0, saved.ply);
    ply = saved.ply;
    comments = { ...saved.comments };
    commit(playout.move);
    feedback = { ...playout.feedback, retry: false, title: 'You played ' + playout.move.san };
    comments[ply] = feedback;
    if (!over) reply();
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    if (next === 'Explore') {
      savePosition();
      clear();
      mode = next;
      finished = false;
      comments = {};
      analyse();
    } else if (next === 'Play') panel = 'New game';
    else if (next === 'Drill') enterDrill();
    else if (mode === 'Drill' && !completed) start(line, 'Learn', side, moves.slice(0, ply));
    else start(line, next, side);
  }
  function freshExplore() {
    archive = undefined;
    clear();
    estimate = undefined;
    moves = [];
    ply = 0;
    comments = {};
    analyse();
  }
  function back() {
    if (!saved) return;
    const s = saved;
    clear();
    mode = s.mode;
    moves = s.moves;
    ply = s.ply;
    side = s.side;
    line = s.line;
    comments = s.comments;
    finished = s.finished;
    free = s.free;
    mixed = s.mixed;
    estimate = undefined;
    saved = undefined;
    attemptedMove = s.attempt?.move;
    feedback = s.attempt?.feedback ?? comments[ply] ?? (ourTurn ? comments[ply - 1] : undefined);
    if (ply === moves.length && !ourTurn && !finished && !over && !completed) reply();
  }
  function commit(m: Move) {
    estimate = undefined;
    moves = [...moves.slice(0, ply), m.san];
    ply++;
    comments = Object.fromEntries(Object.entries(comments).filter(([i]) => +i < ply));
    hint = undefined;
    engineMove = undefined;
    evaluation = '';
    moveFeedback(!!m.captured);
  }
  function storeGame() {
    if (mode !== 'Play' || playout) return;
    if (!moves.length) {
      stats.games = stats.games.filter((g) => g.date !== currentGameId);
      return;
    }
    const result = over ? endText() : finished ? 'Resigned' : 'In progress';
    const entry = {
      free,
      moves: [...moves],
      line,
      side,
      feedback: { ...comments },
      date: currentGameId,
      result
    };
    stats.games = [entry, ...stats.games.filter((g) => g.date !== currentGameId)].slice(0, 20);
  }
  function endText() {
    if (game.isCheckmate()) return colorName(other(game.turn())) + ' wins by checkmate';
    if (game.isStalemate()) return 'Draw by stalemate';
    if (game.isThreefoldRepetition()) return 'Draw by repetition';
    if (game.isInsufficientMaterial()) return 'Draw by insufficient material';
    return 'Draw by the fifty-move rule';
  }
  function complete() {
    if (guided && completed && !credited) {
      if (mode === 'Drill') round.finish(stats.drills, line, side);
      const id = key(line);
      stats.completed[id] = (stats.completed[id] || 0) + 1;
      credited = true;
    }
    busy = false;
    storeGame();
  }
  function failure(id: number) {
    if (id !== epoch) return;
    busy = false;
    feedback = {
      title: 'Engine unavailable',
      text: 'The local search stopped. Try again or use Explore to move both sides.',
      bad: true
    };
  }
  async function analyse() {
    if (over) return;
    const id = epoch;
    busy = true;
    try {
      const [result] = await engine.search(game.fen());
      if (id !== epoch) return;
      evaluation = formatEval(result, game);
      engineMove = asMove(game, result.pv[0]);
      busy = false;
    } catch {
      failure(id);
    }
  }
  async function reply(instant = false) {
    const id = epoch;
    busy = true;
    try {
      // Start the temporary game with the exact reply shown in the coach.
      const preview = saved && playout && ply === saved.ply + 1 ? playout.replay : undefined;
      let m = preview?.moves[1] ?? (!free ? expected : undefined);
      if (!m) {
        if (guided) {
          complete();
          return;
        }
        const level = playout ? 2 : settings.level;
        const lines = await engine.search(game.fen(), [5, 8, 12][level], [5, 3, 1][level]);
        if (id !== epoch) return;
        m = botChoice(game, lines, level);
      }
      if (!instant) await new Promise((resolve) => setTimeout(resolve, 430));
      if (id !== epoch) return;
      commit(m);
      busy = false;
      if (replyFrame) {
        feedback = {
          title: 'Stockfish played ' + m.san,
          text: describeMove(m) + ' ' + replyFrame.text
        };
        comments[ply] = feedback;
      }
      complete();
    } catch {
      failure(id);
    }
  }
  async function play(m: Move) {
    if (boardLocked) return;
    archive = undefined;
    if (mode === 'Drill' && mixed) {
      const branch = picker.continueWith(mixed, line, moves.slice(0, ply), m.san, priorities());
      if (branch) line = branch;
    }
    const reason = note,
      target = expected?.san === m.san;
    const known = target || branches.some(([san]) => san === m.san);
    const retry = guided && !target;
    const retryTitle = m.san + ' · Different line';
    clear();
    const id = epoch;
    if (guided && target) {
      stats.attempts++;
      stats.correct++;
    }
    if (retry) {
      attemptedMove = m;
      feedback = {
        retry: true,
        book: known,
        title: retryTitle,
        text: 'Stockfish is checking your move…'
      };
    } else commit(m);
    busy = true;
    if (mode === 'Play') storeGame();
    if (guided && target)
      feedback = { title: m.san + ' · Book move', text: 'Checking your move…', book: true };
    try {
      const [before] = await engine.search(m.before);
      if (id !== epoch) return;
      const [after] = (retry ? new Chess(m.after).isGameOver() : over)
        ? []
        : await engine.search(m.after);
      if (id !== epoch) return;
      const score = review(m, before, after);
      if (settings.reflection && !panel && screen === 'Trainer' && score.bad) {
        question = questionFor(m, { ...score, retry, book: guided && target }, before, after);
        if (question && retry && mode === 'Drill') round.assisted = true;
      }
      busy = false;
      if (retry) {
        if (score.bad) {
          stats.attempts++;
          if (mode === 'Drill') round.miss(stats.drills, line, side, ply);
        }
        moveFeedback(!!m.captured, score.bad);
        feedback = { ...score, retry: true, book: known, title: retryTitle };
        return;
      }
      estimate = after;
      feedback = {
        ...score,
        book: known,
        title: known ? m.san + ' · Book move' : colorName(m.color) + ' played ' + m.san,
        text: guided && target ? reason : score.text
      };
      comments[ply] = feedback;
      if (over || completed) {
        complete();
        return;
      }
      if (mode === 'Explore' && after) {
        evaluation = formatEval(after, game);
        engineMove = asMove(game, after.pv[0]);
      } else {
        storeGame();
        if (!question) reply();
      }
    } catch {
      if (id !== epoch) return;
      if (retry) {
        busy = false;
        feedback = {
          title: retryTitle,
          retry: true,
          book: known,
          text: 'This move follows a different line. Stockfish is unavailable, so it won’t be graded.'
        };
      } else if (guided && target) {
        feedback = { title: m.san + ' · Book move', text: reason, book: true };
        comments[ply] = feedback;
        if (over || completed) complete();
        else reply();
      } else failure(id);
    }
  }
  function seek(n: number) {
    if (n < 0 || n > moves.length || n === ply) return;
    clear();
    estimate = undefined;
    ply = n;
    feedback = comments[n] ?? (!reviewing && ourTurn && mode !== 'Explore' ? comments[n - 1] : undefined);
    if (mode === 'Explore') analyse();
    else if (n === moves.length && !ourTurn && !over && !completed && !finished) reply();
  }
  function undo() {
    if (undoDisabled) return;
    let n = ply - 1;
    // In Explore both sides are manual. Otherwise take back the reply too.
    if (mode !== 'Explore' && ourTurn) n--;
    if (n < undoFloor) return;
    clear();
    estimate = undefined;
    if (mode === 'Drill') round.assisted = true;
    moves = moves.slice(0, n);
    ply = n;
    finished = false;
    comments = Object.fromEntries(Object.entries(comments).filter(([i]) => +i <= ply));
    storeGame();
    if (mode === 'Explore') analyse();
    revealBoard();
  }
  function revealBoard() {
    if (boardWrap && boardWrap.getBoundingClientRect().top < 0)
      boardWrap.scrollIntoView({ block: 'nearest' });
  }
  function retryHere() {
    if (!canRetry) return;
    if (mode === 'Drill') round.assisted = true;
    if (mode === 'Play' && !playout) {
      start(line, 'Play', side, moves.slice(0, ply), free);
      return;
    }
    clear();
    moves = moves.slice(0, ply);
    comments = Object.fromEntries(Object.entries(comments).filter(([i]) => +i <= ply));
  }
  function dismissHint() {
    hint = undefined;
    feedback = comments[ply] ?? (ourTurn && mode !== 'Explore' ? comments[ply - 1] : undefined);
  }
  async function showHint(arrow: boolean) {
    if (boardLocked) return;
    if (showingHint && arrow === !!hint) {
      dismissHint();
      return;
    }
    const id = epoch;
    if (!guided && !engineMove) await analyse();
    if (id !== epoch) return;
    const m = guided ? expected : engineMove;
    if (!m || busy) return;
    if (mode === 'Drill') round.assisted = true;
    attemptedMove = undefined;
    hint = arrow ? m : undefined;
    feedback = {
      title: arrow ? 'Play ' + m.san : 'Hint',
      text: arrow
        ? 'Move the ' + names[m.piece] + ' from ' + m.from + ' to ' + m.to + '. ' + (guided ? note : '')
        : 'Look at your ' +
          names[m.piece] +
          ' on ' +
          m.from +
          '. ' +
          (m.captured
            ? 'There’s a capture available.'
            : m.isKingsideCastle() || m.isQueensideCastle()
              ? 'Can you get your king to safety?'
              : m.san.includes('+') || m.san.includes('#')
                ? 'Can you give check?'
                : 'Check which squares it can reach.')
    };
    await tick();
    revealBoard();
  }
  function reviewGame(g: SavedGame) {
    start(g.line, 'Explore', g.side, g.moves, true);
    comments = { ...g.feedback };
    feedback = comments[ply];
    archive = g;
    if (mistakes.length) seek(mistakes[0]);
  }
  function resumeGame(g: SavedGame) {
    start(g.line, 'Play', g.side, g.moves, g.free ?? true);
    currentGameId = g.date;
    comments = { ...g.feedback };
    feedback = comments[ply];
  }
  function keypress(e: KeyboardEvent) {
    if (panel || question || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.isComposing)
      return;
    if (e.target instanceof HTMLElement && e.target.closest('input,select,textarea,[contenteditable]'))
      return;
    if (practicing) {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === '?') panel = 'Trainer guide';
      else if (!e.repeat) practiceKeys?.shortcut(e.key.toLowerCase());
      return;
    }
    if (screen !== 'Trainer') return;
    switch (e.key.toLowerCase()) {
      case 'arrowleft':
        seek(ply - 1);
        break;
      case 'arrowright':
        seek(ply + 1);
        break;
      case 'home':
        seek(0);
        break;
      case 'end':
        seek(moves.length);
        break;
      case 'f':
        if (!e.repeat) reversed = !reversed;
        break;
      case 'i':
        if (!busy) panel = 'Position guide';
        break;
      case 'a':
        if (!e.repeat) attacks = !attacks;
        break;
      case 'h':
        if (!e.repeat && mode !== 'Explore' && !focus) showHint(false);
        break;
      case '?':
        panel = 'Trainer guide';
        break;
      case 'escape':
        if (focus) focus = false;
        else if (showingHint) dismissHint();
        else if (saved) back();
        else if (reviewing) seek(moves.length);
        else return;
        break;
      default:
        return;
    }
    e.preventDefault();
  }
</script>

<svelte:head>
  <title
    >Knightly · {screen === 'Trainer' || screen === 'Home'
      ? locale.code === 'en'
        ? 'Chess Trainer'
        : t('Trainer')
      : t(screen)}</title
  ><meta
    name="description"
    content={locale.code === 'en'
      ? 'Learn chess openings, practice with a bot and explore your moves with Stockfish.'
      : t(
          'Knightly helps you learn openings, spot tactics and play better games. Get feedback after every move and see what you could try instead.'
        )}
  />
</svelte:head>
<svelte:window onkeydown={keypress} />

<header class={{ hide: focus }}>
  <div class="topbar">
    <div class="brand">
      {#if !railVisible && screen === 'Trainer'}
        <button
          class="icon rail-open"
          aria-label={t('Show practice list')}
          onclick={() => (wide ? (settings.sidebar = true) : (panel = 'Practice list'))}
          {@attach tip(['Practice list', 'Switch opening lines, train a skill or review mistakes.'])}
        >
          <PanelLeftOpen />
        </button>
      {/if}
      <button class="brand-home" aria-label={t('Knightly home')} onclick={() => navigate('Home')}>
        <img src="/knight.svg" alt="" />Knightly
      </button>
    </div>
    <nav aria-label={t('Main navigation')}>
      <button
        class={{ active: screen === 'Trainer' }}
        aria-current={screen === 'Trainer' ? 'page' : undefined}
        {@attach tip(['Trainer', 'Return to your current board and coaching.'])}
        onclick={() => {
          if (screen !== 'Trainer') return navigate('Trainer');
          if (saved) back();
          else if (reviewing) seek(moves.length);
          else document.querySelector('main')?.scrollIntoView({ block: 'nearest' });
        }}
      >
        <GraduationCap />{t('Trainer')}
      </button>
      <button
        class={{ active: screen === 'Openings' }}
        aria-current={screen === 'Openings' ? 'page' : undefined}
        {@attach tip(['Opening library', 'Search by name, opening code or the first few moves.'])}
        onclick={() => openLibrary()}
      >
        <LibraryBig />{t('Openings')}
      </button>
      <button
        class={{ active: practicing }}
        aria-current={practicing ? 'page' : undefined}
        {@attach tip(['Practice', 'Solve five puzzles, work on a skill or replay your mistakes.'])}
        onclick={() => openPractice()}
      >
        <Puzzle />{t('Practice')}
      </button>
      <button
        class={{ active: screen === 'Progress' }}
        aria-current={screen === 'Progress' ? 'page' : undefined}
        {@attach tip(['Your progress', 'Review saved games, track your accuracy or repeat a line.'])}
        onclick={() => navigate('Progress')}
      >
        <ChartNoAxesColumn />{t('Progress')}
      </button>
    </nav>
    <div class="tools">
      <button
        class="streak"
        {@attach tip([
          'Daily streak',
          'Consecutive days you’ve opened Knightly. View your training history.'
        ])}
        aria-label={t(streak + ' day streak')}
        onclick={() => navigate('Progress')}
      >
        <Flame size={19} fill="#ffab42" stroke="#ed802c" />{streak}<span>
          {new Intl.NumberFormat(locale.code, { style: 'unit', unit: 'day', unitDisplay: 'long' })
            .formatToParts(streak)
            .find((p) => p.type === 'unit')?.value}
        </span>
      </button>
      <span class="divider"></span>
      <button
        class="icon language-button"
        aria-label={t('Language')}
        {@attach tip([t('Language'), languageName(locale.code)])}
        onclick={() => (panel = 'Language')}
      >
        <Globe />
      </button>
      <button
        class="icon"
        aria-label={t('Dark mode')}
        aria-pressed={settings.dark}
        {@attach tip([
          settings.dark ? 'Switch to light mode' : 'Switch to dark mode',
          'Keep your board color and change the rest of Knightly.'
        ])}
        onclick={() => (settings.dark = !settings.dark)}
      >
        {#if settings.dark}<Sun />{:else}<Moon />{/if}
      </button>
      <button
        class="icon"
        aria-label={t(settings.sound ? 'Mute sound' : 'Enable sound')}
        {@attach tip([
          settings.sound ? 'Mute sound' : 'Enable sound',
          locale.code === 'en'
            ? 'Turn move and capture sounds ' + (settings.sound ? 'off.' : 'on.')
            : 'Move sounds'
        ])}
        onclick={() => {
          settings.sound = !settings.sound;
          sound();
        }}
      >
        {#if settings.sound}<Volume2 />{:else}<VolumeX />{/if}
      </button>
      <button
        class="icon"
        aria-label={t('Trainer guide')}
        {@attach tip(['Trainer guide', 'Learn the controls, move notation and shortcuts.', '?'])}
        onclick={() => (panel = 'Trainer guide')}
      >
        <CircleHelp />
      </button>
      <button
        class="icon"
        aria-label={t('Settings')}
        {@attach tip(['Settings', 'Customize the board, sounds, move dots and bot strength.'])}
        onclick={() => (panel = 'Settings')}
      >
        <Settings />
      </button>
    </div>
  </div>
</header>

{#snippet player(c: Color, top: boolean)}
  {const human = $derived(c === side)}
  <div class="player">
    <img src={human ? '/player.svg' : '/bot.svg'} alt="" />
    <strong>{mode === 'Explore' ? t(colorName(c)) : human ? t('You') : 'Stockfish'}</strong>
    {#if mode !== 'Explore'}
      <button
        class="color"
        {@attach tip(
          mode === 'Play'
            ? ['Choose a side', 'Set up a new game as White or Black.']
            : [
                'Change training side',
                'Start this line as White or Black. To rotate the board only, use Flip board.'
              ]
        )}
        onclick={() => (panel = mode === 'Play' ? 'New game' : 'Training side')}
      >
        <i class={{ black: c === 'b' }}></i>{t(colorName(c))}<ChevronDown size={13} />
      </button>
    {/if}
    <div class="grow"></div>
    {#if top}
      <button
        class="score"
        {@attach tip([
          'Position evaluation',
          'Positive favors White. Negative favors Black. One point is about a pawn. Click for details.'
        ])}
        onclick={() => (panel = 'Position evaluation')}
      >
        {#if estimate && !estimate.mate && !over}<strong>{t(formatEval(estimate, game))}</strong>{/if}
        <span>{t(advantage)}</span><Info size={14} />
      </button>
      <div class="board-tools">
        <button
          class={['icon', { lit: attacks }]}
          aria-pressed={attacks}
          aria-label={t('Toggle attacks')}
          {@attach tip([
            attacks ? 'Hide attacks' : 'Show attacks',
            'Green shows attacks by the bottom player. Red shows threats from the top player. Select a piece to isolate its attacks.',
            'A'
          ])}
          onclick={() => (attacks = !attacks)}
        >
          <Crosshair />
        </button>
        <button
          class="icon"
          {@attach tip([
            'Flip board',
            'Put ' + colorName(other(bottom)) + ' at the bottom without changing your side.',
            'F'
          ])}
          aria-label={t('Flip board')}
          onclick={() => (reversed = !reversed)}
        >
          <ArrowDownUp />
        </button>
        <button
          class="icon"
          {@attach tip(
            focus
              ? ['Exit focus mode', 'Bring back the coach and move history.', 'Esc']
              : ['Focus mode', 'Hide the coach and enlarge the board. Press Esc to return.']
          )}
          aria-label={t('Toggle focus mode')}
          onclick={() => (focus = !focus)}
        >
          {#if focus}<Minimize />{:else}<Maximize />{/if}
        </button>
      </div>
    {:else}
      <button
        class="explain-link"
        aria-label={locale.code === 'en' ? 'Explain position' : t('Explain')}
        disabled={busy}
        onclick={() => (panel = 'Position guide')}
        {@attach tip([
          'Explain position',
          'See what changed, inspect attackers and defenders, or preview a plan.',
          'I'
        ])}
      >
        <ScanSearch size={17} /><span>
          {t('Explain')}{#if locale.code === 'en'}<span class="wide">{' position'}</span>{/if}
        </span>
      </button>
      {#if reviewing}
        <button
          class="review-tag"
          onclick={() => seek(moves.length)}
          {@attach tip([
            'Back to latest',
            'Return to the current position. Your moves are still saved.',
            'End'
          ])}
        >
          <History size={15} />{t('Reviewing ·')}
          {t(currentLabel)}<CornerUpLeft size={14} />
        </button>
      {:else if selection}
        <span class={['selection', { warning: selectionWarning }]} role="status">{t(selection)}</span>
      {:else if mistake}
        <span class="turn try-again" role="status"><RotateCcw size={15} />{t('Try again')}</span>
      {:else if soundAlternative}
        <span class="turn" role="status">{t(feedback?.grade ?? '')}</span>
      {:else if attemptedMove}
        <span class="turn pending" role="status">{t(busy ? 'Checking…' : 'Ungraded')}</span>
      {:else if attacks}
        <div class="legend"><b>●</b> {t('Threats')} <em>●</em> {t('Attacks')}</div>
      {:else if over || finished || completed}
        <span class="turn">{t(completed ? 'Line complete' : over ? endText() : 'Game ended')}</span>
      {:else}
        <span class="turn">
          <span></span>{t(
            busy
              ? 'Thinking…'
              : mode === 'Explore' || !ourTurn
                ? colorName(game.turn()) + ' to move'
                : 'Your turn'
          )}
        </span>
      {/if}
    {/if}
  </div>
{/snippet}

{#snippet rail()}
  {#key mode + line.family + (activeMix?.family ?? '') + side}
    <PracticeRail
      {all}
      {line}
      {side}
      mode={archive ? 'Review' : mode}
      mix={activeMix}
      activeTitle={displayed?.title}
      completed={stats.completed}
      {due}
      {gameMistakes}
      count={stats.practice.day === day(new Date()) ? stats.practice.today.length : 0}
      {choose}
      mixLines={startMixed}
      close={() => {
        branchPreview = undefined;
        if (panel === 'Practice list') panel = undefined;
        else settings.sidebar = false;
      }}
      practice={openPractice}
      library={() => openLibrary()}
      review={() => navigate('Progress')}
      options={railOptions}
      preview={(m) => (branchPreview = m)}
      play={(m) => {
        panel = undefined;
        play(m);
      }}
      {busy}
    />
  {/key}
{/snippet}

{#if screen === 'Home'}
  <Welcome
    {hasBoard}
    stats={stats.practice}
    today={day(new Date())}
    due={due.length}
    learn={() => (hasBoard ? navigate('Trainer') : choose(firstLesson, 'w', false))}
    browse={() => openLibrary()}
    practice={() => openPractice('mix')}
    endgames={() => openPractice(endgameIndex)}
    play={() => (panel = 'New game')}
    progress={() => navigate('Progress')}
  />
{/if}
{#snippet tipsToggle()}
  <button class="link min-h-9" onclick={() => (settings.betweenGameTips = !settings.betweenGameTips)}>
    <Lightbulb size={15} />{t(settings.betweenGameTips ? 'Hide tips' : 'Show tips')}
  </button>
{/snippet}
{#if practiceDay}
  <Practice
    {request}
    visible={practicing}
    bind:this={practiceKeys}
    bind:ask={settings.reflection}
    showTips={settings.betweenGameTips}
    {tipsToggle}
    palette={palettes[settings.palette]}
    games={stats.games}
    stats={stats.practice}
    today={practiceDay}
    sound={moveFeedback}
    coords={settings.coords}
    dots={settings.dots}
    openings={() => openLibrary('essentials')}
    playBot={() => (panel = 'New game')}
    onAttempt={(p, clean) => record(stats.practice, p, clean)}
    onFinish={(p) => {
      const practice = stats.practice;
      if (practice.day !== practiceDay) {
        practice.day = practiceDay;
        practice.today = [];
      }
      if (!practice.today.includes(p.id)) practice.today.push(p.id);
    }}
  />
{/if}
{#if screen === 'Trainer'}
  <main
    class={{ lesson: true, focus: focus, 'with-list': railVisible }}
    style:--light={palettes[settings.palette][0]}
    style:--dark={palettes[settings.palette][1]}
  >
    {#if railVisible}<aside class="practice-rail" aria-label={t('Practice list')}>
        {@render rail()}
      </aside>{/if}
    <section class="playfield">
      {@render player(other(bottom), true)}
      <div class="board-wrap" bind:this={boardWrap}>
        <button
          class={['meter', { inverted: bottom === 'w' }]}
          {@attach tip([
            'Who’s ahead?',
            'A longer section favors that color. The center line marks an even position.'
          ])}
          aria-label={t('Position evaluation · ' + advantage)}
          onclick={() => (panel = 'Position evaluation')}
        >
          <span style:height={whiteShare + '%'}></span>
        </button>
        <Board
          {game}
          {bottom}
          {onSelection}
          {attacks}
          {hint}
          {hintSquare}
          {marker}
          missedMove={mistake ? attemptedMove : undefined}
          diagram={previewMove
            ? [{ from: previewMove.from, to: previewMove.to, color: replyColor }]
            : previewReply
              ? [{ from: previewReply.from, to: previewReply.to, color: replyColor }]
              : !attacks && !selection && !showingHint
                ? replyFrame?.arrows
                : undefined}
          {play}
          coords={settings.coords}
          dots={settings.dots}
          disabled={boardLocked}
        />
      </div>
      {@render player(bottom, false)}
    </section>
    <section class="trainer">
      <div class="hero">
        <button
          class="opening"
          {@attach tip(['Change opening', 'Browse the library or search for a different opening.'])}
          onclick={() => openLibrary()}
        >
          <span>
            {t(
              activeMix?.family ??
                detected?.family ??
                (mode === 'Explore' ? 'Free exploration' : 'Open game')
            )}
          </span><ChevronDown size={21} />
        </button>
        <button
          class="variation"
          aria-live="polite"
          {@attach tip([
            'Choose variation',
            blind && !recognized
              ? 'Pick one line to practice it on its own.'
              : displayed
                ? displayed.title + ' · Browse other lines in this opening.'
                : 'Find an opening to practice.'
          ])}
          onclick={() => openLibrary(detected ? 'variations' : 'browse')}
        >
          {#if mixing}<Shuffle size={16} />{/if}
          {#if blind && !recognized}
            <strong>{t('Mixed variations')}</strong>
          {:else}
            {#if displayed}<span>{displayed.code}</span>{/if}
            <strong>{t(displayed?.title ?? 'Choose an opening')}</strong>
          {/if}
          <ChevronDown size={15} />
        </button>
      </div>
      {#if playout && saved}
        <div class="playout-bar">
          <strong><GitBranch size={17} />{t('Playing out')} {playout.move.san}</strong>
          <button
            class="link"
            onclick={back}
            {@attach tip([
              'Return to the original position',
              'Return to the position before your move. This practice game is discarded.',
              'Esc'
            ])}
          >
            <CornerUpLeft size={16} />{t('Back to')}
            {t(saved.mode === 'Drill' ? 'drill' : 'lesson')}
          </button>
        </div>
      {:else}
        <div class="modes" role="group" aria-label={t('Training mode')}>
          {#each modes as item}
            <button
              class={{ chosen: mode === item.label }}
              aria-pressed={mode === item.label}
              {@attach tip([item.label, modeHelp(item.label, item.help)])}
              onclick={() => switchMode(item.label)}
            >
              <item.icon />{t(item.label)}
            </button>
          {/each}
        </div>
      {/if}
      <div class="body">
        <div
          class={[
            'coach',
            {
              caution: feedback?.bad,
              departure: !!attemptedMove,
              retry: mistake,
              alternate: soundAlternative,
              pending: !!attemptedMove && !feedback?.grade,
              clue: !!hintSquare,
              reviewing
            }
          ]}
          aria-live="polite"
        >
          {#if !attemptedMove}<img src="/coach.svg" alt="" />{/if}
          <div>
            <div class="feedback-heading">
              <h3 class={{ warn: feedback?.bad }}>
                {#if archive}<History size={16} />{t('Game review ·')} {t(currentLabel)}
                {:else if reviewing}<History size={16} />{t('Reviewing ·')} {t(currentLabel)}
                {:else if completed}{t(over ? endText() : 'Line complete!')}
                {:else if over}{t(endText())}
                {:else if finished}{t('Game ended')}
                {:else if attemptedMove}
                  {#if mistake}
                    {#key attemptedMove}
                      <span class="retry-icon"><X size={16} strokeWidth={3.2} /></span>
                    {/key}
                    {t('Try again')} · {attemptedMove.san}
                  {:else if busy}
                    {t('Checking')} {attemptedMove.san}…
                  {:else}
                    <GitBranch size={17} />{attemptedMove.san} · {t(
                      otherOpening ? 'Different opening' : 'Different line'
                    )}
                  {/if}
                {:else if feedback}{t(feedback.title)}
                {:else if busy}{t('Thinking…')}
                {:else if !ourTurn}{t('Reviewing the position')}
                {:else if mode === 'Explore'}{t('Position analysis')}
                {:else if mode === 'Drill'}{t('Recall the next move')}
                {:else}{locale.code === 'en' ? 'Your move' : t('Your turn')} · {t(colorName(side))}{/if}
              </h3>
              <div class="feedback-options">
                {#if atResult}{@render tipsToggle()}{/if}
                {#if replay}
                  <button
                    class="watch"
                    onclick={() => (panel = 'Move replay')}
                    {@attach tip([
                      'Watch the moves',
                      'Replay your move and Stockfish’s reply without changing your position.'
                    ])}
                  >
                    <CirclePlay size={16} />{t('Watch')}
                    {replay.moves[1]?.san ?? t('move')}
                  </button>
                {/if}
                {#if attemptedMove && !busy}
                  <button
                    class="play-out"
                    onclick={playOut}
                    {@attach tip([
                      'Play out ' + attemptedMove.san,
                      'Continue against Stockfish, then come back to this position. These moves won’t affect your stats.'
                    ])}
                  >
                    <Swords size={16} />{t('Play it out')}
                  </button>
                {/if}
              </div>
            </div>
            {#if feedback?.grade}
              <button
                class="grade"
                onclick={() => (panel = 'Position evaluation')}
                {@attach tip([
                  (departure?.title ?? 'Your move') + ' · ' + feedback.grade,
                  (departure?.idea ?? feedback.swing ?? 'Stockfish’s score before and after your move.') +
                    ' Click for the full explanation.'
                ])}
              >
                <b class={{ warn: feedback.bad }}>
                  {#if feedback.bad}<CircleAlert size={14} />{:else}<Star
                      size={14}
                      fill="currentColor"
                    />{/if}
                  {t(
                    attemptedMove
                      ? 'Stockfish · '
                      : (completed || over) && feedback.played
                        ? feedback.played + ' · '
                        : ''
                  )}{t(feedback.grade)}
                </b>
                <span>{t(feedback.change)}</span>
              </button>
            {/if}
            {#if !atResult || settings.betweenGameTips}
              <p dir="auto">
                {#if attemptedMove}
                  {#if feedback?.bad}
                    {#if departure}<strong>{t(departure.title)}.</strong>{/if}
                    {t(feedback.consequence || feedback.text)}
                  {:else if soundAlternative}
                    {#if departure}<strong>{t(departure.title)}.</strong> {t(departure.idea)}
                    {:else}{t(purpose(attemptedMove))}{/if}
                  {:else}{t(feedback?.text)}{/if}
                  {#if !busy}
                    <span class="lesson-plan">
                      {#if mode === 'Learn' && expected}
                        {#if otherOpening}
                          <strong>{t(line.family)} {t('· Play')} {expected.san}.</strong>
                        {:else}
                          <strong>{t('This line uses')} {expected.san}.</strong>
                        {/if}
                        {t(note)}
                      {:else if mistake}
                        <strong>{t('Try another move for')} {t(colorName(side))}.</strong>
                      {:else}
                        {t('Find the move in')}
                        {t(mixing ? 'your mix' : 'this drill')}
                        {t('from the same position.')}
                      {/if}
                    </span>
                  {/if}
                {:else if archive}{t(reviewText)}
                  {t(feedback?.text ?? 'Step through the game or try another move on the board.')}
                {:else if reviewing}{t(reviewText)}
                  {#if feedback?.book}{t('This is a book move.')}{/if}
                  {#if !ply}{t('Step forward to replay the moves.')}{/if}
                {:else if completed && over}{t(line.title)}
                  {t('complete.')}
                  {t(feedback?.text ?? 'Replay the pattern from memory.')}
                {:else if completed}{t(line.title)}
                  {t('complete.')}
                  {t(mixed ? 'Ready for a new variation?' : 'Drill it from memory or play on.')}
                {:else if over || finished}{t(
                    feedback?.text ?? 'Step through your moves or explore another continuation.'
                  )}
                {:else if feedback}
                  {#if guided && feedback.book && !feedback.retry && ourTurn && mode === 'Learn'}{t(note)}
                  {:else if mode === 'Drill' && feedback.book && !feedback.retry && ourTurn}
                    <strong>{moves[ply - 1]}</strong> · {t(reviewText)}
                    {#if recognized && recognized.at >= ply - 1}{t('You’re in the')}
                      <strong>
                        {t(recognized.title)}
                      </strong>.{/if}
                    {t('How do you respond?')}
                  {:else}{t(feedback.text)}{/if}
                {:else if playout && !ourTurn}{t('Stockfish is choosing a reply.')}
                {:else if playout}{t('Keep playing as')}
                  {t(colorName(side))}. {t('Return to your original position whenever you’re ready.')}
                {:else if !ourTurn}{t('Step forward or open Explore to try a different reply.')}
                {:else if mode === 'Learn'}{t(note)}
                {:else if mixing}
                  {#if blind}{t('Play as Black. The bot mixes')} {currentMix.lines.length} {t('lines.')}
                  {:else}{t('Play')} <strong>{t(line.title)}</strong> {t('as White.')}{/if}
                  {t('Any continuation in this mix counts.')}
                {:else if mode === 'Drill'}{t('Play the')}
                  {t(colorName(side).toLowerCase())}
                  {t('moves from memory. Use a hint if you get stuck.')}
                {:else if mode === 'Explore'}{t(
                    'Move either side to try a new idea. Select an earlier move to explore a different line.'
                  )}
                {:else if free}{t('You’re playing as')}
                  {t(colorName(side))}. {t('I’ll review each move and point out threats.')}
                {:else}{t('Play the opening as')}
                  {t(colorName(side))}. {t(
                    'Stockfish will follow the line until you deviate, then play freely.'
                  )}{/if}
              </p>
            {/if}
            {#if evaluation && mode === 'Explore' && !archive}<small>
                Stockfish 19 · {t(evaluation)}{t(engineMove ? ' · Best ' + engineMove.san : '')}
              </small>{/if}
            {#if alternative && (!feedback || (feedback.book && !feedback.retry))}
              <button
                class="link mt-2"
                {@attach tip(['Try another continuation', 'Switch to a different reply at this move.'])}
                onclick={() => {
                  if (alternative) start(alternative, 'Learn', side, alternative.moves.slice(0, ply));
                }}
              >
                <GitBranch size={15} />
                {t(side === 'b' ? 'What if White plays' : 'What if Black plays')}
                {alternative.moves[ply - 1]}? <ArrowUpRight size={15} />
              </button>
            {/if}
          </div>
        </div>
        <div class="actions move-controls">
          {#if !archive && !reviewing && !finished && !completed && !over && ourTurn}
            <button
              class="secondary quick-undo"
              aria-label={t(
                mistake ? 'Retry this position' : attemptedMove ? 'Resume training' : 'Undo move'
              )}
              disabled={busy || (!attemptedMove && undoDisabled)}
              onclick={() => {
                if (attemptedMove) {
                  clear();
                  revealBoard();
                } else undo();
              }}
            >
              {#if attemptedMove && !mistake}<BookOpen size={17} />{t('Resume')}
              {:else}<Undo2 size={17} />{t(mistake ? 'Retry' : 'Undo')}{/if}
            </button>
          {/if}
          {#if archive}
            <button class="secondary" onclick={() => navigate('Progress')}>
              <History />{t('Saved games')}
            </button>
            {#if feedback?.bad && ply}
              <button
                class="primary"
                onclick={() => {
                  openPractice(undefined, gamePuzzle(timeline[ply - 1]));
                }}
              >
                {t('Retry this move')}
                <RotateCcw />
              </button>
            {:else}
              <button class="primary" onclick={() => (archive = undefined)}>
                {t('Explore here')}
                <Compass />
              </button>
            {/if}
          {:else if playout && (reviewing || over)}
            <button class="secondary" onclick={restartPlayout}>
              <RotateCcw />{t('Replay')}
              {playout.move.san}
            </button>
            {#if reviewing}
              <button class="primary" onclick={() => seek(moves.length)}>
                {t('Back to latest')}
                <ChevronLast />
              </button>
            {:else}
              <button class="primary" onclick={back}>{t('Back to position')} <CornerUpLeft /></button>
            {/if}
          {:else if reviewing}
            <button
              class="secondary"
              {@attach tip(['Explore here', 'Test either side without changing your original line.'])}
              onclick={() => switchMode('Explore')}
            >
              <Compass />{t('Explore here')}
            </button>
            <button
              class="primary"
              {@attach tip([
                'Back to latest',
                'Return to ' +
                  moveLabel(timeline.at(-1)!, moves.length) +
                  ' without changing your moves.',
                'End'
              ])}
              onclick={() => seek(moves.length)}
            >
              {t('Back to latest')}
              <ChevronLast />
            </button>
          {:else if completed}
            <button
              class="secondary"
              {@attach tip([
                mixed ? 'Next line' : 'Drill again',
                mixed
                  ? 'Practice another variation from this mix.'
                  : 'Practice from memory, starting at move one.'
              ])}
              onclick={() => (mixed ? enterDrill() : start(line, 'Drill', side))}
            >
              {#if mixed}<Shuffle />{t('Next line')}{:else}<RotateCcw />{t('Drill again')}{/if}
            </button>
            {#if over}
              <button class="primary" onclick={() => openLibrary()}>
                <LibraryBig />{t('More openings')}
              </button>
            {:else}
              <button
                class="primary"
                {@attach tip(['Play on', 'Continue this position against the bot.'])}
                onclick={() => start(line, 'Play', side, moves.slice(0, ply), true)}
              >
                {t('Play on')}
                <ArrowRight />
              </button>
            {/if}
          {:else if over && mode === 'Explore' && saved}
            <button class="secondary" onclick={back}><CornerUpLeft />{t('Return')}</button>
            <button class="primary" onclick={() => seek(ply - 1)}>{t('Review')}</button>
          {:else if over || finished}
            <button class="secondary" onclick={() => seek(ply - 1)} disabled={!ply}>{t('Review')}</button>
            <button class="primary" onclick={() => (panel = 'New game')}>
              {t('New game')}
              <ArrowRight />
            </button>
          {:else if mode === 'Explore'}
            <button
              class="secondary"
              {@attach tip(
                saved
                  ? [
                      'Return to ' + saved.mode,
                      'Leave this exploration and restore your earlier position.',
                      'Esc'
                    ]
                  : ['Play a bot', 'Choose your side and starting position.']
              )}
              onclick={() => (saved ? back() : (panel = 'New game'))}
            >
              <CornerUpLeft />{t(saved ? 'Return' : 'Play bot')}
            </button>
            <button
              class="primary"
              {@attach tip([
                hint ? 'Hide arrow' : 'Show best move',
                'Toggle the arrow for Stockfish’s preferred move.'
              ])}
              onclick={() => showHint(true)}
              disabled={busy}
            >
              <Eye />{t(hint ? 'Hide arrow' : 'Show best')}
            </button>
          {:else if busy && !ourTurn}
            <div class="replying" role="status">
              <span></span>{t(
                feedback?.grade ? colorName(game.turn()) + ' is replying…' : 'Analyzing your move…'
              )}
            </div>
          {:else if !ourTurn}
            {#if playout}<button class="secondary" onclick={back}><CornerUpLeft />{t('Return')}</button>
            {:else}<button class="secondary" onclick={() => switchMode('Explore')}>
                <Compass />{t('Explore')}
              </button>{/if}
            <button
              class="primary"
              onclick={() => (ply < moves.length ? seek(ply + 1) : reply())}
              disabled={busy}
            >
              {t('Continue')}
              <ArrowRight />
            </button>
          {:else}
            <button
              class="secondary"
              {@attach tip([
                showingHint && !hint ? 'Hide hint' : 'Get a hint',
                'Highlight the piece in blue. You choose where it goes.',
                'H'
              ])}
              onclick={() => showHint(false)}
              aria-pressed={!!hintSquare}
              disabled={busy}
            >
              <Lightbulb />{t(showingHint && !hint ? 'Hide hint' : 'Hint')}
            </button>
            <button
              class="primary"
              {@attach tip([
                hint ? 'Hide move' : 'Show move',
                hint
                  ? 'Remove the arrow and return to the coach.'
                  : 'Draw an arrow on the board. You’ll still make the move yourself.'
              ])}
              onclick={() => showHint(true)}
              aria-pressed={!!hint}
              disabled={busy}
            >
              {t(hint ? 'Hide move' : 'Show move')}
              {#if hint}<X />{:else}<Eye />{/if}
            </button>
          {/if}
        </div>

        {#if !railVisible && !archive && mode === 'Explore' && branches.length}
          <div class="branches">
            {#each branches as [san, l]}
              <button
                disabled={busy}
                {@attach tip([l.family, l.title + ' · Play ' + san + ' on the board.'])}
                onclick={() => play(asSan(game, san)!)}
              >
                {san} <span>{t(ply < 2 ? l.family : l.title)}</span>
              </button>
            {/each}
          </div>
        {/if}
        <div class="history-label">
          <h3>{t('Move history')}</h3>
          {#if archive}
            {#if mistakes.some((i) => i !== ply)}
              <button class="link" onclick={() => seek(mistakes.find((i) => i > ply) ?? mistakes[0])}>
                {t('Next mistake')}
                <ChevronRight size={15} />
              </button>
            {:else}<span>
                {Math.ceil(moves.length / 2)}
                {t(moves.length > 2 ? 'moves' : 'move')}
              </span>{/if}
          {:else if playout}
            {#if canRetry}
              <button class="link" onclick={retryHere}>
                <ListRestart size={16} />{t('Retry from here')}
              </button>
            {:else}<span>{t('Practice only · Unsaved')}</span>{/if}
          {:else if canRetry}
            <button
              class="link"
              {@attach tip(
                mode === 'Play'
                  ? [
                      'Play from here',
                      'Start a new bot game from this position. The previous game stays in Progress.'
                    ]
                  : ['Retry from here', 'Replay this part of the line, replacing the moves that follow.']
              )}
              onclick={retryHere}
            >
              <ListRestart size={16} />{t(mode === 'Play' ? 'Play from here' : 'Retry from here')}
            </button>
          {:else if reviewing}
            <span>{t('Latest ·')} {moveLabel(timeline.at(-1)!, moves.length)}</span>
          {:else if mixing}
            <button
              class="link"
              {@attach tip(['New line', 'Skip to another variation. Restart repeats this line.'])}
              onclick={() => startMixed(currentMix)}
            >
              <Shuffle size={15} />
              {t('New line')}
            </button>
          {:else if mode === 'Drill' && !mixed && currentMix.lines.length > 1}
            <button
              class="link"
              onclick={() => startMixed(currentMix)}
              {@attach tip(['Mix lines', 'Shuffle variations from this opening.'])}
            >
              <Shuffle size={15} />{t('Mix lines')}
            </button>
          {:else if guided}
            <span class="line-progress">
              <progress value={ply} max={line.moves.length} aria-label={t('Line progress')}></progress>
              {t('Move')}
              {Math.min(Math.floor(ply / 2) + 1, Math.ceil(line.moves.length / 2))}
              {t('of')}
              {Math.ceil(line.moves.length / 2)}
            </span>
          {:else if mode === 'Play'}
            <button class="link" onclick={() => (panel = 'New game')}>{t('New game')}</button>
          {:else}
            <button class="link" onclick={freshExplore}>{t('Start fresh')}</button>
          {/if}
        </div>
        <div class="history-head" aria-hidden="true">
          <span>#</span><span><i></i> {t('White')}</span><span><i class="black"></i> {t('Black')}</span>
        </div>
        <div class="history" bind:this={historyBox} bind:clientHeight={historyHeight}>
          {#each Array(Math.max(1, Math.ceil(moves.length / 2))) as _, i}
            <div class="row">
              <span>{i + 1}.</span>
              {#each [2 * i, 2 * i + 1] as j}
                {const san = $derived(moves[j])}
                <button
                  disabled={!san}
                  data-ply={j + 1}
                  aria-current={ply === j + 1 ? 'step' : undefined}
                  {@attach tip(
                    san
                      ? [
                          moveLabel(timeline[j], j + 1) +
                            (comments[j + 1]?.grade
                              ? ' · ' + comments[j + 1].grade
                              : guided
                                ? ' · Book move'
                                : ''),
                          describeMove(timeline[j]) + (ply !== j + 1 ? ' Select to review.' : '')
                        ]
                      : ['Waiting for ' + (j % 2 ? 'Black' : 'White')]
                  )}
                  class={{ current: ply === j + 1 }}
                  onclick={() => seek(j + 1)}
                >
                  {san || '…'}
                  {#if san && comments[j + 1]?.grade && (mode === 'Explore' || (j % 2 === 0 ? 'w' : 'b') === side)}
                    <small class={{ warn: comments[j + 1].bad }}>{t(comments[j + 1].grade ?? '')}</small>
                  {:else if san && guided}<BookOpen size={14} strokeWidth={2.2} />
                  {/if}
                </button>
              {/each}
            </div>
          {/each}
        </div>
      </div>
      <div class="transport">
        <button
          class="restart"
          aria-label={t('Restart')}
          {@attach tip(
            playout
              ? ['Replay ' + playout.move.san, 'Start again from your attempted move.']
              : mode === 'Explore'
                ? ['Reset board', 'Clear this exploration and return to the starting position.']
                : mode === 'Play'
                  ? [
                      'Restart game',
                      'Start a new game from move one. Your current game stays in Progress.'
                    ]
                  : [
                      'Restart this line',
                      'Play this same variation from move one. Your completed drills stay saved.'
                    ]
          )}
          onclick={() =>
            playout
              ? restartPlayout()
              : mode === 'Explore'
                ? freshExplore()
                : start(line, mode, side, [], free, activeMix)}
        >
          <RotateCcw /><span>{t('Restart')}</span>
        </button>
        <span class="divider"></span>
        <div class="steps" role="group" aria-label={t('Replay controls')}>
          <button
            aria-label={t('First position')}
            {@attach tip([
              'First position',
              ply ? 'View the board before move one. Your moves are preserved.' : 'Already at the start.',
              'Home'
            ])}
            disabled={!ply}
            onclick={() => seek(0)}
          >
            <ChevronFirst />
          </button>
          <button
            aria-label={t('Previous move')}
            {@attach tip([
              'Previous move',
              ply ? 'Step back without undoing ' + moves[ply - 1] + '.' : 'No earlier move.',
              '←'
            ])}
            disabled={!ply}
            onclick={() => seek(ply - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label={t('Next move')}
            {@attach tip([
              'Next move',
              ply < moves.length ? 'Replay ' + moves[ply] + '.' : 'No later move yet.',
              '→'
            ])}
            disabled={ply === moves.length}
            onclick={() => seek(ply + 1)}
          >
            <ChevronRight />
          </button>
          <button
            aria-label={t('Latest position')}
            {@attach tip([
              'Latest position',
              ply < moves.length
                ? 'Jump to the end of the move history.'
                : 'You’re already at the latest position.',
              'End'
            ])}
            disabled={ply === moves.length}
            onclick={() => seek(moves.length)}
          >
            <ChevronLast />
          </button>
        </div>
        {#if mode === 'Play'}
          <span class="divider"></span>
          <button
            aria-label={t('Take back')}
            {@attach tip([
              'Take back',
              reviewing
                ? 'Return to the latest position to undo a move.'
                : 'Undo your last move and the bot’s reply.'
            ])}
            disabled={undoDisabled}
            onclick={undo}
          >
            <Undo2 />
          </button>
          {#if !playout}<button
              aria-label={t('Resign')}
              {@attach tip(['Resign game', 'End this game and keep it in Progress for review.'])}
              disabled={finished || over || reviewing || busy}
              onclick={() => (panel = 'Resign game?')}
            >
              <Flag />
            </button>{/if}
        {/if}
      </div>
    </section>
  </main>
{/if}
{#if library}
  <div hidden={screen !== 'Openings'}>
    {#key library}
      <main
        class="library-screen page-view"
        aria-label={t('Openings')}
        style:--light={palettes[settings.palette][0]}
        style:--dark={palettes[settings.palette][1]}
      >
        {#if error}<p role="alert">{t(error)}</p>{/if}
        <Library
          {book}
          {choose}
          essentials={library.essentials}
          {startMixed}
          currentSide={library.side}
          currentSource={library.source}
          initial={library.family}
          done={stats.completed}
        />
      </main>
    {/key}
  </div>
{/if}
{#if screen === 'Progress'}
  <main
    class="progress-screen page-view"
    aria-label={t('Progress')}
    style:--light={palettes[settings.palette][0]}
    style:--dark={palettes[settings.palette][1]}
  >
    <Progress
      {stats}
      {streak}
      {due}
      {all}
      {currentMix}
      {startMixed}
      {reviewGame}
      {resumeGame}
      {choose}
      today={day(new Date())}
      practice={() => openPractice()}
      bind:prioritize={settings.prioritize}
    />
  </main>
{/if}
{#if question}
  <div style:--light={palettes[settings.palette][0]} style:--dark={palettes[settings.palette][1]}>
    <Reflection
      {bottom}
      {question}
      bind:ask={settings.reflection}
      lesson={attemptedMove ? expected : undefined}
      done={finishQuestion}
      canUndo={mode === 'Play' || mode === 'Explore'}
    />
  </div>
{/if}

{#snippet sides()}
  <h4>{t('Play as')}</h4>
  <div class="flex gap-3">
    {#each ['w', 'b'] as c}
      <button
        class={['secondary flex-1', { lit: side === c }]}
        disabled={guided && panel === 'Training side' && !mixed && line.moves.length === 1 && c === 'b'}
        onclick={() => {
          if (panel === 'Training side' && activeMix)
            startMixed(buildMix(all, activeMix.family, c as Color, activeMix.source));
          else if (panel === 'Training side') start(line, mode, c as Color);
          else side = c as Color;
        }}
      >
        <i class={{ black: c === 'b' }}></i>{t(c === 'w' ? 'White' : 'Black')}
      </button>
    {/each}
  </div>
{/snippet}
{#snippet levels()}
  <h4>{t('Bot strength')}</h4>
  <div class="segmented" role="group" aria-label={t('Bot strength')}>
    {#each ['Beginner', 'Club', 'Strong'] as level, i}
      <button aria-pressed={settings.level === i} onclick={() => (settings.level = i)}>
        {t(level)}
      </button>
    {/each}
  </div>
  <p class="muted">
    {t(
      [
        'Occasionally makes random moves so you can practice spotting mistakes.',
        'Chooses among several strong replies. Watch for tactics.',
        'Plays its top choice with a deeper search.'
      ][settings.level]
    )}
  </p>
{/snippet}
<dialog
  bind:this={dialog}
  oncancel={() => (panel = undefined)}
  onclick={(e) => {
    if (e.target === dialog) panel = undefined;
  }}
  aria-label={panel && t(panel)}
>
  <div class="sheet">
    <div class="flex items-center justify-between">
      <h2>{panel && t(panel)}</h2>
      <button
        class="icon"
        aria-label={t('Close')}
        {@attach tip(['Close', undefined, 'Esc'])}
        onclick={() => (panel = undefined)}
      >
        <X />
      </button>
    </div>
    {#if panel === 'Language'}
      <LanguagePicker bind:value={settings.language} detected={browserLanguage} />
    {:else if panel === 'Practice list'}
      <div class="small-rail">{@render rail()}</div>
    {:else if panel === 'Move replay' && replay}
      <div
        class="guide-host"
        style:--light={palettes[settings.palette][0]}
        style:--dark={palettes[settings.palette][1]}
      >
        <MoveReplay
          {bottom}
          {replay}
          playOut={attemptedMove ? playOut : undefined}
          close={() => (panel = undefined)}
          onCompare={() => {
            if (mode === 'Drill') round.assisted = true;
          }}
        />
      </div>
    {:else if panel === 'Position guide'}
      <div
        class="guide-host"
        style:--light={palettes[settings.palette][0]}
        style:--dark={palettes[settings.palette][1]}
      >
        <PositionGuide
          {game}
          {bottom}
          notation={guided && expected ? line.moves.slice(ply, ply + 4) : (estimate?.pv ?? [])}
          lesson={guided && !!expected}
          explanation={guided ? note : ''}
          attempt={attemptedMove}
          consequence={feedback?.consequence}
          score={advantage +
            (estimate && !estimate.mate && !over ? ' · ' + formatEval(estimate, game) : '')}
          close={() => (panel = undefined)}
          onHelp={() => {
            if (mode === 'Drill') round.assisted = true;
          }}
        />
      </div>
    {:else if panel === 'Resign game?'}
      <p class="my-4">{t('This ends the game. You can still review every move in Progress.')}</p>
      <div class="flex gap-3">
        <button class="secondary flex-1" onclick={() => (panel = undefined)}>{t('Keep playing')}</button>
        <button
          class="primary resign flex-1"
          onclick={() => {
            clear();
            finished = true;
            storeGame();
            panel = undefined;
          }}
        >
          {t('Resign game')}
        </button>
      </div>
    {:else if panel === 'Trainer guide'}
      <div class="scrollbox guide">
        <div class="guide-intro">
          <MousePointer2 size={22} />
          <p>
            {t(
              'Drag a piece or select it and tap its destination. Hover over a control or press and hold it on a touch screen for help.'
            )}
          </p>
        </div>
        <h4>{t('Choose a mode')}</h4>
        {#each modes as item}
          <div class="guide-row">
            <item.icon size={18} /><strong>{t(item.label)}</strong><span>
              {t(modeHelp(item.label, item.help))}
            </span>
          </div>
        {/each}
        <h4>{t('Understand the position')}</h4>
        <p>
          <b>{t('Hint')}</b>
          {t('highlights your piece in blue.')} <b>{t('Show move')}</b>
          {t('adds a green arrow. Use')}
          <b>{t('Explain position')}</b>
          {t('under the board to inspect attacks, compare moves and preview a plan.')}
        </p>
        <p>
          {t(
            'When Stockfish spots a weak move, pick what the blue move does. Compare your move, the reply and a stronger option. Turn questions off in Settings to play uninterrupted.'
          )}
        </p>
        <h4>{t('Mixed drills')}</h4>
        <p>
          {t('Choose an opening and use')} <b>{t('Mix lines')}</b>
          {t(
            'to shuffle variations. As White, you see the variation from move one. As Black, you see its name as soon as the moves identify it. Any continuation in your set counts. A good move outside the set leaves your score unchanged. A red × flags an inaccuracy, mistake or blunder outside the line. Select'
          )}
          <b>{t('Progress')}</b>
          {t('to revisit your missed lines.')}
        </p>
        <h4>{t('Read the moves')}</h4>
        <p>
          {t('Each row shows White on the left and Black on the right.')} <b>3… Bf5</b>
          {t('means Black moved a bishop to f5 on move three. Select any move to review it, then use')}
          <b>{t('Back to latest')}</b>
          {t('to resume.')}
        </p>
        <p>
          <b>{t('K')}</b>
          {t('king ·')} <b>{t('Q')}</b>
          {t('queen ·')} <b>{t('R')}</b>
          {t('rook ·')} <b>{t('B')}</b>
          {t('bishop ·')}
          <b>{t('N')}</b>
          {t('knight. A pawn move starts with a lowercase file letter.')} <b>×</b>
          {t('or')} <b>x</b>
          {t('means capture,')}
          <b>+</b>
          {t('means check and')} <b>{t('O-O')}</b>
          {t('means castle kingside.')}
        </p>
        <p>
          {t(
            'A book icon marks a move in the opening line. Select a grade to see what the numbers mean.'
          )}
        </p>
        <p>
          {t(
            'When the board has keyboard focus, use the arrow keys to move between squares and Enter or Space to select a piece and its destination. Tab out of the board to step through history.'
          )}
        </p>
        <h4>{t('Shortcuts')}</h4>
        {#each [['←  →', 'Previous or next move'], ['Home  End', 'First or latest position'], ['F', 'Flip board'], ['A', 'Toggle attacks'], ['H', 'Highlight the piece to move'], ['I', 'Explain the position'], ['Esc', 'Dismiss help, exit focus or return'], ['?', 'Open this guide']] as row}
          <div class="shortcut"><span>{t(row[1])}</span><kbd>{row[0]}</kbd></div>
        {/each}
      </div>
    {:else if panel === 'Position evaluation'}
      <div class="scrollbox analysis-info">
        <h4>{t('Current board · Stockfish 19')}</h4>
        <h3>{t(advantage)} {t(estimate && !estimate.mate && !over ? formatEval(estimate, game) : '')}</h3>
        <p>
          {t(
            'Positive scores favor White. Negative scores favor Black, even when you flip the board. A score of −1.00 means Black has an advantage worth roughly one pawn.'
          )}
        </p>
        {#if feedback?.grade}
          {#if departure}
            <h4>{departure.code} {t('· Your move')}</h4>
            <h3>{t(departure.title)}</h3>
            <p><strong>{departure.order}</strong></p>
            <p>
              {t(departure.idea)}
              {#if departure.order === '1. e4 d5'}{t(
                  'After 2. exd5 Qxd5, White can play 3. Nc3 to develop a knight and attack the queen. Black may have to spend another turn moving it.'
                )}{/if}
            </p>
            {#if replay}<button class="watch mt-3" onclick={() => (panel = 'Move replay')}>
                <CirclePlay size={16} />{t('Watch')}
                {attemptedMove?.san}
                {replay.moves[1]?.san ?? ''}
              </button>{/if}
            <h4>{t('Your training line')}</h4>
            <h3>
              {t(line.family)}{#if displayed}
                · {t(displayed.title)}{/if}
            </h3>
            {#if mode === 'Learn'}<p>{t(note)}</p>{/if}
          {:else}<h4>{t(feedback.title)}</h4>{/if}
          <h3>{t(feedback.grade)} · {t(feedback.change)}</h3>
          {#if feedback.swing}<p>{t(feedback.swing)}</p>{/if}
          {#if feedback.text}<p>{t(feedback.text)}</p>{/if}
          <p>
            {t('The two scores show the position before and after your move.')}
            {#if soundAlternative}{t(
                'This move is sound. It leads away from the training line, so your position and score stay the same.'
              )}
            {:else if feedback.retry}{t(
                'The board is still on the original position so you can try again.'
              )}
            {:else}{t(
                'The board score follows the current position, including your opponent’s reply.'
              )}{/if}
          </p>
        {/if}
        <button class="secondary mt-3 w-full" disabled={busy} onclick={() => (panel = 'Position guide')}>
          <ScanSearch />{t('Explain position')}
        </button>
        <h4>{t('Reading your grade')}</h4>
        <p>
          {t(
            'Book moves appear in the opening library or a guided line. Stockfish grades them separately by comparing your move to its top choice at depth 11.'
          )}
        </p>
        <p>
          {t(
            'Up to 0.35 pawns lost is good. Larger losses are an inaccuracy, a mistake above 0.90, or a blunder above 2.00. These are quick estimates.'
          )}
        </p>
      </div>
    {:else if panel === 'Settings'}
      <button class="setting w-full" onclick={() => (panel = 'Language')}>
        <span class="flex items-center gap-2"><Globe size={17} />{t('Language')}</span>
        <span class="link">
          {settings.language === 'auto' ? t('Automatic') + ' · ' : ''}<bdi>
            {languageName(locale.code)}
          </bdi><ChevronRight size={16} />
        </span>
      </button>
      <label class="setting">
        {t('Dark mode')}<input type="checkbox" bind:checked={settings.dark} />
      </label>
      <label class="setting">
        {t('Tips between games')}<input type="checkbox" bind:checked={settings.betweenGameTips} />
      </label>
      <p class="muted">{t('Show coaching after games, opening lines and practice positions.')}</p>
      <label class="setting">
        {t('Ask me about inaccurate moves')}<input type="checkbox" bind:checked={settings.reflection} />
      </label>
      <p class="muted">
        {t(
          'Pause for a question when Stockfish finds an inaccuracy, mistake or blunder. You can reveal the answer at any time.'
        )}
      </p>
      {@render levels()}
      <h4>{t('Board color')}</h4>
      <div class="flex gap-3">
        {#each palettes as pair, i}
          <button
            aria-label={t(['Lavender', 'Sage', 'Wood', 'Slate'][i])}
            aria-pressed={settings.palette === i}
            {@attach tip([['Lavender', 'Sage', 'Wood', 'Slate'][i]])}
            class={['swatch', { active: i === settings.palette }]}
            style:background={'linear-gradient(135deg,' + pair[0] + ' 50%,' + pair[1] + ' 50%)'}
            onclick={() => (settings.palette = i)}
          ></button>
        {/each}
      </div>
      <div class="mt-4">
        {#if supportsVibration}
          <label class="setting">
            {t('Vibrate on moves')}
            <input type="checkbox" bind:checked={settings.vibration} />
          </label>
        {/if}
        {#each ['sound', 'coords', 'dots', 'attacks'] as item, i}
          <label class="setting">
            {t(['Move sounds', 'Board coordinates', 'Legal move dots', 'Attack arrows'][i])}
            {#if item === 'attacks'}<input type="checkbox" bind:checked={attacks} />
            {:else}<input
                type="checkbox"
                bind:checked={settings[item as 'sound' | 'coords' | 'dots']}
              />{/if}
          </label>
        {/each}
      </div>
      <p class="muted">
        {t(
          'Red arrows target the bottom player’s pieces. Green arrows show their attacks. Dots mark control of empty squares. Select a piece to isolate its attacks.'
        )}
      </p>
      <button class="link mt-4" onclick={() => (panel = 'Study guides')}>
        {t('Study guides and engine details')}
        <ArrowUpRight size={16} />
      </button>
    {:else if panel === 'Study guides'}
      <div class="scrollbox space-y-3 mt-3">
        <p>
          {t(
            'Before each move, look for checks, captures and threats for both players. Try to explain what your opponent’s last move changed.'
          )}
        </p>
        <h4>{t('Watch a slowrun')}</h4>
        <a href="https://www.youtube.com/watch?v=TuiOXPJ99oM" target="_blank" rel="noreferrer">
          {t('Hikaru · Accelerated Dragon ↗')}
        </a>
        <a href="https://www.youtube.com/watch?v=_Jj6uZ1WLHY" target="_blank" rel="noreferrer">
          {t('Hikaru · 800-level games ↗')}
        </a>
        <a href="https://www.youtube.com/watch?v=V6Ya1B2aOYk" target="_blank" rel="noreferrer">
          {t('GothamChess · Beginner openings ↗')}
        </a>
        <h4>{t('How it works')}</h4>
        <p>
          {t('Guided lines include original coaching. Other lines use position-based tips and the')}
          <a href="https://github.com/lichess-org/chess-openings" target="_blank" rel="noreferrer">
            {t('Lichess opening database (CC0)')}
          </a>. {t('Names follow exact move order.')}
        </p>
        <p>
          {t(
            'Quick local analysis compares the best move with your move at depth 11. Scores favor White when positive. Grades are estimates. The beginner bot mixes weaker choices with engine moves and has no official rating.'
          )}
        </p>
        <a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.2" target="_blank" rel="noreferrer">
          {t('Stockfish.js 19 Lite source ↗')}
        </a>
        <a href="https://github.com/official-stockfish/Stockfish" target="_blank" rel="noreferrer">
          {t('Stockfish contributors ↗')}
        </a>
        <a href="/engine/Copying.txt" target="_blank">GNU GPL v3 ↗</a>
      </div>
    {:else if panel === 'Training side'}
      {@render sides()}
      <p class="muted mt-4">
        {t(
          'Choosing a color starts this line from move one. Use the flip button to change only your view.'
        )}
      </p>
    {:else if panel === 'New game'}
      {@render levels()}
      <h4>{t('Play as')}</h4>
      <div class="flex gap-3">
        {#each ['w', 'b'] as c}
          <button
            aria-pressed={newSide === c}
            class={['secondary flex-1', { lit: newSide === c }]}
            onclick={() => (newSide = c as Color)}
          >
            <i class={{ black: c === 'b' }}></i>{t(c === 'w' ? 'White' : 'Black')}
          </button>
        {/each}
      </div>
      {#if screen === 'Home'}
        <button class="primary mt-5 w-full" onclick={() => start(line, 'Play', newSide, [], true)}>
          {t('Start game')}
          <ArrowRight />
        </button>
      {:else}
        <h4>{t('Starting position')}</h4>
        <div class="grid gap-3">
          <button class="primary" onclick={() => start(line, 'Play', newSide)}>
            {t('Practice')}
            {t(line.family)}
            <ArrowRight />
          </button>
          <button
            class="secondary"
            disabled={!ply || over}
            onclick={() => start(line, 'Play', newSide, moves.slice(0, ply), true)}
          >
            {t('Play from this position')}
          </button>
          <button class="secondary" onclick={() => start(line, 'Play', newSide, [], true)}>
            {t('Free game from move one')}
          </button>
        </div>
        <p class="muted mt-4">
          {t('In opening practice the bot follows')}
          {t(blind ? (recognized?.title ?? 'the current line') : line.title)}
          {t('until you leave the line. Then it plays freely.')}
        </p>
      {/if}
    {/if}
  </div>
</dialog>
