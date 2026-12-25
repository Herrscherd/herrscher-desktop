<script lang="ts">
import type { Snippet } from "svelte";
import { Monogram, Spacer, SvgMark } from "../lib/ui";
import { brandInitial, brandInitials } from "../model/agents";
import { brandRegistry } from "../model/brandRegistry";

type BrandSize = "xxs" | "xs" | "sm" | "mini" | "mark" | "logo" | "chip" | "row" | "md" | "card";

interface Props {
  name: string;
  size: BrandSize;
  letters?: 1 | 2;
  reserve?: boolean;
  mark?: Snippet<[string]>;
}

let { name, size, letters = 1, reserve = false, mark }: Props = $props();

const markWidth: Record<BrandSize, number> = { xxs: 18, xs: 18, sm: 16, mini: 14, mark: 13, logo: 12, chip: 11, row: 22, md: 26, card: 30 };
const registry = brandRegistry();
const letter = $derived(letters === 2 ? brandInitials(name) : brandInitial(name));
const svg = $derived(registry?.brandMark(name) ?? null);
</script>

{#if letter !== "" && mark !== undefined}
  {@render mark(letter)}
{:else if letter !== "" && svg !== null}
  <SvgMark {svg} size={markWidth[size]} />
{:else if letter !== ""}
  <Monogram {letter} {size} />
{:else if reserve}
  <Spacer width={markWidth[size]} />
{/if}
