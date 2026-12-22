<script lang="ts">
import { runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import { nativeIcons, RailItem } from "../lib/ui";
import { commandArgv } from "../model/blockArgv";
import { Feed } from "../model/blockFeed";
import { badgeCount, quietSignal, type RailSignal } from "../model/railSignals";
import type { RailEntry } from "../model/registry";

interface Props {
  entry: RailEntry;
  active: boolean;
  signal?: RailSignal | undefined;
  disabled: boolean;
  onclick: () => void;
  oncontextmenu: (event: MouseEvent) => void;
}

let { entry, active, signal = quietSignal, disabled, onclick, oncontextmenu }: Props = $props();

const { t, label, language } = useLocale();
let badge = $state(0);

$effect(() => {
  const binding = entry.badge;
  if (binding === null) {
    badge = 0;
    return;
  }
  const feed = new Feed({
    argv: commandArgv(binding.verb, binding.params, true),
    select: binding.select,
    everySeconds: binding.everySeconds,
    read: (argv) => runCommand(argv, language),
    publish: (state) => {
      badge = state.kind === "ready" ? badgeCount(state.value) : 0;
    },
    translate: t,
  });
  feed.start();
  return () => feed.stop();
});
</script>

<RailItem
  id={`rail-${entry.id}`}
  glyph={entry.icon.kind === "native" ? nativeIcons[entry.icon.name] : undefined}
  svg={entry.icon.kind === "svg" ? entry.icon.svg : undefined}
  label={entry.user ? t("userApps.railLabel", { label: label(entry.text) }) : label(entry.text)}
  own={entry.user}
  {active}
  count={signal.count + badge}
  dot={signal.waiting}
  {disabled}
  {onclick}
  {oncontextmenu}
/>
