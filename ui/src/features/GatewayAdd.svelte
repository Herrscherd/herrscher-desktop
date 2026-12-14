<script lang="ts">
import { onMount } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Dialog,
  Field,
  Kbd,
  Notice,
  Select,
  type SelectGroup,
  Separator,
  Text,
  TextField,
} from "../lib/ui";
import { loadGatewayKinds } from "../model/creation";
import { addGateway, canAddGateway, type GatewayDraft } from "../model/gatewayAdd";
import type { Reading } from "../model/listing";

interface Props {
  onclose: (added: string | null) => void;
}

let { onclose }: Props = $props();

const { language, t } = useLocale();
let type = $state("");
let name = $state("");
let kinds = $state<Reading<string[]> | null>(null);
let adding = $state(false);
let refusal = $state<string | null>(null);
let failure = $state<Failure | null>(null);

const draft = $derived<GatewayDraft>({ type, name });
const ready = $derived(canAddGateway(draft, adding));
const groups = $derived<SelectGroup[]>([
  {
    label: null,
    options: (kinds?.ok ? kinds.value : []).map((kind) => ({ value: kind, label: kind })),
  },
]);
const notice = $derived(failure ?? (kinds !== null && !kinds.ok ? kinds.failure : null));

onMount(() => {
  void loadGatewayKinds(language).then((reading) => {
    kinds = reading;
    if (reading.ok && reading.value.length > 0) {
      type = reading.value[0] ?? "";
    }
  });
});

async function add() {
  if (!ready) {
    return;
  }
  const added = name.trim();
  adding = true;
  failure = null;
  refusal = null;
  const outcome = await addGateway(draft, language);
  adding = false;
  if (!outcome.ok && "refused" in outcome) {
    refusal = outcome.refused;
  } else if (!outcome.ok) {
    failure = outcome.failure;
  } else {
    onclose(added);
  }
}
</script>

<Dialog compact title={t("agents.gateway.title")} closeLabel={t("agents.gateway.close")} onclose={() => onclose(null)}>
  {#snippet hints()}
    <Kbd>{t("keys.escape")}</Kbd>
  {/snippet}
  {#if kinds === null}
    <Text tone="di">{t("agents.gateway.loading")}</Text>
  {:else if kinds.ok && kinds.value.length === 0}
    <Text tone="di">{t("agents.gateway.none")}</Text>
  {:else}
    <Field variant="form" term={t("agents.gateway.type")}>
      <Select bind:value={type} framed width="200px" label={t("agents.gateway.type")} {groups} />
    </Field>
    <Field variant="form" term={t("agents.gateway.name")}>
      <TextField
        bind:value={name}
        width="200px"
        inset="9px"
        label={t("agents.gateway.name")}
        placeholder={t("agents.gateway.namePlaceholder")}
        focusOnMount
      />
    </Field>
    <Separator />
    <Text size="xs" tone="di">{t("agents.gateway.secretNote")}</Text>
  {/if}
  {#if refusal !== null}
    <Notice lead={t("agents.gateway.notAdded")} detail={refusal} />
  {/if}
  {#if notice !== null}
    <Notice
      lead={t(`failure.${notice.code}`)}
      detail={notice.detail === "" ? t("daemon.noDetail") : notice.detail}
    />
  {/if}
  {#snippet footer()}
    {#if adding}
      <Text size="xs" tone="di">{t("agents.gateway.adding")}</Text>
    {/if}
    <Button variant="ghost" size="sm" onclick={() => onclose(null)}>{t("agents.gateway.cancel")}</Button>
    <Button variant="primary" size="sm" disabled={!ready} onclick={() => void add()}>
      {t("agents.gateway.submit")}
    </Button>
  {/snippet}
</Dialog>
