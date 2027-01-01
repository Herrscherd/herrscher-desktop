<script lang="ts">
import { useLocale } from "../i18n/context";
import { Dialog, Preformatted, Text } from "../lib/ui";
import { hostAddCommand } from "../model/hosts";

interface Props {
  onclose: () => void;
}

let { onclose }: Props = $props();

const { t } = useLocale();
</script>

<Dialog compact title={t("hosts.terminal.title")} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Text as="p" size="sm" tone="mu">{t("hosts.terminal.hint")}</Text>
  <Preformatted text={hostAddCommand(t)} />
</Dialog>
