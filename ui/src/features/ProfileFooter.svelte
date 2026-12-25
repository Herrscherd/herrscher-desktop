<script lang="ts">
import { useLocale } from "../i18n/context";
import { AccountButton, Icon, ListItem, Popover, Server, Settings, ShieldCheck, Text } from "../lib/ui";
import { humanPaint } from "../model/channel";
import { formatDollars } from "../model/format";
import { awakeHosts } from "../model/hosts";
import { nativeRoute, type Route, settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
}

let { workspace, registry }: Props = $props();

const { language, t } = useLocale();
const id = $props.id();
let open = $state(false);
const name = $derived(workspace.person?.name ?? "");
const hosts = $derived.by(() => {
  const count = awakeHosts(workspace.hostRows).length;
  return t(count === 1 ? "profile.hosts.one" : "profile.hosts.many", { count });
});
const spend = $derived(
  workspace.spendToday === null
    ? null
    : t("profile.spend", { amount: formatDollars(language, workspace.spendToday) }),
);
const places = [
  { glyph: Server, label: "settings.nav.hosts", route: settingsRoute("hosts") },
  { glyph: ShieldCheck, label: "settings.nav.approvals", route: settingsRoute("approvals") },
  { glyph: Settings, label: "rail.settings", route: nativeRoute("settings") },
] as const;

function visit(route: Route) {
  open = false;
  registry.open(route);
}
</script>

<Popover
  {open}
  {id}
  label={t("profile.menu")}
  align="start"
  above
  filling
  compactHead
  width={271}
  onclose={() => {
    open = false;
  }}
>
  {#snippet trigger()}
    <AccountButton
      {name}
      detail={spend === null ? hosts : `${hosts} · ${spend}`}
      letter={name.charAt(0).toUpperCase()}
      fill={humanPaint.color}
      label={t("profile.menu")}
      expanded={open}
      controls={id}
      onclick={() => {
        open = !open;
      }}
    />
  {/snippet}
  {#each places as place (place.label)}
    <ListItem dense onclick={() => visit(place.route)}>
      <Icon glyph={place.glyph} size={14} tone="mu" />
      <Text size="sm">{t(place.label)}</Text>
    </ListItem>
  {/each}
</Popover>
