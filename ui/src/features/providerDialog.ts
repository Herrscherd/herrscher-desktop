import type { AccountCard, ProviderCard } from "../model/providers";
import type { ProviderSetup } from "../model/providerView";

export type ProviderDialogState =
  | { kind: "add" }
  | { kind: "setup"; card: ProviderCard; setup: ProviderSetup }
  | { kind: "account"; card: ProviderCard }
  | { kind: "remove"; card: ProviderCard; account: AccountCard };
