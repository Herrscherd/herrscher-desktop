<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, Dialog, Notice, Spacer, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead, failureText } from "../model/failure";
import { homePath } from "../model/format";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { importSkill } from "../model/skillActions";
import type { SkillBoard } from "../model/skillBoard";
import { parseOwner } from "../model/skillLibrary";
import { type FoundSkill, foundStateKey, isMissingFromLibrary } from "../model/skillSources";
import SkillOwnerSelect from "./SkillOwnerSelect.svelte";

interface Props {
  board: SkillBoard;
  online: boolean;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { board, online, reload, onclose }: Props = $props();

const { language, t } = useLocale();
const write = new SettingsWrite(() => reload());
let owner = $state("me");
const target = $derived(parseOwner(owner));

function importOne(found: FoundSkill) {
  if (target !== null) {
    void write.run(`${found.root}/${found.name}`, () => importSkill(found, target, language));
  }
}
</script>

<Dialog title={t("skills.import.title")} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack gapCss="var(--space-12)">
    {#if !board.found.ok}
      <Notice lead={t("skills.found.failed", { reason: failureText(board.found.failure, t) })} />
    {:else if board.found.value.length === 0}
      <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.import.none")}</Text>
    {:else}
      <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.import.why")}</Text>
      <SkillOwnerSelect {board} choices={["me", "project", "org"]} bind:value={owner} />
      <Stack direction="column">
        {#each board.found.value as found (`${found.root}/${found.name}`)}
          <Stack direction="row" gap={3} align="center" minHeight="var(--size-46)" paddingCss="var(--space-6) 0" divided fid="skill-import-row">
            <Stack direction="column" grow>
              <Text size="md" tone="fg" truncate>{found.name}</Text>
              <Text size="caption" tone="di" mono truncate title={found.root}>{homePath(found.root)}</Text>
              {#if found.reason !== ""}
                <Text size="caption" tone="mu" wrap="words">{found.reason}</Text>
              {/if}
            </Stack>
            {#if isMissingFromLibrary(found)}
              <Button variant="outline" size="sm" label={t("skills.import.one", { name: found.name })} disabled={!online || write.busy !== null || target === null} onclick={() => importOne(found)}>{t("skills.open.import")}</Button>
            {:else}
              <Chip size="xs" tone="neutral">{t(foundStateKey(found.state))}</Chip>
            {/if}
          </Stack>
        {/each}
      </Stack>
    {/if}
    {#if write.failure !== null}
      <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
    {/if}
  </Stack>
  {#snippet footer()}
    <Spacer />
    <Button variant="outline" size="sm" onclick={onclose}>{t("hosts.dialog.close")}</Button>
  {/snippet}
</Dialog>
