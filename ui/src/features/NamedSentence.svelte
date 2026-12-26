<script lang="ts">
import type { Snippet } from "svelte";
import type { NamedPart } from "../i18n/namedParts";

interface Props {
  parts: readonly NamedPart[];
  named: Snippet<[string]>;
}

let { parts, named }: Props = $props();
</script>

{#each parts as part, index (index)}{#if part.named}{@render named(part.text)}{:else}{part.text}{/if}{/each}
