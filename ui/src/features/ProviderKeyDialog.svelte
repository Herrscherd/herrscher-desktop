<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, Notice, Text, TextField } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { identityLabel } from "../model/health";
import type { ProviderCard } from "../model/providers";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { envSet } from "../verbs/catalog";
import RestartHint from "./RestartHint.svelte";

interface Props {
  card: ProviderCard;
  variable: string;
  daemonOnline: boolean;
  onclose: () => void;
}

let { card, variable, daemonOnline, onclose }: Props = $props();

const { language, t } = useLocale();
const write = new SettingsWrite(async () => undefined);
let secret = $state("");
let saved = $state(false);

async function save() {
  saved = await write.run("key", () => act(envSet, { key: variable, value: secret.trim() }, language));
  if (saved) {
    secret = "";
  }
}
</script>

<Dialog title={t("providers.setup.key.title", { provider: identityLabel(card) })} closeLabel={t("providers.dialog.close")} {onclose}>
  <Text as="p" size="md" tone="mu">{t("providers.setup.key.description", { variable })}</Text>
  {#if saved}
    <RestartHint {daemonOnline} />
  {:else}
    <TextField bind:value={secret} label={t("providers.setup.key.label")} placeholder={t("providers.setup.key.label")} secret focusOnMount />
  {/if}
  {#if write.failure !== null}
    <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
  {/if}
  {#snippet footer()}
    <Button variant="ghost" onclick={onclose}>{t("providers.dialog.close")}</Button>
    {#if !saved}
      <Button variant="primary" disabled={!daemonOnline || secret.trim() === "" || write.busy !== null} onclick={() => void save()}>{t("providers.setup.key.save")}</Button>
    {/if}
  {/snippet}
</Dialog>
