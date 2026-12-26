<script lang="ts">
  import { ArrowRight, ChevronRight, LibraryBig, Puzzle } from '@lucide/svelte';

  let {
    hasBoard,
    learn,
    browse,
    practice,
    play,
    progress
  }: {
    hasBoard: boolean;
    learn: () => void;
    browse: () => void;
    practice: () => void;
    play: () => void;
    progress: () => void;
  } = $props();
</script>

<main class="welcome">
  <section class="intro" aria-labelledby="welcome-title">
    <div class="scene" aria-hidden="true">
      <img src="/knightly-scene.svg" alt="" fetchpriority="high" />
    </div>
    <div class="copy">
      <h1 id="welcome-title">Learn chess,<br /><span>move by move.</span></h1>
      <p>
        Knightly helps you learn openings, spot tactics and play better games. Get feedback after every
        move and see what you could try instead.
      </p>
      <div class="choices">
        <button class="primary" onclick={learn}>
          {hasBoard ? 'Back to trainer' : 'Start a guided lesson'}<ArrowRight size={20} />
        </button>
        <button class="secondary" onclick={browse}><LibraryBig size={20} />Browse openings</button>
      </div>
    </div>
  </section>

  <h2>More ways to practice</h2>
  <div class="paths">
    <button onclick={practice}>
      <span class="puzzle"><Puzzle size={40} fill="#ffca63" stroke="#98511b" /></span>
      <span><strong>Daily puzzles</strong>Sharpen your tactics with five positions a day.</span>
      <ChevronRight size={22} />
    </button>
    <button onclick={play}>
      <img src="/bot.svg" alt="" />
      <span><strong>Play a bot</strong>Pick a level and play a full game against Stockfish.</span>
      <ChevronRight size={22} />
    </button>
    <button onclick={progress}>
      <img src="/coach.svg" alt="" />
      <span><strong>Review your moves</strong>Replay past games and retry the moves you missed.</span>
      <ChevronRight size={22} />
    </button>
  </div>
</main>

<style>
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
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space);
  }
  .paths button {
    display: grid;
    grid-template-columns: clamp(48px, 4.4vw, 62px) 1fr 20px;
    align-items: center;
    gap: clamp(12px, 1.25vw, 19px);
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--border);
    box-shadow: var(--shadow);
    padding: clamp(18px, 2vw, 28px) clamp(16px, 1.6vw, 24px);
    text-align: left;
    font-size: clamp(14px, 1.08vw, 16px);
    color: var(--muted);
    line-height: 1.45;
    font-weight: 500;
  }
  .paths button:hover {
    border-color: var(--primary);
    background: var(--tint);
  }
  .paths strong {
    display: block;
    font:
      800 clamp(17px, 1.36vw, 20px)/1.3 'Manrope Variable',
      sans-serif;
    letter-spacing: -0.03em;
    margin-bottom: 5px;
    color: var(--ink);
  }
  .puzzle {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 26%;
    background: #ffedcc;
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
    .paths button {
      grid-template-columns: 44px 1fr;
    }
    .paths button > :global(svg) {
      display: none;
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
    .paths {
      grid-template-columns: 1fr;
      gap: 10px;
    }
    .paths button {
      grid-template-columns: 46px 1fr 20px;
      padding: 15px 18px;
      gap: 14px;
    }
    .paths button > :global(svg) {
      display: block;
    }
    .paths strong {
      margin-bottom: 2px;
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
      flex: 1 1 169px;
      padding-inline: 6px;
    }
    h2 {
      margin: 20px 0 12px;
    }
  }
</style>
