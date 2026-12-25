<script lang="ts">
import { useLocale } from "../i18n/context";
import { type DataColumn, DataTable, Stack, Text } from "../lib/ui";
import type { Listing } from "../model/listing";
import { type SkillOption, skillOriginText, skillQualifiers } from "../model/skills";
import TabState from "./TabState.svelte";

interface Props {
  skills: Listing<SkillOption> | null;
}

let { skills }: Props = $props();

const { t } = useLocale();
const qualifiers = $derived(skillQualifiers(skills?.ok ? skills.items : []));
const columns = $derived<DataColumn[]>([
  { key: "name", label: t("agents.skills.column.name"), width: "30%" },
  { key: "origin", label: t("agents.skills.column.origin"), width: "var(--size-96)" },
  { key: "description", label: t("agents.skills.column.description") },
]);

function nameOf(skill: SkillOption): string {
  const qualifier = qualifiers.get(skill.name);
  return qualifier === undefined ? skill.label : `${skill.label} (${qualifier})`;
}
</script>

{#if skills === null}
  <TabState message={t("agents.loading")} />
{:else if !skills.ok}
  <TabState failure={skills.failure} />
{:else}
  <Stack direction="column" gap={3} paddingCss="var(--space-16) var(--space-20)" grow>
    <Text size="xs" tone="di">{t("agents.scope.registry")}</Text>
    {#if skills.items.length === 0}
      <Text tone="di">{t("agents.skills.none")}</Text>
    {:else}
      <DataTable label={t("agents.tab.skills")} {columns} wrap fid="agent-skills" rows={skills.items} rowKey={(skill) => skill.name}>
        {#snippet cell(skill: SkillOption, key: string)}
          <Text tone={key === "name" ? "fg" : "mu"} size="sm">
            {key === "name" ? nameOf(skill) : key === "origin" ? skillOriginText(skill.origin, t) : skill.description}
          </Text>
        {/snippet}
      </DataTable>
    {/if}
  </Stack>
{/if}
