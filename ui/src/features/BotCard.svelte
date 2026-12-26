<script lang="ts">
import type { Snippet } from "svelte";
import { Card, Icon, type IconGlyph, Stack } from "../lib/ui";

interface Props {
  title: string;
  glyph: IconGlyph;
  trail?: Snippet | undefined;
  children: Snippet;
}

let { title, glyph, trail = undefined, children }: Props = $props();
</script>

<Card clip flush label={title}>
  {#snippet header()}
    <Icon {glyph} size={14} tone="mu" />
    <Stack grow>{title}</Stack>
    {@render trail?.()}
  {/snippet}
  {@render children()}
</Card>
