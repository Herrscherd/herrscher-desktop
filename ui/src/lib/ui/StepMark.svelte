<script lang="ts">
import Icon from "./Icon.svelte";
import { Check } from "./icons";

interface Props {
  state: "done" | "current" | "todo";
  number: number;
}

let { state, number }: Props = $props();
</script>

<span class="mark" data-state={state}>
  {#if state === "done"}
    <Icon glyph={Check} size={12} strokeWidth={2.5} />
  {:else}
    {number}
  {/if}
</span>

<style>
  .mark {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: var(--fs-11);
    font-weight: 600;
    line-height: 1;
    color: var(--di);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .mark[data-state="done"] {
    color: var(--sage);
    background: color-mix(in srgb, var(--sage) 14%, transparent);
    box-shadow: none;
  }

  .mark[data-state="current"] {
    color: var(--sb);
    background: var(--fg);
    box-shadow: none;
  }
</style>
