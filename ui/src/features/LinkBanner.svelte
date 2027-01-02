<script lang="ts">
import { useLocale } from "../i18n/context";
import { Activity, Banner, Button, Card, Column, Preformatted, RefreshCw, Text, Unplug } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { formatSeconds } from "../model/format";
import { retriesAutomatically } from "../model/reconnect";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
}

let { workspace }: Props = $props();

const { language, t } = useLocale();
let diagnosing = $state(false);
const connection = $derived(workspace.connection);
</script>

{#if connection.state === "starting"}
  <Banner announcement={t("daemon.starting")} lead={t("daemon.starting")} />
{:else if connection.state === "offline"}
  <Banner
    wrap
    icon={Unplug}
    fid="daemon-lost"
    announcement={failureLead(connection.failure, t)}
    lead={t("daemon.lostFor", { elapsed: formatSeconds(language, workspace.now - connection.since) })}
    detail={retriesAutomatically(connection.failure.code)
      ? `${t("daemon.lostHint")} ${
          connection.retrying
            ? t("daemon.retrying")
            : t("daemon.retryIn", { delay: formatSeconds(language, connection.retryAt - workspace.now) })
        }`
      : t("daemon.lostHint")}
  >
    {#snippet actions()}
      <Button
        variant="ghost"
        size="sm"
        icon={Activity}
        iconSize={12}
        expanded={diagnosing}
        onclick={() => {
          diagnosing = !diagnosing;
        }}>{t("daemon.diagnostic")}</Button
      >
      <Button variant="strong" size="sm" icon={RefreshCw} iconSize={12} disabled={connection.retrying} onclick={() => workspace.reconnect()}
        >{t("daemon.retry")}</Button
      >
    {/snippet}
  </Banner>
  {#if diagnosing}
    <Column>
      <Card tone="warn">
        <Text size="md" weight={500} tone="fg">{failureLead(connection.failure, t)}</Text>
        <Preformatted text={failureDetail(connection.failure, t)} />
      </Card>
    </Column>
  {/if}
{/if}
