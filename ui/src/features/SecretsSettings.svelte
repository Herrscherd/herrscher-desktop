<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, DashedNote, SettingRow, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { capitalized, formatDateTime } from "../model/format";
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
const frozen = $derived(!daemonOnline || write.busy !== null);
const setCommand = $derived(displayLine(callOf(vaultSet, { name: t("command.token.name") })));
</script>

<ResourcePage title={t("settings.nav.secrets")} description={t("secrets.description")} resource={secrets} {write}>
  {#snippet content(listed)}
    {#if listed.secrets.length === 0}
      <DashedNote>{t("secrets.none")}</DashedNote>
    {:else}
      <Card bare>
        {#each listed.secrets as secret, index (secret.name)}
          <SettingRow
            title={secret.name}
            description={t("secrets.stored", { kind: secret.kind, date: formatDateTime(language, secret.updatedAt) })}
            divided={index > 0}
          >
            {#snippet control()}
              <ConfirmButton
                action={t("secrets.remove.action")}
                confirm={t("secrets.remove.confirm")}
                label={t("secrets.remove.named", { name: secret.name })}
                disabled={frozen}
                onconfirm={() => void write.run(secret.name, () => act(vaultRemove, { name: secret.name }, language))}
              />
            {/snippet}
          </SettingRow>
        {/each}
      </Card>
    {/if}
    {#each listed.notes as note (note)}
      <Text size="sm" tone="di">{capitalized(note)}</Text>
    {/each}
  {/snippet}
  {#snippet after()}
    <Card bare>
      <CommandRow title={t("secrets.set")} description={t("secrets.set.description")} command={setCommand} />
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
