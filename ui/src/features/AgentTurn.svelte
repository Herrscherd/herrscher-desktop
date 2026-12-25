<script lang="ts">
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
  type DataColumn,
  DataTable,
  Icon,
  LoaderCircle,
  Spacer,
  Stack,
  Step,
  StepGroup,
  StreamCursor,
  Text,
} from "../lib/ui";
import { formatDollars } from "../model/format";
import { type InlineRun, inlineRuns, type MarkdownBlock, markdownBlocks, type TableBlock } from "../model/markdown";
import { durationText, stepClock } from "../model/time";
import {
  activeStep,
  finishedSpanMs,
  runningSpanMs,
  stepCount,
  stepsSpan,
  type ToolEntry,
  type TurnItem,
} from "../model/transcript";
import { vendorNames } from "../model/vendors";
import { toolDoneTone, toolLook, toolVerb } from "./toolLook";

interface Props {
  agent: string;
  account: string;
  model: string;
  effort: string;
  items: TurnItem[];
  live: string | null;
  daemonNow: number | null;
}

let { agent, account, model, effort, items, live, daemonNow }: Props = $props();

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

interface TableRow {
  key: string;
  cells: string[];
}

const { language, t } = useLocale();
const vendorName = vendorNames();
const steps = $derived(stepCount(items));
const activeKey = $derived(activeStep(items, live !== null)?.key ?? null);
let stepsOpen = $state(true);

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

function tableColumns(block: TableBlock): DataColumn[] {
  return block.header.map((label, index) => ({ key: `${index}`, label }));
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

{#snippet replyBody(item: Extract<TurnItem, { kind: "reply" }>)}
  <Stack gap={2}>
    {#each replyBlocks.get(item.key) ?? [] as block, blockIndex (blockIndex)}
      {#if block.kind === "table"}
        <DataTable
          label={t("turn.tableLabel")}
          columns={tableColumns(block)}
          rows={tableRows(block)}
          rowKey={(row) => row.key}
          wrap
        >
          {#snippet cell(row: TableRow, key: string)}
            <Text size="md" tone="tx">{@render runs(inlineRuns(row.cells[Number(key)] ?? ""))}</Text>
          {/snippet}
        </DataTable>
      {:else}
        <Text size="reply" wrap="pre" tone="tx">{@render runs(inlineRuns(block.text))}{#if !item.entry.done && isLastText(replyBlocks.get(item.key) ?? [], blockIndex)}<StreamCursor />{/if}</Text>
      {/if}
    {/each}
    {#if item.entry.done}
      <Stack direction="row" gap={2} align="center">
        {#if item.entry.outcome !== "completed"}
          <Chip tone={item.entry.outcome === "failed" ? "err" : "warn"} icon={CircleAlert}>
            {t(`outcome.${item.entry.outcome}`)}
          </Chip>
        {/if}
        {#if item.entry.cost > 0}
          <Text size="xs" tone="di" numeric>{formatDollars(language, item.entry.cost)}</Text>
        {/if}
      </Stack>
    {/if}
  </Stack>
{/snippet}

{#snippet turnItems()}
  {#each items as item (item.key)}
    {#if item.kind === "steps"}
      {#if stepsOpen}
        <StepGroup>
          {#each item.entries as entry (entry.key)}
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
              <Step glyph={toolLook(entry.tool).glyph} tone={toolDoneTone(entry.tool)}>
                {@render toolLabel(entry, false)}
                {#snippet aside()}{durationOf(entry)}{/snippet}
              </Step>
            {/if}
          {/each}
        </StepGroup>
      {/if}
    {:else}
      {@render replyBody(item)}
    {/if}
  {/each}
{/snippet}

<Stack gap={2}>
  <Stack direction="row" align="center" gap={2}>
    <Icon glyph={Bot} size={14} tone="agent" />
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
        onclick={() => (stepsOpen = !stepsOpen)}
      >
        {stepsLabel()}
      </Button>
    {/if}
  </Stack>
  {@render turnItems()}
</Stack>
