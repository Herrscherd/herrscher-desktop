<script lang="ts">
interface Props {
  tone: "ok" | "live" | "warn" | "err" | "idle";
  label?: string;
}

let { tone, label }: Props = $props();
</script>

<span class="dot" data-variant={tone} aria-hidden="true"></span>
{#if label}
  <span class="label">{label}</span>
{/if}

<style>
  .label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex: none;
    display: inline-block;
    background: var(--di);
  }

  .dot[data-variant="ok"] {
    background: var(--ok);
  }

  .dot[data-variant="warn"] {
    background: var(--warn);
  }

  .dot[data-variant="live"] {
    background: var(--bank-keep);
  }

  .dot[data-variant="err"] {
    background: var(--err);
  }
</style>
