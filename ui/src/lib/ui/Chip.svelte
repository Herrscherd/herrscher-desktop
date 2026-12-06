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
    background: rgba(255, 255, 255, 0.06);
    color: var(--mu);
  }

  .chip[data-size="xs"] {
    height: 17px;
    padding: 0 5px;
    font-size: 10px;
  }

  .chip[data-variant="ok"] {
    background: rgba(52, 211, 153, 0.1);
    color: #6ee7b7;
  }

  .chip[data-variant="warn"] {
    background: rgba(251, 191, 36, 0.1);
    color: #fcd34d;
  }

  .chip[data-variant="err"] {
    background: rgba(248, 113, 113, 0.1);
    color: #fca5a5;
  }

  .chip[data-variant="info"] {
    background: rgba(96, 165, 250, 0.1);
    color: #93c5fd;
  }

  .chip[data-variant="agent"] {
    background: rgba(167, 139, 250, 0.12);
    color: #c4b5fd;
  }
</style>
