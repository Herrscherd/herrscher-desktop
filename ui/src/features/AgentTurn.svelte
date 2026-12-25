<script lang="ts">
import type { Snippet } from "svelte";
import { SvelteSet } from "svelte/reactivity";
import { useLocale } from "../i18n/context";
import {
  Bot,
  Button,
  Card,
  Check,
  ChevronDown,
  ChevronRight,
  Chip,
  CircleAlert,
  CircleX,
  Code,
  type DataColumn,
  DataTable,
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
import {
  fitsEvenColumns,
  type InlineRun,
  inlineRuns,
  isCheck,
  type MarkdownBlock,
  markdownBlocks,
  type TableBlock,
} from "../model/markdown";
import { durationText, stepClock } from "../model/time";
import {
  activeStep,
  finishedSpanMs,
  runningSpanMs,
  type StepsItem,
  stepCount,
  stepRuns,
  stepsSpan,
  type ToolEntry,
  type TurnItem,
} from "../model/transcript";
import { vendorNames } from "../model/vendors";
import { foldedCount, stepGlyph, toolDoneTone, toolFolds, toolVerb } from "./toolLook";

interface Props {
  agent: string;
  account: string;
  model: string;
  effort: string;
  items: TurnItem[];
  live: string | null;
  daemonNow: number | null;
  afterSteps?: Snippet<[string]> | undefined;
  threadCountAfter?: (stepsKey: string) => number;
}

let {
  agent,
  account,
  model,
  effort,
  items,
  live,
  daemonNow,
  afterSteps = undefined,
  threadCountAfter = () => 0,
}: Props = $props();

const parsedReplies = new Map<string, { text: string; blocks: MarkdownBlock[] }>();

function blocksOf(key: string, text: string): MarkdownBlock[] {
  const cached = parsedReplies.get(key);
  if (cached !== undefined && cached.text === text) {
    return cached.blocks;
  }
  const blocks = markdownBlocks(text);
  parsedReplies.set(key, { text, blocks });
  return blocks;
}

const replyBlocks = $derived(
  new Map<string, MarkdownBlock[]>(
    items.flatMap((item) => (item.kind === "reply" ? [[item.key, blocksOf(item.key, item.entry.text)]] : [])),
  ),
);

const leadingColumnPercent = 36;

interface TableRow {
  key: string;
  cells: string[];
}

const { language, t } = useLocale();
const vendorName = vendorNames();
const steps = $derived(stepCount(items));
const activeKey = $derived(activeStep(items, live !== null)?.key ?? null);
const brands = brandRegistry();
const brand = $derived(brands?.brandMark(agent) ?? null);
const firstItem = $derived(items[0]);
const leadingSteps = $derived(firstItem?.kind === "steps" ? firstItem : null);
const followingItems = $derived(leadingSteps === null ? items : items.slice(1));
const openRuns = new SvelteSet<string>();
let stepsOpen = $state(true);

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

function tableRows(block: TableBlock): TableRow[] {
  return block.rows.map((cells, index) => ({ key: `${index}`, cells }));
}

function tableColumns(block: TableBlock, even: boolean): DataColumn[] {
  const shared = (100 - leadingColumnPercent) / Math.max(1, block.header.length - 1);
  return block.header.map((label, index) => ({
    key: `${index}`,
    label,
    width: even ? `${index === 0 ? leadingColumnPercent : shared}%` : undefined,
  }));
}

function isLastText(blocks: MarkdownBlock[], index: number): boolean {
  return blocks.slice(index + 1).every((block) => block.kind !== "text");
}
</script>

{#snippet toolLabel(entry: ToolEntry, running: boolean)}
  {t(toolVerb(entry.tool, running))}
  {#if entry.detail !== ""}
    <Code>{entry.detail}</Code>
  {/if}
{/snippet}

{#snippet runs(parts: InlineRun[])}
  {#each parts as part, index (index)}
    {#if part.kind === "code"}
      <Code>{part.text}</Code>
    {:else if part.kind === "strong"}
      <Text as="strong" weight={600} tone="fg">{part.text}</Text>
    {:else}
      {part.text}
    {/if}
  {/each}
{/snippet}

{#snippet tableCard(block: TableBlock)}
  {@const even = fitsEvenColumns(block)}
  {#snippet head()}
    <Text size="md" weight={500} tone="fg" truncate>{block.title}</Text>
    <Spacer />
    <Text size="xs" weight={500} tone="di" numeric>
      {block.rows.length === 1 ? t("turn.tableRow", { count: 1 }) : t("turn.tableRows", { count: block.rows.length })}
    </Text>
  {/snippet}
  <Card bare clip header={block.title === "" ? undefined : head}>
    <DataTable
      label={block.title === "" ? t("turn.tableLabel") : block.title}
      columns={tableColumns(block, even)}
      rows={tableRows(block)}
      rowKey={(row) => row.key}
      wrap={!even}
      compactWrap={even}
    >
      {#snippet cell(row: TableRow, key: string)}
        {@const source = row.cells[Number(key)] ?? ""}
        {@const parts = inlineRuns(source)}
        {#if isCheck(source)}
          <Icon glyph={Check} size={13} tone="ok" label={t("turn.tableCheck")} />
        {:else if parts.length === 1 && parts[0]?.kind === "code"}
          <Text size="caption" mono tone="tx">{parts[0].text}</Text>
        {:else}
          <Text size="md" tone="tx">{@render runs(parts)}</Text>
        {/if}
      {/snippet}
    </DataTable>
  </Card>
{/snippet}

{#snippet replyBody(item: Extract<TurnItem, { kind: "reply" }>)}
  {@const footed = item.entry.done && (item.entry.outcome !== "completed" || item.entry.cost > 0)}
  <Stack gap={2}>
    <Stack gapCss="var(--space-14)">
      {#each replyBlocks.get(item.key) ?? [] as block, blockIndex (blockIndex)}
        {#if block.kind === "table"}
          {@render tableCard(block)}
        {:else}
          <Text size="reply" wrap="pre" tone="tx">{@render runs(inlineRuns(block.text))}{#if !item.entry.done && isLastText(replyBlocks.get(item.key) ?? [], blockIndex)}<StreamCursor />{/if}</Text>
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
      <Text size="xs" tone="di" numeric>{formatDollars(language, entry.cost)}</Text>
    {/if}
  </Stack>
{/snippet}

{#snippet oneStep(entry: ToolEntry)}
  {#if entry.key === activeKey}
    <Step glyph={LoaderCircle} tone="info" spin>
      {@render toolLabel(entry, true)}
      {#snippet aside()}{elapsedOf(entry)}{/snippet}
    </Step>
  {:else if entry.state === "failed"}
    <Step glyph={CircleX} tone="err">
      {@render toolLabel(entry, false)}
      {#snippet aside()}{entry.error}{/snippet}
    </Step>
  {:else}
    <Step glyph={stepGlyph(entry.tool)} tone={toolDoneTone(entry.tool)}>
      {@render toolLabel(entry, false)}
      {#snippet aside()}{durationOf(entry)}{/snippet}
    </Step>
  {/if}
{/snippet}

{#snippet stepsOf(item: StepsItem)}
  {#if stepsOpen}
    <StepGroup>
      {#each stepRuns(item.entries, toolFolds) as run (run.key)}
        {@const folded = foldedCount(run)}
        {@const [first] = run.entries}
        {#if folded !== null && first !== undefined}
          {@const open = openRuns.has(run.key)}
          <Step
            glyph={stepGlyph(first.tool)}
            tone={toolDoneTone(first.tool)}
            expanded={open}
            onclick={() => toggleRun(run.key)}
          >
            {t(folded.look.key, { count: folded.count })}
            {#if folded.look.names}
              <Code>{run.subjects.at(-1)}</Code>
            {:else if threadCountAfter(item.key) >= folded.count}
              {t("tool.agentThreads")}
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
    <Stack direction="row" align="center" gap={2} marginCss="0 0 var(--space-4)">
      {#if brand === null}
        <Icon glyph={Bot} size={14} tone="agent" />
      {:else}
        <SvgMark svg={brand} size={14} />
      {/if}
      <Text size="md" weight={500} tone="fg">{agent === "" ? t("session.noAgent") : vendorName(agent)}</Text>
      {#if meta !== ""}
        <Text size="xs" tone="di">{meta}</Text>
      {/if}
      {#if meta !== "" && account !== ""}
        <Text size="xs" tone="di">·</Text>
      {/if}
      {#if account !== ""}
        <Text size="xs" tone="di">{account}</Text>
      {/if}
      {#if live !== null}
        <Chip tone="info" icon={LoaderCircle} spin>{live}</Chip>
      {/if}
      <Spacer />
      {#if steps > 0}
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
    {:else}
      {@render replyBody(item)}
    {/if}
  {/each}
</Stack>
