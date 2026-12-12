<script lang="ts">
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
import { commandArgv } from "../model/blockArgv";
import { diffLines } from "../model/blockDiff";
import { Feed, type FeedState } from "../model/blockFeed";
import { formatValue } from "../model/blockFormat";
import { linkTarget } from "../model/blockLinks";
import { readPointer, resolveParams, type Scope, textOfValue } from "../model/blockRefs";
import { actionOutcome, type ToastTone } from "../model/blockToasts";
import { type ActionNode, type BlockNode, type FieldNode, isKnownBlockType } from "../model/blockTree";
import type { Registry } from "../model/registry.svelte";
import { isRow, type Row } from "../model/wire";
import BlockView from "./BlockView.svelte";

interface Props {
  node: BlockNode;
  refs: Scope;
  registry: Registry;
  ontoast: (outcome: { tone: ToastTone; text: string }) => void;
}

let { node, refs, registry, ontoast }: Props = $props();

const { t, language } = useLocale();

let feedState = $state<FeedState>({ kind: "loading" });
let activeTab = $state("0");
let pendingAction = $state<ActionNode | null>(null);

const failureKeys = {
  daemon: "blocks.failed",
  refused: "blocks.refused",
  unreadable: "blocks.unreadable",
} as const;

$effect(() => {
  const binding = node.bind;
  if (binding === null) {
    return;
  }
  feedState = { kind: "loading" };
  const feed = new Feed({
    argv: commandArgv(binding.verb, resolveParams(binding.params, refs), true),
    select: binding.select,
    everySeconds: binding.everySeconds,
    read: (argv) => runCommand(argv, language),
    publish: (state) => {
      feedState = state;
    },
  });
  feed.start();
  return () => feed.stop();
});

const source = $derived(node.bind === null ? (refs.row ?? refs.object) : feedValue(feedState));
const items = $derived(Array.isArray(source) ? source.filter(isRow) : []);
const bodyText = $derived(node.text !== "" ? node.text : (textOfValue(source) ?? ""));
const tabItems = $derived(node.children.map((child, index) => ({ value: String(index), label: child.title !== "" ? child.title : String(index + 1) })));
const shownTab = $derived(Number(activeTab) < node.children.length ? activeTab : "0");
const selectedChild = $derived(node.children[Number(shownTab)]);
const columns = $derived<DataColumn[]>(node.fields.map((field, index) => ({ key: String(index), label: field.label })));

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
  if (action.confirm !== "") {
    pendingAction = action;
    return;
  }
  void runAction(action);
}

async function runAction(action: ActionNode) {
  pendingAction = null;
  const params = resolveParams(action.params, refs);
  if (action.opens !== "") {
    registry.open({ source: "plugin", view: action.opens, params });
    return;
  }
  if (action.run.length === 0) {
    return;
  }
  const outcome = await runCommand(commandArgv(action.run, params, false), language);
  ontoast(actionOutcome(outcome, t("blocks.actionDone")));
}

function cellText(row: Row, key: string): string {
  const field = node.fields[Number(key)];
  return field === undefined ? "" : fieldText(row, field);
}

function rowKeyOf(row: Row): string {
  return String(items.indexOf(row));
}
</script>

{#snippet fieldRows(row: unknown, fields: FieldNode[])}
  {#each fields as field (field.path + field.label)}
    <Field term={field.label}>
      <Text size="sm" tone="fg" numeric>{fieldText(row, field)}</Text>
    </Field>
  {/each}
{/snippet}

{#snippet actionRow()}
  {#if node.actions.length > 0}
    <Stack direction="row" gap={2} wrap align="center">
      {#each node.actions as action (action.id + action.label)}
        <Button size="sm" variant={buttonVariant(action)} onclick={() => requestAction(action)}>{action.label}</Button>
      {/each}
    </Stack>
  {/if}
{/snippet}

{#if !isKnownBlockType(node.type)}
  <DashedNote>{t("blocks.unknownType")}</DashedNote>
{:else if node.bind !== null && feedState.kind === "loading"}
  <Text size="sm" tone="mu">{t("blocks.loading")}</Text>
{:else if node.bind !== null && feedState.kind === "failed"}
  <Notice lead={t(failureKeys[feedState.cause])} detail={feedState.detail} />
{:else if node.bind !== null && feedState.kind === "empty"}
  <DashedNote>{node.empty !== "" ? node.empty : t("blocks.emptyDefault")}</DashedNote>
{:else if node.type === "stack"}
  <Stack gap={3}>
    {#each node.children as child, index (index)}
      <BlockView node={child} {refs} {registry} {ontoast} />
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "columns" || node.type === "split"}
  <Stack direction="row" gap={3} wrap align="start">
    {#each node.children as child, index (index)}
      <Stack grow>
        <BlockView node={child} {refs} {registry} {ontoast} />
      </Stack>
    {/each}
  </Stack>
  {@render actionRow()}
{:else if node.type === "tabs"}
  <Stack gap={3}>
    <Segmented label={node.title} options={tabItems} value={shownTab} onselect={(value) => { activeTab = value; }} />
    {#if selectedChild !== undefined}
      <BlockView node={selectedChild} {refs} {registry} {ontoast} />
    {/if}
    {@render actionRow()}
  </Stack>
{:else if node.type === "list" || node.type === "timeline"}
  <Stack gap={3}>
    {#if node.title !== ""}
      <Text weight={600} tone="fg">{node.title}</Text>
    {/if}
    {#each items as item, index (index)}
      <Stack gap={2}>
        {#if node.children.length > 0}
          {#each node.children as child, childIndex (childIndex)}
            <BlockView node={child} refs={childScope(item)} {registry} {ontoast} />
          {/each}
        {:else}
          {@render fieldRows(item, node.fields)}
        {/if}
      </Stack>
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "table"}
  <DataTable label={node.title} columns={columns} rows={items} rowKey={rowKeyOf}>
    {#snippet cell(row, key)}
      <Text size="sm" tone="fg" numeric>{cellText(row, key)}</Text>
    {/snippet}
  </DataTable>
  {@render actionRow()}
{:else if node.type === "fields"}
  <Fields title={node.title}>
    {@render fieldRows(source, node.fields)}
  </Fields>
  {@render actionRow()}
{:else if node.type === "card"}
  <Card label={node.title}>
    <Stack gap={3}>
      {#if node.fields.length > 0}
        {@render fieldRows(source, node.fields)}
      {/if}
      {#each node.children as child, index (index)}
        <BlockView node={child} {refs} {registry} {ontoast} />
      {/each}
      {@render actionRow()}
    </Stack>
  </Card>
{:else if node.type === "stat"}
  <Stack gap={1}>
    <Text size="xs" tone="mu">{node.title}</Text>
    <Text size="xl" weight={600} tone="fg" numeric>{node.fields.length > 0 ? fieldText(source, node.fields[0] as FieldNode) : (bodyText !== "" ? bodyText : t("blocks.absent"))}</Text>
    {@render actionRow()}
  </Stack>
{:else if node.type === "markdown"}
  <Stack gap={2}>
    {#each bodyText.split("\n") as line, index (index)}
      {#if line.trim() !== ""}
        <Text as="p" size="base" tone="fg">{line}</Text>
      {/if}
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "diff"}
  <DiffView lines={diffLines(bodyText)} />
  {@render actionRow()}
{:else if node.type === "form"}
  <Stack gap={3}>
    {#if node.title !== ""}
      <Text weight={600} tone="fg">{node.title}</Text>
    {/if}
    {#if node.fields.length > 0}
      {@render fieldRows(source, node.fields)}
    {/if}
    {#each node.children as child, index (index)}
      <BlockView node={child} {refs} {registry} {ontoast} />
    {/each}
    {@render actionRow()}
  </Stack>
{:else if node.type === "empty"}
  <DashedNote>{node.empty !== "" ? node.empty : t("blocks.emptyDefault")}</DashedNote>
{:else if node.type === "notice"}
  <Banner lead={node.title} detail={node.text} tone={toneOf(node.tone)} wrap />
  {@render actionRow()}
{:else if node.type === "button"}
  {#if node.actions.length === 0}
    <Text weight={500} tone="fg">{node.title}</Text>
  {/if}
  {@render actionRow()}
{:else if node.type === "link"}
  {@const target = linkTarget(node.href, refs)}
  {#if target === null}
    <Text size="sm" tone="mu">{node.title}</Text>
  {:else}
    <Link href={target} label={node.title}>{node.title !== "" ? node.title : target}</Link>
  {/if}
  {@render actionRow()}
{:else if node.type === "code"}
  <Preformatted text={bodyText} />
  {@render actionRow()}
{/if}

{#if pendingAction !== null}
  {@const action = pendingAction}
  <Dialog title={action.label} closeLabel={t("blocks.close")} onclose={() => { pendingAction = null; }}>
    <Text size="sm" tone="fg">{action.confirm}</Text>
    {#snippet footer()}
      <Stack direction="row" gap={2} justify="end">
        <Button variant="ghost" onclick={() => { pendingAction = null; }}>{t("blocks.cancel")}</Button>
        <Button variant={buttonVariant(action)} onclick={() => void runAction(action)}>{t("blocks.confirm")}</Button>
      </Stack>
    {/snippet}
  </Dialog>
{/if}
