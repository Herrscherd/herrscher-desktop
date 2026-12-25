<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, ChannelInput, Code, Stack } from "../lib/ui";
import type { ChannelDraft, Undelivered } from "../model/channelDraft.svelte";
import { type Cast, recipientsOf } from "../model/channelFeed";
import AttachedFiles from "./AttachedFiles.svelte";
import UndeliveredCard from "./UndeliveredCard.svelte";

interface Props {
  draft: ChannelDraft;
  channel: string;
  cast: Cast;
  fallback: string;
  escalatesToPrincipal?: boolean;
  disabled: boolean;
  ondeliver: (text: string, recipients: readonly string[]) => Promise<Undelivered>;
  onresend: (undelivered: Undelivered) => void;
  ongiveup: (undelivered: Undelivered) => void;
}

let { draft, channel, cast, fallback, escalatesToPrincipal = false, disabled, ondeliver, onresend, ongiveup }: Props = $props();

const { t } = useLocale();
const principalMention = $derived(`@${cast.vendor === "" ? cast.parent : cast.vendor}`);
const attachments = $derived(draft.attachments);
let refusals = $state.raw<Undelivered>([]);

async function send(text: string) {
  refusals = [];
  refusals = await ondeliver(text, recipientsOf(text, cast, fallback));
}
</script>

{#if refusals.length > 0 || draft.undelivered.length > 0}
  <Stack gap={2} paddingCss="0 var(--space-14) var(--space-8)">
    {#if refusals.length > 0}
      <UndeliveredCard {refusals} {cast} />
    {/if}
    {#each draft.undelivered as undelivered (undelivered)}
      <UndeliveredCard refusals={undelivered} {cast}>
        {#snippet actions()}
          <Button variant="secondary" size="sm" disabled={disabled || draft.sending} onclick={() => onresend(undelivered)}>{t("salon.resend")}</Button>
          <Button variant="ghost" size="sm" disabled={draft.sending} onclick={() => ongiveup(undelivered)}>{t("salon.giveUp")}</Button>
        {/snippet}
      </UndeliveredCard>
    {/each}
  </Stack>
{/if}
<Stack paddingCss="0 var(--space-14)"><AttachedFiles {attachments} disabled={draft.sending} /></Stack>
<ChannelInput
  bind:value={draft.text}
  label={escalatesToPrincipal
    ? t("lineage.composerLabel", { name: fallback, mention: principalMention })
    : t("salon.composerLabel", { channel })}
  sendLabel={t("composer.send")}
  attachLabel={t("composer.attach")}
  onattach={() => attachments.choose()}
  {disabled}
  busy={draft.sending}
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
