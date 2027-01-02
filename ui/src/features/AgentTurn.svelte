<script lang="ts">
import type { Snippet } from "svelte";
import { SvelteSet } from "svelte/reactivity";
import { useLocale } from "../i18n/context";
import {
  Bot,
  Button,
  ChevronDown,
  ChevronRight,
  Chip,
  CircleAlert,
  CircleX,
  Code,
  History,
  Icon,
  LoaderCircle,
  Spacer,
  Stack,
  Step,
  StepGroup,
  StreamCursor,
  SvgMark,
  Text,
} from "../lib/ui";
import { brandRegistry } from "../model/brandRegistry";
import { formatDollars } from "../model/format";
import { inlineRuns, markdownBlocks } from "../model/markdown";
import { type ReplyBlock, replyBlocks } from "../model/replyTable";
import { durationText, stepClock } from "../model/time";
import {
  activeStep,
  finishedSpanMs,
  type GrantEntry,
  runningSpanMs,
  type StepsItem,
  stepCount,
  stepRuns,
  stepsSpan,
  type ToolEntry,
  type TurnItem,
} from "../model/transcript";
import { shortVendorNames } from "../model/vendors";
import OutageLine from "./OutageLine.svelte";
import ReplyTable from "./ReplyTable.svelte";
import RichRuns from "./RichRuns.svelte";
import ToolOutcome from "./ToolOutcome.svelte";
import ToolPlaces from "./ToolPlaces.svelte";
import ToolSentence from "./ToolSentence.svelte";
import { foldedCount, foldedKey, runPlaces, stepGlyph, toolDoneTone, toolFolds } from "./toolLook";

interface Props {
  agent: string;
  account: string;
  model: string;
  effort: string;
  items: TurnItem[];
  live: string | null;
  runningFor?: string | null;
  lastKnown?: string | null;
  daemonNow: number | null;
  afterSteps?: Snippet<[string]> | undefined;
  threadCountAfter?: (stepsKey: string) => number;
  grantRow?: Snippet<[GrantEntry]> | undefined;
}

let {
  agent,
  account,
  model,
  effort,
  items,
  live,
  runningFor = null,
  lastKnown = null,
  daemonNow,
  afterSteps = undefined,
  threadCountAfter = () => 0,
  grantRow = undefined,
}: Props = $props();

interface ParsedReply {
  text: string;
  tables: number;
  blocks: ReplyBlock[];
}

const parsedReplies = new Map<string, ParsedReply>();

function blocksOf({ key, entry }: Extract<TurnItem, { kind: "reply" }>): ReplyBlock[] {
  const cached = parsedReplies.get(key);
  if (cached?.text === entry.text && cached.tables === entry.tables.length) {
    return cached.blocks;
  }
  const blocks = replyBlocks(entry.text, entry.tables, markdownBlocks);
  parsedReplies.set(key, { text: entry.text, tables: entry.tables.length, blocks });
  return blocks;
}

const blocksByReply = $derived(
  new Map<string, ReplyBlock[]>(
    items.flatMap((item) => (item.kind === "reply" ? [[item.key, blocksOf(item)]] : [])),
  ),
);

const { t } = useLocale();
const shortVendorName = shortVendorNames();
const steps = $derived(stepCount(items));
const activeKey = $derived(activeStep(items, live !== null || lastKnown !== null)?.key ?? null);
const brands = brandRegistry();
const brand = $derived(brands?.brandMark(agent) ?? null);
const firstItem = $derived(items[0]);
const leadingSteps = $derived(firstItem?.kind === "steps" ? firstItem : null);
const followingItems = $derived(leadingSteps === null ? items : items.slice(1));
const openRuns = new SvelteSet<string>();
let stepsOpen = $state(true);
const timed = $derived(live !== null && runningFor !== null);
const openTurn = $derived(timed || lastKnown !== null);

function toggleRun(key: string) {
  if (!openRuns.delete(key)) {
    openRuns.add(key);
  }
}

function elapsedOf(entry: ToolEntry): string {
  const span = runningSpanMs(entry, daemonNow);
  return span === null ? "" : stepClock(span);
}

function durationOf(entry: ToolEntry): string {
  const span = finishedSpanMs(entry);
  return span === null ? "" : durationText(span, t);
}

function stepsLabel(): string {
  const span = stepsSpan(items);
  if (span === null) {
    return steps === 1 ? t("turn.stepOne") : t("turn.steps", { count: steps });
  }
  const duration = durationText(span.milliseconds, t);
  if (span.running) {
    return steps === 1
      ? t("turn.stepOneRunning", { duration })
      : t("turn.stepsRunning", { count: steps, duration });
  }
  return steps === 1 ? t("turn.stepOneDuration", { duration }) : t("turn.stepsDuration", { count: steps, duration });
}

const meta = $derived([model, effort].filter((part) => part !== "").join(", "));

function isMeasured({ added, removed, results, lines }: ToolEntry): boolean {
  return Boolean(added) || Boolean(removed) || results !== undefined || lines !== undefined;
}

function isLastText(blocks: ReplyBlock[], index: number): boolean {
  return blocks.slice(index + 1).every((block) => block.kind !== "text");
}
</script>

{#snippet replyBody(item: Extract<TurnItem, { kind: "reply" }>)}
  {@const footed = item.entry.done && (item.entry.outcome !== "completed" || item.entry.cost > 0)}
  <Stack gap={2}>
    <Stack gapCss="var(--space-14)">
      {#each blocksByReply.get(item.key) ?? [] as block, blockIndex (blockIndex)}
        {#if block.kind === "table"}
          <ReplyTable table={block} />
        {:else}
          <Text size="reply" wrap="pre" tone="tx"><RichRuns parts={inlineRuns(block.text)} />{#if live !== null && !item.entry.done && isLastText(blocksByReply.get(item.key) ?? [], blockIndex)}<StreamCursor />{/if}</Text>
        {/if}
      {/each}
    </Stack>
    {#if footed}
      {@render replyFooter(item.entry)}
    {/if}
  </Stack>
{/snippet}

{#snippet replyFooter(entry: Extract<TurnItem, { kind: "reply" }>["entry"])}
  <Stack direction="row" gap={2} align="center">
    {#if entry.outcome !== "completed"}
      <Chip tone={entry.outcome === "failed" ? "err" : "warn"} icon={CircleAlert}>{t(`outcome.${entry.outcome}`)}</Chip>
    {/if}
    {#if entry.cost > 0}
      <Text size="xs" tone="di" numeric>{formatDollars(entry.cost)}</Text>
    {/if}
  </Stack>
{/snippet}

{#snippet oneStep(entry: ToolEntry)}
  {#if entry.key === activeKey && lastKnown !== null}
    <Step glyph={stepGlyph(entry.tool)}><ToolSentence tool={entry} running /></Step>
  {:else if entry.key === activeKey}
    <Step glyph={LoaderCircle} tone="info" spin active>
      <ToolSentence tool={entry} running />
      {#snippet aside()}{elapsedOf(entry)}{/snippet}
    </Step>
  {:else if entry.state === "failed"}
    <Step glyph={CircleX} tone="ci-failed" failed>
      <ToolSentence tool={entry} running={false} />
      {#snippet aside()}
        {#if entry.error !== ""}<Code tone="err-soft" truncate title={entry.error}>{entry.error}</Code>{/if}
      {/snippet}
    </Step>
  {:else}
    <Step glyph={stepGlyph(entry.tool)} tone={toolDoneTone(entry.tool)}>
      <ToolSentence tool={entry} running={false} />
      {#snippet aside()}
        {#if isMeasured(entry)}<ToolOutcome measures={entry} />{:else}{durationOf(entry)}{/if}
      {/snippet}
    </Step>
  {/if}
{/snippet}

{#snippet stepsOf(item: StepsItem)}
  {#if stepsOpen || openTurn}
    <StepGroup>
      {#each stepRuns(item.entries, toolFolds) as run (run.key)}
        {@const folded = foldedCount(run)}
        {@const [first] = run.entries}
        {@const places = runPlaces(run)}
        {#if folded !== null && first !== undefined}
          {@const open = openRuns.has(run.key)}
          <Step
            glyph={folded.look.glyph ?? stepGlyph(first.tool)}
            tone={folded.look.tone ?? toolDoneTone(first.tool)}
            expanded={open}
            onclick={() => toggleRun(run.key)}
          >
            {#if folded.look.placesKey !== undefined && places.length > 0}
              {t(folded.look.placesKey, { count: folded.count })}
              <ToolPlaces paths={places} />
            {:else}
              {t(foldedKey(folded, threadCountAfter(item.key)), { count: folded.count })}
              {#if folded.look.names}
                <Code>{run.subjects.at(-1)}</Code>
              {/if}
            {/if}
          </Step>
          {#if open}
            <StepGroup>
              {#each run.entries as entry (entry.key)}
                {@render oneStep(entry)}
              {/each}
            </StepGroup>
          {/if}
        {:else}
          {#each run.entries as entry (entry.key)}
            {@render oneStep(entry)}
          {/each}
        {/if}
      {/each}
    </StepGroup>
  {/if}
{/snippet}

<Stack gapCss="var(--space-14)">
  <Stack gapCss="var(--space-2)">
    <Stack direction="row" align="center" gap={2} wrap marginCss="0 0 var(--space-4)">
      {#if brand === null}
        <Icon glyph={Bot} size={14} tone="agent" />
      {:else}
        <SvgMark svg={brand} size={14} />
      {/if}
      <Text size="md" weight={500} tone="fg">{agent === "" ? t("session.noAgent") : shortVendorName(agent)}</Text>
      {#if meta !== ""}
        <Text size="xs" tone="di">{meta}</Text>
      {/if}
      {#if meta !== "" && account !== ""}
        <Text size="xs" tone="di">·</Text>
      {/if}
      {#if account !== ""}
        <Text size="xs" tone="di">{account}</Text>
      {/if}
      {#if live !== null && !timed}
        <Chip tone="info" icon={LoaderCircle} spin>{live}</Chip>
      {/if}
      <Spacer />
      {#if timed}
        <Chip tone="info" icon={LoaderCircle} iconSize={11} spin title={live ?? undefined}>{runningFor}</Chip>
      {:else if lastKnown !== null}
        <Chip icon={History} iconSize={11}>{t("daemon.lastState", { time: lastKnown })}</Chip>
      {:else if steps > 0}
        <Button
          variant="ghost"
          size="sm"
          icon={stepsOpen ? ChevronDown : ChevronRight}
          iconSize={12}
          expanded={stepsOpen}
          onclick={() => (stepsOpen = !stepsOpen)}
        >
          {stepsLabel()}
        </Button>
      {/if}
    </Stack>
    {#if leadingSteps !== null}
      {@render stepsOf(leadingSteps)}
    {/if}
  </Stack>
  {#if leadingSteps !== null}
    {@render afterSteps?.(leadingSteps.key)}
  {/if}
  {#each followingItems as item (item.key)}
    {#if item.kind === "steps"}
      {@render stepsOf(item)}
      {@render afterSteps?.(item.key)}
    {:else if item.kind === "grant"}
      {@render grantRow?.(item.entry)}
    {:else if item.kind === "outage"}
      <OutageLine outage={item.entry} />
    {:else}
      {@render replyBody(item)}
    {/if}
  {/each}
</Stack>
