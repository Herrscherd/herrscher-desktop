<script lang="ts">
import { useLocale } from "../i18n/context";
import { Dot, Radio, Select, Switch, Text, TextField } from "../lib/ui";
import { type BotChanges, type BotPresence, type BotSettings, flag } from "../model/agentBot";
import BotCard from "./BotCard.svelte";
import BotField from "./BotField.svelte";

interface Props {
  presence: BotPresence;
  settings: BotSettings;
  onchange: (changes: BotChanges) => void;
}

let { presence, settings, onchange }: Props = $props();

const { t } = useLocale();
const tone = $derived(presence.statuses.find((status) => status.value === settings.status)?.tone ?? "idle");
</script>

<BotCard title={t("agents.bots.presence")} glyph={Radio}>
  <BotField first term={t("agents.bots.status")}>
    <Select framed unfolds dotted width="var(--size-140)" bind:value={() => settings.status, (status) => onchange({ status })} label={t("agents.bots.status")} groups={[{ label: null, options: presence.statuses }]}>
      {#snippet icon()}<Dot {tone} />{/snippet}
    </Select>
  </BotField>
  <BotField term={t("agents.bots.activity")}>
    <Select framed unfolds width="var(--size-92)" bind:value={() => settings.activity, (activity) => onchange({ activity })} label={t("agents.bots.activity")} groups={[{ label: null, options: presence.activities }]} />
    <TextField airy raised inset="var(--space-9)" bind:value={() => settings["activity-text"], (text) => onchange({ "activity-text": text })} label={t("agents.bots.activityText")} placeholder={t("agents.bots.activityPlaceholder")} />
  </BotField>
  <BotField term={t("agents.bots.working")}>
    <Text size="sm" tone="mu" grow truncate>{presence.session === "" ? t("agents.bots.noSession") : t("agents.bots.session", { session: presence.session })}</Text>
    <Switch bind:checked={() => settings["show-session"] === "on", (on) => onchange({ "show-session": flag(on) })} label={t("agents.bots.showSession")} />
  </BotField>
</BotCard>
