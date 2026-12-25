<script lang="ts">
import { useLocale } from "../i18n/context";
import { Pencil } from "../lib/ui";
import { offeredModes, type SessionMode, sessionModeOf } from "../model/sessionMode";
import ChoicePicker from "./ChoicePicker.svelte";

interface Props {
  mode: SessionMode;
  onchange: (mode: SessionMode) => void;
}

let { mode, onchange }: Props = $props();

const { t } = useLocale();
const options = $derived(
  offeredModes(mode).map((offered) => {
    const label = t(`newSession.approval.${offered}`);
    return {
      value: offered,
      label,
      short: offered === "accept-edits" ? t("newSession.approval.short.accept-edits") : label,
    };
  }),
);

function choose(word: string) {
  const chosen = sessionModeOf(word);
  if (chosen !== null && chosen !== mode) {
    onchange(chosen);
  }
}
</script>

<ChoicePicker bind:value={() => mode, choose} label={t("newSession.approvals")} {options} icon={Pencil} />
