<script lang="ts">
import type { Snippet } from "svelte";
import Card from "./Card.svelte";
import type { Fidable } from "./fid";
import ListboxHeading from "./ListboxHeading.svelte";
import Text from "./Text.svelte";

interface Props extends Fidable {
  label: string;
  message?: string | null;
  children: Snippet;
}

let { fid = undefined, label, message = null, children }: Props = $props();
</script>

<Card {fid} {label} bare paddingCss="var(--space-4)">
  <ListboxHeading dense>{label}</ListboxHeading>
  <div class="rows">
    {#if message === null}
      {@render children()}
    {:else}
      <Text as="p" role="status" tone="mu" size="xs" wrap="anywhere" paddingCss="var(--space-8)">{message}</Text>
    {/if}
  </div>
</Card>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    min-height: 80px;
    max-height: 260px;
    overflow-y: auto;
  }
</style>
