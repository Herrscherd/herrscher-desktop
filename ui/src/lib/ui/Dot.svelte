<script lang="ts">
interface Props {
  tone: "ok" | "live" | "info" | "warn" | "err" | "idle";
  label?: string;
  size?: 6 | 7 | 8;
}

let { tone, label, size = 6 }: Props = $props();
</script>

<span class="dot" data-variant={tone} style:--dot-size={`${size}px`} aria-hidden="true"></span>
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
    width: var(--dot-size);
    height: var(--dot-size);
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

  .dot[data-variant="info"] {
    background: var(--info);
  }

  .dot[data-variant="live"] {
    background: var(--bank-keep);
  }

  .dot[data-variant="err"] {
    background: var(--err);
  }
</style>
