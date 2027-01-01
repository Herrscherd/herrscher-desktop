import { describe, expect, it } from "vitest";
import { addressHost, maskedCommand, maskedText } from "./maskedSecret";

const secret = "s3cr3t-value";

describe("maskedCommand", () => {
  it.each([
    [["--token", secret], "npx --token ••••"],
    [[`--token=${secret}`], "npx --token=••••"],
    [["--api-key", secret], "npx --api-key ••••"],
    [[`GITHUB_TOKEN=${secret}`], "npx GITHUB_TOKEN=••••"],
    [["-H", `X-Custom: ${secret}`], "npx -H X-Custom: ••••"],
    [["--header", secret], "npx --header ••••"],
    [[`https://user:${secret}@example.com/mcp`], "npx https://••••@example.com/mcp"],
    [[`https://example.com/mcp?k=${secret}`], "npx https://example.com/mcp?••••"],
    [["ghp_abcdefghij0123456789"], "npx ••••"],
  ])("hides the secret of %j", (args, shown) => {
    expect(maskedCommand("npx", args)).toBe(shown);
  });

  it("leaves an ordinary command as it is", () => {
    const args = ["-y", "@playwright/mcp@latest", "--port=8931", "/srv/mcp/server.js"];
    expect(maskedCommand("npx", args)).toBe(`npx ${args.join(" ")}`);
  });
});

describe("maskedText", () => {
  it.each([
    [`login --token=${secret}`, "login --token=••••"],
    [`login --password ${secret} ok`, "login --password •••• ok"],
    [`Authorization: Bearer ${secret}`, "Authorization: Bearer ••••"],
    [`{"api_key": "${secret}"}`, '{"api_key": ••••}'],
    ["got 0123456789abcdef0123456789abcdef", "got ••••"],
  ])("hides the secret of a journal line %j", (line, shown) => {
    expect(maskedText(line)).toBe(shown);
  });

  it("leaves an ordinary journal line readable", () => {
    const line = "Error: browserType.launch: Executable doesn't exist";
    expect(maskedText(line)).toBe(line);
  });
});

describe("addressHost", () => {
  it("keeps the host alone of an address", () => {
    expect(addressHost(`https://u:${secret}@mcp.example.com/v1?key=${secret}`)).toBe(
      "mcp.example.com",
    );
  });

  it("still hides the secret of an address it cannot parse", () => {
    expect(addressHost(`mcp.example.com token=${secret}`)).not.toContain(secret);
  });
});
