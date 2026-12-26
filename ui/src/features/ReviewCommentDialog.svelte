<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Notice, Stack, Text, TextArea, TextField } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { commentableLine, type PatchLine } from "../model/review";

interface Props {
  path: string;
  lines: PatchLine[];
  start: number | null;
  busy: boolean;
  failure: Failure | null;
  onsend: (line: number, body: string) => void;
  onclose: () => void;
}

let { path, lines, start, busy, failure, onsend, onclose }: Props = $props();

const { t } = useLocale();
const refusalId = $props.id();
let entered = $state(untrack(() => (start === null ? "" : String(start))));
let body = $state("");
const line = $derived(commentableLine(entered, lines));
const refused = $derived(entered.trim() !== "" && line === null);

function send() {
  if (line !== null && body.trim() !== "") {
    onsend(line, body.trim());
  }
}
</script>

<Dialog title={t("review.comment.title")} closeLabel={t("review.comment.close")} {onclose}>
  <Stack gap={3}>
    <Text size="sm" tone="mu" mono truncate title={path}>{path}</Text>
    <TextField bind:value={entered} label={t("review.comment.line")} placeholder={t("review.comment.line")} inputmode="decimal" invalid={refused} describedby={refused ? refusalId : undefined} />
    {#if refused}
      <Text size="xs" tone="err" id={refusalId} wrap="words">{t("review.comment.lineUnknown")}</Text>
    {/if}
    <TextArea bind:value={body} label={t("review.comment.label")} placeholder={t("review.comment.placeholder")} focusOnMount framed />
    {#if failure !== null}
      <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    {/if}
  </Stack>
  {#snippet footer()}
    <Button variant="ghost" onclick={onclose}>{t("review.comment.cancel")}</Button>
    <Button variant="primary" disabled={busy || line === null || body.trim() === ""} onclick={send}>
      {t("review.comment.send")}
    </Button>
  {/snippet}
</Dialog>
