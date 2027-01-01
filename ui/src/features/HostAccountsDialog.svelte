<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, DashedNote, Dialog, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { loadHostAccounts } from "../model/hostAccounts";
import BrandMark from "./BrandMark.svelte";
import DaemonSection from "./DaemonSection.svelte";

interface Props {
  host: string;
  online: boolean;
  onclose: () => void;
}

let { host, online, onclose }: Props = $props();

const { language, t } = useLocale();
const accounts = daemonResource(() => loadHostAccounts(language, host), { online: () => online });
</script>

<Dialog compact title={t("hosts.accounts.title", { name: host })} closeLabel={t("hosts.dialog.close")} {onclose}>
  <DaemonSection resource={accounts} loadingKey="hosts.accounts.loading" offlineKey="hosts.offline" lineSize="sm">
    {#snippet content(listed)}
      {#if listed.length === 0}
        <DashedNote>{t("hosts.accounts.none")}</DashedNote>
      {/if}
      {#each listed as account (`${account.vendor} ${account.account}`)}
        <Stack direction="row" align="center" gapCss="var(--space-8)" minHeight="var(--space-24)">
          <BrandMark name={account.vendor} size="mark" />
          <Text size="sm" tone="fg" grow truncate>{account.account}</Text>
          <Chip tone={account.connection === "connected" ? "ok" : "neutral"}>{t(`hosts.accounts.${account.connection ?? "unknown"}`)}</Chip>
        </Stack>
      {/each}
    {/snippet}
  </DaemonSection>
</Dialog>
