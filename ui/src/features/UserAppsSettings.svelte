<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  ArrowLeft,
  Button,
  EmptyState,
  FilePen,
  Frozen,
  Icon,
  ListItem,
  LoaderCircle,
  Notice,
  SquarePen,
  Stack,
  Text,
  TextArea,
  TextField,
} from "../lib/ui";
import { detailOrNoDetail, failureDetail } from "../model/failure";
import type { Registry } from "../model/registry.svelte";
import {
  deleteUserApp,
  isUserAppId,
  listUserApps,
  readUserApp,
  saveUserApp,
  starterUserAppDocument,
  type UserAppSummary,
  type UserAppWrite,
} from "../model/userApps";

interface Props {
  registry: Registry;
  daemonOnline: boolean;
}

type Mode = { kind: "list" } | { kind: "create" } | { kind: "edit"; id: string };

let { registry, daemonOnline }: Props = $props();

const { t, language } = useLocale();
let mode = $state<Mode>({ kind: "list" });
let apps = $state<UserAppSummary[] | null>(null);
let listFailure = $state<Failure | null>(null);
let readFailure = $state<Failure | null>(null);
let id = $state("");
let source = $state("");
let revision = $state<string | null>(null);
let saving = $state(false);
let outcome = $state<UserAppWrite | null>(null);
let confirming = $state(false);
let deleted = $state(false);
const idValid = $derived(isUserAppId(id));
const canSave = $derived(daemonOnline && !saving && source.trim() !== "" && (mode.kind === "edit" || idValid));

async function loadList() {
  listFailure = null;
  const result = await listUserApps(language);
  if (result.ok) {
    apps = result.value;
  } else {
    apps = null;
    listFailure = result.failure;
  }
}

function backToList() {
  mode = { kind: "list" };
  outcome = null;
  confirming = false;
  readFailure = null;
  void loadList();
}

function startCreate() {
  mode = { kind: "create" };
  id = "";
  source = "";
  revision = null;
  outcome = null;
  confirming = false;
  deleted = false;
}

async function openApp(appId: string) {
  readFailure = null;
  outcome = null;
  confirming = false;
  deleted = false;
  const result = await readUserApp(language, appId);
  if (!result.ok) {
    readFailure = result.failure;
    return;
  }
  mode = { kind: "edit", id: appId };
  id = appId;
  source = result.value.document;
  revision = result.value.revision;
}

function useStarter() {
  source = starterUserAppDocument(id);
}

async function save() {
  if (!canSave) {
    return;
  }
  const editing = mode.kind === "edit";
  const target = mode.kind === "edit" ? mode.id : id;
  const listedIds = (apps ?? []).map((app) => app.id);
  saving = true;
  outcome = null;
  const result = await saveUserApp(language, target, source, editing ? revision : null, listedIds);
  saving = false;
  outcome = result;
  if (result.kind === "refused") {
    await loadList();
    return;
  }
  if (result.kind !== "saved") {
    return;
  }
  revision = result.revision;
  mode = { kind: "edit", id: target };
  await registry.refreshApps();
  await loadList();
}

async function remove() {
  if (mode.kind !== "edit" || revision === null) {
    return;
  }
  const target = mode.id;
  saving = true;
  outcome = null;
  const result = await deleteUserApp(language, target, revision);
  saving = false;
  if (result.kind !== "deleted") {
    outcome = result;
    return;
  }
  await registry.refreshApps();
  backToList();
  deleted = true;
}

void loadList();
</script>

<Frozen frozen={!daemonOnline}>
<Stack direction="column" gap={4}>
  {#if !daemonOnline}
    <Notice lead={t("userApps.readOnly")} />
  {/if}

  {#if mode.kind === "list"}
    <Stack direction="row" gap={2} align="center" justify="between">
      <Stack direction="column" gap={1}>
        <Text as="h3" size="sm" weight={600}>{t("userApps.title")}</Text>
        <Text size="xs" tone="mu">{t("userApps.description")}</Text>
      </Stack>
      <Button variant="secondary" size="sm" icon={SquarePen} onclick={startCreate}>{t("userApps.create")}</Button>
    </Stack>

    {#if deleted}
      <Text size="sm" tone="ok">{t("userApps.deleted")}</Text>
    {/if}

    {#if listFailure !== null}
      <Notice lead={t("userApps.loadFailed")} detail={failureDetail(listFailure, t)} />
      <Button variant="secondary" size="sm" onclick={() => void loadList()}>{t("userApps.retry")}</Button>
    {:else if apps === null}
      <Stack direction="row" gap={2} align="center">
        <Icon glyph={LoaderCircle} size={16} />
        <Text size="sm" tone="mu">{t("userApps.loading")}</Text>
      </Stack>
    {:else if apps.length === 0}
      <EmptyState glyph={FilePen} title={t("userApps.empty")} />
    {:else}
      {#each apps as app (app.id)}
        <ListItem onclick={() => void openApp(app.id)}>
          <Stack direction="row" gap={2} align="center" justify="between">
            <Text size="sm" tone="fg" mono wrap="pre">{app.id}</Text>
            <Text size="xs" tone="mu">{t("userApps.edit")}</Text>
          </Stack>
        </ListItem>
      {/each}
    {/if}

    {#if readFailure !== null}
      <Notice lead={t("userApps.loadFailed")} detail={failureDetail(readFailure, t)} />
    {/if}
  {:else}
    <Stack direction="row" gap={2} align="center">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onclick={backToList}>{t("userApps.back")}</Button>
      <Text as="h3" size="sm" weight={600} wrap="pre">{mode.kind === "edit" ? id : t("userApps.new")}</Text>
    </Stack>

    {#if mode.kind === "create"}
      <TextField bind:value={id} label={t("userApps.idLabel")} placeholder={t("userApps.idPlaceholder")} />
      <Text size="xs" tone="mu">{t("userApps.idHelp")}</Text>
      {#if id !== "" && !idValid}
        <Notice lead={t("userApps.idInvalid")} />
      {/if}
      <Button variant="ghost" size="sm" disabled={!idValid} onclick={useStarter}>{t("userApps.starter")}</Button>
    {/if}

    <Text size="xs" tone="mu">{t("userApps.documentHelp")}</Text>
    <TextArea bind:value={source} label={t("userApps.documentLabel")} placeholder={t("userApps.documentPlaceholder")} />

    {#if outcome !== null}
      {#if outcome.kind === "saved"}
        <Text size="sm" tone="ok">{t("userApps.saved")}</Text>
      {:else if outcome.kind === "exists"}
        <Notice lead={t("userApps.exists")} />
        <Button variant="secondary" size="sm" onclick={() => void openApp(id)}>{t("userApps.openExisting")}</Button>
      {:else if outcome.kind === "refused"}
        <Notice lead={t("userApps.refused")} detail={detailOrNoDetail(outcome.reason, t)} />
      {:else if outcome.kind === "failed"}
        <Notice lead={t("userApps.failed")} detail={failureDetail(outcome.failure, t)} />
      {:else if outcome.kind === "tooLarge"}
        <Notice lead={t("userApps.tooLarge")} />
      {:else if outcome.kind === "notJson"}
        <Notice lead={t("userApps.notJson")} />
      {/if}
    {/if}

    <Stack direction="row" gap={2} align="center">
      <Button variant="primary" size="sm" disabled={!canSave} onclick={() => void save()}>
        {saving ? t("userApps.saving") : t("userApps.save")}
      </Button>
      {#if mode.kind === "edit"}
        {#if confirming}
          <Text size="xs" tone="mu">{t("userApps.deleteConfirm")}</Text>
          <Button variant="danger" size="sm" disabled={saving} onclick={() => void remove()}>{t("userApps.deleteAction")}</Button>
          <Button variant="ghost" size="sm" onclick={() => (confirming = false)}>{t("userApps.cancel")}</Button>
        {:else}
          <Button variant="ghost" size="sm" disabled={saving} onclick={() => (confirming = true)}>{t("userApps.delete")}</Button>
        {/if}
      {/if}
    </Stack>
  {/if}
</Stack>
</Frozen>
