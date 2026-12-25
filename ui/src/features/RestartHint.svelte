<script lang="ts">
import { useLocale } from "../i18n/context";
import { Notice, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { serviceRestart } from "../verbs/catalog";
import ConfirmButton from "./ConfirmButton.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const write = new SettingsWrite(async () => undefined);
</script>

<Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
  <Text size="sm" tone="mu">{t("settings.nextRestart")}</Text>
  <ConfirmButton
    action={t("daemonSettings.restart.action")}
    confirm={t("daemonSettings.restart.confirm")}
    label={t("daemonSettings.restart")}
    disabled={!daemonOnline || write.busy !== null}
    onconfirm={() => void write.run("restart", () => act(serviceRestart, {}, language))}
  />
  {#if write.failure !== null}
    <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
  {/if}
</Stack>
