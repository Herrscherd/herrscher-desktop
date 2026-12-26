<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Text } from "../lib/ui";
import type { BotSetting } from "../model/agentBot";
import { refusalMessage } from "../model/agentFields";
import type { BotBench } from "../model/botBench.svelte";
import SaveBar from "./SaveBar.svelte";

interface Props {
  bench: BotBench;
}

let { bench }: Props = $props();

const { t } = useLocale();
const labels: Record<BotSetting, MessageKey> = {
  active: "agents.bots.change.active",
  "inherit-image": "agents.bots.change.image",
  banner: "agents.bots.change.banner",
  about: "agents.bots.change.about",
  nickname: "agents.bots.change.nickname",
  status: "agents.bots.change.status",
  activity: "agents.bots.change.activity",
  "activity-text": "agents.bots.change.activity",
  "show-session": "agents.bots.change.session",
  unknown: "agents.bots.change.unknown",
  "per-minute": "agents.bots.change.rate",
};
const changed = $derived([
  ...new Set(Object.keys(bench.pending).map((setting) => labels[setting as BotSetting])),
]);
</script>

<SaveBar dirty={bench.dirty} saving={bench.saving} blocked={bench.problem !== null} oncancel={bench.clear} onsave={() => void bench.save()}>
  {#if bench.refusal !== null}
    <Text size="sm" tone="err" role="alert" wrap="anywhere">{t("agents.bots.refused", { reason: refusalMessage(bench.refusal, t) })}</Text>
  {:else if bench.problem !== null}
    <Text size="sm" tone="err">{t(bench.problem)}</Text>
  {:else}
    <Text size="sm" tone="mu">
      {t(changed.length === 1 ? "agents.profile.changes.one" : "agents.profile.changes.many", {
        count: changed.length,
        fields: changed.map((label) => t(label)).join(", "),
      })}
    </Text>
  {/if}
</SaveBar>
