<script lang="ts">
import type { Snippet } from "svelte";
import { Monogram, Spacer } from "../lib/ui";
import { brandInitial } from "../model/agents";

type BrandSize = "xxs" | "sm" | "row" | "md" | "card";

interface Props {
  name: string;
  size: BrandSize;
  reserve?: boolean;
  mark?: Snippet<[string]>;
}

let { name, size, reserve = false, mark }: Props = $props();

const reservedWidth: Record<BrandSize, number> = { xxs: 18, sm: 16, row: 22, md: 26, card: 30 };
const letter = $derived(brandInitial(name));
</script>

{#if letter !== "" && mark !== undefined}
  {@render mark(letter)}
{:else if letter !== ""}
  <Monogram {letter} {size} />
{:else if reserve}
  <Spacer width={reservedWidth[size]} />
{/if}
