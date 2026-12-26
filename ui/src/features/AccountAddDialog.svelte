<script lang="ts">
import { useLocale } from "../i18n/context";
import { TextField } from "../lib/ui";
import { identityLabel } from "../model/health";
import type { ProviderCard } from "../model/providers";
import { callOf, commandLine } from "../verbs/call";
import { accountAdd } from "../verbs/catalog";
import ProviderCommandDialog from "./ProviderCommandDialog.svelte";

interface Props {
  card: ProviderCard;
  onredetect: () => void;
  onclose: () => void;
}

let { card, onredetect, onclose }: Props = $props();

const { t } = useLocale();
let name = $state("");
const command = $derived(name.trim() === "" ? null : commandLine(callOf(accountAdd, { operands: [card.name, name.trim()] })));
</script>

<ProviderCommandDialog
  title={t("providers.account.add.title", { provider: identityLabel(card) })}
  description={t("providers.account.add.description")}
  {command}
  {onredetect}
  {onclose}
>
  <TextField bind:value={name} label={t("providers.account.name")} placeholder={t("providers.account.name.placeholder")} focusOnMount />
</ProviderCommandDialog>
