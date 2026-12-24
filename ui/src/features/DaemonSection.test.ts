import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import { type Language, translator } from "../i18n";
import { type DaemonResource, daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import type { Reading } from "../model/listing";
import { clockOfDay } from "../model/time";
import DaemonSectionHarness from "./DaemonSection.harness.svelte";

const readAt = 1_700_000_000_000;
const down = { code: "daemon_unreachable" as const, detail: "socket" };

function resourceReading(reading: Reading<string[]>) {
  return daemonResource(async () => reading, { now: () => readAt });
}

async function loaded(items: string[]) {
  const resource = resourceReading({ ok: true, value: items });
  await resource.reload();
  return resource;
}

async function failed() {
  const resource = resourceReading({ ok: false, failure: down });
  await resource.reload();
  return resource;
}

function page(language: Language, resource: DaemonResource<string[]>, daemonOnline: boolean) {
  return render(DaemonSectionHarness, { props: { language, resource, daemonOnline } }).body;
}

describe.each(["fr", "en"] as const)("DaemonSection (%s)", (language) => {
  const t = translator(language);

  it("shows the loading line while online before any read", () => {
    const body = page(
      language,
      daemonResource<string[]>(async () => ({ ok: true, value: [] })),
      true,
    );
    expect(body).toContain(t("memory.loading"));
    expect(body).not.toContain(t("memory.offline"));
  });

  it("shows the offline line while offline before any read", () => {
    const body = page(
      language,
      daemonResource<string[]>(async () => ({ ok: true, value: [] })),
      false,
    );
    expect(body).toContain(t("memory.offline"));
    expect(body).not.toContain(t("memory.loading"));
  });

  it("flags the last reading as stale and dated while offline", async () => {
    const body = page(language, await loaded(["obsidian"]), false);
    expect(body).toContain(t("memory.stale"));
    expect(body).toContain(t("memory.lastRead", { time: clockOfDay(readAt, language) }));
    expect(body).toContain("obsidian");
  });

  it("shows the content with no stale flag while online", async () => {
    const body = page(language, await loaded(["obsidian"]), true);
    expect(body).toContain("obsidian");
    expect(body).not.toContain(t("memory.stale"));
    expect(body).not.toContain(t("memory.loading"));
  });

  it("shows the empty line when the content is empty", async () => {
    const body = page(language, await loaded([]), true);
    expect(body).toContain(t("memory.none"));
  });

  it("shows the failure alone when nothing was read before it", async () => {
    const body = page(language, await failed(), true);
    expect(body).toContain(failureLead(down, t));
    expect(body).toContain(failureDetail(down, t));
    expect(body).not.toContain(t("memory.loading"));
  });

  it("keeps the last content under the failure notice", async () => {
    let answer: Reading<string[]> = { ok: true, value: ["obsidian"] };
    const resource = daemonResource(async () => answer, { now: () => readAt });
    await resource.reload();
    answer = { ok: false, failure: down };
    await resource.reload();
    const body = page(language, resource, true);
    expect(body).toContain(failureLead(down, t));
    expect(body).toContain("obsidian");
    expect(body.indexOf(failureLead(down, t))).toBeLessThan(body.indexOf("obsidian"));
  });
});
