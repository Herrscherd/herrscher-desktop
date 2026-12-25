<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Stack, Text, TextField } from "../lib/ui";
import { avatarIsImage } from "../model/avatarSource";

interface Props {
  avatar: string;
  onpick: (avatar: string) => void;
}

let { avatar, onpick }: Props = $props();

const { t } = useLocale();
const shown = $derived(avatarIsImage(avatar) ? "" : avatar);
</script>

<Stack direction="row" align="center" gap={2}>
  <TextField bind:value={() => shown, (next) => onpick(next)} width="200px" airy inset="9px" label={t("agents.image.letter")} placeholder={t("agents.image.letterPlaceholder")} />
  {#if avatarIsImage(avatar)}
    <Button variant="secondary" size="sm" loose onclick={() => onpick("")}>{t("agents.image.useInitial")}</Button>
  {/if}
</Stack>
<Text size="xs" tone="di">{t("agents.image.letterHint")}</Text>
