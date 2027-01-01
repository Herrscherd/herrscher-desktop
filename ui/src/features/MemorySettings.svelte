<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Download, Notice, Stack, Text } from "../lib/ui";
import { loadSkills } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureDetail, failureLead, failureText } from "../model/failure";
import { stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { readLearnSetting, writeLearnSetting } from "../model/learn";
import { type SkillVerdict, skillVerdictCall } from "../model/learnedSkillReview";
import { memoryBackends } from "../model/memory";
import { loadMemoryBoard, type MemoryBoard } from "../model/memoryBoard";
import { forgetMemoryCall, type Memory } from "../model/memoryList";
import { type MemoryNote, recordMemoryCall } from "../model/memoryNote";
import { parseTypedCount, type RecallSetting, setRecallCall } from "../model/memoryRecall";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { learnedSkills, learnedSkillsAwaitingApproval, type SkillOption, skillQualifiers } from "../model/skills";
import { datedFileName, exportText, type TextExport } from "../model/textExport";
import { callFailure, type DaemonCall } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import LearnedSkillDialog from "./LearnedSkillDialog.svelte";
import LearnedSkillsReview from "./LearnedSkillsReview.svelte";
import MemoryFigures from "./MemoryFigures.svelte";
import MemoryForgetDialog from "./MemoryForgetDialog.svelte";
import MemoryNoteDialog from "./MemoryNoteDialog.svelte";
import MemoryRecallCard, { type RecallProblem } from "./MemoryRecallCard.svelte";
import MemoryTable from "./MemoryTable.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

type MemoryDialog = { kind: "note" | "forget"; memory: Memory } | { kind: "skill"; skill: SkillOption };

let { daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const snapshot = daemonResource(() => health.readSnapshot(language), online);
const board = daemonResource(() => loadMemoryBoard(language), online);
const skills = daemonResource(() => loadSkills(language).then(readingOfListing), online);
const learn = daemonResource(() => readLearnSetting(language), online);
const write = new SettingsWrite(() => Promise.all([board.reload(), skills.reload(), learn.reload()]));
let dialog = $state<MemoryDialog | null>(null);
let dialogFailure = $state<Failure | null>(null);
let refusedSetting = $state<{ setting: RecallProblem; text: string } | null>(null);
let refusedSkill = $state<{ name: string; text: string } | null>(null);
let exported = $state<TextExport | null>(null);
const frozen = $derived(!daemonOnline || write.busy !== null);
const learned = $derived(skills.value === null ? null : learnedSkills(skills.value).length);
const awaiting = $derived(skills.value === null ? null : learnedSkillsAwaitingApproval(skills.value).length);
const recallFailure = $derived(board.value?.recall?.ok === false ? board.value.recall.failure : null);
const troubled = $derived(
  (snapshot.value === null ? [] : memoryBackends(snapshot.value))
    .map(({ name, state }) => ({ name, look: stateLook(state) }))
    .filter(({ look }) => look.tone === "warn" || look.tone === "err"),
);

function problemOf(setting: RecallProblem): string | undefined {
  if (refusedSetting?.setting === setting) {
    return refusedSetting.text;
  }
  return setting === "learn" && learn.failure !== null ? failureText(learn.failure, t) : undefined;
}

function refuse(setting: RecallProblem, text: string): false {
  refusedSetting = { setting, text };
  return false;
}

async function change(setting: RecallProblem, action: () => Promise<Failure | null>): Promise<boolean> {
  refusedSetting = null;
  const written = await write.run(setting, action);
  return written || (write.failure === null ? false : refuse(setting, failureText(write.failure, t)));
}

async function changeRecall(setting: RecallSetting, typed: string): Promise<boolean> {
  if (board.value?.recall == null) {
    return refuse(setting, t(`memory.recall.unwritable.${setting}`));
  }
  const count = parseTypedCount(typed);
  return count === null
    ? refuse(setting, t("memory.recall.invalid"))
    : change(setting, () => callFailure(setRecallCall(setting, count), language));
}

function decidesOn(loaded: MemoryBoard, verdict: SkillVerdict): boolean {
  return verdict === "approve" ? loaded.can.approvesSkills : loaded.can.refusesSkills;
}

async function decide(loaded: MemoryBoard, skill: SkillOption, verdict: SkillVerdict) {
  refusedSkill = null;
  if (!decidesOn(loaded, verdict)) {
    refusedSkill = { name: skill.name, text: t(`memory.skills.unwritable.${verdict}`) };
    return;
  }
  await write.run(skill.name, () => callFailure(skillVerdictCall(skill.name, verdict), language));
  if (write.failure !== null) {
    refusedSkill = { name: skill.name, text: failureText(write.failure, t) };
  }
}

function openDialog(next: MemoryDialog) {
  dialogFailure = null;
  dialog = next;
}

function closeDialog() {
  dialog = null;
}

async function settleInDialog(call: DaemonCall) {
  const settled = await write.run("memory", () => callFailure(call, language));
  dialogFailure = settled ? null : write.failure;
  if (settled) {
    closeDialog();
  }
}

function saveNote(note: MemoryNote) {
  void settleInDialog(recordMemoryCall(note));
}

async function exportList(loaded: MemoryBoard) {
  exported = null;
  exported = await exportText(
    t("memory.export.open"),
    datedFileName(t("memory.export.fileStem"), Date.now()),
    loaded.list.document,
  );
}
</script>

<SettingsPage title={t("memory.title")} description={t("memory.intro")} tight gapCss="var(--space-16)">
  {#snippet actions()}
    <Button variant="outline" size="sm" icon={Download} iconSize={13} disabled={board.value === null} onclick={() => { if (board.value !== null) { void exportList(board.value); } }}>{t("memory.export.open")}</Button>
  {/snippet}
  {#if exported?.kind === "failed"}
    <Notice lead={failureLead(exported.failure, t)} detail={failureDetail(exported.failure, t)} />
  {:else if exported?.kind === "written"}
    <Text as="p" size="sm" tone="mu" role="status" wrap="words">{t("memory.export.written", { path: exported.path })}</Text>
  {:else if exported?.kind === "demonstration"}
    <Text as="p" size="sm" tone="mu" role="status">{t("memory.export.demonstration")}</Text>
  {/if}
  {#if snapshot.value !== null && memoryBackends(snapshot.value).length === 0}
    <Notice lead={t("memory.none")} />
  {/if}
  {#each troubled as { name, look } (name)}
    <Notice lead={t("memory.backendTrouble", { name, state: t(look.key) })} />
  {/each}
  <DaemonSection resource={board} loadingKey="memory.loading" offlineKey="memory.offline" staleKey="memory.stale" lineSize="sm">
    {#snippet content(loaded)}
      <Stack gapCss="var(--space-22)">
        <Stack gapCss="var(--space-8)">
          <MemoryFigures list={loaded.list} {learned} {awaiting} />
          {#if loaded.list.recallsWarning !== ""}
            <Text as="p" size="sm" tone="warn" role="status" wrap="words">{loaded.list.recallsWarning}</Text>
          {/if}
        </Stack>
        <Stack gapCss="var(--space-12)">
          <SettingsSection title={t("memory.recall.title")}>
            {#if recallFailure !== null}
              <Notice lead={failureLead(recallFailure, t)} detail={failureDetail(recallFailure, t)} />
            {/if}
            <MemoryRecallCard
              recall={loaded.recall?.ok ? loaded.recall.value : null}
              learns={learn.value}
              {frozen}
              {problemOf}
              onrecall={changeRecall}
              onlearn={(enabled) => void change("learn", () => writeLearnSetting(enabled, language))}
            />
          </SettingsSection>
          <MemoryTable
            list={loaded.list}
            {daemonOnline}
            onopen={(memory) => openDialog({ kind: "note", memory })}
            onforget={(memory) => openDialog({ kind: "forget", memory })}
          />
          <DaemonSection resource={skills} lineSize="sm">
            {#snippet content(known)}
              <LearnedSkillsReview
                skills={learnedSkillsAwaitingApproval(known)}
                qualifiers={skillQualifiers(known)}
                {frozen}
                refused={refusedSkill}
                onread={(skill) => openDialog({ kind: "skill", skill })}
                onverdict={(skill, verdict) => void decide(loaded, skill, verdict)}
              />
            {/snippet}
          </DaemonSection>
        </Stack>
      </Stack>
    {/snippet}
  </DaemonSection>
</SettingsPage>

{#if dialog?.kind === "note"}
  {@const memory = dialog.memory}
  <MemoryNoteDialog
    {memory}
    readsText={board.value?.can.readsText === true}
    online={daemonOnline}
    {frozen}
    failure={dialogFailure}
    onsave={saveNote}
    onforget={() => openDialog({ kind: "forget", memory })}
    onclose={closeDialog}
  />
{:else if dialog?.kind === "forget"}
  {@const memory = dialog.memory}
  <MemoryForgetDialog title={memory.title} {frozen} failure={dialogFailure} onconfirm={() => void settleInDialog(forgetMemoryCall(memory.key))} onclose={closeDialog} />
{:else if dialog?.kind === "skill"}
  <LearnedSkillDialog skill={dialog.skill} readsSkills={board.value?.can.readsSkills === true} online={daemonOnline} onclose={closeDialog} />
{/if}
