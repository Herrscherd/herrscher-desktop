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
  Dialog,
  ExternalLink,
  Hx,
  Icon,
  IconButton,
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
  answersYesOrNo,
  fitsEvenColumns,
  type InlineRun,
  inlineRuns,
  isCheck,
  type MarkdownBlock,
  markdownBlocks,
  previewRowsOf,
  type TableBlock,
  verdictOf,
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
import { shortVendorNames } from "../model/vendors";
import { foldedCount, foldedKey, stepGlyph, toolDoneTone, toolFolds, toolSubjectTone, toolVerb } from "./toolLook";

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
const tableComponent = "hx.table";

interface TableRow {
  key: string;
  cells: string[];
}

const { language, t } = useLocale();
const shortVendorName = shortVendorNames();
const steps = $derived(stepCount(items));
const activeKey = $derived(activeStep(items, live !== null)?.key ?? null);
const brands = brandRegistry();
const brand = $derived(brands?.brandMark(agent) ?? null);
const firstItem = $derived(items[0]);
const leadingSteps = $derived(firstItem?.kind === "steps" ? firstItem : null);
const followingItems = $derived(leadingSteps === null ? items : items.slice(1));
const openRuns = new SvelteSet<string>();
let stepsOpen = $state(true);
let openedTable = $state<TableBlock | null>(null);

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

function pathParts(paths: string[]) {
  return new Intl.ListFormat(language, { type: "conjunction" }).formatToParts(paths);
}

function matchesText(count: number): string {
  return t(count === 1 ? "tool.matchOne" : "tool.matches", { count });
}

function tableRows(rows: string[][]): TableRow[] {
  return rows.map((cells, index) => ({ key: `${index}`, cells }));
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
    {@const subjectTone = toolSubjectTone(entry.tool)}
    {#if subjectTone === null}
      <Code>{entry.detail}</Code>
    {:else}
      <Text size="md" tone={subjectTone}>{entry.detail}</Text>
    {/if}
  {/if}
  {#if entry.paths !== undefined && !toolFolds(entry.tool)}
    {t("tool.within")}
    {#each pathParts(entry.paths) as part, index (index)}
      {#if part.type === "element"}<Code>{part.value}</Code>{:else}{part.value}{/if}
    {/each}
  {/if}
  {entry.summary ?? ""}
{/snippet}

{#snippet stepResult(entry: ToolEntry)}
  {@const added = entry.added ?? 0}
  {@const removed = entry.removed ?? 0}
  {#if added > 0}<Text size="xs" tone="sage" numeric>+{added}</Text>{/if}
  {#if removed > 0}<Text size="xs" tone="err" numeric>−{removed}</Text>{/if}
  {#if added === 0 && removed === 0}
    {entry.matches === undefined ? durationOf(entry) : matchesText(entry.matches)}
  {/if}
{/snippet}

{#snippet runs(parts: InlineRun[])}
  {#each parts as part, index (index)}
    {#if part.kind === "code"}
      <Code>{part.text}</Code>
    {:else if part.kind === "strong"}
      <Text as="strong" weight={600} tone="fg" fontSize="inherit" lineHeight="inherit">{part.text}</Text>
    {:else}
      {part.text}
    {/if}
  {/each}
{/snippet}

{#snippet tableGrid(block: TableBlock, rows: string[][])}
  {@const even = fitsEvenColumns(block)}
  <DataTable
    label={block.title === "" ? t("turn.tableLabel") : block.title}
    columns={tableColumns(block, even)}
    rows={tableRows(rows)}
    rowKey={(row) => row.key}
    wrap={!even}
    compactWrap={even}
  >
    {#snippet cell(row: TableRow, key: string)}
      {@const column = Number(key)}
      {@const source = row.cells[column] ?? ""}
      {@const parts = inlineRuns(source)}
      {@const verdict = verdictOf(source)}
      {#if isCheck(source)}
        <Icon glyph={Check} size={13} tone="sage" label={t("turn.tableCheck")} />
      {:else if verdict !== null}
        <Chip tone={verdict.tone}>{verdict.text}</Chip>
      {:else if parts.length === 1 && parts[0]?.kind === "code"}
        <Text as="div" size="caption" mono tone="tx" truncate={even}>{parts[0].text}</Text>
      {:else}
        <Text size="md" tone={answersYesOrNo(block, column) ? "di" : "tx"}>{@render runs(parts)}</Text>
      {/if}
    {/snippet}
  </DataTable>
{/snippet}

{#snippet tableCard(block: TableBlock)}
  {#snippet head()}
    <Hx>{tableComponent}</Hx>
    <Text size="md" weight={500} tone="fg" truncate>{block.title === "" ? t("turn.tableLabel") : block.title}</Text>
    <Spacer />
    <Text size="xs" weight={500} tone="di">
      {block.rows.length === 1 ? t("turn.tableRow", { count: 1 }) : t("turn.tableRows", { count: block.rows.length })}
    </Text>
    <IconButton glyph={ExternalLink} size="sm" label={t("turn.tableOpen")} onclick={() => (openedTable = block)} />
  {/snippet}
  <Card bare clip header={head}>
    {@render tableGrid(block, previewRowsOf(block.rows))}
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
          <Text size="reply" wrap="pre" tone="tx">{@render runs(inlineRuns(block.text))}{#if live !== null && !item.entry.done && isLastText(replyBlocks.get(item.key) ?? [], blockIndex)}<StreamCursor />{/if}</Text>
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
      {#snippet aside()}{@render stepResult(entry)}{/snippet}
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
            glyph={folded.look.glyph ?? stepGlyph(first.tool)}
            tone={folded.look.tone ?? toolDoneTone(first.tool)}
            expanded={open}
            onclick={() => toggleRun(run.key)}
          >
            {t(foldedKey(folded, threadCountAfter(item.key)), { count: folded.count })}
            {#if folded.look.names}
              <Code>{run.subjects.at(-1)}</Code>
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

{#if openedTable !== null}
  <Dialog
    title={openedTable.title === "" ? t("turn.tableLabel") : openedTable.title}
    closeLabel={t("turn.tableClose")}
    onclose={() => (openedTable = null)}
  >
    {@render tableGrid(openedTable, openedTable.rows)}
  </Dialog>
{/if}
