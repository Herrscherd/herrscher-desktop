<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { ChevronRight, Hash } from "./icons";
import SpeakerAvatar from "./SpeakerAvatar.svelte";

interface Props {
  name: string;
  letter: string;
  color: string;
  tint: string;
  offset?: number;
  count?: string;
  preview?: string;
  elapsed?: string;
  elapsedTitle?: string | undefined;
  openText: string;
  openLabel: string;
  onopen: () => void;
  state: Snippet;
}

let {
  name,
  letter,
  color,
  tint,
  offset = 0,
  count = "",
  preview = "",
  elapsed = "",
  elapsedTitle = undefined,
  openText,
  openLabel,
  onopen,
  state,
}: Props = $props();
</script>

<article class="thread-card" style:--thread-color={color} style:--thread-tint={tint} style:--thread-offset="{offset}px">
  <span class="tile"><Icon glyph={Hash} size={13} strokeWidth={2} /></span>
  <div class="lines">
    <div class="line">
      <span class="name">{name}</span>
      {@render state()}
      {#if count !== ""}<span class="count">{count}</span>{/if}
      <span class="push"></span>
      <button type="button" class="open" aria-label={openLabel} onclick={onopen}>
        {openText}<Icon glyph={ChevronRight} size={12} />
      </button>
    </div>
    <div class="line said">
      <SpeakerAvatar {letter} fill={color} mark={null} size={16} />
      <span class="speaker">{name}</span>
      <span class="preview" title={preview}>{preview}</span>
      {#if elapsed !== ""}<span class="elapsed" title={elapsedTitle}>{elapsed}</span>{/if}
    </div>
  </div>
</article>

<style>
  .thread-card {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: var(--space-12);
    margin: var(--space-2) 0 0 calc(var(--space-28) + var(--thread-offset));
    padding: var(--space-9) var(--space-12);
    border-radius: var(--r-md);
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line2);
    transition: background var(--motion) ease-out;
  }

  .thread-card:hover {
    background: var(--card-raised);
  }

  .tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: var(--size-22);
    height: var(--size-22);
    border-radius: var(--r-sm);
    background: var(--thread-tint);
    color: var(--thread-color);
  }

  .lines {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }

  .line {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    min-width: 0;
  }

  .name {
    min-width: 0;
    overflow: hidden;
    color: var(--fg);
    font-size: var(--fs-12-5);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .count,
  .elapsed {
    flex: none;
    color: var(--di);
    font-size: var(--fs-11);
  }

  .count {
    flex-shrink: 8;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .elapsed {
    white-space: nowrap;
  }

  .push {
    flex: 1 1 auto;
  }

  .open {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: var(--space-4);
    padding: 0;
    border: 0;
    background: none;
    color: var(--info-soft);
    font: inherit;
    font-size: var(--fs-11);
    cursor: pointer;
  }

  .open::after {
    position: absolute;
    border-radius: var(--r-md);
    content: "";
    inset: 0;
  }

  .open:focus-visible {
    outline: none;
  }

  .open:focus-visible::after {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .said {
    font-size: var(--fs-12);
  }

  .speaker {
    flex: none;
    color: var(--thread-color);
    font-weight: 500;
  }

  .preview {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--mu);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
