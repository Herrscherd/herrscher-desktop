<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Frozen, Notice, SettingRow, TextField } from "../lib/ui";
import { shortcutLabelOf } from "../model/actions";
import {
  type BuiltinShortcutId,
  builtinShortcutIds,
  builtinShortcutTargets,
} from "../model/commandShortcuts";
import type { Registry } from "../model/registry.svelte";
import { canonicalShortcut, shortcutConflicts } from "../model/shortcuts";
import SettingsPage from "./SettingsPage.svelte";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const { t } = useLocale();
const platform = globalThis.navigator?.platform ?? "";
const targets = $derived(builtinShortcutTargets(platform, registry.shortcuts));
const conflicting = $derived(shortcutConflicts(targets));
let drafts = $state<Record<BuiltinShortcutId, string>>(
  Object.fromEntries(builtinShortcutIds.map((id) => [id, ""])) as Record<BuiltinShortcutId, string>,
);
let problem = $state<{ id: string; kind: "invalid" | "conflict" } | null>(null);

function shortcutOf(id: string): string | null {
  return targets.find((target) => target.id === id)?.shortcut ?? null;
}

function saveShortcut(id: BuiltinShortcutId) {
  const draft = (drafts[id] ?? "").trim();
  if (draft === "") {
    problem = null;
    void registry.setShortcut(id, null);
    return;
  }
  const canonical = canonicalShortcut(draft);
  if (canonical === null) {
    problem = { id, kind: "invalid" };
    return;
  }
  const candidate = targets.map((target) => (target.id === id ? { id, shortcut: canonical } : target));
  if (shortcutConflicts(candidate).includes(id)) {
    problem = { id, kind: "conflict" };
    return;
  }
  problem = null;
  void registry.setShortcut(id, canonical);
  drafts[id] = "";
}
</script>

<SettingsPage title={t("shortcuts.title")} description={t("shortcuts.description")}>
  {#if registry.ignoredShortcuts.length > 0}
    <Notice lead={t("profile.shortcutsIgnored", { ids: registry.ignoredShortcuts.join(", ") })} />
  {/if}
  {#if registry.profileRefused}
    <Notice lead={t("profile.refused")} />
  {/if}
  <Frozen frozen={!registry.persistent}>
    <Card bare>
      {#each builtinShortcutIds as id, index (id)}
        <SettingRow title={t(shortcutLabelOf(id))} divided={index > 0}>
          {#snippet control()}
            <TextField
              bind:value={drafts[id]}
              label={t(shortcutLabelOf(id))}
              placeholder={shortcutOf(id) ?? t("shortcuts.none")}
              width="var(--size-140)"
            />
            <Button variant="outline" size="sm" onclick={() => saveShortcut(id)}>{t("shortcuts.save")}</Button>
          {/snippet}
        </SettingRow>
      {/each}
    </Card>
  </Frozen>
  {#if problem !== null}
    <Notice lead={problem.kind === "invalid" ? t("shortcuts.invalid") : t("shortcuts.conflict")} />
  {:else if conflicting.length > 0}
    <Notice lead={t("shortcuts.conflict")} />
  {/if}
</SettingsPage>
