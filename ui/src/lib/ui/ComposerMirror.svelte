<script lang="ts">
import { type ComposerMark, type ComposerSelection, composerPieces } from "./composerCompletion";
import Icon from "./Icon.svelte";
import Ref from "./Ref.svelte";

interface Props {
  text: string;
  marks: readonly ComposerMark[];
  selection: ComposerSelection;
  element?: HTMLDivElement | undefined;
}

let { text, marks, selection, element = $bindable(undefined) }: Props = $props();

const pieces = $derived(composerPieces(text, marks, selection));
const caretMoment = $derived(`${text}${selection.caret}`);
</script>

<div class="mirror" aria-hidden="true" bind:this={element}>{#each pieces as piece, index (index)}{#if piece.kind === "caret"}{#key caretMoment}<span class="caret"></span>{/key}{:else if piece.kind === "reference"}<span class:selected={piece.selected} data-start={piece.start} data-end={piece.end}><Ref><Icon glyph={piece.mark.glyph} size={12} tone={piece.mark.tone} />{piece.text}</Ref></span>{:else}<span class:draft={piece.draft} class:selected={piece.selected} data-start={piece.start}>{piece.text}</span>{/if}{/each}{#if text.endsWith("\n")}{"\u200b"}{/if}</div>

<style>
  .mirror {
    grid-area: 1 / 1;
    max-height: 200px;
    overflow: hidden;
    padding: var(--space-11) var(--space-14) var(--space-4);
    color: var(--fg);
    font: var(--fs-13-5) / 1.6 var(--font);
    white-space: pre-wrap;
    overflow-wrap: break-word;
    pointer-events: none;
  }

  .draft {
    color: var(--pri-soft);
  }

  .selected {
    background: Highlight;
    color: HighlightText;
  }

  .caret {
    position: relative;
  }

  .caret::after {
    content: "";
    position: absolute;
    left: 1px;
    top: 0;
    width: 1px;
    height: var(--space-16);
    background: var(--fg);
    animation: blink 1s steps(1) infinite;
  }

  @keyframes blink {
    50% {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .caret::after {
      animation: none;
    }
  }
</style>
