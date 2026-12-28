<script lang="ts">
  import { locale, t } from './i18n.svelte';
  import { lessons } from './book';
  import Piece from './Piece.svelte';
  import { endgameLessons } from './endgames';
  import type { PracticeStats } from './practice';
  import { ArrowRight, LibraryBig, Puzzle } from '@lucide/svelte';

  let {
    hasBoard,
    stats,
    today,
    due,
    learn,
    browse,
    practice,
    endgames,
    play,
    progress
  }: {
    hasBoard: boolean;
    stats: PracticeStats;
    today: string;
    due: number;
    learn: () => void;
    browse: () => void;
    practice: () => void;
    endgames: () => void;
    play: () => void;
    progress: () => void;
  } = $props();
  let solved = $derived(stats.day === today ? stats.today.length : 0);
  let learned = $derived(endgameLessons.filter((p) => stats.log[p.id]?.streak > 0).length);
  let paths = $derived([
    {
      name: 'Openings',
      kind: 'books',
      action: browse,
      caption: lessons.length + ' ' + t('guided opening lines')
    },
    {
      name: 'Daily puzzles',
      kind: 'puzzle',
      action: practice,
      caption:
        locale.code !== 'en'
          ? t('Today') + ' · ' + solved + (solved < 5 ? ' / 5' : '')
          : solved >= 5
            ? solved + ' solved today'
            : solved + ' of 5 today'
    },
    {
      name: 'Endgames',
      kind: 'rook',
      action: endgames,
      caption: learned
        ? learned +
          (locale.code === 'en' ? ' of ' : ' / ') +
          endgameLessons.length +
          ' ' +
          t('without hints')
        : endgameLessons.length + ' ' + t('guided finishes')
    },
    { name: 'Play a bot', kind: 'bot', action: play, caption: 'Stockfish · ' + t('3 levels') },
    {
      name: 'Review moves',
      kind: 'owl',
      action: progress,
      caption:
        locale.code !== 'en'
          ? t('Replay your mistakes') + (due ? ' · ' + due : '')
          : due
            ? due + (due === 1 ? ' opening line' : ' opening lines') + ' to retry'
            : 'Replay your mistakes'
    }
  ]);
</script>

<main class="welcome">
  <section class="intro" aria-labelledby="welcome-title">
    <div class="scene" aria-hidden="true">
      <img src="/knightly-scene.svg" alt="" fetchpriority="high" />
    </div>
    <div class="copy">
      <h1 id="welcome-title">{t('Learn chess,')}<br /><span>{t('move by move.')}</span></h1>
      <p>
        {t(
          'Knightly helps you learn openings, spot tactics and play better games. Get feedback after every move and see what you could try instead.'
        )}
      </p>
      <div class="choices">
        <button class="primary" onclick={learn}>
          {t(hasBoard ? 'Back to trainer' : 'Start lessons')}<ArrowRight size={20} />
        </button>
        <button class="secondary" onclick={browse}><LibraryBig size={20} />{t('Browse openings')}</button>
      </div>
    </div>
  </section>

  <h2>{t('More ways to practice')}</h2>
  <div class="paths">
    {#each paths as path}
      <button onclick={path.action}>
        <span class={['badge', path.kind]}>
          {#if path.kind === 'books'}<LibraryBig size={28} fill="#a0d4fa" stroke="#225c89" />
          {:else if path.kind === 'puzzle'}<Puzzle size={29} fill="#ffca63" stroke="#98511b" />
          {:else if path.kind === 'rook'}<Piece color="w" type="r" />
          {:else}<img src={path.kind === 'bot' ? '/bot.svg' : '/coach.svg'} alt="" />{/if}
        </span>
        <strong>{t(path.name)}</strong>
        <span class="arrow"><ArrowRight size={18} /></span>
        <span class="caption">
          {#if path.kind === 'puzzle'}<span class="segments" aria-hidden="true">
              {#each Array(5) as _, i}<i class={{ filled: i < solved }}></i>{/each}
            </span>{/if}
          {path.caption}
        </span>
      </button>
    {/each}
  </div>
</main>

<style>
  :global([dir='rtl']) .intro {
    direction: ltr;
  }
  :global([dir='rtl']) .copy {
    direction: rtl;
  }
  :global([dir='rtl']) .arrow {
    transform: scaleX(-1);
  }
  :global(html:not(:lang(en))) .copy h1 {
    font-size: clamp(32px, 4vw, 56px);
    line-height: 1.15;
  }
  :global(html:not(:lang(en))) .choices button {
    white-space: normal;
    line-height: 1.25;
    padding-block: 8px;
  }
  :global(html:not(:lang(en))) .paths strong {
    overflow-wrap: anywhere;
  }
  @media (max-width: 720px) {
    :global(html:not(:lang(en))) .choices button {
      font-size: 14px;
    }
  }
  main.welcome {
    display: block;
    --mist: #e6f3e8;
    --scene-width: 61%;
  }
  .intro {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    border: 1px solid var(--tint-border);
    border-radius: var(--radius);
    background: var(--mist);
    box-shadow: var(--shadow);
    min-height: clamp(370px, 33.4vw, 458px);
    display: flex;
    align-items: center;
  }
  .scene {
    position: absolute;
    inset: 0 0 0 auto;
    width: var(--scene-width);
    z-index: -1;
    background: url('/castle.svg') right top / 112% 79% no-repeat;
    mask-image: linear-gradient(to right, transparent, #000 28%);
  }
  .scene img {
    position: absolute;
    width: 100%;
    bottom: 0;
    height: auto;
    filter: drop-shadow(0 5px 6px #472e1714);
  }
  :global(.dark) .welcome {
    --mist: #17362e;
  }
  :global(.dark) .scene {
    background-image: linear-gradient(#123e45a6, #142d2f22), url('/castle.svg');
  }
  :global(.dark) .scene img {
    filter: brightness(0.88);
  }
  .copy {
    padding: 44px 0 46px 5.1%;
    width: 49%;
  }
  h1 {
    font-size: clamp(48px, 5vw, 70px);
    line-height: 1.06;
    letter-spacing: -0.058em;
    text-wrap: balance;
  }
  h1 span {
    color: var(--primary);
  }
  p {
    color: var(--body-text);
    font-size: clamp(16px, 1.32vw, 19px);
    font-weight: 490;
    line-height: 1.55;
    margin: 20px 0 28px;
    max-width: 26em;
  }
  .choices {
    display: flex;
    gap: 12px;
  }
  .choices button {
    padding-inline: clamp(14px, 1.6vw, 24px);
    min-height: 50px;
    font-size: 16px;
  }
  .choices .secondary {
    border-color: var(--tint-border);
  }
  h2 {
    margin: clamp(24px, 3.5vh, 38px) 0 16px;
    font-size: clamp(21px, 1.8vw, 25px);
  }
  .paths {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space);
  }
  .paths button {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 13px clamp(7px, 0.75vw, 10px);
    align-content: start;
    padding: clamp(13px, 1.25vw, 18px);
    background: var(--surface);
    border: 1px solid var(--border);
    box-shadow: var(--shadow);
    border-radius: var(--radius);
    text-align: left;
    transition:
      border-color 0.16s,
      box-shadow 0.16s;
  }
  .paths button:is(:hover, :focus-visible) {
    border-color: var(--primary);
    box-shadow: 0 5px 18px #12674412;
  }
  .paths strong {
    color: var(--ink);
    font:
      800 clamp(16px, 1.3vw, 18px)/1.2 'Manrope Variable',
      sans-serif;
    letter-spacing: -0.035em;
  }
  .caption {
    grid-column: 1/-1;
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: clamp(13px, 1.06vw, 15px);
    font-weight: 520;
    color: var(--muted);
  }
  .segments {
    display: flex;
    gap: 3px;
  }
  .segments i {
    border: 0;
    width: 10px;
    height: 6px;
    background: var(--tint-border);
    border-radius: 5px;
  }
  .segments .filled {
    background: var(--primary);
  }
  .badge,
  .arrow {
    display: grid;
    place-items: center;
  }
  .arrow {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--soft);
    color: var(--primary);
    transition:
      background-color 0.16s,
      color 0.16s;
  }
  .paths button:is(:hover, :focus-visible) .arrow {
    background: var(--primary);
    color: var(--surface);
  }
  .badge {
    width: clamp(39px, 3.2vw, 44px);
    aspect-ratio: 1;
    border-radius: 28%;
  }
  .books {
    background: #dff1ff;
  }
  .puzzle {
    background: #ffedcc;
  }
  .rook {
    background: #e1e8ff;
  }
  .rook :global(svg) {
    width: 82%;
  }
  .owl {
    background: #fae5d8;
  }
  .owl img {
    width: 86%;
  }
  @media (max-width: 1199px) and (min-width: 691px) {
    .paths {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
    .paths button {
      grid-column: span 2;
    }
    .paths button:nth-last-child(-n + 2) {
      grid-column: span 3;
    }
  }
  @media (min-width: 691px) and (max-width: 769px), (min-width: 1200px) and (max-width: 1350px) {
    .paths .arrow {
      background: none;
      width: 18px;
    }
    .paths button {
      column-gap: 6px;
    }
    .caption {
      font-size: 13px;
    }
  }
  @media (max-width: 1080px) {
    .copy {
      width: 51%;
      padding-left: 4%;
    }
    .choices button {
      font-size: 14px;
      padding-inline: 12px;
    }
  }
  @media (max-width: 900px) {
    .intro {
      min-height: 0;
    }
    .copy {
      padding-block: 32px;
    }
    h1 {
      font-size: 5vw;
    }
    .choices {
      flex-wrap: wrap;
      gap: 8px;
    }
    .choices button {
      min-height: 42px;
    }
    p {
      margin: 15px 0 20px;
    }
    .scene {
      background-size: auto 90%;
      background-position: 68% top;
    }
  }
  @media (max-width: 690px) {
    .paths {
      grid-template-columns: 1fr;
      gap: 10px;
    }
    .paths button {
      gap: 4px 12px;
      padding: 15px;
    }
    .badge {
      grid-row: 1/3;
    }
    .arrow {
      grid-column: 3;
      grid-row: 1/3;
    }
    .caption {
      grid-column: 2;
    }
  }
  @media (max-width: 370px) {
    .paths button {
      padding: 12px;
      column-gap: 8px;
    }
    .segments {
      display: none;
    }
  }
  @media (max-width: 720px) {
    .intro {
      display: block;
    }
    .scene {
      position: relative;
      width: 100%;
      aspect-ratio: 1.94;
      background-size: 112% 100%;
      background-position: right top;
      mask-image: none;
      overflow: hidden;
    }
    .scene img {
      width: 100%;
      right: 0;
      bottom: -5%;
    }
    .scene::after {
      content: '';
      position: absolute;
      inset: auto 0 0;
      height: 13%;
      background: linear-gradient(transparent, var(--mist));
    }
    .copy {
      width: auto;
      text-align: center;
      padding: 16px 18px 24px;
    }
    h1 {
      font-size: clamp(32px, 8.6vw, 43px);
    }
    h1 br {
      display: none;
    }
    h1 span {
      display: block;
    }
    p {
      font-size: 15px;
      margin: 13px auto 18px;
    }
    .choices {
      justify-content: center;
    }
    .choices button {
      flex: 1 1 149px;
      padding-inline: 6px;
      min-height: 46px;
      gap: 5px;
    }
    h2 {
      margin: 20px 0 12px;
    }
  }
</style>
