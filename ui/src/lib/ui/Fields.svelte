<script lang="ts">
import type { Snippet } from "svelte";
import SectionLabel from "./SectionLabel.svelte";

interface Props {
  title: string;
  titleFid?: string | undefined;
  variant?: "default" | "flow";
  children: Snippet;
}

let { title, titleFid = undefined, variant = "default", children }: Props = $props();
</script>

<section class="fields">
  <SectionLabel fid={titleFid}>{title}</SectionLabel>
  <dl class="list" class:flow={variant === "flow"}>{@render children()}</dl>
</section>

<style>
  .fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }

  .list {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .list.flow {
    gap: var(--space-8);
  }
</style>
