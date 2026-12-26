<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import type { HealthSource } from "../model/health.svelte";
import CommandRow from "./CommandRow.svelte";
import HealthCheckList from "./HealthCheckList.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { health, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const snapshot = daemonResource(() => health.readSnapshot(language), { online: () => daemonOnline });
const forgeChecks = $derived((snapshot.value?.checks ?? []).filter((check) => check.group === "forge"));
</script>

<ResourcePage
  title={t("settings.nav.forges")}
  description={t("forges.description")}
  resource={snapshot}
  emptyKey="forges.none"
  isEmpty={() => forgeChecks.length === 0}
>
  {#snippet content()}
    <HealthCheckList checks={forgeChecks} />
  {/snippet}
  {#snippet after()}
    <Card bare>
      <CommandRow title={t("forges.connect")} description={t("forges.connect.description")} command="herrscher connect login" />
      <CommandRow title={t("forges.status")} description={t("forges.status.description")} command="herrscher connect status" divided />
    </Card>
  {/snippet}
</ResourcePage>
