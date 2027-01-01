<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Card, MessageBubble, Monogram, Stack, Switch, Text } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { countedText } from "../model/mcpServers";
import type { LibrarySkill } from "../model/skillLibrary";
import type { SkillOpenings } from "../model/skillUsage";
import { loadedBy, loadingAgents } from "../model/skillView";
import AgentMonogram from "./AgentMonogram.svelte";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  skill: LibrarySkill;
  agents: readonly AgentOption[];
  openings: SkillOpenings | null;
  usageKnown: boolean;
  proposed: { author: string; version: string } | null;
  frozen: boolean;
  refusal: string | null;
  note: string | null;
  onchange: (agent: string | null, active: boolean) => void;
}

let { skill, agents, openings, usageKnown, proposed, frozen, refusal, note, onchange }: Props = $props();

const { language, t } = useLocale();
let expanded = $state(false);
const loading = $derived(loadingAgents(skill));
const view = $derived(loadedBy(agents, openings, expanded));
const byDefault = $derived(skill.uses.find((use) => use.agent === ""));
const count = $derived(agents.filter((agent) => loading.includes(agent.name)).length);
const total = $derived(t("mcp.available.count", { count, total: agents.length }));

function conditionText(condition: string): string {
  return condition === "" ? "" : t("skills.use.condition", { condition });
}

function agentHint(agent: string): string {
  const use = skill.uses.find((each) => each.agent === agent);
  const opened = openings?.byAgent.get(agent) ?? 0;
  const wrote = proposed?.author === agent ? t("skills.use.author", { version: proposed.version }) : "";
  const condition = conditionText(use?.condition ?? "");
  if (!usageKnown) {
    return joinedClauses([condition, wrote], t);
  }
  if (opened === 0) {
    return joinedClauses([t("skills.use.never"), condition, wrote], t);
  }
  return joinedClauses([countedText(wrote === "" ? "skills.use.week" : "skills.use.times", opened, language, t), condition, wrote], t);
}
</script>

<Card bare clip fid="skill-uses">
  {#snippet header()}
    <Text size="md" weight={500} tone="fg" grow>{t("skills.use.title")}</Text>
    {#if view.withheld.length > 0}
      <Button variant="plain" size="sm" label={t("skills.use.showAll", { total })} onclick={() => { expanded = true; }}><Text size="xs" tone="di" weight={400} numeric>{total}</Text></Button>
    {:else}
      <Text size="xs" tone="di" weight={400} numeric>{total}</Text>
    {/if}
  {/snippet}
  <Stack direction="column">
    <Stack direction="row" gap={3} align="center" minHeight="var(--size-46)" paddingCss="var(--space-6) var(--space-14)" divided>
      <Monogram glyph={MessageBubble} glyphSize={13} size="row" tone="avatar" />
      <Stack direction="column" grow>
        <Text size="md" tone="tx" leading="tight">{t("mcp.available.defaults")}</Text>
        <Text size="caption" tone="di" leading="tight" wrap="words">{conditionText(byDefault?.condition ?? "") || t(byDefault === undefined ? "skills.use.defaultsOff" : "skills.use.defaultsOn")}</Text>
      </Stack>
      <Switch
        checked={byDefault !== undefined}
        label={t("mcp.available.for", { server: skill.label, agent: t("mcp.available.defaults") })}
        disabled={frozen}
        onchange={(active) => onchange(null, active)}
      />
    </Stack>
    {#each view.visible as agent (agent.name)}
      {@const hint = agentHint(agent.name)}
      <Stack direction="row" gap={3} align="center" minHeight="var(--size-46)" paddingCss="var(--space-6) var(--space-14)" divided>
        <AgentMonogram name={agent.name} color={agent.color} size={22} letterSize="medium" />
        <Stack direction="column" grow>
          <Text size="md" tone="tx" leading="tight" truncate>{agent.name}</Text>
          {#if hint !== ""}
            <Text size="caption" tone="di" leading="tight" truncate title={hint}>{hint}</Text>
          {/if}
        </Stack>
        <Switch
          checked={loading.includes(agent.name)}
          label={t("mcp.available.for", { server: skill.label, agent: agent.name })}
          disabled={frozen}
          onchange={(active) => onchange(agent.name, active)}
        />
      </Stack>
    {/each}
    {#if note !== null}
      <Stack direction="row" paddingCss="var(--space-8) var(--space-14)" divided>
        <Text size="caption" tone="mu" role="status" wrap="words">{note}</Text>
      </Stack>
    {/if}
  </Stack>
  <SettingsRefusal {refusal} />
</Card>
