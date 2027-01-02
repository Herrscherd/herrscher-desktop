<script lang="ts">
interface Props {
  value: number | null;
  label: string;
  width?: number;
  fill?: "auto" | "quiet" | "info" | "mu" | "ci-failed";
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

const clamped = $derived(Math.min(1, Math.max(0, value ?? 0)));
const pressure = $derived(clamped >= 0.9 ? "err" : clamped >= 0.7 ? "warn" : null);
const percent = $derived(Math.round(clamped * 100));
const restTones = { auto: "pri", quiet: "mu" } as const;
const tone = $derived(fill === "auto" || fill === "quiet" ? (pressure ?? restTones[fill]) : fill);
</script>

{#snippet bar()}
  <span class="fill" class:unmeasured={value === null} data-variant={tone} style:width={value === null ? undefined : `${percent}%`}></span>
{/snippet}

{#if decorative}
  <span class="progress" class:grow class:fluid aria-hidden="true" style:width={grow ? undefined : `${width}px`}>
    {@render bar()}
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
    aria-valuenow={value === null ? undefined : percent}
    style:width={grow ? undefined : `${width}px`}
  >
    {@render bar()}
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

  .fill.unmeasured {
    width: 30%;
    animation: sweep 1.4s ease-in-out infinite alternate;
  }

  @keyframes sweep {
    to {
      transform: translateX(233%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fill.unmeasured {
      width: 100%;
      opacity: 0.45;
      animation: none;
    }
  }

  .fill[data-variant="warn"] {
    background: var(--warn);
  }

  .fill[data-variant="err"] {
    background: var(--err);
  }

  .fill[data-variant="ci-failed"] {
    background: var(--ci-failed);
  }

  .fill[data-variant="info"] {
    background: var(--info);
  }

  .fill[data-variant="mu"] {
    background: var(--mu);
  }
</style>
