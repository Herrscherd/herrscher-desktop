<script lang="ts">
import { tick } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, useLayer } from "../lib/ui";

interface Props {
  action: string;
  label: string;
  confirm: string;
  disabled?: boolean;
  onconfirm: () => void;
}

let { action, label, confirm, disabled = false, onconfirm }: Props = $props();

const { t } = useLocale();
let armed = $state(false);
let trigger = $state<HTMLButtonElement>();
let confirming = $state<HTMLButtonElement>();

useLayer(() => armed, { dismiss: disarm, fallback: () => trigger ?? null });

async function arm() {
  armed = true;
  await tick();
  confirming?.focus();
}

function disarm(): boolean {
  armed = false;
  return true;
}

function accept() {
  armed = false;
  onconfirm();
}
</script>

{#if armed}
  <Button bind:element={confirming} variant="danger" size="sm" {disabled} label={`${confirm}, ${label}`} onclick={accept}>{confirm}</Button>
  <Button variant="ghost" size="sm" onclick={disarm}>{t("settings.confirm.cancel")}</Button>
{:else}
  <Button bind:element={trigger} variant="outline" size="sm" {disabled} {label} onclick={() => void arm()}>{action}</Button>
{/if}
