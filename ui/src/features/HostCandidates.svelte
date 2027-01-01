<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, Notice, Search, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { discoverHosts, type HostCandidate, type HostDiscovery, hostRoutes } from "../model/hostDiscovery";
import type { Reading } from "../model/listing";

interface Props {
  online: boolean;
  onchoose: (candidate: HostCandidate) => void;
}

let { online, onchoose }: Props = $props();

const { language, t } = useLocale();
let found = $state<Reading<HostDiscovery> | null>(null);
let searching = $state(false);

function sourceName(source: string): string {
  const route = hostRoutes.find((known) => known === source);
  return route === undefined ? source : t(`hosts.discover.route.${route}`);
}

async function search() {
  searching = true;
  found = await discoverHosts(language);
  searching = false;
}
</script>

<Stack gapCss="var(--space-8)">
  <Stack direction="row" align="center" gapCss="var(--space-12)" wrap>
    <Stack grow minWidthCss="0" basisCss="var(--size-180)">
      <Text size="xs" tone="di">{t("hosts.discover.what")}</Text>
    </Stack>
    <Button variant="outline" size="sm" icon={Search} iconSize={13} disabled={!online || searching} onclick={() => void search()}>{t(searching ? "hosts.discover.searching" : "hosts.discover.search")}</Button>
  </Stack>
  {#if found !== null && !found.ok}
    <Notice lead={failureLead(found.failure, t)} detail={failureDetail(found.failure, t)} />
  {:else if found !== null}
    {#if found.value.candidates.length === 0}
      <Text as="p" size="sm" tone="mu" role="status">{t("hosts.discover.none")}</Text>
    {/if}
    {#each found.value.candidates as candidate (`${candidate.route} ${candidate.name} ${candidate.address}`)}
      <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
        <Stack grow minWidthCss="0" basisCss="var(--size-180)">
          <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
            <Text size="sm" tone="fg" weight={500}>{candidate.name}</Text>
            <Chip>{t(`hosts.discover.route.${candidate.route}`)}</Chip>
            {#if candidate.verified}
              <Chip tone="ok">{t("hosts.discover.verified")}</Chip>
            {/if}
          </Stack>
          <Text size="xs" tone="di" mono truncate title={candidate.address}>{candidate.address}</Text>
          {#if candidate.fingerprint !== ""}
            <Text size="xs" tone="di" mono wrap="anywhere">{candidate.fingerprint}</Text>
          {/if}
        </Stack>
        <Button variant="outline" size="sm" onclick={() => onchoose(candidate)}>{t("hosts.discover.use")}</Button>
      </Stack>
    {/each}
    {#if found.value.unreadSources.length > 0}
      <Text as="p" size="xs" tone="warn">{t("hosts.discover.unread", { sources: found.value.unreadSources.map(sourceName).join(", ") })}</Text>
    {/if}
  {/if}
</Stack>
