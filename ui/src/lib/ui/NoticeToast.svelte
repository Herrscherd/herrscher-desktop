<script lang="ts">
import type { Snippet } from "svelte";
import IconButton from "./IconButton.svelte";
import { X } from "./icons";
import NoticeTile from "./NoticeTile.svelte";
import type { NoticeLook } from "./noticeTone";
import Text from "./Text.svelte";

interface Props {
  title: string;
  look: NoticeLook;
  stacked: boolean;
  dismissLabel: string;
  lifetime: number;
  elapsed: number;
  frozenAt?: number | undefined;
  ondismiss: () => void;
  body?: Snippet | undefined;
  actions: Snippet;
}

let {
  title,
  look,
  stacked,
  dismissLabel,
  lifetime,
  elapsed,
  frozenAt = undefined,
  ondismiss,
  body,
  actions,
}: Props = $props();
</script>

<div class="stack">
  {#if stacked}
    <span class="behind" aria-hidden="true"></span>
  {/if}
  <section class="toast" aria-label={title}>
    <div class="head">
      <NoticeTile {...look} />
      <div class="column">
        <Text as="p" fontSize="var(--fs-12-5)" weight={500} tone="fg" lineHeight="1.35">{title}</Text>
        {#if body !== undefined}
          <div class="body"><Text as="p" size="sm" tone="mu" truncate>{@render body()}</Text></div>
        {/if}
      </div>
      <IconButton glyph={X} glyphSize={14} size="sm" label={dismissLabel} onclick={ondismiss} />
    </div>
    <div class="actions">{@render actions()}</div>
    <div class="track">
      <span
        class="left"
        class:frozen={frozenAt !== undefined}
        style:width={frozenAt === undefined ? undefined : `${frozenAt}%`}
        style:animation-duration="{lifetime}ms"
        style:animation-delay="{-elapsed}ms"
      ></span>
    </div>
  </section>
</div>

<style>
  .stack {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }

  .behind,
  .toast {
    border-radius: 10px;
    background: var(--pop);
    box-shadow: inset 0 0 0 1px var(--line2), var(--popover-shadow);
    overflow: hidden;
  }

  .behind {
    width: calc(100% - var(--space-20));
    height: 10px;
    margin-bottom: calc(-1 * var(--space-4));
    opacity: 0.55;
    transform: scale(0.94);
    transform-origin: bottom;
  }

  .toast {
    width: 100%;
  }

  .head {
    display: flex;
    align-items: flex-start;
    gap: var(--space-12);
    padding: var(--space-12) var(--space-12) var(--space-10) var(--space-14);
  }

  .column {
    flex: 1;
    min-width: 0;
  }

  .body {
    margin-top: var(--space-2);
  }

  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    padding: 0 var(--space-12) var(--space-12) calc(var(--space-14) + var(--space-24) + var(--space-12));
  }

  .track {
    height: 2px;
    background: var(--track);
  }

  .left {
    display: block;
    width: 100%;
    height: 100%;
    background: var(--pri);
    transform-origin: left;
    animation: elapse linear forwards;
  }

  .left.frozen {
    animation: none;
  }

  @keyframes elapse {
    to {
      transform: scaleX(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .left:not(.frozen) {
      display: none;
    }
  }
</style>
