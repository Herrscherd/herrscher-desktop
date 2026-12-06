<script lang="ts">
import type { Snippet } from "svelte";
import Text from "./Text.svelte";

interface Props {
  open: boolean;
  label: string;
  wrapper?: HTMLDivElement | undefined;
  trigger: Snippet;
  children: Snippet;
}

let { open, label, wrapper = $bindable(undefined), trigger, children }: Props = $props();
</script>

<div class="anchor" bind:this={wrapper}>
  {@render trigger()}
  {#if open}
    <div class="pop" role="dialog" aria-label={label} tabindex="-1">
      <div class="head">
        <Text weight={500} tone="fg">{label}</Text>
      </div>
      {@render children()}
    </div>
  {/if}
</div>

<style>
  .anchor {
    position: relative;
    flex: none;
  }

  .pop {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 5;
    width: 352px;
    padding: 4px;
    border: 1px solid var(--line2);
    border-radius: 10px;
    background: var(--pop);
    box-shadow: var(--popover-shadow);
    transform-origin: top right;
    animation: open var(--motion) ease-out;
  }

  .pop:focus {
    outline: none;
  }

  @keyframes open {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  .head {
    height: 40px;
    padding: 0 6px 0 10px;
    display: flex;
    align-items: center;
  }
</style>
