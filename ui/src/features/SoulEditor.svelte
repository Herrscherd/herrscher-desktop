<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, Preformatted, Segmented, SourceEditor, Stack, Text, Toolbar } from "../lib/ui";
import { refusalMessage } from "../model/agentFields";
import { changedLines, saveSoul } from "../model/agentSoul";

interface Props {
  name: string;
  soul: string;
  onsaved: () => void;
}

type Mode = "edit" | "preview";

let { name, soul, onsaved }: Props = $props();

const { language, t } = useLocale();
let saved = $state("");
let draft = $state("");
let mode = $state<Mode>("edit");
let saving = $state(false);
let refusal = $state<string | null>(null);

$effect(() => {
  saved = soul;
  draft = soul;
});

const changed = $derived(changedLines(saved, draft));
const dirty = $derived(draft !== saved);
const modes = $derived<{ value: Mode; label: string }[]>([
  { value: "edit", label: t("agents.soul.edit") },
  { value: "preview", label: t("agents.soul.preview") },
]);

function changedLabel(count: number): string {
  return t(count === 1 ? "agents.soul.changed.one" : "agents.soul.changed.many", { count });
}

function cancel() {
  draft = saved;
  refusal = null;
}

async function save() {
  saving = true;
  refusal = null;
  const outcome = await saveSoul(name, draft, language);
  saving = false;
  if (outcome.ok) {
    saved = draft;
    onsaved();
    return;
  }
  refusal = refusalMessage(outcome, t);
}
</script>

<Stack direction="column" grow>
  <Toolbar label={t("agents.soul.file")} fid="agent-soul-bar">
    <Stack direction="row" gap={2} align="center" grow>
      <Text mono size="sm" lineHeight="var(--lh-17-4)" tone="fg">{t("agents.soul.file")}</Text>
      {#if changed.length > 0}
        <Chip tone="ok" size="xs">{changedLabel(changed.length)}</Chip>
      {/if}
    </Stack>
    <Segmented label={t("agents.soul.modeLabel")} options={modes} value={mode} boxedLabels onselect={(next) => { mode = next; }} />
    <Button variant="ghost" size="sm" loose disabled={!dirty || saving} onclick={cancel}>{t("agents.soul.cancel")}</Button>
    <Button variant="primary" size="sm" loose disabled={!dirty || saving} onclick={save} fid="agent-soul-save">
      {saving ? t("agents.soul.saving") : t("agents.soul.save")}
    </Button>
  </Toolbar>
  {#if refusal !== null}
    <Text tone="err" size="xs">{refusal}</Text>
  {/if}
  {#if mode === "edit"}
    <SourceEditor
      label={t("agents.soul.editorLabel", { name })}
      value={draft}
      changed={changed}
      mockupGutter
      onchange={(next) => {
        draft = next;
      }}
    />
  {:else}
    <Preformatted text={draft} />
  {/if}
</Stack>
