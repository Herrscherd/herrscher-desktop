<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Code, Dialog, Notice, Spacer, Stack, Switch, Text, TextField } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { type Notice as CommandNotice, noticeLook } from "../model/health";
import { isTrackedImportNotice } from "../model/mcp";
import { importServers } from "../model/mcpActions";
import type { DiscoveredFile } from "../model/mcpBoard";
import { SettingsWrite } from "../model/settingsWrite.svelte";

interface Props {
  files: readonly DiscoveredFile[];
  online: boolean;
  reload: () => Promise<unknown>;
  onimported: (from: string, count: number | null) => void;
  onclose: () => void;
}

let { files, online, reload, onimported, onclose }: Props = $props();

const { language, t } = useLocale();
const write = new SettingsWrite(() => reload());
let from = $state("");
let trusted = $state(false);
let notice = $state<CommandNotice | null>(null);
const frozen = $derived(!online || write.busy !== null);
const tracked = $derived(isTrackedImportNotice(notice) ? notice : null);

async function importFile(file: string, trust: boolean) {
  from = file;
  let count: number | null = null;
  const imported = await write.run("import", async () => {
    const outcome = await importServers(file, trust, language);
    notice = outcome.notice;
    count = outcome.count;
    return outcome.failure;
  });
  if (imported) {
    onimported(file, count);
  }
}
</script>

<Dialog compact title={t("mcp.import.title")} closeLabel={t("mcp.dialog.close")} {onclose}>
  <Stack direction="column" gap={3} paddingCss="var(--space-8) 0 var(--space-12)">
    {#each files as file (file.file)}
      <Stack direction="row" gap={3} align="center">
        <Stack direction="column" grow gapCss="var(--space-2)">
          <Text size="sm"><Code>{file.label}</Code></Text>
          <Text size="sm" tone="mu" wrap="anywhere">{joinedClauses(file.servers, t)}</Text>
        </Stack>
        <Button variant="outline" size="sm" label={t("mcp.import.found", { file: file.label })} disabled={frozen} onclick={() => void importFile(file.file, trusted)}>{t("mcp.import.submit")}</Button>
      </Stack>
    {/each}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="mu">{t("mcp.import.from")}</Text>
      <TextField label={t("mcp.import.from")} placeholder={t("mcp.import.fromPlaceholder")} bind:value={from} />
    </Stack>
    <Stack direction="row" gap={3} align="center">
      <Text size="sm" tone="mu" grow wrap="anywhere">{t("mcp.import.trust")}</Text>
      <Switch checked={trusted} label={t("mcp.import.trust")} disabled={frozen} onchange={(next) => { trusted = next; }} />
    </Stack>
    {#if tracked !== null}
      {@const look = noticeLook(tracked)}
      <Notice lead={t(look.key, look.params)} />
    {:else if write.failure !== null}
      <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
    {/if}
  </Stack>
  {#snippet footer()}
    <Spacer />
    {#if tracked !== null}
      <Button variant="outline" size="sm" disabled={frozen} onclick={() => void importFile(from.trim(), true)}>{t("mcp.import.trustConfirm")}</Button>
    {/if}
    <Button variant="primary" size="sm" disabled={frozen || from.trim() === ""} onclick={() => void importFile(from.trim(), trusted)}>{t("mcp.import.submit")}</Button>
  {/snippet}
</Dialog>
