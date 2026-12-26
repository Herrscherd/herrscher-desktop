<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Segmented, Select, SettingRow, Stack, Text } from "../lib/ui";
import { refusalMessage } from "../model/agentFields";
import type { AgentOption } from "../model/agents";
import { writeAgent } from "../model/agentWrite";
import type { BotBoard } from "../model/botBoard";
import { type DuoMoment, duoCall, duoMoments } from "../model/botList";
import { type ModelOption, modelLabelOf } from "../model/models";
import { shortVendorNames } from "../model/vendors";
import { callOf, type DaemonCall } from "../verbs/call";
import { agentSetDefaultReviewer } from "../verbs/catalog";
import BrandMark from "./BrandMark.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  board: BotBoard;
  models: readonly ModelOption[];
  daemonOnline: boolean;
  onsaved: () => Promise<void>;
}

let { board, models, daemonOnline, onsaved }: Props = $props();

const { language, t } = useLocale();
const vendorName = shortVendorNames();
let refusal = $state<string | null>(null);

const reviewer = $derived(board.agents.find((agent) => agent.defaultReviewer === true) ?? null);
const coder = $derived(board.agents.find((agent) => agent.isDefault) ?? null);
const momentLabels = { turn: "bots.duo.turn", pr: "bots.duo.pr", request: "bots.duo.request" } as const satisfies Record<DuoMoment, string>;
const moments = $derived(duoMoments.map((value) => ({ value, label: t(momentLabels[value]) })));
const reviewers = $derived([
  { value: "", label: t("bots.duo.noReviewer") },
  ...board.agents.map((agent) => ({ value: agent.name, label: [agent.name, modelNameOf(agent)].filter((part) => part !== "").join(" · ") })),
]);

function modelNameOf(agent: AgentOption): string {
  return modelLabelOf(models, agent.backend, agent.model ?? "");
}

async function send(call: DaemonCall) {
  const outcome = await writeAgent(call, language);
  refusal = outcome.ok ? null : refusalMessage(outcome, t);
  if (outcome.ok) {
    await onsaved();
  }
}

function chooseReviewer(name: string) {
  void send(callOf(agentSetDefaultReviewer, name === "" ? {} : { name }));
}

function chooseMoment(moment: DuoMoment) {
  if (!board.studio.announced.has("setDuo")) {
    refusal = t("bots.duo.unwritable");
    return;
  }
  void send(duoCall(moment));
}
</script>

{#snippet hint()}
  <Text size="xs" tone="di">{t("bots.duo.hint")}</Text>
{/snippet}

{#snippet reviewerFace()}
  {#if reviewer === null}
    <Text size="md">{t("bots.duo.noReviewer")}</Text>
  {:else}
    <BrandMark name={reviewer.backend} size="logo" />
    <Text size="md">{t("bots.duo.reviews", { name: modelNameOf(reviewer) || reviewer.name })}</Text>
    {#if coder !== null}
      <BrandMark name={coder.backend} size="logo" />
      <Text size="md">{vendorName(coder.backend)}</Text>
    {/if}
  {/if}
{/snippet}

{#snippet reviewerControl()}
  <Select framed width="var(--size-230)" label={t("bots.duo.reviewer")} groups={[{ label: null, options: reviewers }]} disabled={!daemonOnline} bind:value={() => reviewer?.name ?? "", chooseReviewer} face={reviewerFace} />
{/snippet}

{#snippet momentControl()}
  <Segmented label={t("bots.duo.when")} options={moments} value={board.moment ?? undefined} onselect={chooseMoment} wrap />
{/snippet}

<SettingsSection title={t("bots.duo.title")} actions={hint}>
  <Card label={t("bots.duo.title")} bare>
    <SettingRow wrap title={t("bots.duo.reviewer")} description={t("bots.duo.reviewerHint")} control={reviewerControl} />
    <SettingRow wrap title={t("bots.duo.when")} description={t("bots.duo.whenHint")} control={momentControl} divided />
    {#if refusal !== null}
      <Stack direction="row" paddingCss="0 var(--space-14) var(--space-10)">
        <Text as="p" role="alert" size="xs" tone="err" wrap="anywhere">{refusal}</Text>
      </Stack>
    {/if}
  </Card>
</SettingsSection>
