<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  ArrowDown,
  ArrowUp,
  Button,
  IconButton,
  Notice,
  SettingRow,
  Stack,
  Switch,
  Text,
  TextField,
} from "../lib/ui";
import {
  type BuiltinShortcutId,
  builtinShortcutIds,
  builtinShortcutTargets,
} from "../model/commandShortcuts";
import { type BuiltinNotice, builtinNotices } from "../model/notifications";
import { maxLayouts, type ProfileIssue } from "../model/profile";
import type { Registry } from "../model/registry.svelte";
import { canonicalShortcut, shortcutConflicts } from "../model/shortcuts";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const { t } = useLocale();
const platform = globalThis.navigator?.platform ?? "";
const shortcutLabels: Record<BuiltinShortcutId, MessageKey> = {
  palette: "shortcuts.palette",
  focus: "shortcuts.focus",
};
const targets = $derived(builtinShortcutTargets(platform, registry.shortcuts));
const conflicting = $derived(shortcutConflicts(targets));
let drafts = $state<Record<BuiltinShortcutId, string>>({ palette: "", focus: "" });
let problem = $state<{ id: string; kind: "invalid" | "conflict" } | null>(null);
const issueLabels: Record<ProfileIssue, MessageKey> = {
  corrupt: "profile.issue.corrupt",
  tooLarge: "profile.issue.tooLarge",
  future: "profile.issue.future",
};
const builtinNoticeLabels: Record<BuiltinNotice, MessageKey> = {
  approval: "notices.builtin.approval",
  "send.failed": "notices.builtin.sendFailed",
  "send.refused": "notices.builtin.sendRefused",
};
let layoutName = $state("");
const layoutFull = $derived(registry.layouts.length >= maxLayouts);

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

function saveLayout() {
  if (!registry.canSaveLayout(layoutName)) {
    return;
  }
  void registry.saveLayout(layoutName);
  layoutName = "";
}
</script>

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={2}>
    <Text as="h3" size="sm" weight={600}>{t("shortcuts.title")}</Text>
    <Text size="xs" tone="mu">{t("shortcuts.description")}</Text>
  </Stack>
  {#each builtinShortcutIds as id (id)}
    <SettingRow title={t(shortcutLabels[id])}>
      {#snippet control()}
        <Stack direction="row" gap={2} align="center">
          <TextField
            bind:value={drafts[id]}
            label={t(shortcutLabels[id])}
            placeholder={shortcutOf(id) ?? t("shortcuts.none")}
            compact
          />
          <Button variant="secondary" size="sm" onclick={() => saveShortcut(id)}>{t("shortcuts.save")}</Button>
        </Stack>
      {/snippet}
    </SettingRow>
  {/each}
  {#if problem !== null}
    <Notice lead={problem.kind === "invalid" ? t("shortcuts.invalid") : t("shortcuts.conflict")} />
  {/if}
  {#if conflicting.length > 0 && problem === null}
    <Notice lead={t("shortcuts.conflict")} />
  {/if}

  <Stack direction="column" gap={2}>
    <Text as="h3" size="sm" weight={600}>{t("widgets.title")}</Text>
    <Text size="xs" tone="mu">{t("widgets.description")}</Text>
  </Stack>
  {#each registry.orderedWidgets as widget (widget.key)}
    <SettingRow title={widget.title}>
      {#snippet control()}
        <Stack direction="row" gap={2} align="center">
          <IconButton glyph={ArrowUp} label={t("arrange.up")} onclick={() => void registry.moveWidget(widget.key, -1)} />
          <IconButton glyph={ArrowDown} label={t("arrange.down")} onclick={() => void registry.moveWidget(widget.key, 1)} />
          <Switch
            checked={!registry.profile.widgets.hidden.includes(widget.key)}
            label={widget.title}
            onchange={(shown) => void registry.setWidgetHidden(widget.key, !shown)}
          />
        </Stack>
      {/snippet}
    </SettingRow>
  {:else}
    <Text size="xs" tone="di">{t("widgets.empty")}</Text>
  {/each}

  <Stack direction="column" gap={2}>
    <Text as="h3" size="sm" weight={600}>{t("notices.title")}</Text>
    <Text size="xs" tone="mu">{t("notices.description")}</Text>
  </Stack>
  {#each builtinNotices as category (category)}
    <SettingRow title={t(builtinNoticeLabels[category])}>
      {#snippet control()}
        <Switch
          checked={!registry.mutedNotices.includes(category)}
          label={t(builtinNoticeLabels[category])}
          onchange={(on) => void registry.setNoticeMuted(category, !on)}
        />
      {/snippet}
    </SettingRow>
  {/each}
  {#each registry.notices as notice (notice.key)}
    <SettingRow title={notice.label}>
      {#snippet control()}
        <Switch
          checked={!registry.mutedNotices.includes(notice.key)}
          label={notice.label}
          onchange={(on) => void registry.setNoticeMuted(notice.key, !on)}
        />
      {/snippet}
    </SettingRow>
  {:else}
    <Text size="xs" tone="di">{t("notices.empty")}</Text>
  {/each}

  <Stack direction="column" gap={2}>
    <Text as="h3" size="sm" weight={600}>{t("layouts.title")}</Text>
    <Text size="xs" tone="mu">{t("layouts.description")}</Text>
  </Stack>
  <Stack direction="row" gap={2} align="center">
    <TextField bind:value={layoutName} label={t("layouts.name")} placeholder={t("layouts.name")} compact />
    <Button variant="secondary" size="sm" disabled={!registry.canSaveLayout(layoutName)} onclick={saveLayout}>{t("layouts.save")}</Button>
  </Stack>
  {#if registry.profileIssue !== null}
    <Notice lead={t(issueLabels[registry.profileIssue])} />
    {#if registry.profileIssue !== "future"}
      <Button variant="secondary" size="sm" onclick={() => void registry.resetProfile()}>{t("profile.reset")}</Button>
    {/if}
  {/if}
  {#if registry.profileRefused}
    <Notice lead={t("profile.refused")} />
  {/if}
  {#if layoutFull}
    <Notice lead={t("layouts.full")} />
  {/if}
  {#each registry.layouts as layout (layout.name)}
    <SettingRow title={layout.name}>
      {#snippet control()}
        <Stack direction="row" gap={2} align="center">
          <Button variant="ghost" size="sm" onclick={() => void registry.recallLayout(layout.name)}>{t("layouts.recall")}</Button>
          <Button variant="ghost" size="sm" onclick={() => void registry.deleteLayout(layout.name)}>{t("layouts.delete")}</Button>
        </Stack>
      {/snippet}
    </SettingRow>
  {:else}
    <Text size="xs" tone="di">{t("layouts.empty")}</Text>
  {/each}
</Stack>
