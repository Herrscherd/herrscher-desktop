<script lang="ts">
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  ArrowUpRight,
  Badge,
  Button,
  Card,
  Chip,
  CircleAlert,
  History,
  Icon,
  LiveStatus,
  Shield,
  Spacer,
  Stack,
  Text,
  Tip,
} from "../lib/ui";
import { gatewayLabel } from "../model/agentProfile";
import { detailOrNoDetail, failureLead } from "../model/failure";
import { approvalAgeText, grantedText } from "../model/fleet";
import { titleParts } from "../model/follow";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import type { Approval } from "../model/overview";
import { projectMarkOf, projectMonogram } from "../model/projects";
import { titleOf } from "../model/sessions";
import { rootOf } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import BrandMark from "./BrandMark.svelte";

interface Props {
  workspace: Workspace;
  gatewayChecks: readonly GatewayCheck[];
  onrules: () => void;
}

let { workspace, gatewayChecks, onrules }: Props = $props();

const { language, t } = useLocale();
const granted = $derived(grantedText(workspace.grantedToday, t));
const blocked = $derived(workspace.answeringApproval !== null || !workspace.online);
const entries = $derived(
  workspace.approvals.map((approval) => {
    const root = rootOf(workspace.sessions, approval.session);
    const session = workspace.sessions.find((candidate) => candidate.name === root) ?? null;
    return {
      approval,
      title: session === null ? approval.session : titleOf(session),
      project: session?.project ?? "",
      gateways: session?.gateways ?? [],
    };
  }),
);

function placeOf(gateway: string): string {
  const { surface, channel } = titleParts(gatewayTitle(gatewayChecks, gateway, gatewayLabel(gateway)));
  return channel.startsWith("#") ? channel : surface;
}

function answerLabel(action: "approval.allow" | "approval.deny", { tool, subject }: Approval): string {
  return subject === "" ? `${t(action)} ${tool}` : t("fleet.approvals.answer", { action: t(action), tool, subject });
}

function noticeOf(approval: Approval): string | null {
  if (workspace.approvalNotice?.id !== approval.id) {
    return null;
  }
  const notice = workspace.approvalNotice.notice;
  return notice.kind === "refused" ? detailOrNoDetail(notice.reason, t) : failureLead(notice.failure, t);
}
</script>

<Card fill bare clip>
  {#snippet header()}
    <Icon glyph={Shield} size={13} tone={entries.length > 0 ? "warn" : "mu"} />
    <Text as="h3" size="md" weight={500} tone="fg">{t("fleet.approvals.title")}</Text>
    <Spacer />
    {#if entries.length > 0}
      <Chip tone="warn">{entries.length}</Chip>
    {/if}
  {/snippet}
  {#if entries.length === 0}
    <Stack paddingCss="var(--space-10) var(--space-12)">
      <Text size="xs" tone="di">{t("fleet.approvals.none")}</Text>
    </Stack>
  {/if}
  {#each entries as { approval, title, project, gateways } (approval.id)}
    {@const notice = noticeOf(approval)}
    <Stack direction="column" paddingCss="var(--space-10) var(--space-12)" divided>
      <Stack direction="row" gap={2} align="center">
        <Badge text={projectMonogram(projectMarkOf(project, workspace.projects))} />
        <Text size="md" weight={500} tone="fg" truncate>{title}</Text>
        <Spacer />
        <Text size="xs" tone="di" numeric wrap="nowrap">{approvalAgeText(approval, workspace.approvalsReadAt, workspace.now, t)}</Text>
      </Stack>
      <Tip>
        {#snippet tip()}
          <Text as="p" size="sm" weight={500} tone="fg">{approval.tool}</Text>
          <Text as="p" size="caption" tone="title" mono wrap="pre">{approval.subject}</Text>
        {/snippet}
        <Stack marginCss="var(--space-5) 0 var(--space-8)">
          <Text size="caption" tone="title" fontSize="var(--fs-11-5)" mono truncate>{approval.subject}</Text>
        </Stack>
        <Stack direction="row" gap={2} align="center">
          <Button variant="primary" size="sm" disabled={blocked} label={answerLabel("approval.allow", approval)} onclick={() => workspace.answerApproval(approval, "once")}>{t("approval.allow")}</Button>
          <Button variant="ghost" size="sm" disabled={blocked} label={answerLabel("approval.deny", approval)} onclick={() => workspace.answerApproval(approval, "deny")}>{t("approval.deny")}</Button>
          <Spacer />
          {#if !workspace.online}
            <Chip title={t("fleet.approvals.offline")}>{t("daemon.offlineChip")}</Chip>
          {:else if gateways.length > 0}
            <Stack direction="row" gapCss="var(--space-4)" align="center">
              {#each gateways as gateway (gateway)}
                <BrandMark name={gateway} size="note" />
              {/each}
              <Text size="xs" tone="di" truncate>{t("fleet.approvals.alsoOn", { surfaces: joinedNames(gateways.map(placeOf), language) })}</Text>
            </Stack>
          {/if}
        </Stack>
      </Tip>
      {#if notice !== null}
        <LiveStatus message={notice} glyph={CircleAlert} tone="err" />
      {/if}
    </Stack>
  {/each}
  <Stack direction="row" gap={2} align="center" paddingCss="var(--space-9) var(--space-12)" marginCss="auto 0 0" divided>
    <Icon glyph={History} size={12} tone="di" />
    {#if granted !== null}
      <Text size="xs" tone="di" truncate>{granted}</Text>
    {/if}
    <Spacer />
    <Button variant="ghost" size="sm" iconEnd={ArrowUpRight} iconEndSize={12} onclick={onrules}>{t("fleet.approvals.rules")}</Button>
  </Stack>
</Card>
