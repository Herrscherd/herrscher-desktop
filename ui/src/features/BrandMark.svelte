<script lang="ts">
import { Monogram, Spacer } from "../lib/ui";
import { brandInitial } from "../model/agents";

type BrandSize = "xxs" | "sm" | "md" | "card";

interface Props {
  name: string;
  size: BrandSize;
  reserve?: boolean;
}

let { name, size, reserve = false }: Props = $props();

const reservedWidth: Record<BrandSize, number> = { xxs: 18, sm: 16, md: 26, card: 30 };
const letter = $derived(brandInitial(name));
</script>

{#if letter !== ""}
  <Monogram {letter} {size} />
{:else if reserve}
  <Spacer width={reservedWidth[size]} />
{/if}
