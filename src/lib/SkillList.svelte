<script lang="ts">
  import { t } from './i18n.svelte';
  import { Crosshair, Crown, GitFork, Shield, Flag, Brain, ChevronRight } from '@lucide/svelte';
  import { groups } from './practice';
  import { tip } from './tooltip';
  let {
    open,
    active = '',
    details = [],
    disabled = false
  }: {
    open: (n: number) => void;
    active?: string;
    details?: string[];
    disabled?: boolean;
  } = $props();
  const icons = [Crosshair, Crown, GitFork, Shield, Flag, Brain];
</script>

<div class="skills" role="group" aria-label={t('Skills')}>
  {#each groups as group, i}
    {const Icon = $derived(icons[i])}
    <button
      {disabled}
      aria-pressed={active === group.name}
      onclick={() => open(i)}
      {@attach tip([group.name, group.hint])}
    >
      <Icon size={17} />
      <span>
        {t(group.name)}{#if details[i]}<small>{t(details[i])}</small>{/if}
      </span>
      <ChevronRight size={14} />
    </button>
  {/each}
</div>

<style>
  .skills {
    display: grid;
    gap: 3px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px;
    border-radius: 10px;
    text-align: left;
    color: var(--body-text);
    font-size: 14px;
    font-weight: 680;
  }
  span {
    flex: 1;
  }
  small {
    display: block;
    font-size: 12px;
    color: var(--muted);
    font-weight: 500;
  }
  button :global(svg) {
    color: var(--muted);
    flex: none;
  }
  button:hover {
    background: var(--tint);
  }
  button[aria-pressed='true'] {
    background: var(--selected);
    color: var(--primary);
  }
</style>
