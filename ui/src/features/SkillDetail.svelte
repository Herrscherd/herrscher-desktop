<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { BookOpen, Button, Card, Check, Download, FileText, FolderGit2, type MenuAction, Notice, Pencil, Stack, Text, X } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { acceptProposal, changeUse, judgeLearned } from "../model/skillActions";
import { loadSkillRecord, type SkillBoard } from "../model/skillBoard";
import { isInLibrary, isReadOnly, type LibrarySkill } from "../model/skillLibrary";
import { proposedVersion } from "../model/skillProposals";
import { hasFacts, isLearned, type OwnerChoice, proposalFor, valueOr, versionText } from "../model/skillView";
import LearnedSkillDialog from "./LearnedSkillDialog.svelte";
import SettingsRefusal from "./SettingsRefusal.svelte";
import SkillConditionDialog from "./SkillConditionDialog.svelte";
import SkillDiffDialog from "./SkillDiffDialog.svelte";
import SkillDropDialog from "./SkillDropDialog.svelte";
import SkillEditDialog from "./SkillEditDialog.svelte";
import SkillFactsCard from "./SkillFactsCard.svelte";
import SkillHead from "./SkillHead.svelte";
import SkillOwnerDialog from "./SkillOwnerDialog.svelte";
import SkillProposalCard from "./SkillProposalCard.svelte";
import SkillReadDialog from "./SkillReadDialog.svelte";
import SkillRefuseDialog from "./SkillRefuseDialog.svelte";
import SkillRevertDialog from "./SkillRevertDialog.svelte";
import SkillUseCard from "./SkillUseCard.svelte";
import SkillWeightCard from "./SkillWeightCard.svelte";

interface Props {
  skill: LibrarySkill;
  board: SkillBoard;
  qualifier: string;
  online: boolean;
  reload: () => Promise<unknown>;
  onimport: () => void;
}

type OpenDialog = "read" | "edit" | "condition" | "revert" | "refuse" | "diff" | "drop";
type RefusedCard = "proposal" | "uses" | "learned";

let { skill, board, qualifier, online, reload, onimport }: Props = $props();

const { language, t } = useLocale();
const learned = $derived(isLearned(skill));
const owned = $derived(isInLibrary(skill));
const proposal = $derived(proposalFor(board, skill.name));
const record = daemonResource(() => loadSkillRecord(skill, proposal?.id ?? null, language), {
  online: () => online,
  key: () => [skill.name, skill.version, proposal?.id].join("\n"),
});
const reloadAll = () => Promise.all([reload(), record.reload()]);
const write = new SettingsWrite(reloadAll);
let dialog = $state<OpenDialog | null>(null);
let sharing = $state<OwnerChoice | null>(null);
let refused = $state<{ card: RefusedCard; text: string } | null>(null);
let endedInheritance = $state(false);

const sheet = $derived(record.value?.sheet ?? null);
const versions = $derived(record.value?.versions ?? []);
const change = $derived(record.value?.change?.proposal.id === proposal?.id ? (record.value?.change ?? null) : null);
const version = $derived(sheet?.version ?? skill.version);
const earlier = $derived(versions.filter((each) => version !== null && each.number < version));
const openings = $derived(valueOr(board.usage, null)?.skills.find((each) => each.name === skill.name) ?? null);
const frozen = $derived(!online || write.busy !== null);
const writable = $derived(owned && !isReadOnly(skill));

const actions = $derived.by((): MenuAction[] => {
  const offered: MenuAction[] = [];
  if (learned || owned) {
    offered.push({ label: t("skills.read.open"), glyph: BookOpen, disabled: owned && sheet === null, onselect: () => { dialog = "read"; } });
  }
  if (writable) {
    offered.push({ label: t("skills.edit.open"), glyph: Pencil, disabled: frozen || sheet === null, onselect: () => { dialog = "edit"; } });
  }
  if (owned) {
    offered.push({ label: t("skills.condition.open"), glyph: FolderGit2, disabled: frozen, onselect: () => { dialog = "condition"; } });
  }
  if (!(owned || learned)) {
    offered.push({ label: t("skills.import.title"), glyph: Download, disabled: frozen, onselect: onimport });
  }
  if (proposal !== null) {
    offered.push({ label: t("skills.diff.open"), glyph: FileText, disabled: change === null, onselect: () => { dialog = "diff"; } });
  }
  return offered;
});

async function run(card: RefusedCard, action: () => Promise<Failure | null>) {
  refused = null;
  await write.run(card, action);
  if (write.failure !== null) {
    refused = { card, text: failureText(write.failure, t) };
  }
}

function refusalOf(card: RefusedCard): string | null {
  return refused?.card === card ? refused.text : null;
}

async function saveUse(agent: string | null, active: boolean, condition: string): Promise<Failure | null> {
  const answer = await changeUse(skill.name, { agent, active, condition }, language);
  if (!answer.ok) {
    return answer.failure;
  }
  endedInheritance = answer.value;
  return null;
}

function toggleUse(agent: string | null, active: boolean) {
  void run("uses", () => saveUse(agent, active, ""));
}

function chooseOwner(choice: OwnerChoice) {
  if (owned || learned) {
    sharing = choice;
  } else {
    onimport();
  }
}

function approve() {
  if (board.learned.approves) {
    void run("learned", () => judgeLearned(skill.name, "approve", language));
  } else {
    refused = { card: "learned", text: t("memory.skills.unwritable.approve") };
  }
}

function drop() {
  if (board.learned.refuses) {
    dialog = "drop";
  } else {
    refused = { card: "learned", text: t("memory.skills.unwritable.refuse") };
  }
}

function close() {
  dialog = null;
}
</script>

<SkillHead {skill} {version} {qualifier} {actions} {frozen} onowner={chooseOwner} />
{#if isReadOnly(skill)}
  <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.plugin.why")}</Text>
{/if}
{#if skill.unreadable}
  <Notice lead={t("skills.unreadable")} />
{/if}
{#if record.failure !== null}
  <Notice lead={t("skills.record.failed", { reason: failureText(record.failure, t) })} />
{/if}
{#if proposal !== null}
  <SkillProposalCard
    {proposal}
    {change}
    current={version}
    {frozen}
    refusal={refusalOf("proposal")}
    onrefuse={() => { dialog = "refuse"; }}
    onaccept={(shown) => void run("proposal", () => acceptProposal(skill.name, proposal.id, shown, language))}
    ondiff={() => { dialog = "diff"; }}
  />
{/if}
{#if learned && skill.approved === false}
  <Card bare clip fid="skill-learned">
    <Stack direction="row" gap={3} align="center" paddingCss="var(--space-12) var(--space-14)" wrap>
      <Stack direction="column" grow basisCss="var(--size-200)">
        <Text size="sm" tone="mu" wrap="words">{t("skills.learned.why")}</Text>
      </Stack>
      <Button variant="outline" size="sm" icon={X} iconSize={13} disabled={frozen} onclick={drop}>{t("memory.skills.refuse")}</Button>
      <Button variant="primary" size="sm" icon={Check} iconSize={13} disabled={frozen} onclick={approve}>{t("memory.skills.approve")}</Button>
    </Stack>
    <SettingsRefusal refusal={refusalOf("learned")} />
  </Card>
{/if}
{#if owned}
  <SkillUseCard
    {skill}
    agents={board.agents}
    {openings}
    usageKnown={board.usage.ok}
    proposed={change === null || proposedVersion(change) === null ? null : { author: change.proposal.author, version: versionText(proposedVersion(change) ?? 0, t) }}
    {frozen}
    refusal={refusalOf("uses")}
    note={endedInheritance ? t("skills.use.ended") : null}
    onchange={toggleUse}
  />
{/if}
<SkillWeightCard
  menuTokens={skill.menuTokens}
  openTokens={sheet?.openTokens ?? openings?.openTokens ?? null}
  {versions}
  {owned}
  {frozen}
  onrevert={writable && earlier.length > 0 ? () => { dialog = "revert"; } : null}
/>
{#if hasFacts(skill)}
  <SkillFactsCard {skill} />
{/if}

{#if sharing !== null}
  <SkillOwnerDialog {skill} {board} choice={sharing} {online} reload={reloadAll} onclose={() => { sharing = null; }} />
{/if}
{#if dialog === "read" && learned}
  <LearnedSkillDialog {skill} readsSkills={board.learned.reads} {online} onclose={close} />
{:else if dialog === "read" && sheet !== null}
  <SkillReadDialog title={skill.label} {sheet} onclose={close} />
{:else if dialog === "edit" && sheet !== null}
  <SkillEditDialog {skill} {sheet} {online} reload={reloadAll} onclose={close} />
{:else if dialog === "condition"}
  <SkillConditionDialog {skill} agents={board.agents} {online} action={(agent, condition) => saveUse(agent, true, condition)} reload={reloadAll} onclose={close} />
{:else if dialog === "revert"}
  <SkillRevertDialog {skill} {earlier} {online} reload={reloadAll} onclose={close} />
{:else if dialog === "refuse" && proposal !== null}
  <SkillRefuseDialog {proposal} label={skill.label} {online} reload={reloadAll} onclose={close} />
{:else if dialog === "diff" && change !== null}
  <SkillDiffDialog title={t("skills.diff.title", { name: skill.label })} {change} onclose={close} />
{:else if dialog === "drop"}
  <SkillDropDialog {skill} {online} reload={reloadAll} onclose={close} />
{/if}
