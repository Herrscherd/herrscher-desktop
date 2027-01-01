<script lang="ts">
import type { Snippet } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Notice, Spacer } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";

interface Props {
  title: string;
  confirm: string;
  ready?: boolean;
  danger?: boolean;
  online: boolean;
  action: () => Promise<Failure | null>;
  reload: () => Promise<unknown>;
  ondone?: (() => void) | undefined;
  onclose: () => void;
  children: Snippet;
}

let { title, confirm, ready = true, danger = false, online, action, reload, ondone = undefined, onclose, children }: Props = $props();

const { t } = useLocale();
const write = new SettingsWrite(() => reload());

async function submit() {
  if (await write.run("submit", action)) {
    ondone?.();
    onclose();
  }
}
</script>

<Dialog compact {title} closeLabel={t("hosts.dialog.close")} {onclose}>
  {@render children()}
  {#if write.failure !== null}
    <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
  {/if}
  {#snippet footer()}
    <Button variant="ghost" size="sm" onclick={onclose}>{t("hosts.add.cancel")}</Button>
    <Spacer />
    <Button variant={danger ? "danger" : "primary"} size="sm" disabled={!online || !ready || write.busy !== null} onclick={() => void submit()}>{confirm}</Button>
  {/snippet}
</Dialog>
