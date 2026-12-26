<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, DashedNote, SettingRow, Text, TextField } from "../lib/ui";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { isOrganisationName, loadOrganisations, organisationRoleKey, personListVerb } from "../model/organisations";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act, list } from "../verbs/call";
import { orgCreate, orgJoin, orgLeave } from "../verbs/catalog";
import ConfirmButton from "./ConfirmButton.svelte";
import ResourcePage from "./ResourcePage.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const organisations = daemonResource(() => loadOrganisations(language), online);
const persons = daemonResource(() => list(personListVerb, {}, language).then(readingOfListing), online);
const write = new SettingsWrite(() => organisations.reload());
let created = $state("");
let invitation = $state("");
const frozen = $derived(!daemonOnline || write.busy !== null);

function personName(id: string): string {
  return persons.value?.find((person) => person.id === id)?.name ?? id;
}

async function create() {
  const name = created.trim();
  if (await write.run("create", () => act(orgCreate, { operands: [name] }, language))) {
    created = "";
  }
}

async function join() {
  const token = invitation.trim();
  if (await write.run("join", () => act(orgJoin, { operands: [token] }, language))) {
    invitation = "";
  }
}
</script>

<ResourcePage title={t("settings.nav.organisation")} description={t("organisation.description")} resource={organisations} {write}>
  {#snippet content(listed)}
    {#if listed.length === 0}
      <DashedNote>{t("organisation.none")}</DashedNote>
    {/if}
    {#each listed as organisation (organisation.name)}
      <SettingsSection title={organisation.name}>
        {#snippet actions()}
          <ConfirmButton
            action={t("organisation.leave")}
            confirm={t("organisation.leave.confirm")}
            label={t("organisation.leaveNamed", { name: organisation.name })}
            disabled={frozen}
            onconfirm={() => void write.run(organisation.name, () => act(orgLeave, { operands: [organisation.name] }, language))}
          />
        {/snippet}
        <Card bare>
          {#each organisation.members as member, index (member.person)}
            <SettingRow title={personName(member.person)} divided={index > 0}>
              {#snippet control()}
                {@const roleKey = organisationRoleKey(member.role)}
                <Text size="sm" tone="mu">{roleKey === null ? member.role : t(roleKey)}</Text>
              {/snippet}
            </SettingRow>
          {/each}
        </Card>
      </SettingsSection>
    {/each}
  {/snippet}
  {#snippet after()}
    <Card bare>
      <SettingRow title={t("organisation.create")} description={t("organisation.create.description")} wrap>
        {#snippet control()}
          <TextField bind:value={created} label={t("organisation.create")} placeholder={t("organisation.create.placeholder")} width="var(--size-220)" />
          <Button variant="outline" size="sm" disabled={frozen || !isOrganisationName(created.trim())} onclick={() => void create()}>{t("organisation.create.action")}</Button>
        {/snippet}
      </SettingRow>
      <SettingRow title={t("organisation.join")} description={t("organisation.join.description")} divided wrap>
        {#snippet control()}
          <TextField bind:value={invitation} label={t("organisation.join")} placeholder={t("organisation.join.placeholder")} width="var(--size-220)" secret />
          <Button variant="outline" size="sm" disabled={frozen || invitation.trim() === ""} onclick={() => void join()}>{t("organisation.join.action")}</Button>
        {/snippet}
      </SettingRow>
    </Card>
  {/snippet}
</ResourcePage>
