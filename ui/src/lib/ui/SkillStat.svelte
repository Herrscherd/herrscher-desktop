<script lang="ts">
import Card from "./Card.svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import Stack from "./Stack.svelte";
import Text from "./Text.svelte";

interface Props {
  glyph: IconGlyph;
  tone: "ok" | "info";
  label: string;
  value: number;
  detail: string;
}

let { glyph, tone, label, value, detail }: Props = $props();
</script>

<Card grow>
  <Stack direction="row" gap={3} align="center">
    <span class="tile" data-tone={tone}><Icon {glyph} size={16} /></span>
    <Stack direction="column" gap={0}>
      <Text size="caption" tone="di">{label}</Text>
      <Stack direction="row" gap={2} align="center">
        <Text size="kpi" weight={600} tone="fg" numeric>{value}</Text>
        <Text size="sm" tone="di">{detail}</Text>
      </Stack>
    </Stack>
  </Stack>
</Card>

<style>
  .tile {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .tile[data-tone="ok"] {
    background: var(--ok-tint);
    color: var(--ok-soft);
  }

  .tile[data-tone="info"] {
    background: var(--info-tint);
    color: var(--info-soft);
  }
</style>
