<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { Icon, type IconGlyph, ListItem, MessageBubble, Monogram, Stack, Text } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { compactCount } from "../model/mcpServers";
import AgentMonogram from "./AgentMonogram.svelte";

interface Users {
  withoutAgent: boolean;
  agents: readonly AgentOption[];
}

interface Props {
  title: string;
  access: string;
  accessGlyph: IconGlyph;
  active: boolean;
  users: Users | null;
  tokens: number | null;
  mark: Snippet;
  chip: Snippet;
  onclick: () => void;
}

let { title, access, accessGlyph, active, users, tokens, mark, chip, onclick }: Props = $props();

const { language, t } = useLocale();
</script>

<ListItem flush {active} height="var(--size-52)" {onclick}>
  <Stack direction="row" gap={3} align="center" paddingCss="0 var(--space-4)">
    {@render mark()}
    <Stack direction="column" grow gapCss="var(--space-3)">
      <Stack direction="row" gap={2} align="center" wrap>
        <Text size="base" weight={500} tone="fg" truncate leading="tight">{title}</Text>
        {@render chip()}
      </Stack>
      <Stack direction="row" gap={2} align="center">
        <Icon glyph={accessGlyph} size={11} tone="di" />
        <Text size="caption" tone="di" truncate leading="tight">{access}</Text>
      </Stack>
    </Stack>
    <Stack direction="column" gap={1} align="end" minWidthCss="max-content" fid={active ? "mcp-meta" : undefined}>
      {#if users !== null}
        {#if users.withoutAgent || users.agents.length > 0}
          <Stack direction="row" gapCss="var(--space-3)">
            {#if users.withoutAgent}
              <Monogram glyph={MessageBubble} glyphSize={8} size="mini" tone="avatar" title={t("mcp.available.defaults")} />
            {/if}
            {#each users.agents as agent (agent.name)}
              <AgentMonogram name={agent.name} color={agent.color} size={14} title={agent.name} />
            {/each}
          </Stack>
        {:else}
          <Text size="xs" tone="di">{t("mcp.noAgent")}</Text>
        {/if}
      {/if}
      {#if tokens !== null}
        <Text size="xs" tone="mu" numeric wrap="nowrap" fid={active ? "mcp-tokens" : undefined}>{t("mcp.rowTokens", { tokens: compactCount(language, tokens, t) })}</Text>
      {/if}
    </Stack>
  </Stack>
</ListItem>
