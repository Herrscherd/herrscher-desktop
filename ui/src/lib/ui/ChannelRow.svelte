<script lang="ts">
import type { Snippet } from "svelte";
import SpeakerAvatar from "./SpeakerAvatar.svelte";

interface Props {
  name: string;
  letter: string;
  fill: string;
  ink: string;
  mark?: string | null;
  badge?: string;
  badgeTone?: "agent" | "neutral";
  time?: string;
  quote?: Snippet | undefined;
  children: Snippet;
}

let {
  name,
  letter,
  fill,
  ink,
  mark = null,
  badge = "",
  badgeTone = "neutral",
  time = "",
  quote = undefined,
  children,
}: Props = $props();
</script>

<article class="message" aria-label={name}>
  {@render quote?.()}
  <div class="row">
    <SpeakerAvatar {letter} {fill} {mark} />
    <div class="body">
      <div class="who">
        <span class="name" style:color={ink}>{name}</span>
        {#if badge !== ""}
          <span class="badge" data-tone={badgeTone}>{badge}</span>
        {/if}
        {#if time !== ""}
          <span class="time">{time}</span>
        {/if}
      </div>
      <div class="text">{@render children()}</div>
    </div>
  </div>
</article>

<style>
  .message {
    padding: var(--space-8) 0 var(--space-2);
  }

  .row {
    display: flex;
    align-items: flex-start;
    gap: var(--space-12);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
  }

  .who {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    height: 20px;
  }

  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--fs-13);
    font-weight: 600;
  }

  .badge {
    flex: none;
    height: 15px;
    padding: 0 var(--space-5);
    border-radius: 4px;
    background: var(--chip);
    color: var(--mu);
    font-size: var(--fs-10);
    font-weight: 600;
    line-height: var(--lh-15);
  }

  .badge[data-tone="agent"] {
    background: var(--agent-tint);
    color: var(--agent-soft);
  }

  .time {
    flex: none;
    color: var(--di);
    font-size: var(--fs-11);
  }

  .text {
    color: var(--tx);
    font-size: var(--fs-13);
    line-height: 1.55;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
</style>
