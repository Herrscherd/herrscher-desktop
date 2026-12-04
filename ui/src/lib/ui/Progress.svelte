<script lang="ts">
interface Props {
  value: number;
  label: string;
  width?: number;
}

let { value, label, width = 56 }: Props = $props();

const clamped = $derived(Math.min(1, Math.max(0, value)));
const tone = $derived(clamped >= 0.9 ? "err" : clamped >= 0.7 ? "warn" : "pri");
</script>

<span
  class="progress"
  role="progressbar"
  aria-label={label}
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={Math.round(clamped * 100)}
  style:width="{width}px"
>
  <span class="fill" data-variant={tone} style:width="{clamped * 100}%"></span>
</span>

<style>
  .progress {
    display: block;
    flex: none;
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.07);
    overflow: hidden;
  }

  .fill {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--pri);
  }

  .fill[data-variant="warn"] {
    background: var(--warn);
  }

  .fill[data-variant="err"] {
    background: var(--err);
  }
</style>
