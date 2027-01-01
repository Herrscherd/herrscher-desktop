<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, Field, Notice, Spacer, Stack, Text, TextField } from "../lib/ui";
import { failureDetail, failureLead, failureText } from "../model/failure";
import type { Reading } from "../model/listing";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { checkRepo, followRepo, unfollowRepo } from "../model/skillActions";
import type { SkillBoard } from "../model/skillBoard";
import { parseOwner } from "../model/skillLibrary";
import { carriesSecret, type SkillRepo, type SkillRepoReport, shownOrigin } from "../model/skillSources";
import SkillOwnerSelect from "./SkillOwnerSelect.svelte";
import SkillRepoReportView from "./SkillRepoReportView.svelte";

interface Props {
  board: SkillBoard;
  online: boolean;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { board, online, reload, onclose }: Props = $props();

const { language, t } = useLocale();
const write = new SettingsWrite(async () => {});
let origin = $state("");
let ref = $state("");
let path = $state("");
let owner = $state("me");
let shown = $state<{ subject: string; reports: SkillRepoReport[]; confirmed: boolean } | null>(null);
let leaving = $state<string | null>(null);
const target = $derived(parseOwner(owner));
const secret = $derived(carriesSecret(origin.trim()));
const draft = $derived([origin, ref, path, owner].join("\n"));
const previewed = $derived(shown !== null && shown.subject === draft && !shown.confirmed);
const frozen = $derived(!online || write.busy !== null);

async function ask(subject: string, confirmed: boolean, action: () => Promise<Reading<SkillRepoReport[]>>) {
  shown = null;
  await write.run(subject, async () => {
    const answer = await action();
    if (!answer.ok) {
      return answer.failure;
    }
    shown = { subject, reports: answer.value, confirmed };
    if (confirmed) {
      await reload();
    }
    return null;
  });
}

function submit() {
  const wanted = target;
  if (wanted !== null && !secret) {
    void ask(draft, previewed, () => followRepo({ origin, ref, path, owner: wanted }, previewed, language));
  }
}

function check(repo: SkillRepo, confirmed: boolean) {
  void ask(repo.id, confirmed, () => checkRepo(repo.id, confirmed, language));
}

async function leave(repo: SkillRepo) {
  const left = await write.run(repo.id, () => unfollowRepo(repo.id, language));
  leaving = null;
  if (left) {
    await reload();
  }
}
</script>

{#snippet reportOf(subject: string)}
  {#if shown !== null && shown.subject === subject}
    {#each shown.reports as report, index (index)}
      <SkillRepoReportView {report} confirmed={shown.confirmed} />
    {/each}
  {/if}
{/snippet}

<Dialog title={t("skills.open.repo")} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack gapCss="var(--space-12)">
    {#if !board.repos.ok}
      <Notice lead={t("skills.repo.failed", { reason: failureText(board.repos.failure, t) })} />
    {:else if board.repos.value.length > 0}
      <Stack direction="column">
        {#each board.repos.value as repo, index (repo.id || repo.origin)}
          <Stack direction="column" gap={2} paddingCss="var(--space-8) 0" divided={index > 0} fid="skill-repo-row">
            <Stack direction="row" gap={2} align="center" wrap>
              <Stack direction="column" grow basisCss="var(--size-200)">
                <Text size="md" tone="fg" truncate title={shownOrigin(repo.origin)}>{shownOrigin(repo.origin)}</Text>
                <Text size="caption" tone="di" mono truncate>{[repo.ref, repo.path].filter((part) => part !== "").join(" · ")}</Text>
              </Stack>
              {#if repo.id !== ""}
                <Button variant="outline" size="sm" disabled={frozen} onclick={() => check(repo, false)}>{t("skills.repo.check")}</Button>
                {#if leaving === repo.id}
                  <Button variant="danger" size="sm" disabled={frozen} onclick={() => void leave(repo)}>{t("skills.repo.unfollowConfirm")}</Button>
                {:else}
                  <Button variant="ghost" size="sm" disabled={frozen} onclick={() => { leaving = repo.id; }}>{t("skills.repo.unfollow")}</Button>
                {/if}
              {/if}
            </Stack>
            {#if leaving === repo.id}
              <Text size="sm" tone="mu" wrap="words">{t("skills.repo.unfollowWhy")}</Text>
            {/if}
            {#if repo.problem !== ""}
              <Notice lead={repo.problem} />
            {/if}
            {@render reportOf(repo.id)}
            {#if shown !== null && shown.subject === repo.id && !shown.confirmed}
              <Stack direction="row">
                <Button variant="primary" size="sm" disabled={frozen} onclick={() => check(repo, true)}>{t("skills.repo.apply")}</Button>
              </Stack>
            {/if}
          </Stack>
        {/each}
      </Stack>
    {/if}
    <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.repo.why")}</Text>
    <Field variant="form" term={t("skills.repo.origin")}>
      <TextField label={t("skills.repo.origin")} placeholder={t("skills.repo.originPlaceholder")} secret={secret} invalid={secret} bind:value={origin} focusOnMount />
    </Field>
    {#if secret}
      <Notice lead={t("skills.repo.secret")} />
    {/if}
    <Field variant="form" term={t("skills.repo.ref")}>
      <TextField label={t("skills.repo.ref")} placeholder={t("skills.repo.refPlaceholder")} bind:value={ref} />
    </Field>
    <Field variant="form" term={t("skills.repo.path")}>
      <TextField label={t("skills.repo.path")} placeholder={t("skills.form.optional")} bind:value={path} />
    </Field>
    <SkillOwnerSelect {board} choices={["me", "project", "org"]} bind:value={owner} />
    {@render reportOf(draft)}
    {#if write.failure !== null}
      <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
    {/if}
  </Stack>
  {#snippet footer()}
    <Button variant="ghost" size="sm" onclick={onclose}>{t("hosts.dialog.close")}</Button>
    <Spacer />
    <Button variant="primary" size="sm" disabled={frozen || secret || origin.trim() === "" || target === null} onclick={submit}>{t(previewed ? "skills.repo.follow" : "skills.repo.look")}</Button>
  {/snippet}
</Dialog>
