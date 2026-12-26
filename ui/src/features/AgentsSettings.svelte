<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, SettingRow } from "../lib/ui";
import { agentDetail } from "../model/agents";
import { loadAgents } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import type { HealthSource } from "../model/health.svelte";
import { nativeRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { agentSetDefault } from "../verbs/catalog";
import AgentMonogram from "./AgentMonogram.svelte";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  registry: Registry;
  health: HealthSource;
  daemonOnline: boolean;
}

let { registry, health, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const agents = daemonResource(() => loadAgents(language).then(readingOfListing), { online: () => daemonOnline });
const write = new SettingsWrite(() => agents.reload());
</script>

<ResourcePage
  title={t("settings.nav.agents")}
  description={t("agentSettings.description")}
  resource={agents}
  {write}
  emptyKey="agents.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet actions()}
    <Button variant="outline" size="sm" onclick={() => registry.open(nativeRoute("agents"))}>{t("agentSettings.open")}</Button>
  {/snippet}
  {#snippet content(listed)}
    <Card bare>
      {#each listed as agent, index (agent.name)}
        <SettingRow title={agent.name} description={agentDetail(agent, (vendor) => health.vendorName(vendor))} divided={index > 0}>
          {#snippet control()}
            <AgentMonogram name={agent.name} color={agent.color} />
            {#if agent.isDefault}
              <Chip tone="neutral" outline>{t("agentSettings.isDefault")}</Chip>
            {:else}
              <Button
                variant="outline"
                size="sm"
                label={t("agentSettings.defaultNamed", { name: agent.name })}
                disabled={!daemonOnline || write.busy !== null}
                onclick={() => void write.run(agent.name, () => act(agentSetDefault, { name: agent.name }, language))}
              >{t("agentSettings.default")}</Button>
            {/if}
          {/snippet}
        </SettingRow>
      {/each}
    </Card>
  {/snippet}
</ResourcePage>
