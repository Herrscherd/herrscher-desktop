<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Dot, Spacer, Stack, Text } from "../lib/ui";
import { awaitingAgeText } from "../model/fleet";
import { bodyOfNotification, type NotificationItem } from "../model/notifications";
import { titleOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  item: NotificationItem;
}

let { workspace, item }: Props = $props();

const { t } = useLocale();
const approval = $derived(
  workspace.approvals.find((candidate) => candidate.id === item.approvalId) ?? null,
);
const unread = $derived(!workspace.readKeys.has(item.key));
const body = $derived(bodyOfNotification(item));
const session = $derived(workspace.sessions.find((candidate) => candidate.name === item.session) ?? null);
const meta = $derived(
  [
    session?.project ?? "",
    session === null ? "" : titleOf(session),
    awaitingAgeText(item.session, workspace.approvals, workspace.approvalsReadAt, workspace.now, t),
  ]
    .filter((part) => part !== "")
    .join(" · "),
);
</script>

<Card tone="warn" label={t("notifications.kind.approval")}>
  <Stack gap={1}>
    <Stack direction="row" align="center" gap={2}>
      {#if unread}
        <Dot tone="warn" label={t("notifications.unread")} />
      {/if}
      <Text weight={600} tone="fg">{t("notifications.kind.approval")}</Text>
      <Spacer />
      <Text size="xs" tone="mu" mono truncate>{item.session}</Text>
    </Stack>
    {#if body !== ""}
      <Text size="sm" tone="mu" truncate>{body}</Text>
    {/if}
    {#if meta !== ""}
      <Text size="xs" tone="di" truncate>{meta}</Text>
    {/if}
    <Stack direction="row" align="center" justify="end" gap={1}>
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
          variant="outline"
          disabled={workspace.answeringApproval !== null}
          onclick={() => workspace.answerApproval(approval, "deny")}
        >
          {t("approval.deny")}
        </Button>
      {/if}
      <Button size="sm" variant="ghost" disabled={!workspace.online} onclick={() => workspace.openNotification(item)}>
        {t("notifications.open")}
      </Button>
    </Stack>
  </Stack>
</Card>
