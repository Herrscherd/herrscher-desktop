<script lang="ts">
import type { Snippet } from "svelte";
import { Monogram, Spacer } from "../lib/ui";
import { brandInitial, brandInitials } from "../model/agents";

type BrandSize = "xxs" | "xs" | "sm" | "mark" | "logo" | "row" | "md" | "card";

interface Props {
  name: string;
  size: BrandSize;
  letters?: 1 | 2;
  reserve?: boolean;
  mark?: Snippet<[string]>;
}

let { name, size, letters = 1, reserve = false, mark }: Props = $props();

const reservedWidth: Record<BrandSize, number> = { xxs: 18, xs: 18, sm: 16, mark: 13, logo: 12, row: 22, md: 26, card: 30 };
const letter = $derived(letters === 2 ? brandInitials(name) : brandInitial(name));
</script>

{#if letter !== "" && mark !== undefined}
  {@render mark(letter)}
{:else if letter !== ""}
  <Monogram {letter} {size} />
{:else if reserve}
  <Spacer width={reservedWidth[size]} />
{/if}
