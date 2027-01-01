<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, DashedNote, Dialog, Field, Notice, Select, Spacer } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import type { HostRow } from "../model/hosts";
import type { ProjectRow } from "../model/projects";

interface Props {
  projects: readonly ProjectRow[];
  hosts: readonly HostRow[];
  frozen: boolean;
  failure: Failure | null;
  onsubmit: (project: string, host: string) => void;
  onclose: () => void;
}

let { projects, hosts, frozen, failure, onsubmit, onclose }: Props = $props();

const { t } = useLocale();
let project = $state("");
let host = $state("");
const chosenProject = $derived(project || (projects[0]?.name ?? ""));
const chosenHost = $derived(host || (hosts[0]?.name ?? ""));
</script>

<Dialog compact title={t("hosts.rules.add")} closeLabel={t("hosts.dialog.close")} {onclose}>
  {#if projects.length === 0}
    <DashedNote>{t("hosts.rules.none")}</DashedNote>
  {:else if hosts.length === 0}
    <DashedNote>{t("hosts.policy.none")}</DashedNote>
  {:else}
    <Field variant="form" term={t("hosts.rules.project")}>
      <Select framed width="100%" label={t("hosts.rules.project")} groups={[{ label: null, options: projects.map(({ name }) => ({ value: name, label: name })) }]} bind:value={() => chosenProject, (next) => { project = next; }} />
    </Field>
    <Field variant="form" term={t("hosts.col.host")}>
      <Select framed width="100%" label={t("hosts.col.host")} groups={[{ label: null, options: hosts.map(({ name }) => ({ value: name, label: name })) }]} bind:value={() => chosenHost, (next) => { host = next; }} />
    </Field>
  {/if}
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
  {#snippet footer()}
    <Spacer />
    <Button variant="primary" size="sm" disabled={frozen || chosenProject === "" || chosenHost === ""} onclick={() => onsubmit(chosenProject, chosenHost)}>{t("hosts.rules.submit")}</Button>
  {/snippet}
</Dialog>
