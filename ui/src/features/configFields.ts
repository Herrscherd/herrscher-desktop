import type { MessageKey } from "../i18n";
import type { AmountBounds } from "../model/configValues";

interface FieldTexts {
  key: string;
  title: MessageKey;
  description: MessageKey;
}

export type ConfigField = FieldTexts &
  (
    | { kind: "flag"; fallback: boolean }
    | { kind: "amount"; placeholder: MessageKey; unit: MessageKey; bounds: AmountBounds }
  );
