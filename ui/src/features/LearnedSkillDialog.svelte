<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, Preformatted, Spacer, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { formatDateTime } from "../model/format";
import { readSkillText } from "../model/learnedSkillReview";
import type { SkillOption } from "../model/skills";
import DaemonSection from "./DaemonSection.svelte";

interface Props {
  skill: SkillOption;
  readsSkills: boolean;
  online: boolean;
  onclose: () => void;
}

let { skill, readsSkills, online, onclose }: Props = $props();

const { language, t } = useLocale();
const body = daemonResource<string | null>(
  async () => (readsSkills ? readSkillText(skill.name, language) : { ok: true, value: null }),
  { online: () => online },
);
const facts = $derived(
  [
    skill.owner === "" ? "" : t("memory.skills.agent", { agent: skill.owner }),
    skill.lastSeen === null ? t("memory.skills.neverUsed") : t("memory.skills.lastUsed", { when: formatDateTime(language, skill.lastSeen) }),
  ]
    .filter((fact) => fact !== "")
    .join(" · "),
);
</script>

<Dialog compact title={skill.label} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack gapCss="var(--space-12)">
    {#if skill.description !== ""}
      <Text as="p" size="sm" tone="mu" wrap="words">{skill.description}</Text>
    {/if}
    <Text as="p" size="sm" tone="di" numeric>{facts}</Text>
    <DaemonSection resource={body} loadingKey="memory.skills.loading" offlineKey="memory.skills.offline" lineSize="sm">
      {#snippet content(text)}
        {#if text === null}
          <Text as="p" size="sm" tone="mu">{t("memory.skills.unreadable")}</Text>
        {:else}
          <Preformatted {text} />
        {/if}
      {/snippet}
    </DaemonSection>
  </Stack>
  {#snippet footer()}
    <Spacer />
    <Button variant="outline" size="sm" onclick={onclose}>{t("memory.note.close")}</Button>
  {/snippet}
</Dialog>
