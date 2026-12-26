<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, FileDiff, NoticeToast, Spacer, Text } from "../lib/ui";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { type ToastEntry, toastLifetimeMilliseconds, unreadCount } from "../model/notifications";
import { notificationBody, notificationTitle } from "../model/notificationText";
import type { Registry } from "../model/registry.svelte";
import { titleOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import CodeRuns from "./CodeRuns.svelte";
import { notificationLook } from "./notificationLook";
import { type NotificationTarget, openNotified } from "./notificationTarget";

interface Props {
  workspace: Workspace;
  registry: Registry;
  toast: ToastEntry;
}

let { workspace, registry, toast }: Props = $props();

const { language, t } = useLocale();
const toastLeft = fixtureOverlay()?.notifications?.toastLeft;
const item = $derived(toast.item);
const session = $derived(workspace.sessions.find((candidate) => candidate.name === item.session) ?? null);
const sessionTitle = $derived(session === null ? (item.session ?? "") : titleOf(session));
const text = $derived.by(() => {
  if (item.kind !== "turnFinished") {
    return notificationBody(item, language, t) || sessionTitle;
  }
  const host = session?.host ?? "";
  return host === "" ? sessionTitle : t("notifications.turnOn", { session: sessionTitle, host });
});
const others = $derived(
  unreadCount(workspace.notifications.filter((other) => other.key !== item.key), workspace.readKeys),
);
const approval = $derived(
  item.kind === "approval"
    ? (workspace.approvals.find((candidate) => candidate.id === item.approvalId) ?? null)
    : null,
);
const opens = $derived(item.session !== null || item.kind === "skillPending");

function open(target: NotificationTarget) {
  const opened = item;
  workspace.dismissToast(opened.key);
  openNotified(opened, { workspace, registry }, target);
}
</script>

{#snippet body()}
  <CodeRuns source={text} tone="mu" fontSize="var(--fs-11-5)" />
{/snippet}

{#snippet actions()}
  {#if approval !== null}
    <Button size="sm" variant="primary" disabled={workspace.answeringApproval !== null} onclick={() => workspace.answerApproval(approval, "once")}>
      {t("approval.allow")}
    </Button>
    <Button size="sm" variant="secondary" disabled={workspace.answeringApproval !== null} onclick={() => workspace.answerApproval(approval, "deny")}>
      {t("approval.deny")}
    </Button>
  {/if}
  {#if item.kind === "turnFinished" && item.summary?.files !== 0}
    <Button size="sm" variant="secondary" icon={FileDiff} iconSize={13} disabled={!workspace.online} onclick={() => open("changes")}>
      {t("notifications.review")}
    </Button>
  {/if}
  {#if opens}
    <Button size="sm" variant="ghost" disabled={!workspace.online} onclick={() => open("session")}>
      {t("notifications.open")}
    </Button>
  {/if}
  <Spacer />
  {#if others > 0}
    <Button
      variant="plain"
      onclick={() => {
        workspace.drawerOpen = true;
      }}
    >
      <Text size="xs" tone="di">{t(others === 1 ? "notifications.more.one" : "notifications.more", { count: others })}</Text>
    </Button>
  {/if}
{/snippet}

<NoticeToast
  title={notificationTitle(item, t)}
  look={notificationLook(item)}
  stacked={others > 0}
  dismissLabel={t("notifications.dismiss")}
  lifetime={toastLifetimeMilliseconds}
  elapsed={Date.now() - toast.shownAt}
  frozenAt={toastLeft}
  ondismiss={() => workspace.dismissToast(item.key)}
  body={text === "" ? undefined : body}
  {actions}
/>
