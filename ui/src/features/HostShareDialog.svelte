<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Field, Notice, Select, Spacer, Text, TextField } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { allowAllProjectsCall, allowProjectsCall, type FullPolicy, fullPolicies, type HostRow, setWhenFullCall } from "../model/hosts";
import type { VerbCall } from "../verbs/call";

interface Props {
  host: HostRow;
  frozen: boolean;
  failure: Failure | null;
  onsubmit: (calls: VerbCall[]) => void;
  onclose: () => void;
}

let { host, frozen, failure, onsubmit, onclose }: Props = $props();

const { t } = useLocale();
const allowed = $derived(host.projects.join(", "));
let projects = $state(untrack(() => allowed));
let policy = $state<FullPolicy>(untrack(() => host.whenFull));
const changes = $derived([
  ...(policy === host.whenFull ? [] : [setWhenFullCall(host.name, policy)]),
  ...(projects.trim() === allowed ? [] : [allowProjectsCall(host.name, projects)]),
]);
</script>

<Dialog compact title={t("hosts.share.title", { name: host.name })} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Field variant="form" term={t("hosts.policy.title")}>
    <Select
      framed
      width="100%"
      label={t("hosts.policy.title")}
      groups={[{ label: null, options: fullPolicies.map((value) => ({ value, label: t(`hosts.policy.${value}`) })) }]}
      bind:value={() => policy, (chosen) => { policy = fullPolicies.find((value) => value === chosen) ?? policy; }}
    />
  </Field>
  <Field variant="form" term={t("hosts.add.projects")}>
    <TextField label={t("hosts.add.projects")} placeholder={t("hosts.add.projectsPlaceholder")} bind:value={projects} />
  </Field>
  <Text as="p" size="xs" tone="di">{t(host.allProjects ? "hosts.projects.allowed" : "hosts.projects.intro")}</Text>
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
  {#snippet footer()}
    {#if !host.allProjects}
      <Button variant="outline" size="sm" disabled={frozen} onclick={() => onsubmit([allowAllProjectsCall(host.name)])}>{t("hosts.projects.all")}</Button>
    {/if}
    <Spacer />
    <Button variant="primary" size="sm" disabled={frozen || changes.length === 0} onclick={() => onsubmit(changes)}>{t("hosts.policy.save")}</Button>
  {/snippet}
</Dialog>
