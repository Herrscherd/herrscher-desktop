<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, Field, Notice, Segmented, Spacer, Stack, TextField } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { addRemoteServer, addStdioServer } from "../model/mcpActions";
import { SettingsWrite } from "../model/settingsWrite.svelte";

interface Props {
  online: boolean;
  reload: () => Promise<unknown>;
  onadded: (name: string) => void;
  onclose: () => void;
}

let { online, reload, onadded, onclose }: Props = $props();

const { language, t } = useLocale();
const write = new SettingsWrite(() => reload());
let kind = $state<"stdio" | "remote">("stdio");
let name = $state("");
let command = $state("");
let args = $state("");
let url = $state("");
const kinds = $derived([
  { value: "stdio" as const, label: t("mcp.add.stdio") },
  { value: "remote" as const, label: t("mcp.add.remote") },
]);
const filled = $derived(name.trim() !== "" && (kind === "stdio" ? command : url).trim() !== "");

async function submit() {
  const wanted = name.trim();
  const added = await write.run("add", () =>
    kind === "stdio"
      ? addStdioServer({ name: wanted, command: command.trim(), args }, language)
      : addRemoteServer({ name: wanted, url: url.trim() }, language),
  );
  if (added) {
    onadded(wanted);
  }
}
</script>

<Dialog compact title={t("mcp.dialog.add")} closeLabel={t("mcp.dialog.close")} {onclose}>
  <Field variant="form" term={t("mcp.add.kind")}>
    <Stack direction="row">
      <Segmented label={t("mcp.add.kind")} options={kinds} value={kind} onselect={(next) => { kind = next; }} />
    </Stack>
  </Field>
  <Field variant="form" term={t("mcp.add.name")}>
    <TextField label={t("mcp.add.name")} placeholder={t("mcp.add.namePlaceholder")} bind:value={name} focusOnMount />
  </Field>
  {#if kind === "stdio"}
    <Field variant="form" term={t("mcp.add.command")}>
      <TextField label={t("mcp.add.command")} placeholder={t("mcp.add.commandPlaceholder")} bind:value={command} />
    </Field>
    <Field variant="form" term={t("mcp.add.args")}>
      <TextField label={t("mcp.add.args")} placeholder={t("mcp.add.argsPlaceholder")} bind:value={args} />
    </Field>
  {:else}
    <Field variant="form" term={t("mcp.add.url")}>
      <TextField label={t("mcp.add.url")} placeholder={t("mcp.add.urlPlaceholder")} bind:value={url} />
    </Field>
  {/if}
  {#if write.failure !== null}
    <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
  {/if}
  {#snippet footer()}
    <Spacer />
    <Button variant="primary" size="sm" disabled={!online || write.busy !== null || !filled} onclick={() => void submit()}>{t("mcp.add.submit")}</Button>
  {/snippet}
</Dialog>
