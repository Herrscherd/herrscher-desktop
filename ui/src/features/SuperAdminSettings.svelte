<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Select, SettingRow, TextField } from "../lib/ui";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { type RoleGrant, roleListVerb, roles } from "../model/roles";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act, list } from "../verbs/call";
import { roleGrant, roleRevoke } from "../verbs/catalog";
import ConfirmButton from "./ConfirmButton.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const grants = daemonResource(() => list(roleListVerb, {}, language).then(readingOfListing), { online: () => daemonOnline });
const write = new SettingsWrite(() => grants.reload());
let principal = $state("");
let role = $state<string>("viewer");
const frozen = $derived(!daemonOnline || write.busy !== null);
const roleGroups = [{ label: null, options: roles.map((value) => ({ value, label: t(`privacy.role.${value}`) })) }];

function grantTitle(grant: RoleGrant): string {
  return grant.label === "" ? grant.principal : grant.label;
}

async function grantNew() {
  const target = { principal: principal.trim(), role };
  if (await write.run("grant", () => act(roleGrant, target, language))) {
    principal = "";
  }
}

function changeRole(grant: RoleGrant, next: string) {
  void write.run(grant.principal, () =>
    act(roleGrant, { principal: grant.principal, role: next, label: grant.label || undefined }, language),
  );
}
</script>

<ResourcePage
  title={t("settings.nav.super-admin")}
  description={t("superAdmin.description")}
  resource={grants}
  {write}
  emptyKey="superAdmin.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet before()}
    <Card bare>
      <SettingRow title={t("superAdmin.grant")} description={t("superAdmin.grant.description")} wrap>
        {#snippet control()}
          <TextField bind:value={principal} label={t("superAdmin.principal")} placeholder={t("superAdmin.principal.placeholder")} width="var(--size-220)" />
          <Select framed label={t("superAdmin.role")} groups={roleGroups} bind:value={role} />
          <Button variant="outline" size="sm" disabled={frozen || principal.trim() === ""} onclick={() => void grantNew()}>{t("superAdmin.grant.action")}</Button>
        {/snippet}
      </SettingRow>
    </Card>
  {/snippet}
  {#snippet content(listed)}
    <Card bare>
      {#each listed as grant, index (grant.principal)}
        <SettingRow title={grantTitle(grant)} description={grant.label === "" ? "" : grant.principal} divided={index > 0} wrap>
          {#snippet control()}
            <Select
              framed
              disabled={frozen}
              label={t("superAdmin.roleOf", { name: grantTitle(grant) })}
              groups={roleGroups}
              bind:value={() => grant.role, (next) => changeRole(grant, next)}
            />
            <ConfirmButton
              action={t("superAdmin.revoke")}
              confirm={t("superAdmin.revoke.confirm")}
              label={t("superAdmin.revokeNamed", { name: grantTitle(grant) })}
              disabled={frozen}
              onconfirm={() => void write.run(grant.principal, () => act(roleRevoke, { principal: grant.principal }, language))}
            />
          {/snippet}
        </SettingRow>
      {/each}
    </Card>
  {/snippet}
</ResourcePage>
