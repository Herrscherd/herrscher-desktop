<script lang="ts">
import SvgMark from "./SvgMark.svelte";

interface Props {
  letter: string;
  fill: string;
  mark?: string | null;
  size?: 14 | 16 | 18 | 20 | 28 | 32;
  letterSize?: string | undefined;
}

let { letter, fill, mark = null, size = 32, letterSize = undefined }: Props = $props();

const markSize = $derived(size === 32 ? 16 : size === 28 ? 14 : 10);
</script>

<span class="avatar" class:avatar-principal={mark !== null} data-size={size} style:background={mark === null ? fill : undefined} style:font-size={letterSize} aria-hidden="true">
  {#if mark !== null}
    <SvgMark svg={mark} size={markSize} />
  {:else}
    {letter}
  {/if}
</span>

<style>
  .avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    color: var(--on-fg);
    font-size: var(--fs-13);
    font-weight: 600;
  }

  .avatar[data-size="28"] {
    width: 28px;
    height: 28px;
    font-size: var(--fs-11);
  }

  .avatar[data-size="20"] {
    width: 20px;
    height: 20px;
    font-size: var(--fs-9-5);
  }

  .avatar[data-size="18"] {
    width: 18px;
    height: 18px;
    font-size: var(--fs-9-5);
  }

  .avatar[data-size="16"] {
    width: 16px;
    height: 16px;
    font-size: var(--fs-6);
  }

  .avatar[data-size="14"] {
    width: 14px;
    height: 14px;
    font-size: var(--fs-6);
  }
</style>
