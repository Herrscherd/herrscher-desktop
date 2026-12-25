<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Preformatted, SettingRow, TextField } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { vaultListVerb } from "../model/vault";
import { act, callOf, displayLine, read } from "../verbs/call";
import { vaultRemove, vaultRotate, vaultSet } from "../verbs/catalog";
import CommandRow from "./CommandRow.svelte";
import ConfirmButton from "./ConfirmButton.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const secrets = daemonResource(() => read(vaultListVerb, {}, language), { online: () => daemonOnline });
const write = new SettingsWrite(() => secrets.reload());
let name = $state("");
const frozen = $derived(!daemonOnline || write.busy !== null);
const setCommand = $derived(displayLine(callOf(vaultSet, { name: t("command.token.name") })));

async function remove() {
  const removed = name.trim();
  if (await write.run("remove", () => act(vaultRemove, { name: removed }, language))) {
    name = "";
  }
}
</script>

<ResourcePage title={t("settings.nav.secrets")} description={t("secrets.description")} resource={secrets} {write}>
  {#snippet content(listed)}
    <Preformatted text={listed} />
  {/snippet}
  {#snippet after()}
    <Card bare>
      <CommandRow title={t("secrets.set")} description={t("secrets.set.description")} command={setCommand} />
      <SettingRow title={t("secrets.remove")} description={t("secrets.remove.description")} divided wrap>
        {#snippet control()}
          <TextField bind:value={name} label={t("secrets.name")} placeholder={t("secrets.name")} compact />
          <ConfirmButton
            action={t("secrets.remove.action")}
            confirm={t("secrets.remove.confirm")}
            label={name.trim() === "" ? t("secrets.remove") : name.trim()}
            disabled={frozen || name.trim() === ""}
            onconfirm={() => void remove()}
          />
        {/snippet}
      </SettingRow>
      <SettingRow title={t("secrets.rotate")} description={t("secrets.rotate.description")} divided wrap>
        {#snippet control()}
          <ConfirmButton
            action={t("secrets.rotate.action")}
            confirm={t("secrets.rotate.confirm")}
            label={t("secrets.rotate")}
            disabled={frozen}
            onconfirm={() => void write.run("rotate", () => act(vaultRotate, {}, language))}
          />
        {/snippet}
      </SettingRow>
    </Card>
  {/snippet}
</ResourcePage>
