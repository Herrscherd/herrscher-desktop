<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, CircleAlert, Kbd, LiveStatus, RequestCard, Shield, Spacer, Stack, Text, TextField } from "../lib/ui";
import type { ApprovalScope } from "../model/approval";
import { aimsAtApproval, approvesByKey } from "../model/approvalShortcut";
import type { ApprovalRisk } from "../model/eventFrame";
import { detailOrNoDetail, failureLead } from "../model/failure";
import type { GatewayCheck } from "../model/gateways";
import type { Approval } from "../model/overview";
import type { Registry } from "../model/registry.svelte";
import { clockReading } from "../model/time";
import type { SendNotice } from "../model/workspace.svelte";
import GatewayMark from "./GatewayMark.svelte";
import { gatewayPlace, gatewayPlaceName } from "./gatewayPlace";
import ObjectSurfaces from "./ObjectSurfaces.svelte";
import { toolLook } from "./toolLook";

interface Props {
  registry: Registry;
  session: string;
  approval: Approval;
  inWorktree: boolean;
  gateways: string[];
  gatewayChecks: GatewayCheck[];
  risk: ApprovalRisk | null;
  remaining: number;
  busy: boolean;
  offline: boolean;
  threadBeside: boolean;
  notice: SendNotice | null;
  onanswer: (scope: ApprovalScope, reason: string) => void;
}

let {
  registry,
  session,
  approval,
  inWorktree,
  gateways,
  gatewayChecks,
  risk,
  remaining,
  busy,
  offline,
  threadBeside,
  notice,
  onanswer,
}: Props = $props();

const shellTool = "Bash";

const { t } = useLocale();
let card = $state<HTMLElement | undefined>();
let refusing = $state(false);
let reason = $state("");
const clock = $derived(clockReading(remaining));
const requestTitle = $derived.by(() => {
  if (approval.tool === shellTool && inWorktree) {
    return t("approval.request.worktreeCommand");
  }
  const { request } = toolLook(approval.tool);
  return request === undefined ? t("approval.request.tool", { tool: approval.tool }) : t(request);
});
const locked = $derived(busy || offline);
const blocked = $derived(offline ? t("daemon.awaitingLink") : undefined);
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

function onkeydown(event: KeyboardEvent) {
  const aimed = aimsAtApproval(event.target, {
    page: document.body,
    conversation: card?.closest("[role=log]") ?? null,
    threadBeside,
  });
  if (!locked && !refusing && approvesByKey(event, aimed)) {
    event.preventDefault();
    onanswer("once", "");
  }
}
</script>

<svelte:window {onkeydown} />

<RequestCard bind:element={card} glyph={Shield} label={t("approval.title")} title={requestTitle} subject={approval.subject} deadline={expiryLabel}>
  {#snippet mark()}
    {#if risk !== null}
      <Chip tone={risk === "high" ? "err" : risk === "medium" ? "warn" : "ok"}>{t(`approval.risk.${risk}`)}</Chip>
    {/if}
  {/snippet}
  {#snippet actions()}
    {#if refusing}
      <TextField
        bind:value={reason}
        label={t("approval.denyReason")}
        placeholder={t("approval.denyReasonPlaceholder")}
        focusOnMount
      />
      <Button variant="danger" size="sm" disabled={busy} {blocked} onclick={refuse}>{t("approval.denyConfirm")}</Button>
      <Button variant="ghost" size="sm" disabled={busy} {blocked} onclick={() => (refusing = false)}>{t("approval.cancel")}</Button>
    {:else}
      <Button variant="primary" size="sm" disabled={busy} {blocked} keyshortcuts="Enter" onclick={() => onanswer("once", "")}>
        {t("approval.allow")}<Kbd decorative>↵</Kbd>
      </Button>
      <Button variant="secondary" size="sm" disabled={busy} {blocked} onclick={() => onanswer("always", "")}>
        {#if approval.alwaysRule === undefined}
          {t(approval.tool === shellTool ? "approval.allowAlways.command" : "approval.allowAlways.action")}
        {:else}
          {t("approval.allowAlways.rule")} <Text mono fontSize="var(--fs-11)" tone="tx">{approval.alwaysRule}</Text>
        {/if}
      </Button>
      {#if approval.alwaysRule === undefined}
        <Button variant="ghost" size="sm" disabled={busy} {blocked} onclick={() => onanswer("session", "")}>{t("approval.allowSession")}</Button>
      {/if}
      <Button variant="ghost" size="sm" disabled={busy} {blocked} onclick={() => (refusing = true)}>{t("approval.deny")}</Button>
      <Spacer />
      {#each gateways as gateway (gateway)}
        {@const { surface } = gatewayPlace(gatewayChecks, gateway)}
        <Stack direction="row" align="center" gapCss="var(--space-4)">
          <GatewayMark svg={registry.brandMark(gateway)} size={11} label={surface} />
          <Text size="xs" tone="di">{t("approval.alsoOn", { place: gatewayPlaceName(gatewayChecks, gateway) })}</Text>
        </Stack>
      {/each}
    {/if}
  {/snippet}
  {#if approval.session !== session}
    <Stack paddingCss="0 var(--space-14) var(--space-10)">
      <Text size="md" tone="mu">{t("approval.fromSubagent", { name: approval.session })}</Text>
    </Stack>
  {/if}
  <Stack paddingCss={noticeShown ? "0 var(--space-14) var(--space-12)" : undefined}>
    <LiveStatus message={noticeText ?? ""} glyph={CircleAlert} tone="err" />
  </Stack>
  <ObjectSurfaces {registry} object="approval" row={approval} />
</RequestCard>
