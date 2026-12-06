<script lang="ts">
import type { Snippet } from "svelte";
import Text from "./Text.svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div role="presentation" class="heading">
  <Text size="xs" tone="di" weight={500}>{@render children()}</Text>
</div>

<style>
  .heading {
    padding: 8px 8px 4px;
  }
</style>
