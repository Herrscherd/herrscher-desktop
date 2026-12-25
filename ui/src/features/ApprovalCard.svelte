<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, CircleAlert, Icon, LiveStatus, Preformatted, Spacer, Stack, Text, TextField } from "../lib/ui";
import type { ApprovalScope } from "../model/approval";
import type { ApprovalRisk } from "../model/eventFrame";
import { detailOrNoDetail, failureLead } from "../model/failure";
import type { Approval } from "../model/overview";
import type { Registry } from "../model/registry.svelte";
import { clockReading } from "../model/time";
import type { SendNotice } from "../model/workspace.svelte";
import ObjectSurfaces from "./ObjectSurfaces.svelte";

interface Props {
  registry: Registry;
  approval: Approval;
  session: string;
  risk: ApprovalRisk | null;
  remaining: number;
  busy: boolean;
  offline: boolean;
  notice: SendNotice | null;
  onanswer: (scope: ApprovalScope, reason: string) => void;
}

let { registry, approval, session, risk, remaining, busy, offline, notice, onanswer }: Props = $props();

const { t } = useLocale();
let refusing = $state(false);
let reason = $state("");
const clock = $derived(clockReading(remaining));
const locked = $derived(busy || offline);
const expiryLabel = $derived(
  remaining === 0 ? t("approval.expired") : t("approval.expiresIn", { minutes: clock.minutes, seconds: clock.seconds }),
);
const noticeText = $derived(
  notice === null
    ? null
    : notice.kind === "refused"
      ? detailOrNoDetail(notice.reason, t)
      : failureLead(notice.failure, t),
);

const noticeShown = $derived(noticeText !== null && noticeText !== "");

function refuse() {
  onanswer("deny", reason);
}
</script>

<Card tone="warn" label={t("approval.title")}>
  {#snippet header()}
    <Icon glyph={CircleAlert} size={14} tone="warn" />
    {t("approval.title")}
    <Chip>{approval.tool}</Chip>
    <Spacer />
    <Text size="xs" tone="mu" numeric>{expiryLabel}</Text>
  {/snippet}
  {#if approval.session !== session}
    <Text size="md" tone="mu">{t("approval.fromSubagent", { name: approval.session })}</Text>
  {/if}
  {#if approval.subject !== ""}
    <Text size="md" tone="mu">{t("approval.subject")}</Text>
    <Preformatted text={approval.subject} />
  {/if}
  {#if risk !== null}
    <Stack direction="row" gap={2} align="center">
      <Chip tone={risk === "high" ? "err" : risk === "medium" ? "warn" : "ok"}>{t(`approval.risk.${risk}`)}</Chip>
    </Stack>
  {/if}
  <Stack gap={noticeShown ? 2 : 0}>
    <Stack gap={2}>
      {#if refusing}
        <TextField
          bind:value={reason}
          label={t("approval.denyReason")}
          placeholder={t("approval.denyReasonPlaceholder")}
          focusOnMount
        />
        <Stack direction="row" gap={2}>
          <Button variant="danger" size="sm" disabled={locked} onclick={refuse}>{t("approval.denyConfirm")}</Button>
          <Button variant="ghost" size="sm" disabled={locked} onclick={() => (refusing = false)}>{t("approval.cancel")}</Button>
        </Stack>
      {:else}
        <Stack direction="row" gap={2}>
          <Button variant="primary" size="sm" disabled={locked} onclick={() => onanswer("once", "")}>{t("approval.allow")}</Button>
          <Button variant="secondary" size="sm" disabled={locked} onclick={() => onanswer("session", "")}>{t("approval.allowSession")}</Button>
          <Button variant="secondary" size="sm" disabled={locked} onclick={() => onanswer("always", "")}>{t("approval.allowAlways", { tool: approval.tool })}</Button>
          <Button variant="ghost" size="sm" disabled={locked} onclick={() => (refusing = true)}>{t("approval.deny")}</Button>
        </Stack>
      {/if}
    </Stack>
    <LiveStatus message={noticeText ?? ""} glyph={CircleAlert} tone="err" />
  </Stack>
  <ObjectSurfaces {registry} object="approval" row={approval} />
</Card>
