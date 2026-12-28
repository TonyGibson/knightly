<script lang="ts">
  import { t } from './i18n.svelte';
  import type { Color } from 'chess.js';
  import { BookOpen, CheckCircle2, ChevronRight, Target } from '@lucide/svelte';
  import type { Line } from './book';
  import type { DrillRecord } from './drills';
  import PositionPreview from './PositionPreview.svelte';
  import { tip } from './tooltip';

  let {
    line,
    side,
    showFamily = false,
    familyInfo,
    review,
    completed,
    choose
  }: {
    line: Line;
    side: Color;
    showFamily?: boolean;
    review?: DrillRecord;
    familyInfo?: { count: number; guided: number; goal?: string; browse: () => void };
    completed: number;
    choose: (l: Line, c: Color, drill: boolean) => void;
  } = $props();

  const setupPly: Record<string, number> = {
    'Accelerated Dragon': 8,
    'King’s Indian Defense': 8,
    'Italian Game': 5,
    'London System': 5,
    'Scholar’s Mate': 5
  };
  let basic = $derived(line.title === 'Starting position');
  let title = $derived(
    familyInfo || (basic && showFamily)
      ? line.family
      : basic
        ? 'After ' +
          Math.ceil(line.moves.length / 2) +
          (line.moves.length % 2 ? '. ' : '…') +
          line.moves.at(-1)
        : line.title
  );
  let subtitle = $derived(
    familyInfo
      ? (side === 'w' ? 'Start with 1.' : 'Against 1.') + line.moves[0]
      : showFamily && !basic
        ? line.family
        : line.code
  );
  let previewAt = $derived(
    familyInfo && line.notes ? (setupPly[line.family] ?? line.namedAt) : line.namedAt
  );
  const plans: Record<string, string> = {
    'Four-move checkmate': 'Use the bishop to protect the queen as she takes f7.',
    'Defend against Qh5': 'Protect e5 first, then chase the queen away from f7.',
    'Defend against Qf3': 'Block the queen’s path to f7 with a knight.',
    'Fool’s Mate': 'Spot the open diagonal leading straight to the king.',
    'Fried Liver Attack': 'Sacrifice a knight on f7 to draw out the king.',
    'Avoid the Fried Liver': 'Challenge the bishop before White can sacrifice on f7.',
    'Panov Attack': 'Meet the early c4 push and pressure on d5.',
    'Two Knights Attack': 'Deal with two active knights before White plays d4.',
    'Fantasy Variation': 'Challenge White’s center after the weakening f3.',
    'Maróczy Bind': 'Look for ways to break the grip of the c4 and e4 pawns.',
    'Four Pawns Attack': 'Challenge White’s broad pawn center with …c5.',
    'Sämisch Variation': 'Find counterplay against White’s solid f3 setup.',
    'Reversed Sicilian': 'Meet …e5 and build pressure on the long diagonal.',
    'Symmetrical Variation': 'Develop against Black’s matching c-pawn push.',
    'Anglo-Indian Defense': 'Keep your options open after Black develops a knight.',
    'Winawer Variation': 'Pin the knight that protects e4.',
    'Giuoco Pianissimo': 'Prepare a central push while keeping your king safe.',
    'Two Knights Defense': 'Meet the attack on e4 and prepare to castle.',
    'Classical setup': 'Develop your bishop outside the pawn chain.',
    'Against a kingside fianchetto': 'Build your setup against a bishop on g7.'
  };
  const specific: Record<string, string> = {
    'Caro-Kann Defense · Advance Variation': 'Free the light-squared bishop before playing …e6.',
    'Caro-Kann Defense · Exchange Variation': 'Take back with the c-pawn and keep the queen safe.',
    'Caro-Kann Defense · Classical Variation': 'Trade on e4 and develop the bishop with tempo.',
    'French Defense · Advance Variation': 'Attack d4, the base of White’s pawn chain.',
    'French Defense · Exchange Variation': 'Develop quickly in a symmetrical center.',
    'King’s Indian Defense · Classical Variation': 'Castle and strike at White’s center with …e5.',
    'Accelerated Dragon · Modern Variation': 'Develop the dark-squared bishop and aim for …d5.',
    'Accelerated Dragon · Exchange Variation': 'Rebuild the center after the knights trade.'
  };
  let goal = $derived(
    familyInfo?.goal ??
      (line.notes ? (specific[line.family + ' · ' + line.title] ?? plans[line.title]) : undefined)
  );
</script>

<article aria-label={t(title)}>
  <PositionPreview moves={line.moves} {side} startAt={review?.lastMissPly ?? previewAt}>
    <div class="meta">
      <i class={{ black: side === 'b' }}></i>
      {t(side === 'w' ? 'White' : 'Black')} · {t(subtitle)}
    </div>
    <h3>
      {#if familyInfo}
        <button
          class="row"
          onclick={familyInfo.browse}
          {@attach tip(['Browse ' + line.family, 'See all variations and training options.'])}
        >
          {t(title)}<ChevronRight size={17} />
        </button>
      {:else}{t(title)}{/if}
    </h3>
    {#if goal}<p>{t(goal)}</p>{/if}
    {#if review}
      <div class="details misses">
        <span class="miss-count">{review.misses} {t(review.misses === 1 ? 'miss' : 'misses')}</span>
        {#if review.lastMissPly !== undefined}
          <span>{t('Last miss on move')} {Math.floor(review.lastMissPly / 2) + 1}</span>
        {/if}
      </div>
    {:else if familyInfo || completed}
      <div class="details">
        {#if familyInfo}
          <span>
            {t(familyInfo.guided ? familyInfo.guided + ' guided · ' : '')}{familyInfo.count}
            {t(familyInfo.count === 1 ? 'line' : 'lines')}
          </span>
        {/if}
        {#if completed}
          <small>
            <CheckCircle2 size={14} />
            {t(
              familyInfo?.guided ? completed + ' / ' + familyInfo.guided : 'Completed ' + completed + '×'
            )}
          </small>
        {/if}
      </div>
    {/if}
  </PositionPreview>
  <div class="choices">
    <button
      class="primary"
      onclick={() => choose(line, side, false)}
      {@attach tip(['Learn this line', 'Practice with coaching after each move.'])}
    >
      <BookOpen size={16} />{t('Learn')}
    </button>
    <button
      class="secondary"
      onclick={() => choose(line, side, true)}
      {@attach tip(['Drill this line', 'Play from memory, with hints if needed.'])}
    >
      <Target size={16} />{t('Drill')}
    </button>
  </div>
</article>

<style>
  article {
    position: relative;
    display: grid;
    grid-row: span 3;
    grid-template-rows: subgrid;
    grid-template-columns: minmax(0, 1fr);
    gap: 15px;
    padding: clamp(14px, 1.35vw, 21px);
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px solid var(--border);
    box-shadow: var(--shadow);
    min-width: 0;
  }
  .meta,
  .details,
  small {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 700;
    color: var(--muted);
  }
  .meta i {
    flex-shrink: 0;
  }
  .details {
    margin-top: 8px;
    flex-wrap: wrap;
    justify-content: space-between;
  }
  .details.misses {
    justify-content: flex-start;
    gap: 8px;
  }
  .miss-count {
    background: var(--warning-bg);
    color: var(--warning);
    padding: 3px 8px;
    border-radius: 6px;
  }
  small {
    color: var(--primary);
  }
  h3 {
    font-size: clamp(17px, 1.4vw, 21px);
    line-height: 1.2;
    margin: 7px 0;
    overflow-wrap: anywhere;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    width: 100%;
    font: inherit;
    letter-spacing: inherit;
    text-align: left;
  }
  .row::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--radius);
  }
  article:has(.row:hover),
  article:focus-within {
    border-color: var(--primary);
  }
  .row:hover,
  .row:focus-visible {
    color: var(--primary);
  }
  .row :global(svg) {
    color: var(--muted);
  }
  p {
    color: var(--body-text);
    font-size: 14px;
    line-height: 1.4;
  }
  .choices {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .choices button {
    min-height: 41px;
    font-size: 14px;
  }
  @media (max-width: 450px) {
    p {
      font-size: 13px;
    }
  }
</style>
