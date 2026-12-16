<script lang="ts">
interface Props {
  value: number;
  label: string;
  width?: number;
  fill?: "auto" | "info" | "mu";
  decorative?: boolean;
  grow?: boolean;
  fluid?: boolean;
}

let {
  value,
  label,
  width = 56,
  fill = "auto",
  decorative = false,
  grow = false,
  fluid = false,
}: Props = $props();

const clamped = $derived(Math.min(1, Math.max(0, value)));
const autoTone = $derived(clamped >= 0.9 ? "err" : clamped >= 0.7 ? "warn" : "pri");
const tone = $derived(fill === "auto" ? autoTone : fill);
</script>

{#if decorative}
  <span class="progress" class:grow class:fluid aria-hidden="true" style:width={grow ? undefined : `${width}px`}>
    <span class="fill" data-variant={tone} style:width="{clamped * 100}%"></span>
  </span>
{:else}
  <span
    class="progress"
    class:grow
    class:fluid
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(clamped * 100)}
    style:width={grow ? undefined : `${width}px`}
  >
    <span class="fill" data-variant={tone} style:width="{clamped * 100}%"></span>
  </span>
{/if}

<style>
  .progress {
    display: block;
    flex: none;
    height: 4px;
    border-radius: 2px;
    background: var(--track);
    overflow: hidden;
  }

  .progress.grow {
    flex: 1 1 auto;
    min-width: 0;
  }

  @container ui-narrow (max-width: 516px) {
    .progress.grow.fluid {
      flex: 1 1 calc(var(--ui-unit) * 14);
      min-width: calc(var(--ui-unit) * 10);
    }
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

  .fill[data-variant="info"] {
    background: var(--info);
  }

  .fill[data-variant="mu"] {
    background: var(--mu);
  }
</style>
