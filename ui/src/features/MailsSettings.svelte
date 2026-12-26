<script lang="ts">
import ConnectorSettings from "./ConnectorSettings.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();
</script>

<ConnectorSettings
  family="mail"
  title="settings.nav.mails"
  description="mails.description"
  empty="mails.none"
  unserved="mails.unserved"
  {daemonOnline}
/>
