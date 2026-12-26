<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, Preformatted, Segmented, SourceEditor, Stack, Text, Toolbar } from "../lib/ui";
import { changedLines } from "../model/agentSoul";

interface Props {
  name: string;
  saved: string;
  soul: string;
  savable: boolean;
  cancellable: boolean;
  saving: boolean;
  savedBelow: boolean;
  onchange: (soul: string) => void;
  oncancel: () => void;
  onsave: () => void;
}

type Mode = "edit" | "preview";

let { name, saved, soul, savable, cancellable, saving, savedBelow, onchange, oncancel, onsave }: Props = $props();

const { t } = useLocale();
let mode = $state<Mode>("edit");

const changed = $derived(changedLines(saved, soul));
const modes = $derived<{ value: Mode; label: string }[]>([
  { value: "edit", label: t("agents.soul.edit") },
  { value: "preview", label: t("agents.soul.preview") },
]);

function changedLabel(count: number): string {
  return t(count === 1 ? "agents.soul.changed.one" : "agents.soul.changed.many", { count });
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
      {changed}
      mockupGutter
      {onchange}
    />
  {:else}
    <Preformatted text={soul} />
  {/if}
</Stack>
