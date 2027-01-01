<script lang="ts">
import { useLocale } from "../i18n/context";
import { ActionMenu, Chip, Code, type MenuAction, Monogram, Segmented, Stack, Text } from "../lib/ui";
import { isReadOnly, type LibrarySkill } from "../model/skillLibrary";
import { shownOrigin } from "../model/skillSources";
import { type OwnerChoice, signInitials, signTint, versionText } from "../model/skillView";

interface Props {
  skill: LibrarySkill;
  version: number | null;
  qualifier: string;
  actions: MenuAction[];
  frozen: boolean;
  onowner: (choice: OwnerChoice) => void;
}

let { skill, version, qualifier, actions, frozen, onowner }: Props = $props();

const { t } = useLocale();
const owner = $derived(skill.ownedBy);
const choices = ["me", "project", "org"] as const;
const options = $derived(
  choices.map((value) => ({
    value,
    label:
      owner?.kind === value && owner.name !== ""
        ? t(`skills.owner.${value}.named`, { name: owner.name })
        : t(`skills.owner.${value}.choice`),
  })),
);
const followed = $derived.by(() => {
  if (skill.provenance?.kind !== "repo") {
    return null;
  }
  const { name, ref } = skill.provenance;
  const text = ref === "" ? t("skills.followed") : t("skills.followed.ref", { ref });
  const [before = "", after = ""] = text.split("{repo}");
  return { before, name: shownOrigin(name), after };
});
</script>

<Stack direction="row" gap={3} align="center" fid="skill-head">
  <Monogram letter={signInitials(skill)} size="xl" tone="skill" tint={signTint(skill)} />
  <Stack direction="column" grow>
    <Stack direction="row" gap={2} align="center">
      <Text as="h3" size="subhead" weight={600} tone="fg" truncate minWidth="0">{skill.label}</Text>
      {#if version !== null}
        <Chip size="xs" mono>{versionText(version, t)}</Chip>
      {/if}
      {#if qualifier !== ""}
        <Text size="xs" tone="mu" mono truncate minWidth="0">{qualifier}</Text>
      {/if}
    </Stack>
    {#if skill.description !== "" || followed !== null}
      <Text size="sm" tone="di" truncate title={skill.description}>{skill.description}{#if followed !== null}{" "}{followed.before}<Code>{followed.name}</Code>{followed.after}{/if}</Text>
    {/if}
  </Stack>
  <Segmented
    label={t("skills.owner.label")}
    {options}
    value={choices.find((choice) => choice === owner?.kind)}
    disabled={frozen || isReadOnly(skill)}
    onselect={onowner}
  />
  <ActionMenu label={t("skills.actions")} {actions} glyphSize={15} width={220} />
</Stack>
