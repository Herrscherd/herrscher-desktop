<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, DashedNote, Monogram, Notice, Spacer, Stack, Text } from "../lib/ui";
import { projectMonogram } from "../model/projects";
import { faultDetail, faultReason } from "../model/signals";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  onnewsession: () => void;
}

let { workspace, onnewsession }: Props = $props();

const { t } = useLocale();
const fault = $derived(workspace.signalFaults.projects);
</script>

{#if fault !== undefined}
  <Notice lead={t("signals.line", { signal: t("signal.projects"), reason: faultReason(fault, t) })} detail={faultDetail(fault, t)} />
{:else if workspace.projectsReadAt === null}
  <Text size="sm" tone="di">{t("daemon.checking")}</Text>
{:else if workspace.projects.length === 0}
  <DashedNote>{t("firstRun.none.projects")}</DashedNote>
{:else}
  <Card bare clip label={t("firstRun.steps.project")}>
    {#each workspace.projects as project, index (project.name)}
      <Stack direction="row" gapCss="var(--space-12)" align="center" paddingCss="var(--space-10) var(--space-14)" divided={index > 0}>
        <Monogram letter={projectMonogram(project)} size="md" />
        <Text tone="fg" weight={500} truncate>{project.name}</Text>
        <Spacer />
        <Text size="xs" tone="di" numeric>
          {project.repos.length === 1
            ? t("firstRun.project.repoOne")
            : t("firstRun.project.repoMany", { count: project.repos.length })}
        </Text>
      </Stack>
    {/each}
  </Card>
{/if}
<Stack direction="row">
  <Button variant="outline" size="sm" onclick={onnewsession}>{t("firstRun.project.open")}</Button>
</Stack>
