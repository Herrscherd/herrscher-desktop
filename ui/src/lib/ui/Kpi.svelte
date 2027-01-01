<script lang="ts">
import type { Snippet } from "svelte";
import Card from "./Card.svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import Spacer from "./Spacer.svelte";
import Stack from "./Stack.svelte";
import Text from "./Text.svelte";

interface Props {
  label: string;
  value: number | string;
  hint?: string | undefined;
  wrapHint?: boolean;
  tone?: "neutral" | "warn";
  dense?: boolean | "roomy";
  grow?: boolean;
  basisCss?: string | undefined;
  glyph?: IconGlyph | undefined;
  glyphTone?: "ok" | "info" | "warn" | "sage" | "amber" | "plain";
  labelGap?: boolean;
  valueSize?: "kpi" | "stat" | "figure";
  lead?: Snippet;
  trail?: Snippet;
}

let {
  label,
  value,
  hint = undefined,
  wrapHint = false,
  tone = "neutral",
  dense = false,
  grow = true,
  basisCss = undefined,
  glyph = undefined,
  glyphTone = "ok",
  labelGap = false,
  valueSize = "kpi",
  lead,
  trail,
}: Props = $props();
</script>

{#snippet content()}
  <Text size="xs" tone="di" weight={500}>{label}</Text>
  <Stack direction="row" gap={2} align="center" wrap={wrapHint}>
    {#if lead}
      {@render lead()}
    {/if}
    <Text size={valueSize} weight={600} tone="fg" numeric minWidth="max-content">{value}</Text>
    {#if hint !== undefined}
      <Text size="sm" tone="di" truncate={!wrapHint} title={wrapHint ? undefined : hint}>{hint}</Text>
    {/if}
    {#if trail}
      <Spacer />
      {@render trail()}
    {/if}
  </Stack>
{/snippet}

<Card {grow} {basisCss} dense={dense !== false} paddingCss={dense === "roomy" ? "var(--space-10) var(--space-14)" : undefined} {tone}>
  {#if glyph === undefined}
    {@render content()}
  {:else}
    <Stack direction="row" gap={3} align="center">
      <span class="tile" data-tone={glyphTone}><Icon {glyph} size={16} /></span>
      <Stack direction="column" gapCss={labelGap ? "var(--space-2)" : "0"}>
        {@render content()}
      </Stack>
    </Stack>
  {/if}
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

  .tile[data-tone="warn"] {
    background: var(--warn-tint);
    color: var(--warn-soft);
  }

  .tile[data-tone="sage"] {
    background: color-mix(in srgb, var(--sage) 8%, transparent);
    color: var(--sage);
  }

  .tile[data-tone="amber"] {
    background: var(--request-tile);
    color: var(--warn);
  }

  .tile[data-tone="plain"] {
    background: color-mix(in srgb, var(--title) 8%, transparent);
    color: var(--title);
  }
</style>
