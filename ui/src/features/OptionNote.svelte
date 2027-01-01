<script lang="ts">
import { Icon, Stack, Text } from "../lib/ui";
import type { IconGlyph } from "../lib/ui/icons";

interface Props {
  glyph: IconGlyph;
  label: string;
  value: string;
  title?: string;
}

let { glyph, label, value, title }: Props = $props();
</script>

<Stack direction="row" align="center" gapCss="var(--space-5)" height="var(--space-24)" paddingCss="0 var(--space-8) 0 var(--space-6)">
  <Icon {glyph} size={13} tone="mu" />
  <Text tone="di" size="sm">{label}</Text>
  <Text tone="title" size="sm" truncate {title}>{value}</Text>
</Stack>
