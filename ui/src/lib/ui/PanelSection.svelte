<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  title?: string | undefined;
  spaced?: boolean;
  first?: boolean;
  consent?: boolean;
  children: Snippet;
}

let { title, spaced = false, first = false, consent = false, children, fid = undefined }: Props = $props();
const titleId = $props.id();
</script>

<section class:first class:consent aria-labelledby={title === undefined ? undefined : titleId} data-fid={fid}>
  {#if title !== undefined}
    <div class="title" class:spaced id={titleId}>{title}</div>
  {/if}
  {@render children()}
</section>

<style>
  section {
    padding: var(--space-12) var(--space-14);
    border-top: 1px solid var(--line);
  }

  section.first {
    border-top: 0;
  }

  section.consent {
    background: var(--bank-consent);
  }

  .title {
    margin: var(--space-2) 0 var(--space-6);
    font-size: var(--fs-11);
    font-weight: 500;
    color: var(--di);
  }

  .title.spaced {
    margin-top: var(--space-10);
  }
</style>
