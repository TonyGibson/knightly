<script lang="ts">
  import { Check, Globe, Search, Download } from '@lucide/svelte';
  import { locale, activate, t } from './i18n.svelte';
  import { languageName, languages, searchKey } from './language';

  let { value = $bindable(), detected }: { value: string; detected: string } = $props();
  let query = $state('');
  const options = languages.map((code) => ({
    code,
    native: languageName(code),
    english: languageName(code, 'en')
  }));
  let choices = $derived.by(() => {
    const code = locale.code;
    const names = new Intl.DisplayNames([code], { type: 'language' });
    return options
      .map((option) => ({ ...option, local: names.of(option.code === 'zh' ? 'zh-Hans' : option.code)! }))
      .sort((a, b) => a.local.localeCompare(b.local, code));
  });
  let filtered = $derived(
    choices.filter(({ native, local, english, code }) =>
      searchKey([native, local, english, code].join(' ')).includes(searchKey(query))
    )
  );
  function choose(code: string) {
    value = code;
    query = '';
    search.blur();
    list.scrollTop = 0;
  }
  let list: HTMLDivElement;
  let search: HTMLInputElement;
</script>

<div class="languages">
  <label>
    <Search size={18} />
    <input
      type="search"
      bind:this={search}
      aria-label={t('Search languages')}
      placeholder={t('Search languages')}
      autocomplete="off"
      bind:value={query}
      oninput={() => (list.scrollTop = 0)}
      onkeydown={(e) => {
        if (e.key === 'Enter' && !e.isComposing && filtered.length === 1) choose(filtered[0].code);
      }}
    />
  </label>
  <button class="choice automatic" onclick={() => choose('auto')} aria-pressed={value === 'auto'}>
    <Globe size={18} />{t('Automatic')} <small><bdi>{languageName(detected)}</bdi></small>
    {#if value === 'auto'}<Check size={18} />{/if}
  </button>
  <div class="options" role="group" aria-label={t('Language')} bind:this={list}>
    {#each filtered as item (item.code)}
      <button class="choice" aria-pressed={value === item.code} onclick={() => choose(item.code)}>
        <bdi lang={item.code}>{item.native}</bdi>
        <small>{item.local === item.native ? item.code.toUpperCase() : item.local}</small>
        {#if value === item.code}<Check size={18} />{/if}
      </button>
    {:else}
      <p role="status">{t('No matching language.')}</p>
    {/each}
  </div>
  {#if locale.code !== 'en'}
    <div class="status" role="status">
      {#if locale.status === 'ready'}
        {t('On-device translation is on for extra text. Some chess terms stay in English.')}
      {:else if locale.status === 'loading'}
        <progress aria-label="Downloading language"></progress> Preparing translation…
      {:else}
        <span>{t('Some text remains in English.')}</span>
        {#if locale.status === 'available' || locale.status === 'failed'}
          <button class="link" onclick={() => activate(locale.code, true)}>
            <Download size={16} />{locale.status === 'failed'
              ? 'Retry download'
              : t('Download translation')}
          </button>
        {/if}
      {/if}
    </div>
  {/if}
</div>

<style>
  .languages {
    display: grid;
    gap: 9px;
    min-width: 0;
  }
  label,
  .choice {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 10px;
  }
  label {
    border: 1px solid var(--border);
    background: var(--soft);
    color: var(--muted);
  }
  label:focus-within {
    border-color: var(--primary);
  }
  input {
    flex: 1;
    min-width: 0;
    color: var(--ink);
    font-size: 16px;
  }
  input:focus-visible {
    outline: none;
  }
  .choice {
    width: 100%;
    text-align: start;
    font-weight: 650;
    min-height: 46px;
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  small {
    margin-inline-start: auto;
    color: var(--muted);
    font-weight: 500;
  }
  .automatic {
    border: 1px solid var(--border);
  }
  .choice:hover,
  .choice[aria-pressed='true'] {
    color: var(--primary);
    background: var(--tint);
  }
  .options {
    height: clamp(140px, 44dvh, 410px);
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    padding: 4px;
  }
  .options p,
  .status {
    font-size: 14px;
    color: var(--muted);
    padding: 8px 4px;
  }
  .status {
    border-top: 1px solid var(--border);
  }
  .status button {
    padding-block: 8px;
  }
</style>
