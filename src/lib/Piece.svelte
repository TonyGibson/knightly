<script lang="ts">
  import type { Color, PieceSymbol } from 'chess.js';
  let { type, color }: { type: PieceSymbol; color: Color } = $props();
  let white = $derived(color === 'w');
  let ink = $derived(white ? '#21212c' : '#151521');
  let line = $derived(white ? ink : '#efeff7');
</script>

<svg
  viewBox="0 0 64 64"
  aria-hidden="true"
  fill={white ? '#fffefb' : '#292936'}
  stroke={ink}
  stroke-linejoin="round"
  stroke-linecap="round"
  stroke-width="2.7"
>
  {#if type === 'p'}
    <path
      d="M14 54v-3q0-5 8-8c2-3 3-8 3-12-4 0-5-5-1-6-7-8-2-18 8-18s15 10 8 18c4 1 3 6-1 6 0 4 1 9 3 12q8 3 8 8v3Z"
    />
    <path
      stroke="none"
      fill={white ? '#dadbe5' : '#151521'}
      d="M33 8q8 8 1 17h5q8-12-6-17M37 31q-1 11-5 13l8-1-2-12M15 51h34v2H15Z"
    />
    <path d="M25 30h14M22 44h20" stroke={line} fill="none" stroke-width="2.1" />
  {:else if type === 'n'}
    <path
      d="M13 51q0-8 11-14 8-5 8-13l-6 4-7 9q-3 2-6 0l-5-5q-1-1 0-4L19 12l-1-8 10 5Q53 10 51 48l-2 4Z"
    />
    <path d="M31 10Q52 15 50 49H34q11-16-3-39" fill={white ? '#d9dce7' : '#171723'} stroke="none" />
    <path d="M32 15q10 7 10 22" fill="none" stroke={line} stroke-width="2.3" />
    <path d="m21 19 3-1-1 2Z" fill={line} stroke={line} stroke-width="2" />
    <path d="m13 30 1-1" stroke={line} />
    <path d="M11 55v-4q0-4 5-4h31q5 0 5 4v4Z" />
    <path d="M15 48h33" stroke={line} stroke-width="2" />
  {:else if type === 'r'}
    <path d="M13 55v-6l5-5 2-19-6-5V8h8v6h6V8h8v6h6V8h8v12l-6 5 2 19 5 5v6Z" />
    <path d="M38 26h5l2 18h-8ZM15 50h34v4H15Z" stroke="none" fill={white ? '#d8dae6' : '#171723'} />
    <path d="M16 20h32m-28 5h24M19 44h26m-30 5h34" stroke={line} stroke-width="2.2" />
  {:else if type === 'b'}
    <circle cx="32" cy="8" r="4" />
    <path
      d="M21 36C9 25 25 16 32 11c7 5 23 14 11 25l-3 2 2 6q11 1 14 9-9 5-24 0-15 5-24 0 3-8 14-9l2-6Z"
    />
    <path d="M34 15q11 13 1 22h5q14-10-6-22" stroke="none" fill={white ? '#d8dae6' : '#171723'} />
    <path d="m39 18-8 10" stroke={line} stroke-width="3.2" />
    <path d="M23 36q9-2 18 0M23 43q9-2 18 0M32 53v-4" stroke={line} fill="none" stroke-width="2.3" />
  {:else}
    {#if type === 'q'}
      <path d="M17 38 8 17l13 10-1-16 9 15 3-19 4 19 9-15-2 16 13-10-9 21Z" />
      {#each [[8, 17], [20, 11], [32, 7], [45, 11], [56, 17]] as c}
        <circle cx={c[0]} cy={c[1]} r="3.6" stroke-width="2.3" />
      {/each}
    {:else}
      <path d="M32 4v12m-5-8h10" stroke-width="4" />
      <path d="M24 25q0-10 8-10t8 10l-8 13Z" />
      <path d="M17 39C-5 14 24 11 32 30c8-19 37-16 15 9Z" />
      <path d="M32 31v5" stroke={line} stroke-width="2.2" />
    {/if}
    <path d="M13 55v-4l5-6v-4c-3-2-3-5 0-6q14-4 28 0c3 1 3 4 0 6v4l5 6v4Z" />
    <path
      d="M39 35q4 7 0 12l10 4v3H15v-2h29l-5-5h6l-1-7 2-4Z"
      stroke="none"
      fill={white ? '#dadce6' : '#171723'}
    />
    <path
      d="M18 40q14-4 28 0M19 45q13-4 26 0M16 50q16-3 32 0"
      stroke={line}
      stroke-width="2.1"
      fill="none"
    />
  {/if}
</svg>
