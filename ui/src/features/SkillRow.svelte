<script lang="ts">
import { useLocale } from "../i18n/context";
import { ListItem, Monogram, Stack, Text } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { compactCount } from "../model/mcpServers";
import type { LibrarySkill } from "../model/skillLibrary";
import type { SkillProposal } from "../model/skillProposals";
import { agentsText, signInitials, signTint, skillMark, skillPlace } from "../model/skillView";
import SkillMarkChip from "./SkillMarkChip.svelte";

interface Props {
  skill: LibrarySkill;
  qualifier: string;
  agents: readonly AgentOption[];
  proposal: SkillProposal | null;
  active: boolean;
  onclick: () => void;
}

let { skill, qualifier, agents, proposal, active, onclick }: Props = $props();

const { language, t } = useLocale();
</script>

<ListItem flush {active} height="var(--size-52)" {onclick}>
  <Stack direction="row" gap={3} align="center" paddingCss="0 var(--space-4)">
    <Monogram letter={signInitials(skill)} size="lg" tone="skill" tint={signTint(skill)} />
    <Stack direction="column" grow gapCss="var(--space-3)">
      <Stack direction="row" gap={2} align="center">
        <Text size="base" weight={500} tone="fg" truncate minWidth="0" leading="tight">{skill.label}</Text>
        <SkillMarkChip mark={skillMark(skill, proposal)} />
      </Stack>
      <Text size="caption" tone="di" truncate leading="tight">{skillPlace(skill, qualifier, t)}</Text>
    </Stack>
    <Stack direction="column" gap={1} align="end" minWidthCss="max-content">
      <Text size="xs" tone="di" wrap="nowrap">{agentsText(skill, agents, language, t)}</Text>
      {#if skill.menuTokens !== null}
        <Text size="xs" tone="mu" numeric wrap="nowrap">{t("skills.tokens", { tokens: compactCount(language, skill.menuTokens, t) })}</Text>
      {/if}
    </Stack>
  </Stack>
</ListItem>
