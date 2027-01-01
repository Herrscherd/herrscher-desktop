<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Field, TextArea, TextField } from "../lib/ui";
import { editSkill } from "../model/skillActions";
import type { LibrarySkill, SkillSheet } from "../model/skillLibrary";
import SkillFormDialog from "./SkillFormDialog.svelte";

interface Props {
  skill: LibrarySkill;
  sheet: SkillSheet;
  online: boolean;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { skill, sheet, online, reload, onclose }: Props = $props();

const { language, t } = useLocale();
const opened = untrack(() => ({ version: sheet.version, body: sheet.body }));
let body = $state(opened.body);
let note = $state("");
</script>

<SkillFormDialog
  title={t("skills.edit.title", { name: skill.label })}
  confirm={t("skills.edit.confirm")}
  ready={body.trim() !== "" && body !== opened.body}
  {online}
  {reload}
  action={() => editSkill(skill.name, opened.version, body, note, language)}
  {onclose}
>
  <Field variant="form" term={t("skills.form.body")}>
    <TextArea framed label={t("skills.form.body")} placeholder={t("skills.form.bodyPlaceholder")} bind:value={body} focusOnMount />
  </Field>
  <Field variant="form" term={t("skills.form.note")}>
    <TextField label={t("skills.form.note")} placeholder={t("skills.form.optional")} bind:value={note} />
  </Field>
</SkillFormDialog>
