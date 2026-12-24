import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import DaemonSectionHarness from "../../test/DaemonSection.harness.svelte";
import { type Language, translator } from "../i18n";
import { type DaemonResource, daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import type { Reading } from "../model/listing";
import { clockOfDay } from "../model/time";

const readAt = 1_700_000_000_000;
const down = { code: "daemon_unreachable" as const, detail: "socket" };

function resourceReading(reading: Reading<string[]>, online: boolean) {
  return daemonResource(async () => reading, { online: () => online, now: () => readAt });
}

async function loaded(items: string[], online = true) {
  const resource = resourceReading({ ok: true, value: items }, online);
  await resource.reload();
  return resource;
}

async function failed(online = true) {
  const resource = resourceReading({ ok: false, failure: down }, online);
  await resource.reload();
  return resource;
}

function page(
  language: Language,
  resource: DaemonResource<string[]>,
  options: { emptyReplacesContent?: boolean; paddingCss?: string } = {},
): string {
  return render(DaemonSectionHarness, { props: { language, resource, ...options } }).body;
}

function paddedCount(body: string): number {
  return body.split(padded).length - 1;
}

const padded = "7px 9px";

describe.each(["fr", "en"] as const)("DaemonSection (%s)", (language) => {
  const t = translator(language);

  it("shows the loading line while online before any read", () => {
    const body = page(language, resourceReading({ ok: true, value: [] }, true));
    expect(body).toContain(t("memory.loading"));
    expect(body).not.toContain(t("memory.offline"));
  });

  it("shows the offline line while offline before any read", () => {
    const body = page(language, resourceReading({ ok: true, value: [] }, false));
    expect(body).toContain(t("memory.offline"));
    expect(body).not.toContain(t("memory.loading"));
  });

  it("flags the last reading as stale and dated while offline", async () => {
    const body = page(language, await loaded(["obsidian"], false));
    expect(body).toContain(t("memory.stale"));
    expect(body).toContain(t("memory.lastRead", { time: clockOfDay(readAt, language) }));
    expect(body).toContain("obsidian");
  });

  it("keeps the stale flag and the date when a read failed while offline", async () => {
    let answer: Reading<string[]> = { ok: true, value: ["obsidian"] };
    const resource = daemonResource(async () => answer, { online: () => false, now: () => readAt });
    await resource.reload();
    answer = { ok: false, failure: down };
    await resource.reload();
    const body = page(language, resource);
    expect(body).toContain(t("memory.stale"));
    expect(body).toContain(t("memory.lastRead", { time: clockOfDay(readAt, language) }));
    expect(body).toContain("obsidian");
  });

  it("shows the content with no stale flag while online", async () => {
    const body = page(language, await loaded(["obsidian"]));
    expect(body).toContain("obsidian");
    expect(body).not.toContain(t("memory.stale"));
    expect(body).not.toContain(t("memory.loading"));
  });

  it("shows the empty line when the content is empty", async () => {
    const body = page(language, await loaded([]));
    expect(body).toContain(t("memory.none"));
  });

  it("keeps the content of an empty list next to the empty line by default", async () => {
    const body = page(language, await loaded([]));
    expect(body).toContain("[content]");
    expect(body).toContain(t("memory.none"));
  });

  it("replaces the content of an empty list by the empty line when asked", async () => {
    const body = page(language, await loaded([]), { emptyReplacesContent: true });
    expect(body).not.toContain("[content]");
    expect(body).toContain(t("memory.none"));
  });

  it("keeps the content of a filled list when the empty line is replaced", async () => {
    const body = page(language, await loaded(["obsidian"]), { emptyReplacesContent: true });
    expect(body).toContain("[content]");
    expect(body).toContain("obsidian");
    expect(body).not.toContain(t("memory.none"));
  });

  it("shows the failure alone when nothing was read before it", async () => {
    const body = page(language, await failed());
    expect(body).toContain(failureLead(down, t));
    expect(body).toContain(failureDetail(down, t));
    expect(body).not.toContain(t("memory.loading"));
  });

  it("pads every text state, the stale and date lines included", async () => {
    const options = { paddingCss: padded };
    expect(
      paddedCount(page(language, resourceReading({ ok: true, value: [] }, true), options)),
    ).toBe(1);
    expect(
      paddedCount(page(language, resourceReading({ ok: true, value: [] }, false), options)),
    ).toBe(1);
    expect(paddedCount(page(language, await loaded([]), options))).toBe(2);
    expect(paddedCount(page(language, await failed(), options))).toBe(1);
    expect(paddedCount(page(language, await loaded(["obsidian"], false), options))).toBe(2);
    expect(paddedCount(page(language, await loaded(["obsidian"]), options))).toBe(1);
  });

  it("keeps the last content under the failure notice", async () => {
    let answer: Reading<string[]> = { ok: true, value: ["obsidian"] };
    const resource = daemonResource(async () => answer, { online: () => true, now: () => readAt });
    await resource.reload();
    answer = { ok: false, failure: down };
    await resource.reload();
    const body = page(language, resource);
    expect(body).toContain(failureLead(down, t));
    expect(body).toContain("obsidian");
    expect(body.indexOf(failureLead(down, t))).toBeLessThan(body.indexOf("obsidian"));
  });
});
