<script lang="ts">
interface Props {
  value: number;
  label: string;
  width?: number;
  fill?: "auto" | "quiet" | "info" | "mu";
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
const pressure = $derived(clamped >= 0.9 ? "err" : clamped >= 0.7 ? "warn" : null);
const percent = $derived(Math.round(clamped * 100));
const restTones = { auto: "pri", quiet: "mu" } as const;
const tone = $derived(fill === "auto" || fill === "quiet" ? (pressure ?? restTones[fill]) : fill);
</script>

{#if decorative}
  <span class="progress" class:grow class:fluid aria-hidden="true" style:width={grow ? undefined : `${width}px`}>
    <span class="fill" data-variant={tone} style:width="{percent}%"></span>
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
    aria-valuenow={percent}
    style:width={grow ? undefined : `${width}px`}
  >
    <span class="fill" data-variant={tone} style:width="{percent}%"></span>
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
