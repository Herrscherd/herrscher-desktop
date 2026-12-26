<script lang="ts">
import { useLocale } from "../i18n/context";
import { Text, TextField, Timer } from "../lib/ui";
import { type BotChanges, type BotLimits, type BotSettings, problemOf } from "../model/agentBot";
import { plainCount } from "../model/galleryText";
import BotCard from "./BotCard.svelte";
import BotField from "./BotField.svelte";

interface Props {
  limits: BotLimits;
  settings: BotSettings;
  onchange: (changes: BotChanges) => void;
}

let { limits, settings, onchange }: Props = $props();

const { language, t } = useLocale();
const invalid = $derived(settings["per-minute"] !== "" && problemOf({ "per-minute": settings["per-minute"] }) !== null);
</script>

<BotCard title={t("agents.bots.limits")} glyph={Timer}>
  <BotField first term={t("agents.bots.rate")}>
    <TextField airy raised inset="var(--space-9)" inputmode="decimal" {invalid} width="var(--size-56)" bind:value={() => settings["per-minute"], (rate) => onchange({ "per-minute": rate.trim() })} label={t("agents.bots.rateLabel")} placeholder="0" />
    <Text size="xs" tone="di" grow>{t("agents.bots.rateUnit")}</Text>
  </BotField>
  {#if limits.messageLength !== null}
    <BotField term={t("agents.bots.long")}>
      <Text size="sm" tone="mu" grow>{t("agents.bots.longRule", { count: plainCount(limits.messageLength, language) })}</Text>
    </BotField>
  {/if}
  <BotField term={t("agents.bots.tools")}>
    <Text size="sm" tone="mu" grow>{t(limits.sensitiveWaits ? "agents.bots.toolsWait" : "agents.bots.toolsRun")}</Text>
  </BotField>
</BotCard>
