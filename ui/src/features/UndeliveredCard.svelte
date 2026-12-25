<script lang="ts">
import type { Snippet } from "svelte";
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import { Card, Stack, Text } from "../lib/ui";
import type { Undelivered } from "../model/channelDraft.svelte";
import { type Cast, sessionVoice } from "../model/channelFeed";
import { failureLead } from "../model/failure";

interface Props {
  refusals: Undelivered;
  cast: Cast;
  actions?: Snippet;
}

let { refusals, cast, actions }: Props = $props();

const { language, t } = useLocale();
const name = $derived(joinedNames(refusals.map(({ message }) => sessionVoice(message.session, cast).name), language));
const leads = $derived([...new Set(refusals.map(({ failure }) => failureLead(failure, t)))]);
</script>

<Card tone="err">
  <Text size="md" weight={500} tone="fg">{t("salon.sendFailed", { name })}</Text>
  {#each leads as lead (lead)}
    <Text size="md" tone="mu">{lead}</Text>
  {/each}
  {#if actions}
    <Stack direction="row" wrap gap={2}>{@render actions()}</Stack>
  {/if}
</Card>
