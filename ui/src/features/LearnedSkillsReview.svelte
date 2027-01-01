<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, FileText, Icon, LogoTile, Sparkles, Stack, Text } from "../lib/ui";
import { proposalText, type SkillVerdict } from "../model/learnedSkillReview";
import type { SkillOption } from "../model/skills";

interface Props {
  skills: readonly SkillOption[];
  qualifiers: ReadonlyMap<string, string>;
  frozen: boolean;
  refused: { name: string; text: string } | null;
  onread: (skill: SkillOption) => void;
  onverdict: (skill: SkillOption, verdict: SkillVerdict) => void;
}

let { skills, qualifiers, frozen, refused, onread, onverdict }: Props = $props();

const { t } = useLocale();
</script>

<Card bare clip fid="memory-skills" label={t("memory.skills.title")}>
  {#snippet header()}
    <Icon glyph={Sparkles} size={13} tone="title" />
    <Text size="md" weight={500} tone="fg" grow>{t("memory.skills.title")}</Text>
    {#if skills.length > 0}
      <Chip tone="warn">{skills.length}</Chip>
    {/if}
  {/snippet}
  {#each skills as skill (skill.name)}
    <Stack divided paddingCss="var(--space-10) var(--space-14)" gapCss="var(--space-4)">
      <Stack direction="row" wrap align="center" gapCss="var(--space-8) var(--space-12)">
        <LogoTile size={24}><Text size="sm" mono color="var(--title)">/</Text></LogoTile>
        <Stack grow basisCss="var(--size-210)" minWidthCss="0">
          <Stack direction="row" gapCss="var(--space-8)" align="center">
            <Text size="sm" tone="fg" mono truncate>{skill.label}</Text>
            {#if qualifiers.has(skill.name)}
              <Text size="xs" tone="di" mono>{qualifiers.get(skill.name)}</Text>
            {/if}
          </Stack>
          <Text size="caption" tone="di" truncate title={skill.description}>{proposalText(skill, t)}</Text>
        </Stack>
        <Stack direction="row" gapCss="var(--space-12)" align="center">
          <Button variant="ghost" size="sm" icon={FileText} iconSize={13} label={`${t("memory.skills.read")} ${skill.label}`} onclick={() => onread(skill)}>{t("memory.skills.read")}</Button>
          <Button variant="ghost" size="sm" label={`${t("memory.skills.refuse")} ${skill.label}`} disabled={frozen} onclick={() => onverdict(skill, "refuse")}>{t("memory.skills.refuse")}</Button>
          <Button variant="primary" size="sm" label={`${t("memory.skills.approve")} ${skill.label}`} disabled={frozen} onclick={() => onverdict(skill, "approve")}>{t("memory.skills.approve")}</Button>
        </Stack>
      </Stack>
      {#if refused?.name === skill.name}
        <Text size="sm" tone="err" role="alert">{refused.text}</Text>
      {/if}
    </Stack>
  {:else}
    <Text as="p" size="sm" tone="di" paddingCss="var(--space-12) var(--space-14)">{t("memory.skills.none")}</Text>
  {/each}
</Card>
