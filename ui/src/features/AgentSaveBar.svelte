<script lang="ts">
import { useLocale } from "../i18n/context";
import { Text } from "../lib/ui";
import { changedParts, changeLabel, refusalMessage } from "../model/agentFields";
import type { PendingProfile } from "../model/agentWorkbench.svelte";
import SaveBar from "./SaveBar.svelte";

interface Props {
  pending: PendingProfile;
  saving: boolean;
  oncancel: () => void;
  onsave: () => void;
}

let { pending, saving, oncancel, onsave }: Props = $props();

const { t } = useLocale();
const parts = $derived(changedParts(pending.edits));
</script>

<SaveBar dirty={pending.dirty} {saving} blocked={pending.problem !== null} {oncancel} {onsave}>
  {#if pending.refusal !== null}
    <Text size="sm" tone="err">
      {t("agents.profile.refused", {
        field: t(changeLabel(pending.refusal.edit)),
        reason: refusalMessage(pending.refusal.failure, t),
      })}
    </Text>
  {:else if pending.problem !== null}
    <Text size="sm" tone="err">{t(pending.problem)}</Text>
  {:else if parts.length > 0}
    <Text size="sm" tone="mu">
      {t(parts.length === 1 ? "agents.profile.changes.one" : "agents.profile.changes.many", {
        count: parts.length,
        fields: parts.map((part) => t(part)).join(", "),
      })}
    </Text>
  {/if}
</SaveBar>
