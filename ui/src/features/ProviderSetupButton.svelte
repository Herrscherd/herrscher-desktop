<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Download, KeyRound } from "../lib/ui";
import { identityLabel } from "../model/health";
import type { ProviderCard } from "../model/providers";
import { providerSetup, setupLabel } from "../model/providerView";
import type { ProviderDialogState } from "./providerDialog";

interface Props {
  card: ProviderCard;
  urgent?: boolean;
  disabled?: boolean;
  onopen: (dialog: ProviderDialogState) => void;
}

let { card, urgent = false, disabled = false, onopen }: Props = $props();

const { t } = useLocale();
const setup = $derived(providerSetup(card));
const icons = { install: Download, key: KeyRound, login: undefined } as const;
</script>

{#if setup !== null}
  {@const label = setupLabel(card, setup, t)}
  <Button
    variant={urgent ? "primary" : "outline"}
    size="sm"
    icon={icons[setup.kind]}
    iconSize={13}
    {disabled}
    label={`${label}, ${identityLabel(card)}`}
    onclick={() => onopen({ kind: "setup", card, setup })}
  >{label}</Button>
{/if}
