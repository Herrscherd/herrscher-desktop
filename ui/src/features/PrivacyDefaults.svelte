<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Segmented, SettingRow, Switch } from "../lib/ui";
import type { PcAccessLevel, PrivacyChange, PrivacySettings, SessionScope } from "../model/privacySettings";

interface Props {
  settings: PrivacySettings | null;
  frozen: boolean;
  problemOf: (field: PrivacyChange["field"]) => string | undefined;
  onchange: (change: PrivacyChange) => void;
}

let { settings, frozen, problemOf, onchange }: Props = $props();

const { t } = useLocale();

const sessionOptions = [
  { value: "me", label: t("privacy.sessions.me") },
  { value: "project", label: t("privacy.sessions.project") },
  { value: "org", label: t("privacy.sessions.org") },
] as const;

const pcOptions = [
  { value: "refuse", label: t("privacy.pc.refuse") },
  { value: "ask", label: t("privacy.pc.ask") },
  { value: "accept", label: t("privacy.pc.accept") },
] as const;
</script>

<Card bare fid="privacy-defaults">
  <SettingRow wrap title={t("privacy.defaults.sessions")} description={t("privacy.defaults.sessionsWhat")} problem={problemOf("sessions")} problemId="privacy-sessions-problem">
    {#snippet control()}
      <Segmented
        label={t("privacy.defaults.sessions")}
        options={sessionOptions}
        value={settings?.sessions}
        disabled={frozen || settings === null}
        onselect={(value: SessionScope) => onchange({ field: "sessions", value })}
      />
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("privacy.defaults.commandLog")} description={t("privacy.defaults.commandLogWhat")} problem={problemOf("commandLog")} problemId="privacy-command-log-problem">
    {#snippet control()}
      <Switch
        label={t("privacy.defaults.commandLog")}
        checked={settings?.commandLog ?? false}
        disabled={frozen || settings === null}
        onchange={(value: boolean) => onchange({ field: "commandLog", value })}
      />
    {/snippet}
  </SettingRow>
  <SettingRow wrap divided title={t("privacy.defaults.pcAccess")} description={t("privacy.defaults.pcAccessWhat")} problem={problemOf("pcAccess")} problemId="privacy-pc-access-problem">
    {#snippet control()}
      <Segmented
        label={t("privacy.defaults.pcAccess")}
        options={pcOptions}
        value={settings?.pcAccess}
        disabled={frozen || settings === null}
        onselect={(value: PcAccessLevel) => onchange({ field: "pcAccess", value })}
      />
    {/snippet}
  </SettingRow>
</Card>
