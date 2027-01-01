<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Text } from "../lib/ui";
import { promoteSkill, shareSkill } from "../model/skillActions";
import type { SkillBoard } from "../model/skillBoard";
import { type LibrarySkill, parseOwner } from "../model/skillLibrary";
import { isLearned, type OwnerChoice, ownerGroups } from "../model/skillView";
import SkillFormDialog from "./SkillFormDialog.svelte";
import SkillOwnerSelect from "./SkillOwnerSelect.svelte";

interface Props {
  skill: LibrarySkill;
  board: SkillBoard;
  choice: OwnerChoice;
  online: boolean;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { skill, board, choice, online, reload, onclose }: Props = $props();

const { language, t } = useLocale();
const learned = $derived(isLearned(skill));
let owner = $state(untrack(() => ownerGroups(board, [choice], t)[0]?.options[0]?.value ?? ""));
const target = $derived(parseOwner(owner));
</script>

<SkillFormDialog
  title={t(learned ? "skills.promote.title" : "skills.share.title", { name: skill.label })}
  confirm={t(learned ? "skills.promote.confirm" : "skills.share.confirm")}
  ready={target !== null}
  {online}
  {reload}
  action={async () => {
    if (target === null) {
      return null;
    }
    return learned ? promoteSkill(skill.name, target, language) : shareSkill(skill.name, target, language);
  }}
  {onclose}
>
  <Text as="p" size="sm" tone="mu" wrap="words">{t(learned ? "skills.promote.why" : `skills.share.why.${choice}`)}</Text>
  {#if choice !== "me"}
    <SkillOwnerSelect {board} choices={[choice]} bind:value={owner} />
  {/if}
</SkillFormDialog>
