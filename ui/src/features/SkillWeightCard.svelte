<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Card, SettingRow, Text } from "../lib/ui";
import { compactCount } from "../model/mcpServers";
import type { SkillVersion } from "../model/skillLibrary";
import { localDay, versionText } from "../model/skillView";

interface Props {
  menuTokens: number | null;
  openTokens: number | null;
  versions: readonly SkillVersion[];
  owned: boolean;
  frozen: boolean;
  onrevert: (() => void) | null;
}

let { menuTokens, openTokens, versions, owned, frozen, onrevert }: Props = $props();

const { language, t } = useLocale();
const shownVersions = 2;
const history = $derived(
  joinedClauses(
    versions.slice(0, shownVersions).map(({ number, at, author }) =>
      t(author === "" ? "skills.history.entry" : "skills.history.signed", {
        version: versionText(number, t),
        day: localDay(at),
        author,
      }),
    ),
    t,
  ),
);

function tokensText(tokens: number | null): string {
  return tokens === null ? t("skills.weight.unknown") : t("skills.tokens", { tokens: compactCount(language, tokens, t) });
}
</script>

{#snippet figure(tokens: number | null)}
  <Text size="base" mono numeric tone="fg" wrap="nowrap">{tokensText(tokens)}</Text>
{/snippet}

<Card bare clip fid="skill-weight">
  {#snippet header()}
    <Text size="md" weight={500} tone="fg" grow>{t("skills.weight.title")}</Text>
    <Text size="xs" tone="di" weight={400}>{t("skills.weight.note")}</Text>
  {/snippet}
  <SettingRow title={t("skills.weight.menu")} description={t("skills.weight.menuHint")} divided>
    {#snippet control()}{@render figure(menuTokens)}{/snippet}
  </SettingRow>
  {#if owned}
    <SettingRow title={t("skills.weight.open")} description={t("skills.weight.openHint")} divided>
      {#snippet control()}{@render figure(openTokens)}{/snippet}
    </SettingRow>
  {/if}
  {#if versions.length > 0}
    <SettingRow title={t("skills.history.title")} description={history} divided>
      {#snippet control()}
        {#if onrevert !== null}
          <Button variant="outline" size="sm" disabled={frozen} onclick={onrevert}>{t("skills.revert.open")}</Button>
        {/if}
      {/snippet}
    </SettingRow>
  {/if}
</Card>
