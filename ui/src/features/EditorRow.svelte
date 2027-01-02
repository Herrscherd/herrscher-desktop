<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { ActionMenu, Button, Chip, Copy, Download, LogoTile, Stack, Text } from "../lib/ui";
import { type Editor, type EditorLead, editorLead } from "../model/editors";
import BrandMark from "./BrandMark.svelte";

interface Props {
  editor: Editor;
  installing: boolean;
  disabled: boolean;
  problem: string | undefined;
  onchoose: (id: string) => void;
  oninstall: (editor: Editor) => void;
}

let { editor, installing, disabled, problem, onchoose, oninstall }: Props = $props();

const { language, t } = useLocale();
const capabilityKeys: Record<string, MessageKey> = {
  panel: "editors.capability.panel",
  diffs: "editors.capability.diffs",
  approvals: "editors.capability.approvals",
};

const lead = $derived(editorLead(editor));
let copied = $state(false);
let copyFailed = $state(false);

function listOf(items: readonly string[]): string {
  return new Intl.ListFormat(language, { style: "long", type: "conjunction" }).format(items);
}

function capabilityNames(capabilities: readonly string[]): string[] {
  return capabilities.flatMap((capability) => {
    const key = capabilityKeys[capability];
    return key === undefined ? [] : [t(key)];
  });
}

function leadText(line: EditorLead): string {
  if (line.key === "editors.row.protocol") {
    return t(line.key, { protocol: line.protocol });
  }
  if (line.key === "editors.row.missing") {
    return t(line.products.length === 1 ? "editors.row.missing.one" : line.key, { products: listOf(line.products) });
  }
  if (line.key === "editors.row.snippet") {
    return t(line.key, { snippet: line.snippet });
  }
  if (line.key === "editors.row.detected") {
    return t(line.key, { path: line.path });
  }
  return t(line.key, { name: line.name, version: line.version, capabilities: listOf(capabilityNames(line.capabilities)) });
}

function aroundValue(text: string, value: string): [string, string] {
  const at = text.indexOf(value);
  return at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at + value.length)];
}

async function copySnippet(snippet: string) {
  try {
    await navigator.clipboard.writeText(snippet);
    copied = true;
    copyFailed = false;
  } catch {
    copied = false;
    copyFailed = true;
  }
}
</script>

<Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-8) var(--space-10) var(--space-8) var(--space-14)" minHeight="var(--size-52)" divided wash={editor.default ? "picked" : undefined} fid={`editor-row-${editor.id}`}>
  <LogoTile size={28}><BrandMark name={editor.id} size="tile" /></LogoTile>
  <Stack direction="column" grow basisCss="0" gapCss="var(--space-1)">
    <Stack direction="row" align="center" gapCss="var(--space-8)">
      <Text weight={500} tone="fg">{editor.name}</Text>
      {#if editor.state === "installed"}
        <Chip tone="ok">{t("editors.state.installed")}</Chip>
      {/if}
      {#if editor.state === "connected"}
        <Chip tone="ok">{t("editors.state.connected")}</Chip>
      {/if}
      {#if editor.default}
        <Chip outline>{t("editors.state.default")}</Chip>
      {/if}
    </Stack>
    {#if lead?.key === "editors.row.snippet"}
      {@const [before, after] = aroundValue(leadText(lead), lead.snippet)}
      <Stack direction="row" align="baseline" gapCss="0">
        <Text size="caption" tone="di" truncate>{before}</Text>
        <Text size="xs" tone="di" mono truncate>{lead.snippet}</Text>
        <Text size="caption" tone="di" truncate>{after}</Text>
      </Stack>
    {:else if lead !== null}
      <Text size="caption" tone="di" truncate>{leadText(lead)}</Text>
    {/if}
    {#if copyFailed}
      <Text size="xs" tone="warn">{t("follow.copyFailed")}</Text>
    {/if}
    {#if problem !== undefined}
      <Text size="xs" tone="err">{problem}</Text>
    {/if}
  </Stack>
  <Stack direction="row" align="center" gapCss="var(--space-8)">
    {#if editor.state === "missing"}
      <Button variant="outline" size="sm" label={t("editors.install")} icon={Download} iconSize={13} disabled={disabled || installing} onclick={() => oninstall(editor)}>{installing ? t("editors.installing") : t("editors.install")}</Button>
    {/if}
    {#if editor.state === "manual" && editor.snippet !== null}
      <Button variant="outline" size="sm" label={t("editors.copy")} icon={Copy} iconSize={13} onclick={() => void copySnippet(editor.snippet ?? "")}>{copied ? t("editors.copied") : t("editors.copy")}</Button>
    {/if}
    {#if editor.state === "installed" || editor.state === "connected"}
      <ActionMenu fixed size="sm" glyphSize={14} width={240} label={t("editors.actions", { name: editor.name })} actions={[{ label: t("editors.choose"), disabled: disabled || editor.default, onselect: () => onchoose(editor.id) }]} />
    {/if}
  </Stack>
</Stack>
