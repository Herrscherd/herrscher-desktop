<script lang="ts">
import type { Snippet } from "svelte";
import DisclosureChevron from "./DisclosureChevron.svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import type { Tone } from "./tone";

interface Props {
  glyph: IconGlyph;
  tone?: Tone;
  spin?: boolean;
  active?: boolean;
  failed?: boolean;
  aside?: Snippet;
  expanded?: boolean | undefined;
  onclick?: (() => void) | undefined;
  children: Snippet;
}

let { glyph, tone = "di", spin = false, active = false, failed = false, aside, expanded = undefined, onclick = undefined, children }: Props = $props();
</script>

{#snippet content()}
  <span class="glyph"><Icon {glyph} size={13} {tone} {spin} /></span>
  <span class="label">{@render children()}</span>
  {#if expanded !== undefined}
    <span class="disclosure" class:open={expanded}><DisclosureChevron open={expanded} size={11} /></span>
  {/if}
  {#if aside}
    <span class="aside">{@render aside()}</span>
  {/if}
{/snippet}

{#if onclick === undefined}
  <div class="step" class:active class:failed>{@render content()}</div>
{:else}
  <button type="button" class="step" aria-expanded={expanded} {onclick}>{@render content()}</button>
{/if}

<style>
  .step {
    min-height: 26px;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    font-size: var(--fs-12-5);
    color: var(--tx);
    min-width: 0;
  }

  button.step {
    width: 100%;
    padding: 0;
    border: 0;
    border-radius: var(--r-xs);
    background: none;
    font-family: inherit;
    line-height: inherit;
    text-align: left;
    cursor: pointer;
  }

  button.step:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .glyph {
    flex: none;
    width: 16px;
    display: flex;
    justify-content: center;
  }

  .label {
    flex: 1 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mu);
  }

  .active .label {
    color: var(--queued);
  }

  .failed .label {
    color: var(--err-soft);
  }

  button.step:hover .label {
    color: var(--tx);
  }

  .disclosure {
    display: none;
    flex: none;
  }

  .disclosure.open,
  button.step:hover .disclosure,
  button.step:focus-visible .disclosure {
    display: inline-flex;
  }

  .aside {
    display: inline-flex;
    gap: var(--space-6);
    flex: none;
    font-size: var(--fs-11);
    color: var(--di);
    font-variant-numeric: tabular-nums;
  }

  .failed .aside {
    flex: 0 1 auto;
    min-width: 0;
    padding-bottom: var(--space-2);
  }

  .active .aside {
    color: var(--info-soft);
  }

  @media (max-width: 560px) {
    .failed .label {
      white-space: normal;
    }

    .failed .aside {
      max-width: 50%;
    }
  }
</style>
