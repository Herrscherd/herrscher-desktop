<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Stack, TextField } from "../lib/ui";

interface Props {
  busy: boolean;
  onstore: (file: string) => void;
}

let { busy, onstore }: Props = $props();

const { t } = useLocale();
let file = $state("");
</script>

<Stack direction="row" align="center" gap={2}>
  <TextField bind:value={file} airy inset="9px" label={t("agents.image.file")} placeholder={t("agents.image.filePlaceholder")} />
  <Button variant="secondary" size="sm" loose disabled={busy || file.trim() === ""} onclick={() => onstore(file.trim())}>
    {t("agents.image.store")}
  </Button>
</Stack>
