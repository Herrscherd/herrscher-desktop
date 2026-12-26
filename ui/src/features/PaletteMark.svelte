<script lang="ts">
import { Badge, CircleDot, Icon, Monogram, SquareTerminal } from "../lib/ui";
import type { PaletteMark } from "../model/palette";
import GatewayMark from "./GatewayMark.svelte";
import { settingsPresentationOf } from "./settingsSections";

interface Props {
  mark: PaletteMark;
  brandMark: (kind: string) => string | null;
}

let { mark, brandMark }: Props = $props();

const sectionGlyph = $derived(
  mark.kind === "section" ? settingsPresentationOf(mark.section)?.icon : undefined,
);
</script>

{#if mark.kind === "project"}
  <Badge text={mark.monogram} size={16} />
{:else if mark.kind === "account"}
  <Monogram letter={mark.initial} size="option" tone="account" leading="1.45" fill={mark.fill} />
{:else if mark.kind === "gateway"}
  <GatewayMark svg={brandMark(mark.name)} size={14} tone="mu" />
{:else if mark.kind === "terminal"}
  <Icon glyph={SquareTerminal} size={14} tone="mu" />
{:else if mark.kind === "issue"}
  <Icon glyph={CircleDot} size={14} tone="mu" />
{:else if sectionGlyph !== undefined}
  <Icon glyph={sectionGlyph} size={14} tone="mu" />
{/if}
