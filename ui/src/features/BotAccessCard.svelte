<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Portrait, Segmented, Text, UsersGlyph } from "../lib/ui";
import { type BotAccess, type BotChanges, type BotSettings, type UnknownRule, unknownRules } from "../model/agentBot";
import BotCard from "./BotCard.svelte";
import BotField from "./BotField.svelte";

interface Props {
  access: BotAccess;
  settings: BotSettings;
  onchange: (changes: BotChanges) => void;
}

let { access, settings, onchange }: Props = $props();

const { t } = useLocale();
const labels = { ignore: "agents.bots.unknown.ignore", read: "agents.bots.unknown.read" } as const satisfies Record<UnknownRule, string>;
const options = $derived(unknownRules.map((value) => ({ value, label: t(labels[value]) })));
const unknown = $derived(unknownRules.find((rule) => rule === settings.unknown));
</script>

<BotCard title={t("agents.bots.access")} glyph={UsersGlyph}>
  <BotField first term={t("agents.bots.roles")}>
    {#each access.roles as role, index (index)}
      <Chip size="xs">{role}</Chip>
    {:else}
      <Text size="sm" tone="mu">{t("agents.bots.rolesNone")}</Text>
    {/each}
    <Text size="xs" tone="di" grow truncate>{access.rolesScope}</Text>
  </BotField>
  {#each access.approvers as approver, index (index)}
    <BotField term={index === 0 ? t("agents.bots.approves") : ""}>
      <Portrait letter={approver.name.slice(0, 1).toUpperCase()} fill="var(--on-image)" size={18} />
      <Text size="sm" tone="mu">{approver.name}</Text>
      <Text size="xs" tone="di" grow truncate>{approver.scope}</Text>
    </BotField>
  {/each}
  <BotField term={t("agents.bots.unknown")}>
    <Segmented label={t("agents.bots.unknown")} {options} value={unknown} onselect={(unknown) => onchange({ unknown })} />
  </BotField>
</BotCard>
