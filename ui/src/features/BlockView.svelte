<script lang="ts">
import { untrack } from "svelte";
import { runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Banner,
  Button,
  Card,
  DashedNote,
  type DataColumn,
  DataTable,
  Dialog,
  DiffView,
  Field,
  Fields,
  Link,
  Notice,
  Preformatted,
  Segmented,
  Stack,
  Text,
} from "../lib/ui";
import { confirmationText, mayStartAction, needsConfirmation } from "../model/blockActions";
import { commandArgv } from "../model/blockArgv";
import { Feed, type FeedState, feedKey } from "../model/blockFeed";
import { formatValue } from "../model/blockFormat";
import { linkTarget } from "../model/blockLinks";
import { type Inline, type MarkdownBlock, parseMarkdown } from "../model/blockMarkdown";
import { readPointer, resolveParams, type Scope, textOfValue } from "../model/blockRefs";
import { pluginText } from "../model/blockText";
import { actionOutcome, type ToastTone } from "../model/blockToasts";
import { type ActionNode, type BlockNode, type FieldNode, isKnownBlockType } from "../model/blockTree";
import { detailOrNoDetail } from "../model/failure";
import type { Registry } from "../model/registry.svelte";
import { patchLines } from "../model/review";
import { isRow, type Row } from "../model/wire";
import BlockView from "./BlockView.svelte";

interface Props {
  kind: string;
  node: BlockNode;
  refs: Scope;
  registry: Registry;
  ontoast: (outcome: { tone: ToastTone; text: string }) => void;
}

let { kind, node, refs, registry, ontoast }: Props = $props();

const { t, tp, language } = useLocale();

let feedState = $state<FeedState>({ kind: "loading" });
let activeTab = $state("0");
let pendingAction = $state<ActionNode | null>(null);
let running = $state(false);

const failureKeys = {
  daemon: "blocks.failed",
  refused: "blocks.refused",
  unreadable: "blocks.unreadable",
  timeout: "blocks.timedOut",
} as const;

const translatePlugin = (key: string): string => tp(kind, key);
const pluginLabel = (value: string): string => pluginText(value, translatePlugin);

const feedIdentity = $derived(
  node.bind === null || !isKnownBlockType(node.type)
    ? null
    : feedKey(node.bind.verb, resolveParams(node.bind.params, refs), node.bind.select, node.bind.everySeconds),
);

$effect(() => {
  if (feedIdentity === null) {
    return;
  }
  const binding = untrack(() => node.bind);
  if (binding === null) {
    return;
  }
  const params = resolveParams(binding.params, untrack(() => refs));
  feedState = { kind: "loading" };
  const feed = new Feed({
    argv: commandArgv(binding.verb, params, true),
    select: binding.select,
    everySeconds: binding.everySeconds,
    read: (argv) => runCommand(argv, language),
    publish: (state) => {
      feedState = state;
    },
    translate: t,
  });
  feed.start();
  return () => feed.stop();
});

const source = $derived(node.bind === null ? (refs.row ?? refs.object) : feedValue(feedState));
const items = $derived(Array.isArray(source) ? source.filter(isRow) : []);
const rowPositions = $derived(new Map(items.map((row, index): [Row, number] => [row, index])));
const declaredText = $derived(pluginLabel(node.text));
const bodyText = $derived(declaredText !== "" ? declaredText : (textOfValue(source) ?? ""));
const markdownBlocks = $derived<MarkdownBlock[]>(node.type === "markdown" ? parseMarkdown(bodyText) : []);
const emptyMessage = $derived(pluginLabel(node.empty) || t("blocks.emptyDefault"));
const tabItems = $derived(
  node.children.map((child, index) => ({
    value: String(index),
    label: child.title !== "" ? pluginLabel(child.title) : String(index + 1),
  })),
);
const shownTab = $derived(Number(activeTab) < node.children.length ? activeTab : "0");
const selectedChild = $derived(node.children[Number(shownTab)]);
const columns = $derived<DataColumn[]>(
  node.fields.map((field, index) => ({ key: String(index), label: pluginLabel(field.label) })),
);

function feedValue(state: FeedState): unknown {
  return state.kind === "ready" ? state.value : undefined;
}

function fieldText(row: unknown, field: FieldNode): string {
  const value = readPointer(row, field.path);
  return formatValue(field.format, value, language, Date.now()) ?? t("blocks.absent");
}

function childScope(row: unknown): Scope {
  return { ...refs, row };
}

function toneOf(tone: string): "warn" | "err" | "info" {
  if (tone === "danger") {
    return "err";
  }
  if (tone === "warning") {
    return "warn";
  }
  return "info";
}

function buttonVariant(action: ActionNode): "danger" | "outline" {
  return action.tone === "danger" ? "danger" : "outline";
}

function requestAction(action: ActionNode) {
  if (needsConfirmation(action)) {
    pendingAction = action;
    return;
  }
  void runAction(action);
}

async function runAction(action: ActionNode) {
  pendingAction = null;
  if (!mayStartAction(running)) {
    return;
  }
  const params = resolveParams(action.params, refs);
  if (action.opens !== "") {
    registry.open({ source: "plugin", view: action.opens, params });
    return;
  }
  if (action.run.length === 0) {
    return;
  }
  running = true;
  try {
    const outcome = await runCommand(commandArgv(action.run, params, false), language);
    ontoast(actionOutcome(outcome, t("blocks.actionDone"), t));
  } finally {
    running = false;
  }
}

function cellText(row: Row, key: string): string {
  const field = node.fields[Number(key)];
  return field === undefined ? "" : fieldText(row, field);
}

function rowKeyOf(row: Row): string {
  return String(rowPositions.get(row) ?? -1);
}

function headingTag(level: 1 | 2 | 3): "h1" | "h2" | "h3" {
  if (level === 1) {
    return "h1";
  }
  return level === 2 ? "h2" : "h3";
}
</script>

{#snippet fieldRows(row: unknown, fields: FieldNode[])}
  {#each fields as field, index (index)}
    <Field term={pluginLabel(field.label)}>
      <Text size="sm" tone="fg" numeric>{fieldText(row, field)}</Text>
    </Field>
  {/each}
{/snippet}

{#snippet actionRow()}
  {#if node.actions.length > 0}
    <Stack direction="row" gap={2} wrap align="center">
      {#each node.actions as action, index (index)}
        <Button size="sm" variant={buttonVariant(action)} disabled={running} onclick={() => requestAction(action)}>{pluginLabel(action.label)}</Button>
      {/each}
    </Stack>
  {/if}
{/snippet}

{#snippet inlineRuns(inlines: Inline[])}
  {#each inlines as run, index (index)}
    {#if run.kind === "strong"}
      <Text as="strong" weight={600} tone="fg">{run.text}</Text>
    {:else if run.kind === "em"}
      <Text italic>{run.text}</Text>
    {:else if run.kind === "code"}
      <Text mono>{run.text}</Text>
    {:else}
      <Text>{run.text}</Text>
    {/if}
  {/each}
{/snippet}

{#if !isKnownBlockType(node.type)}
  <DashedNote>{t("blocks.unknownType")}</DashedNote>
{:else if node.bind !== null && feedState.kind === "loading"}
  <Text size="sm" tone="mu">{t("blocks.loading")}</Text>
{:else if node.bind !== null && feedState.kind === "failed"}
  <Notice lead={t(failureKeys[feedState.cause])} detail={detailOrNoDetail(feedState.detail, t)} />
{:else if node.bind !== null && feedState.kind === "empty"}
  <DashedNote>{emptyMessage}</DashedNote>
{:else if node.type === "stack"}
  <Stack gap={3}>
    {#each node.children as child, index (index)}
      <BlockView {kind} node={child} {refs} {registry} {ontoast} />
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "columns" || node.type === "split"}
  <Stack direction="row" gap={3} wrap align="start">
    {#each node.children as child, index (index)}
      <Stack grow>
        <BlockView {kind} node={child} {refs} {registry} {ontoast} />
      </Stack>
    {/each}
  </Stack>
  {@render actionRow()}
{:else if node.type === "tabs"}
  <Stack gap={3}>
    <Segmented label={pluginLabel(node.title)} options={tabItems} value={shownTab} onselect={(value) => { activeTab = value; }} />
    {#if selectedChild !== undefined}
      <BlockView {kind} node={selectedChild} {refs} {registry} {ontoast} />
    {/if}
    {@render actionRow()}
  </Stack>
{:else if node.type === "list" || node.type === "timeline"}
  <Stack gap={3}>
    {#if node.title !== ""}
      <Text weight={600} tone="fg">{pluginLabel(node.title)}</Text>
    {/if}
    {#each items as item, index (index)}
      <Stack gap={2}>
        {#if node.children.length > 0}
          {#each node.children as child, childIndex (childIndex)}
            <BlockView {kind} node={child} refs={childScope(item)} {registry} {ontoast} />
          {/each}
        {:else}
          {@render fieldRows(item, node.fields)}
        {/if}
      </Stack>
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "table"}
  <DataTable label={pluginLabel(node.title)} columns={columns} rows={items} rowKey={rowKeyOf}>
    {#snippet cell(row, key)}
      <Text size="sm" tone="fg" numeric>{cellText(row, key)}</Text>
    {/snippet}
  </DataTable>
  {@render actionRow()}
{:else if node.type === "fields"}
  <Fields title={pluginLabel(node.title)}>
    {@render fieldRows(source, node.fields)}
  </Fields>
  {@render actionRow()}
{:else if node.type === "card"}
  <Card label={pluginLabel(node.title)}>
    <Stack gap={3}>
      {#if node.fields.length > 0}
        {@render fieldRows(source, node.fields)}
      {/if}
      {#each node.children as child, index (index)}
        <BlockView {kind} node={child} {refs} {registry} {ontoast} />
      {/each}
      {@render actionRow()}
    </Stack>
  </Card>
{:else if node.type === "stat"}
  <Stack gap={1}>
    <Text size="xs" tone="mu">{pluginLabel(node.title)}</Text>
    <Text size="xl" weight={600} tone="fg" numeric>{node.fields.length > 0 ? fieldText(source, node.fields[0] as FieldNode) : (bodyText !== "" ? bodyText : t("blocks.absent"))}</Text>
    {@render actionRow()}
  </Stack>
{:else if node.type === "markdown"}
  <Stack gap={2}>
    {#each markdownBlocks as block, index (index)}
      {#if block.kind === "heading"}
        <Text as={headingTag(block.level)} size={block.level === 1 ? "lg" : "base"} weight={600} tone="fg">
          {@render inlineRuns(block.inlines)}
        </Text>
      {:else if block.kind === "paragraph"}
        <Text as="p" size="base" tone="fg">
          {@render inlineRuns(block.inlines)}
        </Text>
      {:else}
        <Stack gap={1}>
          {#each block.items as item, itemIndex (itemIndex)}
            <Stack direction="row" gap={2} align="start">
              <Text tone="mu">•</Text>
              <Stack grow>
                <Text tone="fg">
                  {@render inlineRuns(item)}
                </Text>
              </Stack>
            </Stack>
          {/each}
        </Stack>
      {/if}
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "diff"}
  <DiffView lines={patchLines(bodyText)} />
  {@render actionRow()}
{:else if node.type === "form"}
  <Stack gap={3}>
    {#if node.title !== ""}
      <Text weight={600} tone="fg">{pluginLabel(node.title)}</Text>
    {/if}
    {#if node.fields.length > 0}
      {@render fieldRows(source, node.fields)}
    {/if}
    {#each node.children as child, index (index)}
      <BlockView {kind} node={child} {refs} {registry} {ontoast} />
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "empty"}
  <DashedNote>{emptyMessage}</DashedNote>
{:else if node.type === "notice"}
  <Banner lead={pluginLabel(node.title)} detail={declaredText} tone={toneOf(node.tone)} wrap />
  {@render actionRow()}
{:else if node.type === "button"}
  {#if node.actions.length === 0}
    <Text weight={500} tone="fg">{pluginLabel(node.title)}</Text>
  {/if}
  {@render actionRow()}
{:else if node.type === "link"}
  {@const target = linkTarget(node.href, refs)}
  {#if target === null}
    <Text size="sm" tone="mu">{pluginLabel(node.title)}</Text>
  {:else}
    <Link href={target} label={pluginLabel(node.title)}>{node.title !== "" ? pluginLabel(node.title) : target}</Link>
  {/if}
  {@render actionRow()}
{:else if node.type === "code"}
  <Preformatted text={bodyText} />
  {@render actionRow()}
{/if}

{#if pendingAction !== null}
  {@const action = pendingAction}
  <Dialog title={pluginLabel(action.label)} closeLabel={t("blocks.close")} onclose={() => { pendingAction = null; }}>
    <Text size="sm" tone="fg">{confirmationText(action, translatePlugin, (label) => t("blocks.confirmRun", { label }))}</Text>
    {#snippet footer()}
      <Stack direction="row" gap={2} justify="end">
        <Button variant="ghost" onclick={() => { pendingAction = null; }}>{t("blocks.cancel")}</Button>
        <Button variant={buttonVariant(action)} onclick={() => void runAction(action)}>{t("blocks.confirm")}</Button>
      </Stack>
    {/snippet}
  </Dialog>
{/if}
