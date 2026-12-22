<script lang="ts">
import SvgMark from "./SvgMark.svelte";

interface Props {
  name: string;
  letter: string;
  color: string;
  ink: string;
  principal?: boolean;
  mark?: string | null;
  badge?: string;
  text: string;
}

let { name, letter, color, ink, principal = false, mark = null, badge = "", text }: Props = $props();
</script>

<div class="row">
  <div class="gut">
    {#if mark !== null}
      <span class="av avatar-principal" aria-hidden="true"><SvgMark svg={mark} size={16} /></span>
    {:else}
      <span class="av" aria-hidden="true" style:background={color}>{letter}</span>
    {/if}
  </div>
  <div class="body">
    <div class="who">
      <span class="name" style:color={principal ? "var(--fg)" : ink}>{name}</span>
      {#if badge !== ""}
        <span class="badge">{badge}</span>
      {/if}
    </div>
    <div class="text">{text}</div>
  </div>
</div>

<style>
  .row {
    padding: var(--space-8) 0 var(--space-2);
  }

  .gut {
    display: flex;
    align-items: flex-start;
    gap: var(--space-12);
  }

  .av {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: var(--fs-13);
    color: var(--on-fg);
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
    font-size: var(--fs-13);
    font-weight: 600;
  }

  .badge {
    padding: 0 var(--space-5);
    height: 15px;
    line-height: var(--lh-15);
    border-radius: 4px;
    background: var(--agent-tint);
    color: var(--agent-soft);
    font-size: var(--fs-10);
    font-weight: 600;
  }

  .text {
    font-size: var(--fs-13);
    line-height: 1.55;
    color: var(--tx);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
</style>
