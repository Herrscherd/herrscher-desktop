<script lang="ts">
import { useLocale } from "../i18n/context";
import { LogoTile, MenuCard, Text } from "../lib/ui";
import type { SkillOption } from "../model/skills";
import StartCard from "./StartCard.svelte";

interface Props {
  skills: readonly SkillOption[];
  onpick: (skill: SkillOption) => void;
}

let { skills, onpick }: Props = $props();

const { t } = useLocale();
</script>

<MenuCard label={t("newSession.skillsHeading")}>
  {#each skills as skill (skill.name)}
    <StartCard
      title={skill.label}
      detail={skill.description}
      end={skill.scope}
      mono
      onclick={() => onpick(skill)}
    >
      {#snippet mark()}<LogoTile size="sm"><Text tone="agent-soft" mono fontSize="var(--fs-12)">/</Text></LogoTile>{/snippet}
    </StartCard>
  {/each}
</MenuCard>
