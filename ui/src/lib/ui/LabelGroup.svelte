<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  look?: "roster" | "nav";
  children: Snippet;
}

let { label, look = "roster", children }: Props = $props();
const labelId = $props.id();
</script>

<section class="group" aria-labelledby={labelId} data-look={look}>
  <h3 class="label" id={labelId}>{label}</h3>
  {@render children()}
</section>

<style>
  .group {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .group[data-look="nav"] {
    gap: var(--space-1);
  }

  .label {
    margin: 0;
    padding: var(--space-12) var(--space-8) var(--space-4);
    color: var(--di);
    font-size: var(--fs-11);
    font-weight: 500;
  }

  .group:first-child > .label {
    padding-top: var(--space-4);
  }

  .group[data-look="nav"] > .label {
    padding-top: var(--space-14);
    padding-bottom: var(--space-6);
  }

  .group[data-look="nav"]:first-child > .label {
    padding-top: var(--space-4);
  }
</style>
