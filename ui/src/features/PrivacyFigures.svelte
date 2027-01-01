<script lang="ts">
import { useLocale } from "../i18n/context";
import { Kpi, Stack } from "../lib/ui";
import { plainCount } from "../model/galleryText";
import { distinctRecipients, type PrivacySettings, type SharedItem } from "../model/privacySettings";

interface Props {
  settings: PrivacySettings | null;
  shares: SharedItem[] | null;
}

let { settings, shares }: Props = $props();

const { language, t } = useLocale();
const recipients = $derived(shares === null ? null : distinctRecipients(shares));
const grants = $derived(settings === null ? null : settings.pcOpen);
</script>

<Stack direction="row" gapCss="var(--space-12)" wrap>
  <Kpi
    dense="roomy"
    valueSize="stat"
    basisCss="var(--size-150)"
    label={t("privacy.figures.shared")}
    value={shares === null ? t("privacy.figures.unknownValue") : plainCount(shares.length, language)}
    hint={recipients === null
      ? t("privacy.figures.unknown")
      : t(recipients === 1 ? "privacy.figures.sharedWith.one" : "privacy.figures.sharedWith.many", { count: recipients })}
  />
  <Kpi
    dense="roomy"
    valueSize="stat"
    basisCss="var(--size-150)"
    label={t("privacy.figures.pc")}
    value={grants === null ? t("privacy.figures.unknownValue") : plainCount(grants.length, language)}
    hint={grants === null
      ? t("privacy.figures.unknown")
      : grants.length === 0
        ? t("privacy.figures.none")
        : grants.map((grant) => t("privacy.figures.grant", { name: grant.name, minutes: grant.minutes })).join(" · ")}
  />
  <Kpi
    dense="roomy"
    valueSize="stat"
    basisCss="var(--size-150)"
    label={t("privacy.figures.publicLinks")}
    value={settings?.publicLinks == null ? t("privacy.figures.unknownValue") : plainCount(settings.publicLinks, language)}
    hint={settings?.publicLinks == null
      ? t("privacy.figures.unknown")
      : settings.publicLinks === 0
        ? t("privacy.figures.none")
        : undefined}
  />
</Stack>
