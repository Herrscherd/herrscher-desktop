<script lang="ts">
import { useLocale } from "../i18n/context";
import { identityLabel } from "../model/health";
import type { ProviderCard } from "../model/providers";
import { commandLine, callOf } from "../verbs/call";
import { accountRemove } from "../verbs/catalog";
import AccountAddDialog from "./AccountAddDialog.svelte";
import ProviderAddDialog from "./ProviderAddDialog.svelte";
import ProviderCommandDialog from "./ProviderCommandDialog.svelte";
import ProviderKeyDialog from "./ProviderKeyDialog.svelte";
import type { ProviderDialogState } from "./providerDialog";

interface Props {
  dialog: ProviderDialogState;
  cards: readonly ProviderCard[];
  daemonOnline: boolean;
  onopen: (dialog: ProviderDialogState) => void;
  onredetect: () => void;
  onclose: () => void;
}

let { dialog, cards, daemonOnline, onopen, onredetect, onclose }: Props = $props();

const { t } = useLocale();
</script>

{#if dialog.kind === "add"}
  <ProviderAddDialog {cards} {onopen} {onredetect} {onclose} />
{:else if dialog.kind === "account"}
  <AccountAddDialog card={dialog.card} {onredetect} {onclose} />
{:else if dialog.kind === "remove"}
  <ProviderCommandDialog
    title={t("providers.account.remove.title", { account: dialog.account.name })}
    description={t("providers.account.remove.description")}
    command={commandLine(callOf(accountRemove, { operands: [dialog.card.name, dialog.account.name] }))}
    {onredetect}
    {onclose}
  />
{:else if dialog.setup.kind === "key"}
  <ProviderKeyDialog card={dialog.card} variable={dialog.setup.variable} {daemonOnline} {onclose} />
{:else}
  <ProviderCommandDialog
    title={t(dialog.setup.kind === "install" ? "providers.setup.install.title" : "providers.setup.login.title", { provider: identityLabel(dialog.card) })}
    description={t("providers.setup.description")}
    command={dialog.setup.command}
    {onredetect}
    {onclose}
  />
{/if}
