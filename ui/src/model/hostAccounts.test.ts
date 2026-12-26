import { describe, expect, it } from "vitest";
import { accountsOnHost, parseHostAccounts } from "./hostAccounts";
import { chosenAccountOf } from "./newSession";

const reply = [
  {
    host: "build1",
    accounts: [
      { vendor: "claude", name: "Serveur", default: true, state: "connected", login: "a@b.c" },
      { vendor: "claude", name: "Ancien", state: "disconnected" },
    ],
  },
  { host: "nas", accounts: [], error: "connexion refusée" },
];

function listed() {
  const hosts = parseHostAccounts(JSON.stringify(reply));
  if (hosts === null) {
    throw new Error("réponse illisible");
  }
  return hosts;
}

describe("host accounts", () => {
  it("reads the accounts of the chosen host without inventing a usage", () => {
    const reading = accountsOnHost("build1", listed());
    expect(reading).toEqual({
      ok: true,
      value: [
        expect.objectContaining({ account: "Serveur", login: "a@b.c", plan: "", limits: [] }),
        expect.objectContaining({ account: "Ancien", connection: "disconnected" }),
      ],
    });
  });

  it("carries the reason when the host could not be read", () => {
    expect(accountsOnHost("nas", listed())).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "connexion refusée" },
    });
  });

  it("never sends an account the daemon would refuse, nor one of another machine", () => {
    const reading = accountsOnHost("build1", listed());
    const accounts = reading.ok ? reading.value : [];
    expect(chosenAccountOf("claude", "Serveur", accounts)).toBe("Serveur");
    expect(chosenAccountOf("claude", "Ancien", accounts)).toBe("");
    expect(chosenAccountOf("claude", "Personnel", accounts)).toBe("");
  });

  it("refuses a reply whose account has no known state", () => {
    const row = { vendor: "claude", name: "Serveur", state: "peut-être" };
    expect(parseHostAccounts(JSON.stringify([{ host: "build1", accounts: [row] }]))).toBeNull();
  });
});
