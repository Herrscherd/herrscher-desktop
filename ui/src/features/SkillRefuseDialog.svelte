<script lang="ts">
import { useLocale } from "../i18n/context";
import { Field, Text, TextArea } from "../lib/ui";
import { refuseProposal } from "../model/skillActions";
import type { SkillProposal } from "../model/skillProposals";
import SkillFormDialog from "./SkillFormDialog.svelte";

interface Props {
  proposal: SkillProposal;
  label: string;
  online: boolean;
  reload: () => Promise<unknown>;
  onclose: () => void;
}

let { proposal, label, online, reload, onclose }: Props = $props();

const { language, t } = useLocale();
let reason = $state("");
</script>

<SkillFormDialog
  title={t("skills.refuse.title", { name: label })}
  confirm={t("skills.refuse.confirm")}
  danger
  {online}
  {reload}
  action={() => refuseProposal(proposal.skill, proposal.id, reason, language)}
  {onclose}
>
  <Text as="p" size="sm" tone="mu" wrap="words">{t("skills.refuse.why", { author: proposal.author })}</Text>
  <Field variant="form" term={t("skills.refuse.reason")}>
    <TextArea framed label={t("skills.refuse.reason")} placeholder={t("skills.form.optional")} bind:value={reason} />
  </Field>
</SkillFormDialog>
