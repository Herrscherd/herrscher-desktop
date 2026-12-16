<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Ellipsis, IconButton, Popover, Stack } from "../lib/ui";

interface Props {
  label: string;
  onremove: () => void;
}

let { label, onremove }: Props = $props();

const { t } = useLocale();
let open = $state(false);
let wrapper = $state<HTMLDivElement | undefined>(undefined);

function remove() {
  open = false;
  onremove();
}
</script>

<Popover bind:wrapper {open} {label} width={200} onclose={() => { open = false; }}>
  {#snippet trigger()}
    <IconButton glyph={Ellipsis} {label} size="sm" expanded={open} onclick={() => { open = !open; }} />
  {/snippet}
  <Stack direction="column" paddingCss="var(--space-8)">
    <Button variant="ghost" size="sm" onclick={remove}>{t("approvals.rules.remove")}</Button>
  </Stack>
</Popover>
