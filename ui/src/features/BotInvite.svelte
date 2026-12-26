<script lang="ts">
import { commands } from "../bridge/commands";
import { useLocale } from "../i18n/context";
import { Button, ExternalLink, ShieldCheck } from "../lib/ui";

interface Props {
  url: string;
  label: string;
  framed?: boolean;
  onproblem: (message: string | null) => void;
}

let { url, label, framed = false, onproblem }: Props = $props();

const { t } = useLocale();

async function invite() {
  if (url === "") {
    onproblem(t("agents.bots.noInvite"));
    return;
  }
  onproblem(null);
  try {
    await commands.openExternal(url);
  } catch {
    onproblem(t("link.openFailed"));
  }
}
</script>

<Button variant={framed ? "outline" : "ghost"} size="sm" loose icon={framed ? ShieldCheck : ExternalLink} iconSize={framed ? 13 : 12} onclick={() => void invite()}>{label}</Button>
