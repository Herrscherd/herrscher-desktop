<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Card, Chip, DashedNote, SettingRow } from "../lib/ui";
import { loadConnectorAccounts } from "../model/connectorAccounts";
import { daemonResource } from "../model/daemonResource.svelte";
import CommandRow from "./CommandRow.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  family: string;
  title: MessageKey;
  description: MessageKey;
  empty: MessageKey;
  unserved: MessageKey;
  daemonOnline: boolean;
}

let { family, title, description, empty, unserved, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const connector = daemonResource(() => loadConnectorAccounts(family, language), { online: () => daemonOnline });
const served = $derived(connector.value?.served !== false);
</script>

<ResourcePage title={t(title)} description={t(description)} resource={connector}>
  {#snippet content(read)}
    {#if !read.served}
      <DashedNote>{t(unserved)}</DashedNote>
    {:else if read.accounts.length === 0}
      <DashedNote>{t(empty)}</DashedNote>
    {:else}
      <Card bare>
        {#each read.accounts as account, index (account.name)}
          <SettingRow title={account.name} description={account.kind} divided={index > 0}>
            {#snippet control()}
              {#if account.isDefault}
                <Chip tone="neutral" outline>{t("connector.default")}</Chip>
              {/if}
              <Chip tone={account.needsReconnect ? "warn" : "ok"}>{t(account.needsReconnect ? "connector.reconnect" : "connector.connected")}</Chip>
            {/snippet}
          </SettingRow>
        {/each}
      </Card>
    {/if}
  {/snippet}
  {#snippet after()}
    {#if served}
      <Card bare>
        <CommandRow title={t("connector.add")} description={t("connector.add.description")} command={`herrscher ${family} add`} />
      </Card>
    {/if}
  {/snippet}
</ResourcePage>
