<script lang="ts">
import { useLocale } from "../i18n/context";
import { ChannelRow, ChannelTool, ChannelTools, CirclePause, CircleX, Code, Mention, QuoteLine, Text } from "../lib/ui";
import { type AgentPaints, paintFor } from "../model/channel";
import { type Cast, type ChannelItem, type ChannelMessage, firstOfDayKeys, mentionVoice, type Voice } from "../model/channelFeed";
import { messageParts, plainText } from "../model/mentions";
import type { Approval } from "../model/overview";
import { clockOfDay, datedClock } from "../model/time";
import type { ToolEntry } from "../model/transcript";
import { voiceLabel, voiceLetter } from "./channelVoice";
import { toolLook, toolVerb } from "./toolLook";

interface Props {
  items: ChannelItem[];
  cast: Cast;
  paints: AgentPaints;
  models: ReadonlyMap<string, string>;
  approvals: readonly Approval[];
  brand: string | null;
  now: number;
  dated?: boolean;
}

let { items, cast, paints, models, approvals, brand, now, dated = false }: Props = $props();

const { language, t } = useLocale();

function badgeOf(voice: Voice): string {
  if (voice.speaker === "principal") {
    return t("salon.principal");
  }
  return voice.speaker === "agent" ? (models.get(voice.name) ?? "") : "";
}

const datedKeys = $derived(dated ? firstOfDayKeys(items) : new Set<string>());

function timeOf({ key, at }: ChannelMessage): string {
  if (at === null) {
    return "";
  }
  return datedKeys.has(key) ? datedClock(at, now, language, t) : clockOfDay(at, language);
}

function hasOutcome(tool: ToolEntry): boolean {
  return tool.error !== "" || Boolean(tool.added) || Boolean(tool.removed);
}

function isWaiting(name: string, tool: ToolEntry): boolean {
  return (
    tool.state === "started" &&
    approvals.some((approval) => approval.session === name && approval.tool === tool.tool)
  );
}
</script>

{#snippet rich(source: string)}
  {#each messageParts(source) as part, index (index)}{#if part.kind === "mention"}{@const paint = paintFor(paints, mentionVoice(part.name, cast))}<Mention text={part.text} color={paint.ink} tint={paint.tint} />{:else if part.kind === "code"}<Code>{part.text}</Code>{:else if part.kind === "strong"}<Text as="strong" weight={600} tone="fg">{part.text}</Text>{:else}{part.text}{/if}{/each}
{/snippet}

{#snippet approval()}
  {cast.operator === "" ? t("salon.toolApproval") : t("salon.toolApprovalOf", { name: cast.operator })}
{/snippet}

{#each items as item (item.key)}
  {#if item.kind === "tools"}
    <ChannelTools label={t("salon.toolsOf", { name: item.name })}>
      {#each item.tools as tool (tool.key)}
        {#if isWaiting(item.name, tool)}
          <ChannelTool glyph={CirclePause} trailing={approval}>
            {t("salon.toolWaiting")}
            <Code>{tool.detail}</Code>
          </ChannelTool>
        {:else}
          {#snippet outcome()}
            {#if tool.error !== ""}{tool.error}{/if}
            {#if tool.added}<Text size="xs" tone="sage" numeric>+{tool.added}</Text>{/if}
            {#if tool.removed}<Text size="xs" tone="ci-failed" numeric>−{tool.removed}</Text>{/if}
          {/snippet}
          <ChannelTool glyph={tool.state === "failed" ? CircleX : toolLook(tool.tool).glyph} trailing={hasOutcome(tool) ? outcome : undefined}>
            {t(toolVerb(tool.tool, tool.state === "started"))}
            {#if tool.detail !== ""}
              <Code>{tool.detail}</Code>
            {/if}
          </ChannelTool>
        {/if}
      {/each}
    </ChannelTools>
  {:else}
    {@const paint = paintFor(paints, item)}
    <ChannelRow
      name={voiceLabel(item, t)}
      letter={voiceLetter(item, t)}
      fill={paint.color}
      ink={paint.ink}
      mark={item.speaker === "principal" ? brand : null}
      badge={badgeOf(item)}
      badgeTone={item.speaker === "principal" ? "agent" : "neutral"}
      time={timeOf(item)}
      quote={item.quote === null ? undefined : quoted}
    >
      {@render rich(item.text)}
    </ChannelRow>
    {#snippet quoted()}
      {#if item.kind === "message" && item.quote !== null}
        {@const quotePaint = paintFor(paints, item.quote)}
        <QuoteLine
          label={t("salon.replyTo", { name: voiceLabel(item.quote, t) })}
          name={voiceLabel(item.quote, t)}
          letter={voiceLetter(item.quote, t)}
          fill={quotePaint.color}
          ink={quotePaint.ink}
          mark={item.quote.speaker === "principal" ? brand : null}
          text={plainText(item.quote.text)}
        />
      {/if}
    {/snippet}
  {/if}
{/each}
