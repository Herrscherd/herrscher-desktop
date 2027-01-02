<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, DashedNote, Stack } from "../lib/ui";
import { forgeChecks } from "../model/firstRun";
import type { HealthSnapshot } from "../model/health";
import HealthCheckList from "./HealthCheckList.svelte";

interface Props {
  snapshot: HealthSnapshot;
  onsettings: () => void;
}

let { snapshot, onsettings }: Props = $props();

const { t } = useLocale();
const checks = $derived(forgeChecks(snapshot));
</script>

{#if checks.length === 0}
  <DashedNote>{t("firstRun.none.forge")}</DashedNote>
{:else}
  <HealthCheckList {checks} />
{/if}
<Stack direction="row">
  <Button variant="outline" size="sm" onclick={onsettings}>{t("firstRun.forge.open")}</Button>
</Stack>
