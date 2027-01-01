<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Field, Fields, Text } from "../lib/ui";
import { formatDateTime } from "../model/format";
import type { LibrarySkill } from "../model/skillLibrary";
import { foundStateKey } from "../model/skillSources";
import { skillOriginText, skillStateKey } from "../model/skills";

interface Props {
  skill: LibrarySkill;
}

let { skill }: Props = $props();

const { language, t } = useLocale();
const rested = $derived(skill.state !== "" && skill.state !== "active");
</script>

<Fields title={t("skills.details")} fid="skill-meta">
  <Field variant="row" term={t("skills.field.state")}>
    <Chip size="xs" tone={rested ? "warn" : "ok"}>{t(skillStateKey(skill.state))}</Chip>
  </Field>
  {#if skill.origin !== ""}
    <Field variant="row" term={t("skills.field.origin")}>{skillOriginText(skill.origin, t)}</Field>
  {/if}
  {#if skill.approved !== null}
    <Field variant="row" term={t("skills.field.sharing")}>{t(skill.approved ? "skills.sharing.approved" : "skills.sharing.private")}</Field>
  {/if}
  {#if skill.owner !== ""}
    <Field variant="row" term={t("skills.field.agent")}>{skill.owner}</Field>
  {/if}
  {#if skill.lastSeen !== null}
    <Field variant="row" term={t("skills.field.lastUsed")}>
      <Text size="sm" numeric wrap="nowrap" fid="skill-date">{formatDateTime(language, skill.lastSeen)}</Text>
    </Field>
  {/if}
  {#each skill.copies.filter((copy) => copy.state !== "" && copy.path !== "") as copy (copy.path)}
    <Field variant="row" term={t("skills.field.copy", { state: t(foundStateKey(copy.state)) })}>
      <Text size="sm" mono truncate title={copy.path}>{copy.path}</Text>
    </Field>
  {/each}
  {#if skill.path !== ""}
    <Field variant="row" term={t("skills.field.path")}>
      <Text size="sm" mono truncate title={skill.path} fid="skill-detail-path">{skill.path}</Text>
    </Field>
  {/if}
</Fields>
