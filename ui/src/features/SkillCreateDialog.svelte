<script lang="ts">
import { useLocale } from "../i18n/context";
import { Field, TextArea, TextField } from "../lib/ui";
import { createSkill } from "../model/skillActions";
import type { SkillBoard } from "../model/skillBoard";
import { parseOwner } from "../model/skillLibrary";
import SkillFormDialog from "./SkillFormDialog.svelte";
import SkillOwnerSelect from "./SkillOwnerSelect.svelte";

interface Props {
  board: SkillBoard;
  online: boolean;
  reload: () => Promise<unknown>;
  oncreated: (name: string) => void;
  onclose: () => void;
}

let { board, online, reload, oncreated, onclose }: Props = $props();

const { language, t } = useLocale();
let name = $state("");
let owner = $state("me");
let body = $state("");
let note = $state("");
const target = $derived(parseOwner(owner));
</script>

<SkillFormDialog
  title={t("skills.open.create")}
  confirm={t("skills.create.confirm")}
  ready={name.trim() !== "" && body.trim() !== "" && target !== null}
  {online}
  {reload}
  action={async () => (target === null ? null : createSkill({ name, owner: target, note, body }, language))}
  ondone={() => oncreated(name.trim())}
  {onclose}
>
  <Field variant="form" term={t("skills.form.name")}>
    <TextField label={t("skills.form.name")} placeholder={t("skills.form.namePlaceholder")} bind:value={name} focusOnMount />
  </Field>
  <SkillOwnerSelect {board} choices={["me", "project", "org"]} bind:value={owner} />
  <Field variant="form" term={t("skills.form.body")}>
    <TextArea framed label={t("skills.form.body")} placeholder={t("skills.form.bodyPlaceholder")} bind:value={body} />
  </Field>
  <Field variant="form" term={t("skills.form.note")}>
    <TextField label={t("skills.form.note")} placeholder={t("skills.form.optional")} bind:value={note} />
  </Field>
</SkillFormDialog>
