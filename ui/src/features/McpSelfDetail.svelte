<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Icon, Server, Stack, Terminal, Text } from "../lib/ui";
import { exposureKey, formatCount, type SelfToolsCheck } from "../model/mcp";
import { selfName } from "../model/mcpServers";
import McpConditionChip from "./McpConditionChip.svelte";
import ServerMark from "./ServerMark.svelte";

interface Props {
  self: SelfToolsCheck;
}

let { self }: Props = $props();

const { language, t } = useLocale();

function exposureText(exposure: string): string {
  return t("mcp.self.exposure", { exposure: t(exposureKey(exposure) ?? "mcp.self.exposure.unknown") });
}
</script>

{#if self.kind === "absent"}
  <Text size="sm" tone="di">{t("mcp.self.absent")}</Text>
{:else}
  <Stack direction="row" gap={3} align="center">
    <ServerMark icon={null} glyph={Server} ink="var(--sage)" size={40} />
    <Stack direction="column" grow>
      <Stack direction="row" gap={2} align="center">
        <Text as="h2" size="subhead" weight={600} tone="fg">{selfName}</Text>
        <McpConditionChip condition={self.facts.enabled ? "ready" : "disabled"} tools={self.facts.tools} />
      </Stack>
      <Stack direction="row" gap={2} align="center">
        <Icon glyph={Terminal} size={12} tone="di" />
        <Text size="sm" tone="di">{t("mcp.self.builtin")}</Text>
      </Stack>
    </Stack>
  </Stack>
  <Card>
    <Text size="md" tone="tx">{t(self.facts.enabled ? "mcp.self.on" : "mcp.self.off")}</Text>
    {#if self.facts.enabled}
      <Text size="sm" tone="mu" numeric>{t("mcp.self.bytes", { bytes: formatCount(language, self.facts.schemaBytes) })}</Text>
      <Text size="sm" tone="di">{exposureText(self.facts.exposure)}</Text>
    {/if}
  </Card>
{/if}
