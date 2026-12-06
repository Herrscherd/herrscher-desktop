<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  tone?: "neutral" | "ok" | "warn" | "err" | "info" | "agent";
  size?: "md" | "xs";
  icon?: IconGlyph;
  spin?: boolean;
  children: Snippet;
}

let { tone = "neutral", size = "md", icon, spin = false, children }: Props = $props();
</script>

<span class="chip" data-variant={tone} data-size={size}>
  {#if icon}
    <Icon glyph={icon} size={12} {spin} />
  {/if}
  {@render children()}
</span>

<style>
  .chip {
    height: 19px;
    padding: 0 6px;
    border-radius: 5px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex: none;
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    background: var(--chip);
    color: var(--mu);
  }

  .chip[data-size="xs"] {
    height: 17px;
    padding: 0 5px;
    font-size: 10px;
  }

  .chip[data-variant="ok"] {
    background: var(--ok-tint);
    color: var(--ok-soft);
  }

  .chip[data-variant="warn"] {
    background: var(--warn-tint);
    color: var(--warn-soft);
  }

  .chip[data-variant="err"] {
    background: var(--err-tint);
    color: var(--err-soft);
  }

  .chip[data-variant="info"] {
    background: var(--info-tint);
    color: var(--info-soft);
  }

  .chip[data-variant="agent"] {
    background: var(--agent-tint);
    color: var(--agent-soft);
  }
</style>
