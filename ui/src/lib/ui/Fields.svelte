<script lang="ts">
import type { Snippet } from "svelte";
import SectionLabel from "./SectionLabel.svelte";

interface Props {
  title: string;
  children: Snippet;
}

let { title, children }: Props = $props();
</script>

<section class="fields">
  <SectionLabel>{title}</SectionLabel>
  <dl class="list">{@render children()}</dl>
</section>

<style>
  .fields {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .list {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
</style>
