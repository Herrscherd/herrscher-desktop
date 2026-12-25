<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, ChannelInput, Code, Stack, Text } from "../lib/ui";
import { type Cast, recipientsOf } from "../model/channelFeed";
import type { Draft } from "../model/draft.svelte";
import { failureLead } from "../model/failure";
import type { ChannelRefusal } from "../model/workspace.svelte";
import AttachedFiles from "./AttachedFiles.svelte";

interface Props {
  draft: Draft;
  channel: string;
  cast: Cast;
  fallback: string;
  escalatesToPrincipal?: boolean;
  disabled: boolean;
  ondeliver: (text: string, recipients: readonly string[]) => Promise<ChannelRefusal | null>;
}

let { draft, channel, cast, fallback, escalatesToPrincipal = false, disabled, ondeliver }: Props = $props();

const { t } = useLocale();
const principalMention = $derived(`@${cast.vendor === "" ? cast.parent : cast.vendor}`);
const attachments = $derived(draft.attachments);
let busy = $state(false);
let refused = $state<ChannelRefusal | null>(null);

async function send(text: string) {
  busy = true;
  refused = null;
  refused = await ondeliver(text, recipientsOf(text, cast, fallback));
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
  bind:value={draft.text}
  label={escalatesToPrincipal
    ? t("lineage.composerLabel", { name: fallback, mention: principalMention })
    : t("salon.composerLabel", { channel })}
  sendLabel={t("composer.send")}
  attachLabel={t("composer.attach")}
  onattach={() => attachments.choose()}
  {disabled}
  {busy}
  onsubmit={send}
  onempty={() => attachments.needText()}
>
  {#snippet hint()}
    {#if escalatesToPrincipal}
      {t("lineage.composerBefore", { name: fallback })} <Code>{principalMention}</Code> {t("lineage.composerAfter")}
    {:else}
      {t("salon.composerBefore", { channel })} <Code>@</Code> {t("salon.composerAfter")}
    {/if}
  {/snippet}
</ChannelInput>
