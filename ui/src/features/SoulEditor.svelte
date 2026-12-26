<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Chip,
  FilePenLine,
  Icon,
  Kbd,
  Segmented,
  SourceEditor,
  Stack,
  Text,
  Toolbar,
} from "../lib/ui";
import { soulChange, soulLines } from "../model/agentSoul";
import type { AgentStudio } from "../model/agentStudio";
import MarkdownBlocks from "./MarkdownBlocks.svelte";
import SoulHistory from "./SoulHistory.svelte";
import SoulPrompt from "./SoulPrompt.svelte";

interface Props {
  name: string;
  saved: string;
  soul: string;
  studio: AgentStudio;
  online: boolean;
  savable: boolean;
  cancellable: boolean;
  saving: boolean;
  savedBelow: boolean;
  compact: boolean;
  onchange: (soul: string) => void;
  oncancel: () => void;
  onsave: () => void;
  shared?: Snippet | undefined;
  notice?: Snippet | undefined;
}

type Mode = "edit" | "preview" | "history";

let {
  name,
  saved,
  soul,
  studio,
  online,
  savable,
  cancellable,
  saving,
  savedBelow,
  compact,
  onchange,
  oncancel,
  onsave,
  shared = undefined,
  notice = undefined,
}: Props = $props();

const { t } = useLocale();
let mode = $state<Mode>("edit");
let prompt: SoulPrompt | undefined = $state();

const change = $derived(soulChange(saved, soul));
const modes = $derived<{ value: Mode; label: string }[]>([
  { value: "edit", label: t("agents.soul.edit") },
  { value: "preview", label: t("agents.soul.preview") },
  { value: "history", label: t("agents.soul.history") },
]);

function replaceSoul(next: string) {
  onchange(next);
  mode = "edit";
}

function reachPrompt(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "i") {
    event.preventDefault();
    prompt?.focus();
  }
}
</script>

<svelte:window onkeydown={reachPrompt} />

<Stack direction="column" grow>
  <Toolbar label={t("agents.soul.file")} dense wrap={compact} fid="agent-soul-bar">
    <Icon glyph={FilePenLine} size={14} tone="mu" />
    <Text mono size="sm" lineHeight="var(--lh-17-4)" tone="fg">{t("agents.soul.file")}</Text>
    <Stack direction="row" align="center" grow minWidthCss="max-content">
      {#if change.count > 0}
        <Chip tone="ok" size="xs">
          {t(change.count === 1 ? "agents.soul.changed.one" : "agents.soul.changed.many", { count: change.count })}
        </Chip>
      {/if}
    </Stack>
    <Segmented label={t("agents.soul.modeLabel")} options={modes} value={mode} boxedLabels onselect={(next) => { mode = next; }} />
    {#if !savedBelow}
      <Button variant="ghost" size="sm" loose disabled={!cancellable} onclick={oncancel}>{t("agents.soul.cancel")}</Button>
      <Button variant="primary" size="sm" loose disabled={!savable} onclick={onsave} fid="agent-soul-save">
        {saving ? t("agents.soul.saving") : t("agents.soul.save")}
      </Button>
    {/if}
  </Toolbar>
  {#if mode === "edit"}
    <SourceEditor
      label={t("agents.soul.editorLabel", { name })}
      value={soul}
      lines={soulLines(soul)}
      changed={change.lines}
      {onchange}
      children={shared}
    />
  {:else if mode === "preview"}
    <Stack direction="column" grow scrollY paddingCss="var(--space-14) var(--space-16)">
      <MarkdownBlocks source={soul} />
    </Stack>
  {:else}
    <Stack direction="column" grow scrollY>
      <SoulHistory {name} current={soul} {studio} {online} onrestore={replaceSoul} />
    </Stack>
  {/if}
  {@render notice?.()}
  <SoulPrompt
    bind:this={prompt}
    {soul}
    {studio}
    label={t("agents.soul.rewrite")}
    placeholder={t("agents.soul.rewritePlaceholder")}
    unavailable={t("agents.soul.rewriteUnavailable")}
    onsoul={replaceSoul}
    fid="agent-soul-prompt"
  >
    <Stack direction="row" align="center" gapCss="var(--space-10)">
      <Kbd>{t("keys.ctrl")}</Kbd><Kbd>I</Kbd>
    </Stack>
  </SoulPrompt>
</Stack>
