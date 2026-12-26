<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, Stack, Text, TrashGlyph } from "../lib/ui";
import { formatDiskSize } from "../model/format";
import { pluralForm } from "../model/plural";
import {
  repoShortName,
  type UnsavedWork,
  unsavedWork,
  type WorktreeRow,
  worktreeKey,
  worktreeLocation,
  worktreeTarget,
} from "../model/worktrees";

interface Props {
  rows: readonly WorktreeRow[];
  merged: boolean;
  onconfirm: () => void;
  onclose: () => void;
}

let { rows, merged, onconfirm, onclose }: Props = $props();

const { language, t } = useLocale();
const form = $derived(pluralForm(language, rows.length));
const title = $derived(
  merged ? t(`worktrees.cleanup.title.${form}`, { count: rows.length }) : t("worktrees.removal.title"),
);

function factsOf(row: WorktreeRow): string {
  const size = row.size === null ? [] : [formatDiskSize(language, row.size)];
  return [repoShortName(row.repo), ...size].join(", ");
}

function workText(work: UnsavedWork): string {
  switch (work.kind) {
    case "dirty":
      return t("worktrees.removal.dirty");
    case "unpushed":
      return t(`worktrees.removal.unpushed.${pluralForm(language, work.count)}`, { count: work.count });
    case "ahead":
      return t(`worktrees.removal.ahead.${pluralForm(language, work.count)}`, { count: work.count, base: work.base });
  }
}
</script>

<Dialog {title} closeLabel={t("worktrees.removal.cancel")} {onclose}>
  <Stack direction="column" gapCss="var(--space-12)">
    <ul class="rows" aria-label={t("worktrees.removal.list")}>
      {#each rows as row (worktreeKey(row))}
        <li class="row">
          <Stack direction="row" gap={2} align="baseline" justify="between">
            <Text size="sm" tone="fg" mono wrap="anywhere">{worktreeTarget(row)}</Text>
            <Text size="xs" tone="di">{factsOf(row)}</Text>
          </Stack>
          <Text size="xs" tone="di" mono wrap="anywhere">{worktreeLocation(row)}</Text>
          {#each unsavedWork(row) as work (work.kind)}
            <Text size="sm" tone="warn">{workText(work)}</Text>
          {/each}
        </li>
      {/each}
    </ul>
    <Text as="p" size="sm" tone="mu">{t(form === "one" ? "worktrees.removal.whatOne" : "worktrees.removal.what")}</Text>
  </Stack>
  {#snippet footer()}
    <Button variant="ghost" size="sm" onclick={onclose}>{t("worktrees.removal.cancel")}</Button>
    <Button variant="danger" size="sm" icon={TrashGlyph} iconSize={13} onclick={onconfirm}>
      {t(`worktrees.removal.confirm.${form}`, { count: rows.length })}
    </Button>
  {/snippet}
</Dialog>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    max-height: 50vh;
    overflow-y: auto;
    list-style: none;
  }

  .row {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-8) 0;
  }

  .row + .row {
    border-top: 1px solid var(--line);
  }
</style>
