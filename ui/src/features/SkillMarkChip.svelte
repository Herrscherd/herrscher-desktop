<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip } from "../lib/ui";
import { skillStateKey } from "../model/skills";
import { type SkillMark, versionText } from "../model/skillView";

interface Props {
  mark: SkillMark;
}

let { mark }: Props = $props();

const { t } = useLocale();
const look = $derived.by((): { tone: "ok" | "warn" | "err" | "agent" | "neutral"; text: string } => {
  switch (mark.kind) {
    case "unreadable":
      return { tone: "err", text: t("skills.mark.unreadable") };
    case "proposed":
      return {
        tone: "warn",
        text: mark.version === null ? t("skills.mark.proposal") : t("skills.mark.proposed", { version: versionText(mark.version, t) }),
      };
    case "diverged":
      return { tone: "err", text: t("skills.mark.diverged") };
    case "resting":
      return { tone: mark.state === "stale" ? "warn" : "neutral", text: t(skillStateKey(mark.state)) };
    case "learned":
      return { tone: "agent", text: mark.agent === "" ? t("skills.origin.learned") : t("skills.mark.learnedBy", { agent: mark.agent }) };
    case "plugin":
      return { tone: "neutral", text: t("skills.mark.plugin") };
    case "withheld":
      return { tone: "neutral", text: t("skills.chip.notOffered") };
    case "installed":
      return { tone: "neutral", text: t("skills.origin.installed") };
    case "private":
      return { tone: "neutral", text: t("skills.mark.private") };
    case "current":
      return { tone: "ok", text: t("skills.mark.current") };
  }
});
</script>

<Chip size="xs" tone={look.tone} outline={mark.kind === "private" || mark.kind === "withheld"} leading="tight">{look.text}</Chip>
