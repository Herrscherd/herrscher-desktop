<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Select, SettingRow, Text, TextField } from "../lib/ui";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { projectRoles, projectVisibilities } from "../model/projectSharing";
import { projectListVerb } from "../model/projects";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act, list } from "../verbs/call";
import { projectAdd, projectRemove, projectVisibility } from "../verbs/catalog";
import ConfirmButton from "./ConfirmButton.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const projects = daemonResource(() => list(projectListVerb, {}, language).then(readingOfListing), {
  online: () => daemonOnline,
});
const write = new SettingsWrite(() => projects.reload());
let picked = $state("");
let member = $state("");
let role = $state<string>("read");
let visibility = $state("");
let done = $state(false);
const project = $derived(picked !== "" ? picked : (projects.value?.[0]?.name ?? ""));
const frozen = $derived(!daemonOnline || write.busy !== null);
const roleGroups = [{ label: null, options: projectRoles.map((value) => ({ value, label: t(`projectSharing.role.${value}`) })) }];
const visibilityGroups = [
  {
    label: null,
    options: [
      { value: "", label: t("projectSharing.visibility.pick"), disabled: true },
      ...projectVisibilities.map((value) => ({ value, label: t(`projectSharing.visibility.${value}`) })),
    ],
  },
];

async function grant() {
  const shared = { project, member: member.trim(), role };
  done = await write.run("grant", () => act(projectAdd, shared, language));
}

async function withdraw() {
  const target = { project, member: member.trim() };
  done = await write.run("withdraw", () => act(projectRemove, target, language));
}

async function changeVisibility() {
  const target = { project, visibility };
  done = await write.run("visibility", () => act(projectVisibility, target, language));
}
</script>

<ResourcePage
  title={t("settings.nav.project-sharing")}
  description={t("projectSharing.description")}
  resource={projects}
  {write}
  emptyKey="projectSharing.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet content(listed)}
    <Card bare>
      <SettingRow title={t("projectSharing.project")} description={listed.find((row) => row.name === project)?.repos.join(", ") ?? ""} wrap>
        {#snippet control()}
          <Select
            framed
            label={t("projectSharing.project")}
            groups={[{ label: null, options: listed.map((row) => ({ value: row.name, label: row.name })) }]}
            bind:value={() => project, (next) => { picked = next; done = false; }}
          />
        {/snippet}
      </SettingRow>
      <SettingRow title={t("projectSharing.visibility")} description={t("projectSharing.visibility.description")} divided wrap>
        {#snippet control()}
          <Select framed label={t("projectSharing.visibility")} groups={visibilityGroups} bind:value={visibility} />
          <Button variant="outline" size="sm" disabled={frozen || visibility === ""} onclick={() => void changeVisibility()}>{t("projectSharing.apply")}</Button>
        {/snippet}
      </SettingRow>
      <SettingRow title={t("projectSharing.member")} description={t("projectSharing.member.description")} divided wrap>
        {#snippet control()}
          <TextField bind:value={member} label={t("projectSharing.member")} placeholder={t("projectSharing.member.placeholder")} width="var(--size-220)" />
          <Select framed label={t("projectSharing.role")} groups={roleGroups} bind:value={role} />
          <Button variant="outline" size="sm" disabled={frozen || member.trim() === ""} onclick={() => void grant()}>{t("projectSharing.grant")}</Button>
          <ConfirmButton
            action={t("projectSharing.withdraw")}
            confirm={t("projectSharing.withdraw.confirm")}
            label={t("projectSharing.withdraw")}
            disabled={frozen || member.trim() === ""}
            onconfirm={() => void withdraw()}
          />
        {/snippet}
      </SettingRow>
    </Card>
    {#if done}
      <Text size="sm" tone="ok" role="status">{t("projectSharing.done", { project })}</Text>
    {/if}
  {/snippet}
</ResourcePage>
