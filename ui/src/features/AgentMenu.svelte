<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, Ellipsis, IconButton, Kbd, Popover, Stack, Text } from "../lib/ui";
import { refusalMessage, saveAgentEdits } from "../model/agentFields";
import { type AgentWrite, writeAgent } from "../model/agentWrite";
import { callOf } from "../verbs/call";
import { agentDelete } from "../verbs/catalog";

interface Props {
  name: string;
  isDefault: boolean;
  onsaved: () => void;
  ondeleted: (name: string) => void;
}

let { name, isDefault, onsaved, ondeleted }: Props = $props();

const { language, t } = useLocale();
let open = $state(false);
let deleting = $state(false);
let busy = $state(false);
let refusal = $state<string | null>(null);
let wrapper = $state<HTMLDivElement | undefined>(undefined);

async function write(task: () => Promise<AgentWrite>, done: () => void) {
  busy = true;
  refusal = null;
  const outcome = await task();
  busy = false;
  if (outcome.ok) {
    close();
    done();
  } else {
    refusal = refusalMessage(outcome, t);
  }
}

function close() {
  open = false;
  deleting = false;
  refusal = null;
}

function askDeletion() {
  close();
  deleting = true;
}

const makeDefault = () => write(() => saveAgentEdits(name, [{ kind: "default", on: true }], language), onsaved);
function remove() {
  const removed = name;
  return write(() => writeAgent(callOf(agentDelete, { name: removed }), language), () => ondeleted(removed));
}
</script>

<Popover bind:wrapper {open} label={t("agents.menu.open")} width={200} onclose={close}>
  {#snippet trigger()}
    <IconButton glyph={Ellipsis} glyphSize={14} label={t("agents.menu.open")} size="sm" expanded={open} onclick={() => { open = !open; }} />
  {/snippet}
  <Stack direction="column" paddingCss="var(--space-8)">
    <Button variant="ghost" size="sm" disabled={isDefault || busy} onclick={makeDefault}>
      {t(isDefault ? "agents.menu.isDefault" : "agents.menu.makeDefault")}
    </Button>
    <Button variant="ghost" size="sm" disabled={busy} onclick={askDeletion}>{t("agents.menu.delete")}</Button>
    {#if refusal !== null}
      <Text size="xs" tone="err">{refusal}</Text>
    {/if}
  </Stack>
</Popover>
{#if deleting}
  <Dialog compact title={t("agents.delete.title", { name })} closeLabel={t("agents.create.close")} onclose={close}>
    {#snippet hints()}
      <Kbd>{t("keys.escape")}</Kbd>
    {/snippet}
    <Stack direction="column" gap={2}>
      <Text size="sm">{t("agents.delete.note", { name })}</Text>
      {#if refusal !== null}
        <Text size="sm" tone="err">{refusal}</Text>
      {/if}
    </Stack>
    {#snippet footer()}
      <Button variant="ghost" size="sm" onclick={close}>{t("agents.create.cancel")}</Button>
      <Button variant="danger" size="sm" disabled={busy} onclick={remove}>{t("agents.menu.delete")}</Button>
    {/snippet}
  </Dialog>
{/if}
