<script lang="ts">
import { useLocale } from "../i18n/context";
import { TextField } from "../lib/ui";
import type { InstallableGateway } from "../model/gatewayBoard";
import { callOf, commandLine } from "../verbs/call";
import { pluginAdd } from "../verbs/catalog";
import ProviderCommandDialog from "./ProviderCommandDialog.svelte";

interface Props {
  gateway: InstallableGateway | null;
  onredetect: () => void;
  onclose: () => void;
}

let { gateway, onredetect, onclose }: Props = $props();

const { t } = useLocale();
let typed = $state("");
const module = $derived(gateway?.module ?? typed.trim());
const command = $derived(module === "" ? null : commandLine(callOf(pluginAdd, { module })));
</script>

<ProviderCommandDialog
  title={gateway === null ? t("gateways.add.title") : t("gateways.installNamed", { name: gateway.displayName })}
  description={t(gateway === null ? "gateways.add.description" : "gateways.install.description")}
  {command}
  {onredetect}
  {onclose}
>
  {#if gateway === null}
    <TextField bind:value={typed} label={t("providers.add.module")} placeholder={t("providers.add.module.placeholder")} />
  {/if}
</ProviderCommandDialog>
