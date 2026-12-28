<script lang="ts">
  import { t } from './i18n.svelte';
  import { tick } from 'svelte';
  import { Check, ChevronDown, Search, X } from '@lucide/svelte';
  let {
    value = $bindable(),
    featured,
    others
  }: { value: string; featured: string[]; others: string[] } = $props();
  const id = $props.id();
  let root: HTMLDivElement;
  let trigger: HTMLButtonElement;
  let field = $state<HTMLInputElement>();
  let open = $state(false);
  let query = $state('');
  let cursor = $state(0);
  const clean = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^\p{L}\p{N}]/gu, '');
  let results = $derived(
    [...featured, ...others].filter((name) =>
      query
        .trim()
        .split(/\s+/)
        .every((q) => clean(name).includes(clean(q)) || clean(t(name)).includes(clean(q)))
    )
  );
  async function show() {
    query = '';
    open = true;
    cursor = Math.max(0, results.indexOf(value));
    await tick();
    field?.focus();
    scroll();
  }
  function close() {
    open = false;
    trigger.focus({ preventScroll: true });
  }
  function scroll() {
    root.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  function choose(name: string) {
    value = name;
    close();
  }
  function keydown(event: KeyboardEvent) {
    if (event.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
        cursor = (cursor + 1) % Math.max(1, results.length);
        break;
      case 'ArrowUp':
        cursor = cursor > 0 ? cursor - 1 : Math.max(0, results.length - 1);
        break;
      case 'Enter':
        if (results[cursor]) choose(results[cursor]);
        break;
      case 'Escape':
        close();
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    tick().then(scroll);
  }
</script>

<svelte:window
  onpointerdown={(e) => {
    if (open && !root.contains(e.target as Node)) open = false;
  }}
  onfocusin={(e) => {
    if (open && !root.contains(e.target as Node)) open = false;
  }}
/>
<div class="picker" bind:this={root}>
  <button
    class="trigger"
    bind:this={trigger}
    aria-label={t('Practice opening · ' + value)}
    aria-haspopup="listbox"
    aria-expanded={open}
    onclick={() => (open ? close() : show())}
    onkeydown={(e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        show();
      }
    }}
  >
    <span>{t(value)}</span><ChevronDown size={16} />
  </button>
  {#if open}
    <div class="popup">
      <div class="input">
        <Search size={16} />
        <input
          bind:this={field}
          role="combobox"
          aria-label={t('Search practice openings')}
          placeholder={t('Search openings…')}
          autocomplete="off"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={id}
          aria-activedescendant={results.length ? id + '-' + cursor : undefined}
          bind:value={query}
          oninput={() => {
            cursor = 0;
            tick().then(() => {
              const list = root.querySelector('[role=listbox]');
              if (list) list.scrollTop = 0;
            });
          }}
          onkeydown={keydown}
        />
        {#if query}<button
            aria-label={t('Clear search')}
            onclick={() => {
              query = '';
              cursor = 0;
              field?.focus();
              tick().then(scroll);
            }}
          >
            <X size={16} />
          </button>{/if}
      </div>
      <div role="listbox" {id} aria-label={t('Opening families')}>
        {#each results as name, i}
          {#if !i || (featured.includes(results[i - 1]) && !featured.includes(name))}<div
              class="group"
              role="presentation"
            >
              {t(featured.includes(name) ? 'Guided openings' : 'All openings')}
            </div>{/if}
          <button
            id={id + '-' + i}
            role="option"
            tabindex="-1"
            aria-selected={name === value}
            data-active={i === cursor}
            onclick={() => choose(name)}
          >
            {t(name)}{#if name === value}<Check size={16} />{/if}
          </button>
        {:else}<p>{t('No matching opening. Try a shorter name.')}</p>{/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .picker {
    position: relative;
    min-width: 0;
  }
  .trigger,
  .input,
  [role='option'] {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    gap: 6px;
    text-align: left;
    border-radius: 8px;
  }
  .trigger {
    padding: 9px 8px;
    font-weight: 750;
    font-size: 15px;
    letter-spacing: -0.35px;
    background: var(--soft);
    border: 1px solid var(--border);
  }
  .trigger:hover,
  .trigger[aria-expanded='true'] {
    color: var(--primary);
    background: var(--tint);
  }
  .trigger span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .popup {
    position: absolute;
    inset: calc(100% + 4px) -5px auto;
    z-index: 10;
    background: var(--surface);
    border-radius: 13px;
    padding: 7px;
    box-shadow: 0 5px 24px #132a2221;
    border: 1px solid var(--border);
  }
  .input {
    border: 1px solid #68a98e;
    color: var(--primary);
    padding: 8px;
    font-size: 14px;
    box-shadow: 0 0 0 2px #ebf6ef;
  }
  input {
    min-width: 0;
    flex: 1;
    color: var(--ink);
    outline: none;
  }
  input:focus-visible {
    outline: none;
  }
  [role='listbox'] {
    max-height: min(32dvh, 310px);
    overflow: auto;
    overscroll-behavior: contain;
    margin-top: 6px;
    scrollbar-width: thin;
  }
  [role='option'] {
    font-size: 13px;
    padding: 8px 6px;
    font-weight: 570;
  }
  [role='option'][aria-selected='true'] {
    color: var(--primary);
    font-weight: 750;
  }
  [role='option'][data-active='true'],
  [role='option']:hover {
    background: var(--selected);
    color: var(--primary);
  }
  .group,
  p {
    font-size: 12px;
    color: var(--muted);
    margin: 8px 6px;
    font-weight: 650;
  }
</style>
