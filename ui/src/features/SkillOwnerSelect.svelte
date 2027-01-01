<script lang="ts">
import { useLocale } from "../i18n/context";
import { Field, Select, Text } from "../lib/ui";
import type { SkillBoard } from "../model/skillBoard";
import { type OwnerChoice, ownerGroups } from "../model/skillView";

interface Props {
  board: Pick<SkillBoard, "projects" | "organisations">;
  choices: readonly OwnerChoice[];
  value: string;
}

let { board, choices, value = $bindable() }: Props = $props();

const { t } = useLocale();
const groups = $derived(ownerGroups(board, choices, t));
const empty = $derived(groups.every((group) => group.options.length === 0));
</script>

<Field variant="form" term={t("skills.form.owner")}>
  {#if empty}
    <Text size="sm" tone="mu" wrap="words">{t("skills.form.noOwner")}</Text>
  {:else}
    <Select framed width="100%" label={t("skills.form.owner")} {groups} bind:value />
  {/if}
</Field>
