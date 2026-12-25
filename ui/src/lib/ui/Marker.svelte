<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import type { Tone } from "./tone";

interface Props extends Fidable {
  tone?: Extract<Tone, "di" | "agent">;
  icon: Snippet;
  text?: string;
}

let { fid = undefined, tone = "di", icon, text = "" }: Props = $props();
</script>

<span class="marker" class:labelled={text !== ""} data-fid={fid} data-tone={tone}>
  {@render icon()}{text}
</span>

<style>
  .marker {
    display: flex;
    align-items: center;
    flex: none;
    color: var(--di);
    font-size: var(--fs-11);
    line-height: 1.45;
    white-space: nowrap;
  }

  .marker.labelled {
    gap: var(--space-3);
  }

  .marker[data-tone="agent"] {
    color: var(--agent);
  }
</style>
