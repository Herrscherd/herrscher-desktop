<script lang="ts">
import { Monogram, Spacer, SvgMark } from "../lib/ui";
import { brandInitial, brandInitials } from "../model/agents";
import { brandRegistry } from "../model/brandRegistry";

type BrandSize = "note" | "mini" | "xxs" | "xs" | "sm" | "mark" | "logo" | "tile" | "md";

interface Props {
  name: string;
  size: BrandSize;
  letters?: 1 | 2;
  reserve?: boolean;
}

let { name, size, letters = 1, reserve = false }: Props = $props();

const markWidth: Record<BrandSize, number> = { note: 11, mini: 14, xxs: 18, xs: 18, sm: 16, mark: 13, logo: 12, tile: 15, md: 26 };
const registry = brandRegistry();
const letter = $derived(letters === 2 ? brandInitials(name) : brandInitial(name));
const svg = $derived(registry?.brandMark(name) ?? null);
</script>

{#if letter !== "" && svg !== null}
  <SvgMark {svg} size={markWidth[size]} />
{:else if letter !== ""}
  <Monogram {letter} {size} />
{:else if reserve}
  <Spacer width={markWidth[size]} />
{/if}
