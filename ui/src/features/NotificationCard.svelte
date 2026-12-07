<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Dot, Spacer, Stack, Text } from "../lib/ui";
import type { NotificationItem } from "../model/notifications";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  item: NotificationItem;
}

let { workspace, item }: Props = $props();

const { t } = useLocale();
const approval = $derived(
  item.kind === "approval"
    ? (workspace.approvals.find((candidate) => candidate.id === item.approvalId) ?? null)
    : null,
);
const unread = $derived(!workspace.readKeys.has(item.key));
const tone = $derived(item.kind === "approval" ? "warn" : item.kind === "failed" ? "err" : "neutral");
const body = $derived(item.kind === "approval" ? item.subject : item.text);
</script>

<Card {tone} label={t(`notifications.kind.${item.kind}`)}>
  <Stack gap={1}>
    <Stack direction="row" align="center" gap={2}>
      {#if unread}
        <Dot tone="warn" label={t("notifications.unread")} />
      {/if}
      <Text weight={600} tone="fg">{t(`notifications.kind.${item.kind}`)}</Text>
      <Spacer />
      <Text size="xs" tone="mu" mono truncate>{item.session}</Text>
    </Stack>
    {#if body !== ""}
      <Text size="sm" tone="mu" truncate>{body}</Text>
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
      <Button size="sm" variant="ghost" onclick={() => workspace.openNotification(item)}>
        {t("notifications.open")}
      </Button>
    </Stack>
  </Stack>
</Card>
