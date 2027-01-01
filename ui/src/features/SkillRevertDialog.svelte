<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Field, Select, Text, TextField } from "../lib/ui";
import { revertSkill } from "../model/skillActions";
import type { LibrarySkill, SkillVersion } from "../model/skillLibrary";
import { localDay, versionText } from "../model/skillView";
import SkillFormDialog from "./SkillFormDialog.svelte";

interface Props {
  skill: LibrarySkill;
  earlier: readonly SkillVersion[];
  online: boolean;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { skill, earlier, online, reload, onclose }: Props = $props();

const { language, t } = useLocale();
let target = $state(untrack(() => String(earlier[0]?.number ?? "")));
let note = $state("");
const chosen = $derived(earlier.find((version) => String(version.number) === target));
const groups = $derived([
  {
    label: null,
    options: earlier.map(({ number, at, author }) => ({
      value: String(number),
      label: t(author === "" ? "skills.history.entry" : "skills.history.signed", {
        version: versionText(number, t),
        day: localDay(at),
        author,
      }),
    })),
  },
]);
</script>

<SkillFormDialog
  title={t("skills.revert.title", { name: skill.label })}
  confirm={t("skills.revert.confirm")}
  ready={chosen !== undefined}
  {online}
  {reload}
  action={async () => (chosen === undefined ? null : revertSkill(skill.name, chosen.number, note, language))}
  {onclose}
>
  <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.revert.why")}</Text>
  <Field variant="form" term={t("skills.revert.version")}>
    <Select framed width="100%" label={t("skills.revert.version")} {groups} bind:value={target} />
  </Field>
  {#if chosen !== undefined && chosen.note !== ""}
    <Text as="p" size="sm" tone="tx" wrap="words">{chosen.note}</Text>
  {/if}
  <Field variant="form" term={t("skills.form.note")}>
    <TextField label={t("skills.form.note")} placeholder={t("skills.form.optional")} bind:value={note} />
  </Field>
</SkillFormDialog>
