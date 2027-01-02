<script lang="ts">
import { useLocale } from "../i18n/context";
import { Pencil } from "../lib/ui";
import { modeOptions, offeredModes, type SessionMode, sessionModeOf } from "../model/sessionMode";
import ChoicePicker from "./ChoicePicker.svelte";

interface Props {
  mode: SessionMode;
  blocked?: string | undefined;
  onchange: (mode: SessionMode) => void;
}

let { mode, blocked = undefined, onchange }: Props = $props();

const { t } = useLocale();
const options = $derived(modeOptions(offeredModes(mode), t));

function choose(word: string) {
  const chosen = sessionModeOf(word);
  if (chosen !== null && chosen !== mode) {
    onchange(chosen);
  }
}
</script>

<ChoicePicker bind:value={() => mode, choose} label={t("newSession.approvals")} {options} icon={Pencil} {blocked} />
