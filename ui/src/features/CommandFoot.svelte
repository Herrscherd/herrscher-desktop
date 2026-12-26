<script lang="ts">
import { useLocale } from "../i18n/context";
import { Check, Copy, Icon, IconButton, type IconGlyph, Stack, Terminal, Text } from "../lib/ui";

interface Props {
  command: string;
  glyph?: IconGlyph;
}

let { command, glyph = Terminal }: Props = $props();

const { t } = useLocale();
let copied = $state<string | null>(null);

async function copy() {
  try {
    await navigator.clipboard.writeText(command);
    copied = command;
  } catch {
    copied = null;
  }
}
</script>

<Icon {glyph} size={13} tone="di" />
<Stack grow>
  <Text size="xs" tone="di" mono truncate title={command}>{command}</Text>
</Stack>
<IconButton glyph={copied === command ? Check : Copy} label={t("health.copy")} size="sm" onclick={copy} />
