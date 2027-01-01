<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Field, Select, Text, TextField } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import type { LibrarySkill } from "../model/skillLibrary";
import SkillFormDialog from "./SkillFormDialog.svelte";

interface Props {
  skill: LibrarySkill;
  agents: readonly AgentOption[];
  online: boolean;
  action: (agent: string | null, condition: string) => Promise<Failure | null>;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { skill, agents, online, action, reload, onclose }: Props = $props();

const { t } = useLocale();
const groups = $derived([
  {
    label: null,
    options: [
      { value: "", label: t("mcp.available.defaults") },
      ...agents.map(({ name }) => ({ value: name, label: name })),
    ],
  },
]);
let agent = $state("");
let typed = $state<string | null>(null);
const current = $derived(skill.uses.find((use) => use.agent === agent)?.condition ?? "");
const condition = $derived(typed ?? current);
</script>

<SkillFormDialog
  title={t("skills.condition.title", { name: skill.label })}
  confirm={t("skills.condition.confirm")}
  {online}
  {reload}
  action={() => action(agent === "" ? null : agent, condition)}
  {onclose}
>
  <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.condition.why")}</Text>
  <Field variant="form" term={t("skills.condition.for")}>
    <Select framed width="100%" label={t("skills.condition.for")} {groups} bind:value={() => agent, (next) => { agent = next; typed = null; }} />
  </Field>
  <Field variant="form" term={t("skills.condition.path")}>
    <TextField mono label={t("skills.condition.path")} placeholder={t("skills.condition.placeholder")} bind:value={() => condition, (next) => { typed = next; }} />
  </Field>
</SkillFormDialog>
