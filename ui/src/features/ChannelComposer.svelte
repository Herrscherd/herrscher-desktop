<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Card, ChannelInput, Code, Stack, Text } from "../lib/ui";
import { Attachments } from "../model/attachments.svelte";
import { type Cast, recipientsOf } from "../model/channelFeed";
import { failureLead } from "../model/failure";
import { sendToAgent } from "../model/reviewActions";
import AttachedFiles from "./AttachedFiles.svelte";

interface Props {
  channel: string;
  cast: Cast;
  fallback: string;
  escalatesToPrincipal?: boolean;
  disabled: boolean;
}

let { channel, cast, fallback, escalatesToPrincipal = false, disabled }: Props = $props();

const { language, t } = useLocale();
const principalMention = $derived(`@${cast.vendor === "" ? cast.parent : cast.vendor}`);
const attachments = new Attachments();
let draft = $state("");
let busy = $state(false);
let refused = $state<{ name: string; failure: Failure } | null>(null);

async function send(text: string) {
  busy = true;
  refused = null;
  for (const name of recipientsOf(text, cast, fallback)) {
    const failure = await sendToAgent(name, text, language, attachments.files);
    if (failure !== null) {
      refused = { name, failure };
      break;
    }
  }
  if (refused === null) {
    draft = "";
    attachments.clear();
  }
  busy = false;
}
</script>

{#if refused !== null}
  <Card tone="err">
    <Text size="md" weight={500} tone="fg">{t("salon.sendFailed", { name: refused.name })}</Text>
    <Text size="md" tone="mu">{failureLead(refused.failure, t)}</Text>
  </Card>
{/if}
<Stack paddingCss="0 var(--space-14)"><AttachedFiles {attachments} disabled={busy} /></Stack>
<ChannelInput
  bind:value={draft}
  label={escalatesToPrincipal
    ? t("lineage.composerLabel", { name: fallback, mention: principalMention })
    : t("salon.composerLabel", { channel })}
  sendLabel={t("composer.send")}
  attachLabel={t("composer.attach")}
  onattach={() => attachments.choose()}
  {disabled}
  {busy}
  onsubmit={send}
>
  {#snippet hint()}
    {#if escalatesToPrincipal}
      {t("lineage.composerBefore", { name: fallback })} <Code>{principalMention}</Code> {t("lineage.composerAfter")}
    {:else}
      {t("salon.composerBefore", { channel })} <Code>@</Code> {t("salon.composerAfter")}
    {/if}
  {/snippet}
</ChannelInput>
