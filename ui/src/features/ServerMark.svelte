<script lang="ts">
import { Icon, type IconGlyph, LogoTile, Plug, SvgMark } from "../lib/ui";

interface Props {
  icon: string | null;
  size: 28 | 40;
  glyph?: IconGlyph;
  ink?: string;
}

let { icon, size, glyph = Plug, ink = undefined }: Props = $props();

const markSize = $derived(size === 40 ? 21 : 15);
</script>

<LogoTile {size} well="strong" {ink}>
  {#if icon === null}
    <Icon {glyph} size={markSize} />
  {:else}
    <SvgMark svg={icon} size={markSize} />
  {/if}
</LogoTile>
