<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Chip, Select, SettingRow, Stack, Switch, TextField } from "../lib/ui";
import { loadWorktreeRules } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { DraftText } from "../model/draftText.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import {
  afterMergeRules,
  baseRules,
  type RuleName,
  type WorktreeRules,
  worktreeRulesCall,
} from "../model/worktreeRules";
import type { BranchList } from "../model/worktrees";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import WorktreeForbiddenPicker from "./WorktreeForbiddenPicker.svelte";

interface Props {
  project: string;
  branches: BranchList | null;
  daemonOnline: boolean;
}

let { project, branches, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const rules = daemonResource(() => loadWorktreeRules(language, project), {
  online: () => daemonOnline,
  key: () => project,
});
const writes: Record<RuleName, SettingsWrite> = {
  base: new SettingsWrite(() => rules.reload()),
  template: new SettingsWrite(() => rules.reload()),
  afterMerge: new SettingsWrite(() => rules.reload()),
  push: new SettingsWrite(() => rules.reload()),
  forbidden: new SettingsWrite(() => rules.reload()),
};
const template = new DraftText(
  () => rules.value?.template ?? "",
  (typed) => change("template", { template: typed }),
);

const baseLabels = $derived({
  origin: branches?.default || t("worktrees.rules.base.origin"),
  head: [t("worktrees.rules.base.head"), branches?.current ?? ""].filter((part) => part !== "").join(", "),
});
const defaultBranch = $derived((branches?.default ?? "").replace(/^origin\//, ""));
const pushDescription = $derived(
  defaultBranch === ""
    ? t("worktrees.rules.push.whatUnknown")
    : t("worktrees.rules.push.what", { branch: defaultBranch }),
);

function change(rule: RuleName, next: Partial<WorktreeRules>): Promise<boolean> {
  return writes[rule].run(rule, () => callFailure(worktreeRulesCall(project, next), language));
}

function problemOf(rule: RuleName): string | undefined {
  const { failure } = writes[rule];
  if (failure === null) {
    return undefined;
  }
  return [failureLead(failure, t), failureDetail(failure, t)].filter((part) => part !== undefined && part !== "").join(" ");
}

function problemId(rule: RuleName): string {
  return `worktree-rule-${rule}-problem`;
}
</script>

{#snippet content(current: WorktreeRules)}
  <Card bare clip fid="worktrees-rules">
    <SettingRow wrap title={t("worktrees.rules.base")} description={t("worktrees.rules.base.what")} problem={problemOf("base")} problemId={problemId("base")}>
      {#snippet control()}
        <Select
          framed
          mono
          width="180px"
          label={t("worktrees.rules.base")}
          groups={[{ label: null, options: baseRules.map((value) => ({ value, label: baseLabels[value] })) }]}
          bind:value={() => current.base, (base) => void change("base", { base })}
        />
      {/snippet}
    </SettingRow>
    <SettingRow wrap divided title={t("worktrees.rules.template")} description={t("worktrees.rules.template.what")} problem={problemOf("template")} problemId={problemId("template")}>
      {#snippet control()}
        <TextField
          airy
          mono="fine"
          width="240px"
          inset="var(--space-9)"
          label={t("worktrees.rules.template")}
          placeholder=""
          invalid={writes.template.failure !== null}
          describedby={writes.template.failure === null ? undefined : problemId("template")}
          bind:value={template.text}
          onblur={() => void template.commit()}
        />
      {/snippet}
    </SettingRow>
    <SettingRow wrap divided title={t("worktrees.rules.afterMerge")} description={t("worktrees.rules.afterMerge.what")} problem={problemOf("afterMerge")} problemId={problemId("afterMerge")}>
      {#snippet control()}
        <Select
          framed
          leading="body"
          width="200px"
          label={t("worktrees.rules.afterMerge")}
          groups={[{ label: null, options: afterMergeRules.map((value) => ({ value, label: t(`worktrees.rules.afterMerge.${value}`) })) }]}
          bind:value={() => current.afterMerge, (afterMerge) => void change("afterMerge", { afterMerge })}
        />
      {/snippet}
    </SettingRow>
    <SettingRow divided title={t("worktrees.rules.push")} description={pushDescription} problem={problemOf("push")} problemId={problemId("push")}>
      {#snippet control()}
        <Switch
          label={t("worktrees.rules.push")}
          bind:checked={() => current.push === "turn-end", (on) => void change("push", { push: on ? "turn-end" : "manual" })}
        />
      {/snippet}
    </SettingRow>
    <SettingRow wrap divided title={t("worktrees.rules.forbidden")} description={t("worktrees.rules.forbidden.what")} problem={problemOf("forbidden")} problemId={problemId("forbidden")}>
      {#snippet control()}
        <Stack direction="row" gap={2} align="center" wrap>
          {#each current.forbidden as pattern (pattern)}
            <Chip mono>{pattern}</Chip>
          {/each}
          <WorktreeForbiddenPicker
            patterns={current.forbidden}
            busy={writes.forbidden.busy !== null}
            onchange={(forbidden) => change("forbidden", { forbidden })}
          />
        </Stack>
      {/snippet}
    </SettingRow>
  </Card>
{/snippet}

<DaemonSection resource={rules} loadingKey="worktrees.rules.loading" offlineKey="worktrees.rules.offline" {content} />
