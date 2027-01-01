<script lang="ts">
import { useLocale } from "../i18n/context";
import { Text } from "../lib/ui";
import { judgeLearned } from "../model/skillActions";
import type { LibrarySkill } from "../model/skillLibrary";
import SkillFormDialog from "./SkillFormDialog.svelte";

interface Props {
  skill: LibrarySkill;
  online: boolean;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { skill, online, reload, onclose }: Props = $props();

const { language, t } = useLocale();
</script>

<SkillFormDialog
  title={t("skills.drop.title", { name: skill.label })}
  confirm={t("memory.skills.refuse")}
  danger
  {online}
  {reload}
  action={() => judgeLearned(skill.name, "refuse", language)}
  {onclose}
>
  <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.drop.why")}</Text>
</SkillFormDialog>
