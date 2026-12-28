<script lang="ts">
  import { t } from './i18n.svelte';
  import { Chess, SQUARES, type Move, type Square, type Color, type PieceSymbol } from 'chess.js';
  import { names } from './book';
  import Piece from './Piece.svelte';
  import { tip } from './tooltip';
  import { Star, Check, X } from '@lucide/svelte';
  let {
    game,
    bottom,
    attacks,
    marker,
    missedMove,
    onSelection,
    hint,
    hintSquare,
    spotlight,
    covered,
    emphasis,
    diagram,
    inspect,
    disabled,
    play,
    coords,
    dots
  }: {
    game: Chess;
    bottom: Color;
    attacks: boolean;
    marker?: { square: Square; grade: string };
    missedMove?: Move;
    onSelection: (message: string, warning: boolean) => void;
    hint?: Move;
    hintSquare?: Square;
    spotlight?: Square;
    covered?: Square[];
    emphasis?: { square?: Square; kind: 'guard' | 'risk' | 'idea' };
    diagram?: { from: Square; to: Square; color: string }[];
    inspect?: (square: Square) => void;
    disabled: boolean;
    play: (move: Move) => void;
    coords: boolean;
    dots: boolean;
  } = $props();
  let squares = $derived(bottom === 'w' ? SQUARES : [...SQUARES].reverse());
  let selected = $state<Square>();
  let invalid = $state('');
  let keyboardSquare = $state<Square>();
  let activeSquare = $derived(
    keyboardSquare ?? hintSquare ?? hint?.from ?? (game.turn() === 'w' ? 'e2' : 'e7')
  );
  let promo = $state<Move[]>([]);
  let last = $derived(game.history({ verbose: true }).at(-1));
  let choices = $derived(selected ? game.moves({ square: selected, verbose: true }) : []);
  let dragging = $state<{ from: Square; x: number; y: number; wasSelected: boolean; moved: boolean }>();
  let board: HTMLDivElement;
  $effect(() => {
    const p = selected && game.get(selected);
    const count = new Set(choices.map((m) => m.to)).size;
    const description = p
      ? names[p.type] +
        ' · ' +
        (count === 0 ? 'no legal moves' : count === 1 ? '1 legal move' : count + ' legal moves')
      : '';
    onSelection(invalid || description, !!invalid || (!!p && !count));
  });
  function navigate(e: KeyboardEvent, s: Square) {
    if (e.key === 'Escape' && (selected || promo.length || invalid)) {
      e.stopPropagation();
      selected = undefined;
      invalid = '';
      promo = [];
      return;
    }
    const i = squares.indexOf(s);
    const delta: Record<string, number> = {
      ArrowLeft: i % 8 ? -1 : 0,
      ArrowRight: i % 8 === 7 ? 0 : 1,
      ArrowDown: 8,
      ArrowUp: -8
    };
    if (!(e.key in delta) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    const next = squares[i + delta[e.key]];
    if (!next) return;
    keyboardSquare = next;
    board
      .querySelector<HTMLButtonElement>('[data-square="' + next + '"]')
      ?.focus({ preventScroll: true });
  }
  let previousFen = '',
    droppedFen = '';
  $effect(() => {
    const m = last,
      fen = game.fen(),
      previous = previousFen;
    previousFen = fen;
    if (
      !m ||
      previous !== m.before ||
      droppedFen === fen ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const [x, y] = xy(m.from),
      [tx, ty] = xy(m.to);
    const piece = board.querySelector<HTMLElement>('[data-square="' + m.to + '"] .piece');
    piece?.animate(
      [
        { transform: 'translate(' + (x - tx) / 8 + 'cqw,' + (y - ty) / 8 + 'cqw)', zIndex: 3 },
        { transform: 'translate(0,0)', zIndex: 3 }
      ],
      { duration: 185, easing: 'cubic-bezier(.18,.66,.35,1)' }
    );
  });
  $effect(() => {
    game;
    bottom;
    hintSquare;
    hint;
    disabled;
    selected = undefined;
    invalid = '';
    dragging = undefined;
    promo = [];
  });
  function choose(to: Square) {
    invalid = '';
    const options = choices.filter((m) => m.to === to);
    if (options.length > 1) promo = options;
    else if (options.length) {
      droppedFen = dragging?.moved ? options[0].after : '';
      play(options[0]);
    } else if (game.get(to)?.color === game.turn()) {
      selected = selected === to ? undefined : to;
    } else if (selected) invalid = 'Can’t move to ' + to;
    else if (game.get(to)) invalid = 'Select a ' + (game.turn() === 'w' ? 'white' : 'black') + ' piece';
  }
  function down(e: PointerEvent, s: Square) {
    if (disabled || inspect || e.button !== 0 || !e.isPrimary || promo.length) return;
    invalid = '';
    if (game.get(s)?.color !== game.turn()) {
      choose(s);
      return;
    }
    board.setPointerCapture(e.pointerId);
    dragging = { from: s, x: e.clientX, y: e.clientY, wasSelected: selected === s, moved: false };
    selected = s;
  }
  function move(e: PointerEvent) {
    if (!dragging || !e.isPrimary) return;
    if (!dragging.moved && Math.hypot(dragging.x - e.clientX, dragging.y - e.clientY) < 5) return;
    dragging = { ...dragging, x: e.clientX, y: e.clientY, moved: true };
  }
  function up(e: PointerEvent) {
    if (!dragging || !e.isPrimary) return;
    const { left, top, width } = board.getBoundingClientRect();
    const x = Math.floor(((e.clientX - left) * 8) / width),
      y = Math.floor(((e.clientY - top) * 8) / width);
    if (dragging.moved && x >= 0 && x < 8 && y >= 0 && y < 8) choose(squares[8 * y + x]);
    else if (dragging.wasSelected) selected = undefined;
    dragging = undefined;
  }
  // Empty squares show control, while arrows are reserved for attacks on pieces.
  let control = $derived.by(() => {
    const map = new Map<Square, { red: boolean; green: boolean }>();
    if (attacks) {
      for (const s of SQUARES) {
        if (game.get(s)) continue;
        const covers = (color: Color) =>
          game.attackers(s, color).some((from) => !selected || from === selected);
        map.set(s, { red: covers(bottom === 'w' ? 'b' : 'w'), green: covers(bottom) });
      }
    }
    return map;
  });
  let arrows = $derived.by(() => {
    const result: { from: Square; to: Square; color: string }[] = [];
    if (diagram) return diagram;
    if (attacks && !hint && !hintSquare) {
      for (const to of SQUARES) {
        const p = game.get(to);
        if (!p) continue;
        for (const from of game.attackers(to, p.color === 'w' ? 'b' : 'w')) {
          if (!selected || from === selected || to === selected)
            result.push({ from, to, color: p.color === bottom ? '#e54951' : '#008976' });
        }
      }
    }
    if (hint) result.push({ from: hint.from, to: hint.to, color: '#126c51' });
    return result;
  });
  function xy(s: Square) {
    const i = squares.indexOf(s);
    return [(i % 8) * 100 + 50, Math.floor(i / 8) * 100 + 50];
  }
  function transform(from: Square, to: Square) {
    const [x, y] = xy(from),
      [a, b] = xy(to);
    return 'translate(' + x + ' ' + y + ') rotate(' + (Math.atan2(b - y, a - x) * 180) / Math.PI + ')';
  }
  function path(from: Square, to: Square) {
    const [x, y] = xy(from),
      [a, b] = xy(to);
    const end = Math.hypot(b - y, a - x) - 12;
    return 'M19 -7H' + (end - 34) + 'v-15L' + end + ' 0l-34 22V7H19Z';
  }
</script>

<div
  bind:this={board}
  class="board"
  role="group"
  aria-label={t('Chess board')}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={() => (dragging = undefined)}
>
  {#each squares as s, i (s)}
    {const p = $derived(game.get(s))}
    {const legal = $derived(choices.some((m) => m.to === s))}
    <button
      class={[
        'square',
        {
          dark: (i + Math.floor(i / 8)) % 2 === 1,
          recent: last?.to === s || last?.from === s,
          selected: selected === s,
          'hint-piece': (hintSquare ?? hint?.from) === s,
          'hint-target': hint?.to === s,
          spotlight: spotlight === s,
          [emphasis?.kind ?? 'idea']: emphasis?.square === s,
          danger: p?.type === 'k' && p.color === game.turn() && game.isCheck()
        }
      ]}
      aria-label={[
        s,
        p && t(p.color === 'w' ? 'white' : 'black'),
        p && t(names[p.type]),
        (hintSquare ?? hint?.from) === s
          ? t('· suggested piece')
          : hint?.to === s
            ? t('· destination')
            : ''
      ]
        .filter(Boolean)
        .join(' ')}
      data-square={s}
      tabindex={activeSquare === s ? 0 : -1}
      aria-pressed={selected === s}
      onkeydown={(e) => navigate(e, s)}
      onpointerdown={(e) => down(e, s)}
      onclick={(e) => {
        if (inspect) inspect(s);
        else if (e.detail === 0 && !disabled) choose(s);
      }}
      {disabled}
    >
      {#if coords && i % 8 === 0}<span class="rank">{s[1]}</span>{/if}
      {#if coords && i >= 56}<span class="file">{s[0]}</span>{/if}
      {#if p}
        <div class={['piece', { ghost: dragging?.moved && dragging.from === s, inspecting: !!inspect }]}>
          <Piece type={p.type} color={p.color} />
        </div>
        {#if marker?.square === s && !selected && !attacks && !hint}
          <span
            class="move-mark"
            data-grade={marker.grade}
            {@attach tip([marker.grade, 'See the coach for the evaluation before and after your move.'])}
          >
            {#if marker.grade === 'Best move'}<Star fill="currentColor" />
            {:else if marker.grade === 'Good move'}<Check strokeWidth={3.5} />
            {:else}{marker.grade === 'Inaccuracy' ? '?!' : marker.grade === 'Mistake' ? '?' : '??'}{/if}
          </span>
        {/if}
      {/if}
      {#if attacks && !hint && !hintSquare && control.has(s)}
        <span class="coverage">
          {#if control.get(s)?.red}<b></b>{/if}
          {#if control.get(s)?.green}<b class="green"></b>{/if}
        </span>
      {/if}
      {#if covered?.includes(s)}<span class="covered">{s}</span>{/if}
      {#if dots && legal}<span class={['dot', { ring: !!p }]}></span>{/if}
      {#if (hintSquare ?? hint?.from) === s || hint?.to === s || spotlight === s || emphasis?.square === s}
        <span class="square-name" aria-hidden="true">{s}</span>
      {/if}
      {#if missedMove?.to === s && !selected}
        {#key missedMove}
          <span class="retry-square" aria-hidden="true">
            <span class="move-mark"><X strokeWidth={3.5} /></span>
          </span>
        {/key}
      {/if}
    </button>
  {/each}
  {#if arrows.length}
    <svg class="overlay" viewBox="0 0 800 800" aria-hidden="true">
      {#each arrows as a}
        <path
          data-from={a.from}
          data-to={a.to}
          transform={transform(a.from, a.to)}
          d={path(a.from, a.to)}
          fill={a.color}
          stroke={a.color}
          stroke-linejoin="round"
          stroke-width="4"
          opacity=".88"
        />
      {/each}
    </svg>
  {/if}
  {#if dragging?.moved}
    {const p = $derived(game.get(dragging.from))}
    {#if p}<div class="drag" style:left={dragging.x + 'px'} style:top={dragging.y + 'px'}>
        <Piece type={p.type} color={p.color} />
      </div>{/if}
  {/if}
  {#if promo.length}
    <div class="absolute inset-0 flex items-center justify-center bg-black/30">
      <div class="flex rounded-xl bg-white p-2">
        {#each promo as m}
          <button
            class="w-14 hover:bg-emerald-100"
            aria-label={t('Promote to ' + names[m.promotion!])}
            onclick={() => {
              promo = [];
              play(m);
            }}
          >
            <Piece color={m.color} type={m.promotion as PieceSymbol} />
          </button>
        {/each}
        <button class="p-2" onclick={() => (promo = [])}>{t('Cancel')}</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .board {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    position: relative;
    aspect-ratio: 1;
    width: 100%;
    overflow: hidden;
    border-radius: 12px;
    isolation: isolate;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    container-type: inline-size;
    box-shadow:
      0 10px 30px #203d2410,
      0 2px 3px #163a2312,
      0 0 0 1px #153a2212;
  }
  .square {
    transition: none;
    --tile: var(--light);
    --label: var(--dark);
    background: var(--tile);
    display: grid;
    place-items: center;
    position: relative;
    color: var(--label);
    cursor: pointer;
    min-width: 0;
    aspect-ratio: 1;
  }
  .square:disabled {
    opacity: 1;
    cursor: default;
  }
  .square:focus-visible {
    outline-offset: -3px;
    z-index: 1;
  }
  .dark {
    --tile: var(--dark);
    --label: var(--light);
  }
  .recent {
    background: #f8e997;
    color: #a18842;
  }
  .dark.recent {
    background: #e3c957;
  }
  .selected {
    background: #b7e5b3;
    box-shadow: inset 0 0 0 4px #15634b;
  }
  .danger {
    background: radial-gradient(#ff5c5c, var(--tile));
  }
  .piece.inspecting {
    cursor: pointer;
  }
  .square.hint-piece,
  .square.spotlight {
    background: #a7e5fc;
    box-shadow: inset 0 0 0 0.62cqw #096695;
    --badge: #095984;
  }
  .square.selected.hint-piece {
    box-shadow: inset 0 0 0 0.7cqw #087858;
  }
  .square.hint-target {
    background: #acf2c8;
    box-shadow: inset 0 0 0 0.54cqw #087858;
    --badge: #075f48;
  }
  .square.risk,
  .square.guard,
  .square.idea {
    box-shadow: inset 0 0 0 0.6cqw var(--badge);
  }
  .square.risk {
    --badge: #b81f2a;
    background: #ffb9ae;
  }
  .square.guard {
    --badge: #076446;
    background: #afebc7;
  }
  .square.idea {
    --badge: #996116;
    background: #ffdf91;
  }
  .covered {
    position: absolute;
    background: #115e82;
    color: white;
    font-weight: 700;
    font-size: clamp(10px, 2.5cqw, 14px);
    padding: 1px 0.7cqw;
    border-radius: 5px;
    box-shadow: 0 0 0 1px #ffffffa8;
  }
  .square-name {
    position: absolute;
    z-index: 3;
    top: 0;
    left: 0;
    font-size: clamp(10px, 2cqw, 15px);
    line-height: 1.24;
    font-weight: 800;
    background: var(--badge);
    color: white;
    padding: 0 0.5cqw 0.1cqw;
    border-bottom-right-radius: 0.8cqw;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: no-preference) {
    .hint-piece .piece {
      animation: lift 0.48s ease-out;
    }
    @keyframes lift {
      40% {
        transform: translateY(-6%) scale(1.08);
      }
    }
  }
  .rank,
  .file {
    position: absolute;
    font-size: 2cqw;
    line-height: 1;
    font-weight: 800;
  }
  .rank {
    left: 5%;
    top: 6%;
  }
  .file {
    right: 6%;
    bottom: 4%;
  }
  .piece {
    position: relative;
    width: 93%;
    cursor: grab;
    filter: drop-shadow(0 1.5px 0 #201e3220);
  }
  .move-mark {
    position: absolute;
    top: 2%;
    right: 2%;
    width: 3.65cqw;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    border-radius: 50%;
    color: white;
    background: #147657;
    box-shadow:
      0 0 0 0.31cqw #fff,
      0 0.25cqw 0.45cqw #12241a50;
    z-index: 1;
    font-size: 1.9cqw;
    letter-spacing: -0.06em;
    font-weight: 900;
  }
  .move-mark :global(svg) {
    width: 2.4cqw;
    height: 2.4cqw;
  }
  .move-mark[data-grade='Good move'] {
    background: #478955;
  }
  .move-mark[data-grade='Inaccuracy'] {
    background: #b57a12;
  }
  .move-mark[data-grade='Mistake'] {
    background: #da6823;
  }
  .move-mark[data-grade='Blunder'] {
    background: #cf393a;
  }
  .retry-square {
    position: absolute;
    inset: 0;
    background: #f5353840;
    box-shadow: inset 0 0 0 0.5cqw #c93a38;
    z-index: 5;
    pointer-events: none;
  }
  .retry-square .move-mark {
    background: #c82830;
    width: 4.6cqw;
    top: 5%;
    right: 5%;
  }
  .retry-square .move-mark :global(svg) {
    width: 3.2cqw;
    height: 3.2cqw;
  }
  @media (prefers-reduced-motion: no-preference) {
    .retry-square {
      animation: missed 550ms ease-out;
    }
    .retry-square .move-mark {
      animation: pop 320ms ease-out;
    }
    @keyframes missed {
      from {
        background: #e51b2885;
        box-shadow:
          inset 0 0 0 0.8cqw #c82830,
          0 0 0 0.8cqw #d6233255;
      }
    }
    @keyframes pop {
      from {
        transform: scale(0.65);
      }
      45% {
        transform: scale(1.3);
      }
    }
  }
  .ghost {
    opacity: 0.35;
  }
  .dot {
    position: absolute;
    width: 28%;
    height: 28%;
    border-radius: 100%;
    background: #29233e45;
  }
  .coverage {
    display: flex;
    gap: 0.45cqw;
    position: absolute;
    bottom: 12%;
  }
  .coverage b {
    width: 1.5cqw;
    height: 1.5cqw;
    border-radius: 50%;
    background: #e54951;
    box-shadow: 0 0 0 1px #ffffff95;
  }
  .coverage .green {
    background: #008976;
  }
  .ring {
    width: 94%;
    height: 94%;
    border: 0.85cqw solid #29233e50;
    background: transparent;
    box-shadow: none;
  }
  .overlay {
    position: absolute;
    inset: 0;
    width: 100%;
    pointer-events: none;
  }
  .drag {
    position: fixed;
    width: 12cqw;
    transform: translate(-50%, -50%);
    pointer-events: none;
    z-index: 5;
    filter: drop-shadow(1px 5px 4px #251b3b44);
  }
</style>
