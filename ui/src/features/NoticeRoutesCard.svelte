<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Card,
  Checkbox,
  type CheckColumn,
  CheckGrid,
  Chip,
  CircleCheck,
  CircleX,
  Cpu,
  Gauge,
  GitMerge,
  Icon,
  type IconGlyph,
  Monitor,
  PhoneGlyph,
  Shield,
  Sparkles,
  Stack,
  Text,
} from "../lib/ui";
import type { Tone } from "../lib/ui/tone";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { type NoticeRoutes, phoneSurface, routeState } from "../model/noticeRoutes";
import { type NoticeEvent, noticeEvents } from "../model/notifications";
import BrandMark from "./BrandMark.svelte";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  routes: NoticeRoutes;
  gateways: readonly GatewayCheck[];
  muted: readonly string[];
  frozen: boolean;
  refusal: string | null;
  onmute: (event: NoticeEvent, muted: boolean) => void;
  onroute: (event: NoticeEvent, surface: string, on: boolean) => void;
}

interface EventLook {
  glyph: IconGlyph;
  tone: Tone;
}

const desktopColumn = "desktop";
const looks: Record<NoticeEvent, EventLook> = {
  approval: { glyph: Shield, tone: "warn" },
  turn: { glyph: CircleCheck, tone: "sage" },
  failure: { glyph: CircleX, tone: "ci-failed" },
  pullRequest: { glyph: GitMerge, tone: "mu" },
  host: { glyph: Cpu, tone: "mu" },
  quota: { glyph: Gauge, tone: "mu" },
  skill: { glyph: Sparkles, tone: "title" },
};

let { routes, gateways, muted, frozen, refusal, onmute, onroute }: Props = $props();

const { t } = useLocale();
const columns = $derived<CheckColumn[]>([
  { key: desktopColumn, label: t("notifications.column.desktop") },
  { key: phoneSurface, label: t("notifications.column.phone") },
  ...gateways.map((gateway) => ({ key: gateway.name, label: gatewayTitle(gateways, gateway.name, gateway.name) })),
]);
</script>

<Card bare clip fid="notice-routes">
  <CheckGrid label={t("notifications.byEvent")} corner={t("notifications.column.event")} {columns} rows={noticeEvents} rowKey={(event) => event}>
    {#snippet mark(key)}
      {#if key === desktopColumn}
        <Icon glyph={Monitor} size={12} />
      {:else if key === phoneSurface}
        <Icon glyph={PhoneGlyph} size={12} />
      {:else}
        <BrandMark name={key} size="logo" />
      {/if}
    {/snippet}
    {#snippet head(event)}
      {@const hint = t(`notices.event.${event}.hint`)}
      <Stack direction="row" align="center">
        <Stack basisCss="var(--size-26)" minWidthCss="var(--size-26)"><Text><Icon glyph={looks[event].glyph} size={14} tone={looks[event].tone} /></Text></Stack>
        <Stack grow minWidthCss="0">
          <Stack direction="row" align="center" gapCss="var(--space-8)">
            <Text size="md" tone="fg" truncate title={t(`notices.event.${event}`)}>{t(`notices.event.${event}`)}</Text>
            {#if event === "approval"}
              <Chip tone="warn">{t("notices.event.blocking")}</Chip>
            {/if}
          </Stack>
          <Text fontSize="var(--fs-11-5)" tone="di" truncate title={hint}>{hint}</Text>
        </Stack>
      </Stack>
    {/snippet}
    {#snippet cell(event, column)}
      {@const label = t("notices.route.cell", { event: t(`notices.event.${event}`), surface: column.label })}
      {#if column.key === desktopColumn}
        <Checkbox {label} bind:checked={() => !muted.includes(event), (on) => onmute(event, !on)} />
      {:else}
        {@const state = routeState(routes, event, column.key)}
        <Checkbox
          {label}
          mixed={state === "unknown"}
          disabled={frozen}
          bind:checked={() => state === true, (on) => onroute(event, column.key, on)}
        />
      {/if}
    {/snippet}
  </CheckGrid>
  <SettingsRefusal {refusal} />
</Card>
