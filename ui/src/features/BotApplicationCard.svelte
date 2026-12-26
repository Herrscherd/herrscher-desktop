<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Dialog, IconButton, Kbd, KeyRound, Lock, RefreshCw, Stack, Text } from "../lib/ui";
import type { BotApplication } from "../model/agentBot";
import BotCard from "./BotCard.svelte";
import BotField from "./BotField.svelte";
import BotInvite from "./BotInvite.svelte";
import BotNote from "./BotNote.svelte";
import CommandCopy from "./CommandCopy.svelte";

interface Props {
  application: BotApplication;
  tokenCommand: string | null;
}

let { application, tokenCommand }: Props = $props();

const { t } = useLocale();
let problem = $state<string | null>(null);
let replacing = $state(false);
</script>

<BotCard title={t("agents.bots.application")} glyph={KeyRound}>
  {#snippet trail()}
    <BotInvite url={application.inviteUrl} label={t("agents.bots.invite")} onproblem={(message) => { problem = message; }} />
  {/snippet}
  <BotField first term={t("agents.bots.id")}>
    <Text mono size="sm" tone="mu" truncate>{application.id}</Text>
  </BotField>
  <BotField term={t("agents.bots.token")}>
    <Text mono size="sm" tone="mu" truncate>{application.token}</Text>
    {#if application.store !== ""}
      <Chip size="xs" icon={Lock} iconSize={10}>{application.store}</Chip>
    {/if}
    <Stack direction="row" justify="end" grow>
      <IconButton glyph={RefreshCw} glyphSize={13} size="sm" label={t("agents.bots.tokenReplace")} popup="dialog" onclick={() => { replacing = true; }} />
    </Stack>
  </BotField>
  {#if application.intents.length > 0}
    <BotField term={t("agents.bots.intents")}>
      <Stack direction="row" wrap align="center" gapCss="var(--space-6) var(--space-12)" paddingCss="var(--space-6) 0">
        {#each application.intents as intent, index (index)}
          <Chip size="xs" tone={intent.granted ? "ok" : "neutral"} title={t(intent.granted ? "agents.bots.intentGranted" : "agents.bots.intentMissing")}>{intent.name}</Chip>
        {/each}
      </Stack>
    </BotField>
  {/if}
  <BotNote message={problem} />
</BotCard>
{#if replacing}
  <Dialog compact title={t("agents.bots.tokenReplace")} closeLabel={t("agents.create.close")} onclose={() => { replacing = false; }}>
    {#snippet hints()}<Kbd>{t("keys.escape")}</Kbd>{/snippet}
    {#if tokenCommand === null}
      <Text as="p" size="sm" tone="mu">{t("agents.bots.tokenUnavailable")}</Text>
    {:else}
      <Text as="p" size="sm" tone="mu">{t("agents.bots.tokenHint")}</Text>
      <CommandCopy command={tokenCommand} />
    {/if}
  </Dialog>
{/if}
