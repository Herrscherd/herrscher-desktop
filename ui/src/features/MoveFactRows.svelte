<script lang="ts">
import { CircleCheck, CircleDashed, Icon, type IconGlyph, Stack, Text, type Tone, TriangleAlert } from "../lib/ui";
import type { MoveFact, MoveFactKind } from "../model/hostMove";

interface Props {
  facts: readonly MoveFact[];
}

let { facts }: Props = $props();

const glyphs: Record<MoveFactKind, IconGlyph> = {
  refused: TriangleAlert,
  ready: CircleCheck,
  waits: TriangleAlert,
  continues: CircleDashed,
};
const tones: Record<MoveFactKind, Tone> = {
  refused: "ci-failed",
  ready: "sage",
  waits: "warn",
  continues: "di",
};
</script>

{#each facts as fact (fact.text)}
  <Stack direction="row" align="center" gapCss="var(--space-8)" minHeight="var(--space-24)">
    <Icon glyph={glyphs[fact.kind]} size={13} tone={tones[fact.kind]} />
    <Text size="sm" tone="mu" grow>{fact.text}</Text>
    {#if fact.detail !== ""}
      <Text size="xs" tone="di" numeric wrap="nowrap">{fact.detail}</Text>
    {/if}
  </Stack>
{/each}
