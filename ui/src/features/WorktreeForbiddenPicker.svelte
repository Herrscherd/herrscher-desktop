<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, GitBranch, Picker, Plus, RemovableChip, Stack, TextField } from "../lib/ui";
import { forbiddenWith } from "../model/worktreeRules";

interface Props {
  patterns: readonly string[];
  busy: boolean;
  onchange: (forbidden: string[]) => Promise<boolean>;
}

let { patterns, busy, onchange }: Props = $props();

const { t } = useLocale();
let open = $state(false);
let typed = $state("");
const next = $derived(forbiddenWith(patterns, typed));

async function add(event: SubmitEvent) {
  event.preventDefault();
  if (next !== null && !busy && (await onchange(next))) {
    typed = "";
  }
}

function remove(pattern: string) {
  void onchange(patterns.filter((kept) => kept !== pattern));
}
</script>

<Picker
  glyph={Plus}
  label={t("worktrees.rules.forbidden")}
  triggerLabel={t("worktrees.rules.forbidden.edit")}
  bind:open
  width={280}
  align="end"
  padded
>
  {#snippet panel()}
    <Stack direction="column" gapCss="var(--space-10)">
      <Stack direction="row" gapCss="var(--space-6)" wrap>
        {#each patterns as pattern (pattern)}
          <RemovableChip
            glyph={GitBranch}
            label={pattern}
            removeLabel={t("worktrees.rules.forbidden.remove", { pattern })}
            disabled={busy || patterns.length === 1}
            onremove={() => remove(pattern)}
          />
        {/each}
      </Stack>
      <form onsubmit={add}>
        <Stack direction="row" gap={2} align="center">
          <Stack grow>
            <TextField
              mono="fine"
              focusOnMount
              label={t("worktrees.rules.forbidden.pattern")}
              placeholder={t("worktrees.rules.forbidden.placeholder")}
              bind:value={typed}
            />
          </Stack>
          <Button variant="secondary" size="sm" type="submit" disabled={next === null || busy}>{t("worktrees.rules.forbidden.add")}</Button>
        </Stack>
      </form>
    </Stack>
  {/snippet}
</Picker>
