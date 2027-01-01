<script lang="ts">
import { Icon, type IconGlyph, LogoTile, SquarePlug, SvgMark } from "../lib/ui";

interface Props {
  icon: string | null;
  size: 24 | 28 | 40;
  glyph?: IconGlyph;
  ink?: string;
}

let { icon, size, glyph = SquarePlug, ink = undefined }: Props = $props();

const markSizes = { 24: 12, 28: 15, 40: 21 } as const;
const markSize = $derived(markSizes[size]);
</script>

<LogoTile {size} well="strong" ringed {ink}>
  {#if icon === null}
    <Icon {glyph} size={markSize} />
  {:else}
    <SvgMark svg={icon} size={markSize} />
  {/if}
</LogoTile>
