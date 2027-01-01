<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Icon, KeyRound, LogIn, Stack, Text } from "../lib/ui";

interface Props {
  frozen: boolean;
  onconnect: () => void;
}

let { frozen, onconnect }: Props = $props();

const { t } = useLocale();
</script>

<Card tone="warn" washed row paddingCss="var(--space-14)" gapCss="var(--space-12)" label={t("mcp.connect.title")} fid="mcp-connect">
  <Icon glyph={KeyRound} size={18} tone="warn" />
  <Stack direction="column" grow gapCss="var(--space-2)">
    <Text size="base" weight={500} tone="fg">{t("mcp.connect.title")}</Text>
    <Text size="sm" tone="mu" lineHeight="1.45">{t("mcp.connect.text")}</Text>
  </Stack>
  <Button variant="primary" size="sm" icon={LogIn} iconSize={13} disabled={frozen} onclick={onconnect}>{t("mcp.action.connect")}</Button>
</Card>
