<script lang="ts">
import { useLocale } from "../i18n/context";
import { Banner, Button, Card, Column, Preformatted, Text } from "../lib/ui";
import { formatSeconds } from "../model/format";
import type { Workspace } from "../model/workspace.svelte";
import { canStartDaemon } from "./startable";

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
    announcement={t(`failure.${connection.failure.code}`)}
    lead={t("daemon.lostFor", { elapsed: formatSeconds(language, workspace.now - connection.since) })}
    detail={`${t("daemon.lostHint")} ${
      connection.retrying
        ? t("daemon.retrying")
        : t("daemon.retryIn", { delay: formatSeconds(language, connection.retryAt - workspace.now) })
    }`}
  >
    {#snippet actions()}
      <Button
        variant="ghost"
        size="sm"
        onclick={() => {
          diagnosing = !diagnosing;
        }}>{t("daemon.diagnostic")}</Button
      >
      {#if canStartDaemon(connection.failure.code)}
        <Button variant="outline" size="sm" onclick={() => workspace.start()}>{t("daemon.start")}</Button>
      {/if}
      <Button variant="outline" size="sm" disabled={connection.retrying} onclick={() => workspace.reconnect()}
        >{t("daemon.retry")}</Button
      >
    {/snippet}
  </Banner>
  {#if diagnosing}
    <Column>
      <Card tone="warn">
        <Text size="md" weight={500} tone="fg">{t(`failure.${connection.failure.code}`)}</Text>
        <Preformatted text={connection.failure.detail === "" ? t("daemon.noDetail") : connection.failure.detail} />
      </Card>
    </Column>
  {/if}
{/if}
