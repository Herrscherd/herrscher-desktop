<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Dialog, RefreshCw, Text } from "../lib/ui";
import CommandCopy from "./CommandCopy.svelte";

interface Props {
  title: string;
  description: string;
  command: string | null;
  onredetect: () => void;
  onclose: () => void;
  children?: Snippet;
}

let { title, description, command, onredetect, onclose, children }: Props = $props();

const { t } = useLocale();
</script>

<Dialog {title} closeLabel={t("providers.dialog.close")} {onclose}>
  <Text as="p" size="md" tone="mu">{description}</Text>
  {@render children?.()}
  {#if command !== null}
    <CommandCopy {command} />
  {/if}
  {#snippet footer()}
    <Button variant="ghost" onclick={onclose}>{t("providers.dialog.close")}</Button>
    <Button variant="primary" icon={RefreshCw} iconSize={13} onclick={onredetect}>{t("providers.detect")}</Button>
  {/snippet}
</Dialog>
