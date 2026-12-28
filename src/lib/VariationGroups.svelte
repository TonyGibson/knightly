<script lang="ts">
  import { t } from './i18n.svelte';
  import { ChevronDown } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { key, type Line } from './book';
  import { groupVariations } from './catalog';
  let { lines, done, cards }: { lines: Line[]; done: Record<string, number>; cards: Snippet<[Line[]]> } =
    $props();
  function example(line: Line) {
    return (
      line.moves
        .slice(0, 12)
        .map((san, i) => (i % 2 ? san : i / 2 + 1 + '. ' + san))
        .join(' ') + (line.moves.length > 12 ? ' …' : '')
    );
  }
  let groups = $derived(groupVariations(lines));
  let expanded = $state(new Set<string>());
  function toggle(title: string) {
    const next = new Set(expanded);
    if (next.has(title)) next.delete(title);
    else next.add(title);
    expanded = next;
  }
</script>

<div class="groups">
  {#each groups as group (group.title)}
    {const open = $derived(expanded.has(group.title))}
    {const count = $derived(group.lines.filter((l) => done[key(l)]).length)}
    <section>
      <h3>
        <button aria-expanded={open} onclick={() => toggle(group.title)}>
          <ChevronDown size={18} />
          <span>{t(group.title)}</span>
          {#if group.title !== 'Other variations'}<span class="sequence">
              {example(group.lines[0])}
            </span>{/if}
          {#if count}<small>{count} {t('completed')}</small>{/if}
          <em>{group.lines.length} {t(group.lines.length === 1 ? 'line' : 'lines')}</em>
        </button>
      </h3>
      {#if open}
        {@render cards(group.lines)}
      {/if}
    </section>
  {/each}
</div>

<style>
  .groups {
    display: grid;
    gap: 9px;
  }
  button {
    display: flex;
    gap: 12px;
    width: 100%;
    align-items: center;
    text-align: left;
    padding: 14px 18px;
    background: var(--surface);
    border-radius: 13px;
    border: 1px solid var(--border);
    font-size: 16px;
    font-weight: 750;
  }
  button:hover,
  button[aria-expanded='true'] {
    color: var(--primary);
    background: var(--tint);
    border-color: var(--tint-border);
  }
  button[aria-expanded='true'] {
    margin-bottom: 12px;
  }
  button :global(svg) {
    color: var(--primary);
    flex: none;
    transform: rotate(-90deg);
  }
  button[aria-expanded='true'] :global(svg) {
    transform: none;
  }
  span {
    flex: 1;
  }
  .sequence {
    flex: 1.7;
    font:
      500 13px 'DM Sans Variable',
      sans-serif;
    color: var(--muted);
    letter-spacing: 0;
  }
  @media (max-width: 760px) {
    .sequence {
      display: none;
    }
  }
  em,
  small {
    font:
      650 13px 'DM Sans Variable',
      sans-serif;
    white-space: nowrap;
    letter-spacing: 0;
  }
  em {
    color: var(--muted);
  }
  small {
    color: var(--primary);
  }
  @media (max-width: 525px) {
    button {
      padding: 13px 10px;
      gap: 7px;
      font-size: 14px;
    }
    small {
      display: none;
    }
  }
</style>
