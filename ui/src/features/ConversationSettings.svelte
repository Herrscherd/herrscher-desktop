<script lang="ts">
import { useLocale } from "../i18n/context";
import { loadConfigValues } from "../model/configValues";
import { daemonResource } from "../model/daemonResource.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import ConfigFields from "./ConfigFields.svelte";
import type { ConfigField } from "./configFields";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const fields = [
  {
    key: "compactAt",
    kind: "amount",
    title: "conversation.compactAt",
    description: "conversation.compactAt.description",
    placeholder: "conversation.compactAt.auto",
    unit: "conversation.percent",
    bounds: { min: 0, max: 100 },
  },
  {
    key: "contextDelta.enabled",
    kind: "flag",
    fallback: false,
    title: "conversation.contextDelta",
    description: "conversation.contextDelta.description",
  },
  {
    key: "stablePrefix.enabled",
    kind: "flag",
    fallback: false,
    title: "conversation.stablePrefix",
    description: "conversation.stablePrefix.description",
  },
  {
    key: "outboundFileMaxMB",
    kind: "amount",
    title: "conversation.fileMax",
    description: "conversation.fileMax.description",
    placeholder: "conversation.fileMax.default",
    unit: "conversation.megabytes",
    bounds: { min: 1, max: 1024 },
  },
] as const satisfies readonly ConfigField[];

const { language, t } = useLocale();
const values = daemonResource(() => loadConfigValues(fields.map((field) => field.key), language), { online: () => daemonOnline });
const write = new SettingsWrite(() => values.reload());
</script>

<ResourcePage title={t("settings.nav.conversation")} description={t("conversation.description")} resource={values} {write}>
  {#snippet content(read)}
    <ConfigFields {fields} values={read} {write} />
  {/snippet}
</ResourcePage>
