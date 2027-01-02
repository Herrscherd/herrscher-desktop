<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, Plus, SettingRow, Text } from "../lib/ui";
import { deviceDescription } from "../model/surfaceDevices";
import type { SurfaceDevice } from "../model/surfaceSettings";

interface Props {
  devices: SurfaceDevice[];
  busyId: string | null;
  disabled: boolean;
  problemOf: (id: string) => string | undefined;
  onadd: (id: string) => void;
}

let { devices, busyId, disabled, problemOf, onadd }: Props = $props();

const { language, t } = useLocale();
</script>

{#each devices as device, index (device.id)}
  <SettingRow wrap divided={index > 0} title={device.name} description={deviceDescription(device, language, t)} problem={problemOf(device.id)} problemId={`surface-device-${index}-problem`}>
    {#snippet control()}
      {#if device.state === "paired"}
        <Chip tone="ok">{t("surfaces.devices.paired")}</Chip>
      {:else if device.state === "available"}
        <Button variant="outline" size="sm" icon={Plus} iconSize={13} disabled={disabled || busyId !== null} onclick={() => onadd(device.id)}>
          {busyId === device.id ? t("surfaces.devices.adding") : t("surfaces.devices.add")}
        </Button>
      {:else}
        <Text size="xs" tone="di">{t("surfaces.devices.offline")}</Text>
      {/if}
    {/snippet}
  </SettingRow>
{/each}
