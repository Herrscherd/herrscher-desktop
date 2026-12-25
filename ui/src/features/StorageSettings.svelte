<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, SettingRow, Text } from "../lib/ui";
import { loadWorktrees } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { formatDiskSize } from "../model/format";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { diskByRepo, type RepoDisk } from "../model/storage";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const worktrees = daemonResource(() => loadWorktrees(language).then(readingOfListing), { online: () => daemonOnline });

function detail(disk: RepoDisk): string {
  const count = t(disk.worktrees === 1 ? "storage.worktrees.one" : "storage.worktrees.many", { count: disk.worktrees });
  const unmeasured = disk.worktrees - disk.measured;
  return unmeasured === 0 ? count : `${count}, ${t("storage.unmeasured", { count: unmeasured })}`;
}
</script>

<ResourcePage
  title={t("settings.nav.storage")}
  description={t("storage.description")}
  resource={worktrees}
  emptyKey="storage.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet actions()}
    <Button variant="outline" size="sm" onclick={() => registry.open(settingsRoute("worktrees"))}>{t("storage.clean")}</Button>
  {/snippet}
  {#snippet content(listed)}
    <Card bare>
      {#each diskByRepo(listed) as disk, index (disk.repo)}
        <SettingRow title={disk.repo} description={detail(disk)} divided={index > 0}>
          {#snippet control()}
            {#if disk.measured > 0}
              <Text size="sm" tone="tx" numeric>{formatDiskSize(language, disk.bytes)}</Text>
            {/if}
          {/snippet}
        </SettingRow>
      {/each}
    </Card>
  {/snippet}
</ResourcePage>
