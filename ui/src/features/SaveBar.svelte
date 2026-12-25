<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { ActionBar, Button, Icon, Pencil, Stack } from "../lib/ui";

interface Props {
  dirty: boolean;
  saving: boolean;
  blocked: boolean;
  oncancel: () => void;
  onsave: () => void;
  children: Snippet;
}

let { dirty, saving, blocked, oncancel, onsave, children }: Props = $props();

const { t } = useLocale();
</script>

<ActionBar fid="agent-profile-save">
  {#if dirty}
    <Icon glyph={Pencil} size={13} tone="di" />
  {/if}
  <Stack direction="row" grow>{@render children()}</Stack>
  <Button variant="ghost" size="sm" loose disabled={!dirty || saving} onclick={oncancel}>{t("agents.profile.cancel")}</Button>
  <Button variant="primary" size="sm" loose disabled={!dirty || saving || blocked} onclick={onsave}>
    {saving ? t("agents.profile.saving") : t("agents.profile.save")}
  </Button>
</ActionBar>
