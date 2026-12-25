<script lang="ts">
import type { Snippet } from "svelte";
import Card from "./Card.svelte";
import ListboxHeading from "./ListboxHeading.svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<Card {label} grow="content" bare paddingCss="var(--space-4)">
  <ListboxHeading dense>{label}</ListboxHeading>
  <div class="rows">{@render children()}</div>
</Card>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    max-height: 260px;
    overflow-y: auto;
  }
</style>
