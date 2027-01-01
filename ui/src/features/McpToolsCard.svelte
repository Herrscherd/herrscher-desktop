<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, ChevronDown, Icon, LogoTile, Segmented, Stack, Text, Wrench } from "../lib/ui";
import { loadingModes, type MCPLoading, type MCPRegistryRow, type MCPRuleWord } from "../model/mcp";
import { compactCount, countedText, serverTitle, serverToolList, visibleToolLimit } from "../model/mcpServers";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  server: MCPRegistryRow;
  tokens: number | null;
  frozen: boolean;
  refusal: string | null;
  onrule: (tool: string, rule: MCPRuleWord) => void;
  onloading: (mode: MCPLoading) => void;
}

let { server, tokens, frozen, refusal, onrule, onloading }: Props = $props();

const { language, t } = useLocale();
const ruleWords: readonly MCPRuleWord[] = ["auto", "ask", "never"];
let expanded = $state(false);
const tools = $derived(serverToolList(server));
const visible = $derived(expanded ? tools : tools.slice(0, visibleToolLimit));
const rules = $derived(ruleWords.map((value) => ({ value, label: t(`mcp.rule.${value}`) })));
const loadings = $derived(loadingModes.map((value) => ({ value, label: t(`mcp.loading.${value}`) })));
</script>

<Card bare clip wrapHead fid="mcp-tools">
  {#snippet header()}
    <Text size="md" weight={500} tone="fg" grow>{t("mcp.tools.title", { count: tools.length || (server.weight?.tools ?? 0) })}</Text>
    {#if tokens !== null}
      <Text size="xs" tone="di" weight={400} wrap="nowrap">{t("mcp.tokens", { tokens: compactCount(language, tokens, t) })}</Text>
    {/if}
    <Stack direction="row" marginCss="0 0 0 var(--space-6)">
      <Segmented label={t("mcp.loading.label", { server: serverTitle(server) })} options={loadings} value={server.loading ?? undefined} disabled={frozen} onselect={onloading} />
    </Stack>
  {/snippet}
  <Stack direction="column">
    {#each visible as tool (tool.name)}
      <Stack direction="row" gap={3} align="center" wrap minHeight="var(--size-44)" paddingCss="var(--space-6) var(--space-14)" divided>
        <LogoTile size={24} well="strong">
          {#if tool.icon === null}
            <Icon glyph={Wrench} size={13} tone="mu" />
          {:else}
            <Icon svg={tool.icon} size={13} tone="mu" />
          {/if}
        </LogoTile>
        <Stack direction="column" grow basisCss="var(--size-200)">
          <Text size="sm" tone="fg" mono leading="tight" truncate>{tool.name}</Text>
          {#if tool.description !== ""}
            <Text size="caption" tone="di" leading="tight" truncate title={tool.description}>{tool.description}</Text>
          {/if}
        </Stack>
        <Segmented label={t("mcp.rule.label", { tool: tool.name })} options={rules} value={server.toolRules[tool.name]} disabled={frozen} onselect={(rule) => onrule(tool.name, rule)} />
      </Stack>
    {:else}
      <Stack direction="row" paddingCss="var(--space-12) var(--space-14)" divided>
        <Text size="sm" tone="di">{t((server.weight?.tools ?? 0) > 0 ? "mcp.tools.unlisted" : "mcp.tools.none")}</Text>
      </Stack>
    {/each}
    {#if visible.length < tools.length}
      <Stack direction="row" align="center" height="var(--space-32)" paddingCss="0 var(--space-14)" divided>
        <Button variant="plain" size="sm" iconEnd={ChevronDown} iconEndSize={12} gap={4} onclick={() => { expanded = true; }}><Text size="caption" tone="title">{countedText("mcp.tools.more", tools.length - visible.length, language, t)}</Text></Button>
      </Stack>
    {/if}
  </Stack>
  <SettingsRefusal {refusal} />
</Card>
