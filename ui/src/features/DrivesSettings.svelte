<script lang="ts">
import ConnectorSettings from "./ConnectorSettings.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();
</script>

<ConnectorSettings
  family="drive"
  title="settings.nav.drives"
  description="drives.description"
  empty="drives.none"
  unserved="drives.unserved"
  {daemonOnline}
/>
