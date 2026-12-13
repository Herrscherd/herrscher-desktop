<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, DashedNote, IconButton, Stack, Text, Toaster, X } from "../lib/ui";
import { scopeOf } from "../model/blockRefs";
import { type BlockToast, dismissToast, pushToast } from "../model/blockToasts";
import { type BlockNode, fitsBlockLimits } from "../model/blockTree";
import type { Registry } from "../model/registry.svelte";
import BlockView from "./BlockView.svelte";

interface Props {
  kind: string;
  root: BlockNode | null;
  params: Record<string, string>;
  registry: Registry;
  object?: unknown;
}

let { kind, root, params, registry, object = undefined }: Props = $props();

const { t } = useLocale();

let toasts = $state<BlockToast[]>([]);
let latestToast = 0;

const refs = $derived(scopeOf(params, object));
const tooLarge = $derived(root !== null && !fitsBlockLimits(root));

function notify(outcome: { tone: "ok" | "err"; text: string }) {
  latestToast += 1;
  toasts = pushToast(toasts, { id: latestToast, tone: outcome.tone, text: outcome.text });
}
</script>

<Stack gap={3}>
  {#if root === null}
    <DashedNote>{t("blocks.emptyDefault")}</DashedNote>
  {:else if tooLarge}
    <DashedNote>{t("blocks.tooLarge")}</DashedNote>
  {:else}
    <BlockView {kind} node={root} {refs} {registry} ontoast={notify} />
  {/if}
</Stack>

<Toaster label={t("blocks.toastsLabel")}>
  {#each toasts as toast (toast.id)}
    <Card tone={toast.tone === "err" ? "err" : "neutral"}>
      <Stack direction="row" gap={2} align="center">
        <Stack grow>
          <Text size="sm" tone="fg">{toast.text}</Text>
        </Stack>
        <IconButton
          glyph={X}
          label={t("blocks.close")}
          size="sm"
          onclick={() => {
            toasts = dismissToast(toasts, toast.id);
          }}
        />
      </Stack>
    </Card>
  {/each}
</Toaster>
