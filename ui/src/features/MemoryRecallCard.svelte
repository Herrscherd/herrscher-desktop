<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Progress, SettingRow, Switch, TextField } from "../lib/ui";
import { DraftText } from "../model/draftText.svelte";
import { budgetUse, countText, type MemoryRecall, type RecallSetting } from "../model/memoryRecall";

export type RecallProblem = RecallSetting | "learn";

interface Props {
  recall: MemoryRecall | null;
  learns: boolean | null;
  frozen: boolean;
  problemOf: (setting: RecallProblem) => string | undefined;
  onrecall: (setting: RecallSetting, typed: string) => Promise<boolean>;
  onlearn: (enabled: boolean) => void;
}

let { recall, learns, frozen, problemOf, onrecall, onlearn }: Props = $props();

const { language, t } = useLocale();
const use = $derived(recall === null ? null : budgetUse(recall));
const items = new DraftText(
  () => countText(recall?.items ?? null, language),
  (typed) => onrecall("items", typed),
);
const budget = new DraftText(
  () => (recall?.budgetTokens ? t("memory.recall.tokens", { count: countText(recall.budgetTokens, language) }) : ""),
  (typed) => onrecall("budget", typed),
);
</script>

<Card bare clip fid="memory-recall">
  <SettingRow wrap title={t("memory.recall.items")} description={t("memory.recall.itemsWhat")} problem={problemOf("items")} problemId="memory-items-problem">
    {#snippet control()}
      <TextField
        airy
        tabular
        inset="var(--space-9)"
        width="var(--size-64)"
        inputmode="decimal"
        label={t("memory.recall.items")}
        placeholder={t("memory.recall.unset")}
        readonly={frozen}
        invalid={problemOf("items") !== undefined}
        describedby="memory-items-problem"
        bind:value={items.text}
        onblur={() => void items.commit()}
      />
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("memory.recall.budget")} description={t("memory.recall.budgetWhat")} problem={problemOf("budget")} problemId="memory-budget-problem">
    {#snippet control()}
      {#if use !== null}
        <Progress fill="mu" width={100} value={use} label={t("memory.recall.used")} />
      {/if}
      <TextField
        airy
        tabular
        inset="var(--space-9)"
        width="var(--size-96)"
        label={t("memory.recall.budget")}
        placeholder={t("memory.recall.unset")}
        readonly={frozen}
        invalid={problemOf("budget") !== undefined}
        describedby="memory-budget-problem"
        bind:value={budget.text}
        onblur={() => void budget.commit()}
      />
    {/snippet}
  </SettingRow>
  <SettingRow divided title={t("memory.learn.title")} description={t("memory.learn.intro")} problem={problemOf("learn")} problemId="memory-learn-problem">
    {#snippet control()}
      {#if learns !== null}
        <Switch label={t("memory.learn.label")} disabled={frozen} bind:checked={() => learns, (enabled) => onlearn(enabled)} />
      {/if}
    {/snippet}
  </SettingRow>
</Card>
