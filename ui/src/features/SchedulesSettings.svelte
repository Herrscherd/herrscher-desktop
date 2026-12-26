<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, Plus, Segmented, Select, SettingRow, Stack, TextField } from "../lib/ui";
import { loadAgents } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import {
  emptyScheduleDraft,
  type ScheduleRow,
  scheduleCadence,
  scheduleDraftReady,
  scheduleListVerb,
  scheduleOfDraft,
  scheduleTargetName,
} from "../model/schedules";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act, list } from "../verbs/call";
import { scheduleAdd, schedulePause, scheduleRemove, scheduleResume, scheduleRun } from "../verbs/catalog";
import ConfirmButton from "./ConfirmButton.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const schedules = daemonResource(() => list(scheduleListVerb, {}, language).then(readingOfListing), online);
const agents = daemonResource(() => loadAgents(language).then(readingOfListing), online);
const write = new SettingsWrite(() => schedules.reload());
let adding = $state(false);
let draft = $state(emptyScheduleDraft());
const frozen = $derived(!daemonOnline || write.busy !== null);
const agentGroups = $derived([
  {
    label: null,
    options: [
      { value: "", label: t("schedules.noAgent") },
      ...(agents.value ?? []).map((agent) => ({ value: agent.name, label: agent.name })),
    ],
  },
]);
const cadenceOptions = [
  { value: "every", label: t("schedules.every") },
  { value: "cron", label: t("schedules.cron") },
];

function detail(schedule: ScheduleRow): string {
  return [scheduleCadence(schedule), scheduleTargetName(schedule)].filter((part) => part !== "").join(", ");
}

async function add() {
  if (await write.run("add", () => act(scheduleAdd, scheduleOfDraft(draft), language))) {
    draft = emptyScheduleDraft();
    adding = false;
  }
}
</script>

<ResourcePage
  title={t("settings.nav.schedules")}
  description={t("schedules.description")}
  resource={schedules}
  {write}
  emptyKey="schedules.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet actions()}
    <Button variant="primary" size="sm" icon={Plus} iconSize={13} pressed={adding} onclick={() => { adding = !adding; }}>{t("schedules.add")}</Button>
  {/snippet}
  {#snippet before()}
    {#if adding}
      <Card bare>
        <SettingRow title={t("schedules.name")} description={t("schedules.name.description")} wrap>
          {#snippet control()}
            <TextField bind:value={draft.name} label={t("schedules.name")} placeholder={t("schedules.name.placeholder")} width="var(--size-220)" focusOnMount />
          {/snippet}
        </SettingRow>
        <SettingRow title={t("schedules.task")} description={t("schedules.task.description")} divided wrap>
          {#snippet control()}
            <TextField bind:value={draft.task} label={t("schedules.task")} placeholder={t("schedules.task.placeholder")} width="var(--size-220)" />
          {/snippet}
        </SettingRow>
        <SettingRow title={t("schedules.cadence")} description={t(draft.kind === "every" ? "schedules.every.description" : "schedules.cron.description")} divided wrap>
          {#snippet control()}
            <Segmented
              label={t("schedules.cadence")}
              options={cadenceOptions}
              value={draft.kind}
              onselect={(kind) => { draft.kind = kind === "cron" ? "cron" : "every"; }}
            />
            <TextField bind:value={draft.cadence} label={t("schedules.cadence")} placeholder={draft.kind === "every" ? "24h" : "0 9 * * 1"} width="var(--size-140)" />
          {/snippet}
        </SettingRow>
        <SettingRow title={t("schedules.agent")} description={t("schedules.agent.description")} divided wrap>
          {#snippet control()}
            <Select framed label={t("schedules.agent")} groups={agentGroups} bind:value={draft.agent} />
          {/snippet}
        </SettingRow>
        <Stack direction="row" justify="end" paddingCss="var(--space-10) var(--space-14)" divided>
          <Button variant="primary" size="sm" disabled={frozen || !scheduleDraftReady(draft)} onclick={() => void add()}>{t("schedules.create")}</Button>
        </Stack>
      </Card>
    {/if}
  {/snippet}
  {#snippet content(listed)}
    <Card bare>
      {#each listed as schedule, index (schedule.name)}
        <SettingRow title={schedule.name} description={detail(schedule)} divided={index > 0} wrap>
          {#snippet control()}
            <Chip tone={schedule.paused ? "neutral" : "ok"}>{t(schedule.paused ? "schedules.paused" : "schedules.active")}</Chip>
            <Button
              variant="outline"
              size="sm"
              disabled={frozen}
              label={t("schedules.runNamed", { name: schedule.name })}
              onclick={() => void write.run(schedule.name, () => act(scheduleRun, { name: schedule.name }, language))}
            >{t("schedules.run")}</Button>
            <Button
              variant="outline"
              size="sm"
              disabled={frozen}
              label={t(schedule.paused ? "schedules.resumeNamed" : "schedules.pauseNamed", { name: schedule.name })}
              onclick={() => void write.run(schedule.name, () => act(schedule.paused ? scheduleResume : schedulePause, { name: schedule.name }, language))}
            >{t(schedule.paused ? "schedules.resume" : "schedules.pause")}</Button>
            <ConfirmButton
              action={t("schedules.remove")}
              confirm={t("schedules.remove.confirm")}
              label={t("schedules.removeNamed", { name: schedule.name })}
              disabled={frozen}
              onconfirm={() => void write.run(schedule.name, () => act(scheduleRemove, { name: schedule.name }, language))}
            />
          {/snippet}
        </SettingRow>
      {/each}
    </Card>
  {/snippet}
</ResourcePage>
