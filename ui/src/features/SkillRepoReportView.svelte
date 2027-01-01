<script lang="ts">
import { useLocale } from "../i18n/context";
import { Notice, Stack, Text } from "../lib/ui";
import type { SkillRepoReport } from "../model/skillSources";

interface Props {
  report: SkillRepoReport;
  confirmed: boolean;
}

let { report, confirmed }: Props = $props();

const { t } = useLocale();
</script>

<Stack direction="column" gap={1} fid="skill-repo-report">
  <Text size="sm" tone="tx" role="status" wrap="words">{t(confirmed ? "skills.repo.applied" : "skills.repo.preview")}</Text>
  {#if report.repo.problem !== ""}
    <Notice lead={report.repo.problem} />
  {/if}
  {#if report.outcomes.length === 0 && report.repo.problem === ""}
    <Text size="sm" tone="mu">{t("skills.repo.nothing")}</Text>
  {/if}
  {#each report.outcomes as { outcome, names } (outcome)}
    <Text size="sm" tone="mu" wrap="words">{t(`skills.repo.outcome.${outcome}`, { names: names.join(", ") })}</Text>
  {/each}
  {#each report.refused as { name, reason } (name)}
    <Text size="sm" tone="err" wrap="words">{t("skills.repo.refused", { name, reason })}</Text>
  {/each}
  {#each report.warned as { name, reason }, index (index)}
    <Text size="sm" tone="warn" wrap="words">{t("skills.repo.warned", { name, reason })}</Text>
  {/each}
</Stack>
