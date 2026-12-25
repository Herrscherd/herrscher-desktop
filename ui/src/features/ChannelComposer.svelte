<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Card, ChannelInput, Code, Text } from "../lib/ui";
import { type Cast, recipientsOf } from "../model/channelFeed";
import { failureLead } from "../model/failure";
import { sendToAgent } from "../model/reviewActions";

interface Props {
  channel: string;
  cast: Cast;
  fallback: string;
  disabled: boolean;
}

let { channel, cast, fallback, disabled }: Props = $props();

const { language, t } = useLocale();
let draft = $state("");
let busy = $state(false);
let refused = $state<{ name: string; failure: Failure } | null>(null);

async function send(text: string) {
  busy = true;
  refused = null;
  for (const name of recipientsOf(text, cast, fallback)) {
    const failure = await sendToAgent(name, text, language);
    if (failure !== null) {
      refused = { name, failure };
      break;
    }
  }
  if (refused === null) {
    draft = "";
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
<ChannelInput
  bind:value={draft}
  label={t("salon.composerLabel", { channel })}
  sendLabel={t("composer.send")}
  {disabled}
  {busy}
  onsubmit={send}
>
  {#snippet hint()}{t("salon.composerBefore", { channel })} <Code>@</Code> {t("salon.composerAfter")}{/snippet}
</ChannelInput>
