<script lang="ts">
import { ArrowDown, ArrowUp, Icon, Stack, Text } from "../lib/ui";
import type { LocalBranch } from "../model/worktrees";

interface Props {
  branch: LocalBranch;
}

let { branch }: Props = $props();

const ahead = $derived(branch.ahead ?? 0);
const behind = $derived(branch.behind ?? 0);
</script>

{#snippet count(glyph: typeof ArrowUp, value: number, tone: "di" | "warn")}
  <Stack direction="row" align="center" gapCss="var(--space-1)">
    <Icon {glyph} size={11} {tone} />
    <Text size="xs" {tone} numeric>{value}</Text>
  </Stack>
{/snippet}

{#if ahead > 0 || behind > 0}
  <Stack direction="row" align="center" justify="end" gapCss="var(--space-4)" minWidthCss="var(--size-58)">
    {#if ahead > 0}{@render count(ArrowUp, ahead, "di")}{/if}
    {#if behind > 0}{@render count(ArrowDown, behind, "warn")}{/if}
  </Stack>
{/if}
