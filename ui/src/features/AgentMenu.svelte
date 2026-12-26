<script lang="ts">
import { useLocale } from "../i18n/context";
import { ActionMenu, Button, Dialog, Kbd, Stack, Text } from "../lib/ui";
import { refusalMessage, saveAgentEdits } from "../model/agentFields";
import { type AgentWrite, writeAgent } from "../model/agentWrite";
import { callOf } from "../verbs/call";
import { agentDelete } from "../verbs/catalog";

interface Props {
  name: string;
  isDefault: boolean;
  onengine: () => void;
  onsaved: () => void;
  ondeleted: (name: string) => void;
}

let { name, isDefault, onengine, onsaved, ondeleted }: Props = $props();

const { language, t } = useLocale();
let open = $state(false);
let deleting = $state(false);
let busy = $state(false);
let refusal = $state<string | null>(null);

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

function toggle(next: boolean) {
  open = next;
  refusal = null;
}

function askDeletion() {
  close();
  deleting = true;
}

function editEngine() {
  close();
  onengine();
}

async function makeDefault() {
  await write(() => saveAgentEdits(name, [{ kind: "default", on: true }], language), onsaved);
  open = refusal !== null;
}

function remove() {
  const removed = name;
  return write(() => writeAgent(callOf(agentDelete, { name: removed }), language), () => ondeleted(removed));
}
</script>

<ActionMenu
  bind:open={() => open, toggle}
  label={t("agents.menu.open")}
  size="sm"
  glyphSize={14}
  {refusal}
  actions={[
    { label: t("agents.menu.engine"), onselect: editEngine },
    {
      label: t(isDefault ? "agents.menu.isDefault" : "agents.menu.makeDefault"),
      disabled: isDefault || busy,
      onselect: makeDefault,
    },
    { label: t("agents.menu.delete"), disabled: busy, onselect: askDeletion },
  ]}
/>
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
