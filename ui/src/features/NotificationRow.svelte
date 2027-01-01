<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Bot, Button, Icon, Monogram, NoticeRow, Server, Stack, Text } from "../lib/ui";
import { failureLead } from "../model/failure";
import type { ChecksRed, Notification } from "../model/notifications";
import { notificationBody, notificationTime, notificationTitle } from "../model/notificationText";
import { projectMarkOf, projectMonogram, projectRepo, projectRowOf } from "../model/projects";
import type { Registry } from "../model/registry.svelte";
import { sendToAgent } from "../model/reviewActions";
import { titleOf } from "../model/sessions";
import { rootOf } from "../model/subagents";
import type { Workspace } from "../model/workspace.svelte";
import CodeRuns from "./CodeRuns.svelte";
import GatewayMark from "./GatewayMark.svelte";
import { gatewayPlaceName } from "./gatewayPlace";
import { notificationLook } from "./notificationLook";
import { openNotified } from "./notificationTarget";

interface Props {
  workspace: Workspace;
  registry: Registry;
  item: Notification;
}

let { workspace, registry, item }: Props = $props();

const { language, t } = useLocale();
let handing = $state(false);
let failure = $state.raw<Failure | null>(null);
const approval = $derived(
  item.kind === "approval"
    ? (workspace.approvals.find((candidate) => candidate.id === item.approvalId) ?? null)
    : null,
);
const unread = $derived(!workspace.readKeys.has(item.key));
const text = $derived(notificationBody(item, language, t));
const root = $derived(item.session === null ? "" : rootOf(workspace.sessions, item.session));
const session = $derived(workspace.sessions.find((candidate) => candidate.name === root) ?? null);
const project = $derived(session?.project ?? "");
const repo = $derived(
  item.kind === "pullRequestMerged" ? projectRepo(projectRowOf(project, workspace.projects)) : "",
);
const host = $derived(item.kind === "turnFinished" ? (session?.host ?? "") : "");
const followers = $derived(item.kind === "approval" ? (session?.gateways ?? []) : []);
const time = $derived(notificationTime(item, workspace.now, language, t));

function open() {
  openNotified(item, { workspace, registry });
}

async function handBack(checks: ChecksRed) {
  handing = true;
  const { number, check } = checks;
  failure = await sendToAgent(
    checks.session,
    check === ""
      ? t("notifications.fixChecks", { number })
      : t("notifications.fixChecksTest", { number, check }),
    language,
  );
  handing = false;
  if (failure === null) {
    workspace.markNotificationRead(checks);
  }
}
</script>

{#snippet body()}
  <CodeRuns source={text} tone={item.kind === "approval" ? "title" : "mu"} fontSize="var(--fs-11-5)" />
{/snippet}

{#snippet actions()}
  {#if approval !== null}
    <Button
      size="sm"
      variant="primary"
      disabled={workspace.answeringApproval !== null}
      onclick={() => workspace.answerApproval(approval, "once")}
    >
      {t("approval.allow")}
    </Button>
    <Button
      size="sm"
      variant="secondary"
      disabled={workspace.answeringApproval !== null}
      onclick={() => workspace.answerApproval(approval, "deny")}
    >
      {t("approval.deny")}
    </Button>
    <Button size="sm" variant="ghost" disabled={!workspace.online} onclick={open}>{t("notifications.open")}</Button>
  {:else if item.kind === "checksRed"}
    <Button size="sm" variant="secondary" icon={Bot} iconSize={13} disabled={handing || !workspace.online} onclick={() => handBack(item)}>
      {t("review.sendAgent")}
    </Button>
    <Button
      size="sm"
      variant="ghost"
      disabled={!workspace.online}
      onclick={() => openNotified(item, { workspace, registry }, "checks")}
    >
      {t("notifications.openLog")}
    </Button>
  {/if}
{/snippet}

{#snippet meta()}
  {#if repo !== ""}
    <GatewayMark svg={registry.brandMark("github")} size={11} />
    <Text fontSize="inherit" tone="di" truncate>{repo}</Text>
    <Text fontSize="inherit" tone="di">·</Text>
  {:else if item.kind === "skillPending"}
    <Text fontSize="inherit" tone="di">{t("notifications.skillPending.place")}</Text>
    <Text fontSize="inherit" tone="di">·</Text>
  {:else if item.session !== null}
    {#if project !== ""}
      <Monogram size="mark" tone="project" leading="1.45" letter={projectMonogram(projectMarkOf(project, workspace.projects))} title={project} />
    {/if}
    <Text fontSize="inherit" tone="di" truncate>{session === null ? item.session : titleOf(session)}</Text>
    <Text fontSize="inherit" tone="di">·</Text>
  {/if}
  {#if host !== ""}
    <Icon glyph={Server} size={11} />
    <Text fontSize="inherit" tone="di" wrap="nowrap">{host}</Text>
    <Text fontSize="inherit" tone="di">·</Text>
  {/if}
  <Text fontSize="inherit" tone="di" wrap="nowrap">{time}</Text>
  {#if followers.length > 0}
    <Stack direction="row" align="center" justify="end" gapCss="var(--space-5)" grow>
      {#each followers as gateway (gateway)}
        <GatewayMark svg={registry.brandMark(gateway)} size={11} />
        <Text fontSize="inherit" tone="di" truncate>
          {t("approval.alsoOn", { place: gatewayPlaceName(workspace.gatewayChecks, gateway) })}
        </Text>
      {/each}
    </Stack>
  {/if}
{/snippet}

<NoticeRow
  title={notificationTitle(item, t)}
  look={notificationLook(item)}
  numeric={item.kind === "checksRed"}
  unreadLabel={unread ? t("notifications.unread") : undefined}
  onopen={open}
  body={text === "" ? undefined : body}
  actions={approval !== null || item.kind === "checksRed" ? actions : undefined}
  {meta}
/>
{#if failure !== null}
  <Stack paddingCss="0 var(--space-12) var(--space-8) calc(var(--space-14) + var(--space-24) + var(--space-12))">
    <Text size="xs" tone="err" role="alert">{failureLead(failure, t)}</Text>
  </Stack>
{/if}
