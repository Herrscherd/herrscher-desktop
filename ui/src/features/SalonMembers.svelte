<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, ChannelSide, Code, Eye, Icon, LabelGroup, RosterRow, Separator, Stack, Text, UsersGlyph } from "../lib/ui";
import { gatewayLabel } from "../model/agentProfile";
import { humanPaint, principalPaint } from "../model/channel";
import type { HumanPresence } from "../model/channelFeed";
import { titleParts } from "../model/follow";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { isLive, type ThreadRow, type ThreadState } from "../model/threads";
import { voiceLabel, voiceLetter } from "./channelVoice";
import { threadWords } from "./status";

interface Props {
  principal: string;
  principalModel: string;
  principalState: ThreadState;
  brand: string | null;
  rows: ThreadRow[];
  models: ReadonlyMap<string, string>;
  contextPercent: (name: string) => number | null;
  humans: HumanPresence[];
  gateways: readonly string[];
  gatewayChecks: GatewayCheck[];
}

let {
  principal,
  principalModel,
  principalState,
  brand,
  rows,
  models,
  contextPercent,
  humans,
  gateways,
  gatewayChecks,
}: Props = $props();

const dotTones: Record<ThreadState, "info" | "warn" | "idle"> = {
  working: "info",
  awaiting: "warn",
  paused: "idle",
  ready: "idle",
  done: "idle",
  archived: "idle",
  unknown: "idle",
};

const { language, t } = useLocale();
const principalLive = $derived(isLive(principalState));
const live = $derived(rows.filter((row) => isLive(row.state)));
const quiet = $derived(rows.filter((row) => !isLive(row.state) && row.state !== "archived"));
const reviewers = $derived(quiet.filter((row) => row.session.role === "review"));
const resting = $derived(quiet.filter((row) => row.session.role !== "review"));
const activeCount = $derived(live.length + (principalLive ? 1 : 0));
const count = $derived(1 + live.length + quiet.length + humans.length);

function joined(parts: string[]): string {
  return parts.filter((part) => part !== "").join(", ");
}

function rowDetail(row: ThreadRow): string {
  const word = row.state === "ready" ? t("salon.notStarted") : t(threadWords[row.state]);
  if (row.state === "awaiting") {
    return word;
  }
  const percent = contextPercent(row.session.name);
  if (row.state === "working" && percent !== null) {
    return joined([row.session.activity ?? word, t("salon.contextUse", { percent })]);
  }
  return joined([models.get(row.session.name) ?? "", word]);
}

function surfaceOf(origin: string): { surface: string; channel: string } {
  return titleParts(gatewayTitle(gatewayChecks, origin, gatewayLabel(origin)));
}

function perAgentThreads(kind: string): boolean {
  return gatewayChecks.some((check) => check.name === kind && check.threadPerAgent === true);
}

function presenceText(human: HumanPresence): string {
  const places = [
    ...(human.onApp ? [t("salon.onApp")] : []),
    ...human.gateways.map((origin) => t("salon.onGateway", { gateway: surfaceOf(origin).surface })),
  ];
  return new Intl.ListFormat(language, { type: "conjunction" }).format(places);
}
</script>

{#snippet principalRow()}
  <RosterRow
    name={principal}
    letter={principal.charAt(0).toUpperCase()}
    fill={principalPaint.color}
    ink={principalPaint.ink}
    mark={brand}
    tone={dotTones[principalState]}
    detail={principalState === "awaiting"
      ? t(threadWords.awaiting)
      : joined([principalModel, t("salon.leads")])}
  />
{/snippet}

{#snippet agentRow(row: ThreadRow)}
  <RosterRow
    name={row.session.name}
    letter={row.session.name.charAt(0).toUpperCase()}
    fill={row.paint?.color ?? humanPaint.color}
    ink={row.paint?.ink ?? humanPaint.ink}
    tone={dotTones[row.state]}
    detail={rowDetail(row)}
  />
{/snippet}

<ChannelSide glyph={UsersGlyph} title={t("salon.members")} count={String(count)}>
  {#if activeCount > 0}
    <LabelGroup label={t("salon.active", { count: activeCount })}>
      {#if principalLive}{@render principalRow()}{/if}
      {#each live as row (row.session.name)}{@render agentRow(row)}{/each}
    </LabelGroup>
  {/if}
  {#if reviewers.length > 0}
    <LabelGroup label={t("salon.review", { count: reviewers.length })}>
      {#each reviewers as row (row.session.name)}{@render agentRow(row)}{/each}
    </LabelGroup>
  {/if}
  {#if resting.length > 0 || !principalLive}
    <LabelGroup label={t("salon.idle", { count: resting.length + (principalLive ? 0 : 1) })}>
      {#if !principalLive}{@render principalRow()}{/if}
      {#each resting as row (row.session.name)}{@render agentRow(row)}{/each}
    </LabelGroup>
  {/if}
  {#if humans.length > 0}
    <LabelGroup label={t("salon.humans", { count: humans.length })}>
      {#each humans as human (human.name)}
        {@const voice = { name: human.name, speaker: "human" as const }}
        <RosterRow
          name={voiceLabel(voice, t)}
          letter={voiceLetter(voice, t)}
          fill={humanPaint.color}
          ink={humanPaint.ink}
          tone={human.onApp ? "sage" : undefined}
          detail={presenceText(human)}
        />
      {/each}
    </LabelGroup>
  {/if}
  {#if gateways.length > 0}
    <Stack marginCss="var(--space-12) 0"><Separator /></Stack>
    <Card paddingCss="var(--space-10) var(--space-12)" gapCss="var(--space-6)" fontSize="var(--fs-12)">
      <Stack direction="row" align="center" gap={2}>
        <Icon glyph={Eye} size={13} tone="mu" />
        <Text fontSize="var(--fs-12)" weight={500} tone="fg">{t("salon.alsoOn")}</Text>
      </Stack>
      {#each gateways as gateway (gateway)}
        {@const place = surfaceOf(gateway)}
        <Text fontSize="var(--fs-12)" tone="mu">
          {#if place.channel === ""}
            {place.surface}
          {:else}
            {place.channel.startsWith("#") ? t("salon.gatewayChannel", { gateway: place.surface }) : `${place.surface},`}
            <Code>{place.channel}</Code>{#if perAgentThreads(gateway)}, {t("salon.threadPerAgent")}{/if}
          {/if}
        </Text>
      {/each}
    </Card>
  {/if}
</ChannelSide>
