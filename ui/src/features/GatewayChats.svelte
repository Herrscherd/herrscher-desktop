<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, IconButton, Plus, Popover, Stack, Text, TextField } from "../lib/ui";
import { chatText, type GatewayChat } from "../model/gatewayBoard";
import GatewayFact from "./GatewayFact.svelte";

interface Props {
  chats: readonly GatewayChat[];
  frozen: boolean;
  onallow: (chat: string) => Promise<boolean>;
}

let { chats, frozen, onallow }: Props = $props();

const { t } = useLocale();
let open = $state(false);
let chat = $state("");

async function allow() {
  if (await onallow(chat.trim())) {
    chat = "";
  }
  open = false;
}
</script>

<GatewayFact label={t("gateways.chats")}>
  {#each chats as allowed (allowed.id)}
    <Chip>{chatText(allowed, t)}</Chip>
  {:else}
    <Text size="md" tone="mu">{t("gateways.chats.none")}</Text>
  {/each}
  <Popover {open} label={t("gateways.chats.add")} align="start" width={320} padded="roomy" headless fixed onclose={() => { open = false; }}>
    {#snippet trigger()}
      <IconButton glyph={Plus} size="sm" glyphSize={12} tone="mu" label={t("gateways.chats.add")} popup="dialog" expanded={open} onclick={() => { open = !open; }} />
    {/snippet}
    <Stack direction="row" align="center" gapCss="var(--space-8)">
      <TextField airy bind:value={chat} label={t("gateways.chats.id")} placeholder={t("gateways.chats.id")} />
      <Button variant="primary" size="sm" loose disabled={frozen || chat.trim() === ""} onclick={() => void allow()}>{t("gateways.chats.save")}</Button>
    </Stack>
  </Popover>
</GatewayFact>
