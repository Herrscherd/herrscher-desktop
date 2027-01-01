import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { argvOfCall } from "../verbs/call";
import {
  allowAllProjectsCall,
  allowProjectsCall,
  awakeHosts,
  checkHostCall,
  cpuPercent,
  draftFingerprint,
  type HostDraft,
  type HostRow,
  hostAddCall,
  hostAddCommand,
  hostDraftReady,
  hostFacts,
  hostPresence,
  hostPriceText,
  hostProvisionCall,
  hostRemoveCall,
  hostStanding,
  hostStartCall,
  hostTable,
  hostTrustCommands,
  isHostMissing,
  loadRatio,
  localHost,
  measuredAgoText,
  measuredLoadRatio,
  measuredRamPercent,
  memoryText,
  memoryUsageText,
  memoryUsedPercent,
  parseHostRows,
  remoteHostsOf,
  sessionsLabel,
  sessionsOnHost,
  setMaxSessionsCall,
  setWhenFullCall,
} from "./hosts";

const remoteJson = (fields: Record<string, unknown>) =>
  JSON.stringify([
    { name: "build1", ssh: "deploy@build1", workspace: "/srv/herrscher", ...fields },
  ]);

function remote(overrides: Partial<HostRow> = {}): HostRow {
  return {
    name: "build1",
    local: false,
    ssh: "deploy@build1",
    workspace: "/srv/herrscher",
    load: null,
    loadAt: null,
    cores: null,
    memoryBytes: null,
    memoryUsedBytes: null,
    reachable: null,
    reachableAt: null,
    resourcesAt: null,
    system: "",
    guards: [],
    transports: [],
    container: false,
    disposable: false,
    providers: [],
    limits: null,
    keyChanged: false,
    maxSessions: 0,
    whenFull: "refuse",
    projects: [],
    allProjects: false,
    sessions: null,
    ephemeral: false,
    hourlyPrice: null,
    startAt: null,
    startable: false,
    startSeconds: null,
    ...overrides,
  };
}

describe("parseHostRows", () => {
  it("marks a host close to the images only when the daemon says so", () => {
    const near = (fields: Record<string, unknown>) =>
      parseHostRows(remoteJson(fields))?.[0]?.nearImages;
    expect(near({ nearimages: true })).toBe(true);
    expect(near({ nearimages: false })).toBeUndefined();
    expect(near({})).toBeUndefined();
  });

  it("reads the exposed fields of each registered host", () => {
    const json = remoteJson({
      load: 0.5,
      loadat: "2026-12-07T10:00:00Z",
      keychanged: "SHA256:new",
      maxsessions: 4,
    });
    expect(parseHostRows(json)).toEqual([
      {
        name: "build1",
        local: false,
        ssh: "deploy@build1",
        workspace: "/srv/herrscher",
        load: 0.5,
        loadAt: Date.parse("2026-12-07T10:00:00Z"),
        cores: null,
        memoryBytes: null,
        memoryUsedBytes: null,
        reachable: null,
        reachableAt: null,
        resourcesAt: null,
        keyChanged: true,
        maxSessions: 4,
        whenFull: "refuse",
        projects: [],
        allProjects: false,
        sessions: null,
        ephemeral: false,
        hourlyPrice: null,
        startAt: null,
        startable: false,
        startSeconds: null,
        system: "",
        guards: [],
        transports: [],
        container: false,
        disposable: false,
        providers: [],
        limits: null,
      },
    ]);
  });

  it("reads the cores and memory the daemon exposes", () => {
    expect(parseHostRows(remoteJson({ cores: 8, memorybytes: 68_719_476_736 }))).toEqual([
      expect.objectContaining({ cores: 8, memoryBytes: 68_719_476_736 }),
    ]);
  });

  it("counts the sessions with no host on the local machine", () => {
    expect(sessionsOnHost(localHost(), ["", "build1", "", ""])).toBe(3);
  });

  it("counts the sessions named after a remote host", () => {
    expect(sessionsOnHost({ name: "build1", local: false }, ["", "build1", "build1"])).toBe(2);
  });

  it("reads the cores and memory keys the daemon sends on the wire", () => {
    const wire =
      '[{"name":"build1","local":false,"ssh":"deploy@build1","workspace":"/srv/herrscher","cores":4,"memorybytes":8589934592}]';
    expect(parseHostRows(wire)).toEqual([
      expect.objectContaining({ cores: 4, memoryBytes: 8_589_934_592 }),
    ]);
  });

  it("reads a host the daemon has never checked as unchecked", () => {
    expect(parseHostRows(remoteJson({}))).toEqual([
      {
        name: "build1",
        local: false,
        ssh: "deploy@build1",
        workspace: "/srv/herrscher",
        load: null,
        loadAt: null,
        cores: null,
        memoryBytes: null,
        memoryUsedBytes: null,
        reachable: null,
        reachableAt: null,
        resourcesAt: null,
        keyChanged: false,
        maxSessions: 0,
        whenFull: "refuse",
        projects: [],
        allProjects: false,
        sessions: null,
        ephemeral: false,
        hourlyPrice: null,
        startAt: null,
        startable: false,
        startSeconds: null,
        system: "",
        guards: [],
        transports: [],
        container: false,
        disposable: false,
        providers: [],
        limits: null,
      },
    ]);
  });

  it("reads the null reply of a daemon with no remote host as an empty list", () => {
    expect(parseHostRows("null")).toEqual([]);
    expect(parseHostRows("null\n")).toEqual([]);
  });

  it("rejects a reply that is not a list of named hosts", () => {
    expect(parseHostRows("{}")).toBeNull();
    expect(parseHostRows("garbage")).toBeNull();
    expect(parseHostRows(JSON.stringify([{ ssh: "b1" }]))).toBeNull();
    expect(parseHostRows(JSON.stringify([null]))).toBeNull();
  });

  it("drops a session cap that is not a positive whole number, and a load that is not a number", () => {
    const parsed = parseHostRows(remoteJson({ maxsessions: -2 }));
    expect(parsed?.[0]?.maxSessions).toBe(0);
    expect(parseHostRows(remoteJson({ maxsessions: 2.5 }))?.[0]?.maxSessions).toBe(0);
    expect(parseHostRows(remoteJson({ load: "0.5" }))?.[0]?.load).toBeNull();
  });

  it("reads when the reachability and the resources were last measured", () => {
    expect(
      parseHostRows(
        remoteJson({
          reachable: true,
          reachableat: "2026-12-15T08:00:00Z",
          resourcesat: "2026-12-15T07:30:00Z",
        }),
      )?.[0],
    ).toEqual(
      expect.objectContaining({
        reachableAt: Date.parse("2026-12-15T08:00:00Z"),
        resourcesAt: Date.parse("2026-12-15T07:30:00Z"),
      }),
    );
  });

  it("reads a host with no measure date as never dated", () => {
    expect(parseHostRows(remoteJson({ reachable: true }))?.[0]).toEqual(
      expect.objectContaining({ reachable: true, reachableAt: null, resourcesAt: null }),
    );
  });

  it("drops an unreadable checked-at instant to none", () => {
    expect(parseHostRows(remoteJson({ loadat: "pas une date" }))?.[0]?.loadAt).toBeNull();
  });
});

describe("hostTable", () => {
  it("puts the local machine first, then the remote hosts by name", () => {
    const table = hostTable([remote({ name: "runner" }), remote({ name: "build1" })]);
    expect(table.map((host) => host.name)).toEqual(["local", "build1", "runner"]);
    expect(table[0]?.local).toBe(true);
  });

  it("lists the local machine alone when no remote host is registered", () => {
    expect(hostTable([])).toEqual([localHost()]);
  });

  it("shows the local machine the daemon measures, once, under its own name", () => {
    const hosts =
      parseHostRows(
        JSON.stringify([
          { name: "build1", ssh: "deploy@build1" },
          { name: "poste", local: true, cores: 8, load: 2 },
        ]),
      ) ?? [];
    expect(hostTable(hosts).map(({ name, cores }) => ({ name, cores }))).toEqual([
      { name: "local", cores: 8 },
      { name: "build1", cores: null },
    ]);
  });

  it("does not reorder the list it was given", () => {
    const given = [remote({ name: "runner" }), remote({ name: "build1" })];
    hostTable(given);
    expect(given.map((host) => host.name)).toEqual(["runner", "build1"]);
  });
});

describe("hostPresence", () => {
  it("is online for the local machine while the daemon answers", () => {
    expect(hostPresence(localHost(), true)).toEqual({ key: "hosts.online", tone: "ok" });
  });

  it("is not online for the local machine once the daemon stops answering", () => {
    expect(hostPresence(localHost(), false).tone).not.toBe("ok");
  });

  it("is an error for a changed key, even on a host that is off", () => {
    expect(
      hostPresence(remote({ keyChanged: true, ephemeral: true, startable: true }), true),
    ).toEqual({ key: "hosts.state.keyChanged", tone: "err" });
  });

  it("stays neutral for a host that is off or never checked", () => {
    expect(hostPresence(remote({ startable: true, ephemeral: true }), true).tone).toBe("neutral");
    expect(hostPresence(remote(), true)).toEqual({
      key: "hosts.state.unchecked",
      tone: "neutral",
    });
  });
});

describe("hostFacts", () => {
  const facts = (host: Partial<HostRow>) =>
    hostFacts(remote(host), "fr", translator("fr")).replace(/\s/g, " ");

  it("names the address, the cores and the memory of a remote host", () => {
    expect(facts({ cores: 32, memoryBytes: 64 * 1024 ** 3 })).toBe(
      "deploy@build1, 32 cœurs, 64 Go",
    );
  });

  it("names the system and the guards of the local machine", () => {
    expect(
      facts({
        ssh: "",
        system: "arch linux",
        cores: 16,
        memoryBytes: 32 * 1024 ** 3,
        guards: ["earlyoom"],
      }),
    ).toBe("arch linux, 16 cœurs, 32 Go, earlyoom");
  });

  it("describes a container by its size and price instead of its address", () => {
    expect(
      facts({
        container: true,
        cores: 8,
        memoryBytes: 16 * 1024 ** 3,
        hourlyPrice: { amount: 0.31, currency: "USD" },
      }),
    ).toBe("conteneur 8 cœurs, 16 Go, $0.31 / h");
  });

  it("masks a password carried by the address", () => {
    expect(facts({ ssh: "ssh://deploy:hunter2@build1" })).not.toContain("hunter2");
  });
});

describe("cpuPercent", () => {
  it("rounds the load ratio to a whole percent", () => {
    expect(cpuPercent(remote({ load: 3, cores: 4 }))).toBe(75);
    expect(cpuPercent(remote({ load: 1, cores: 3 }))).toBe(33);
  });

  it("caps a load above the core count at one hundred percent", () => {
    expect(cpuPercent(remote({ load: 9, cores: 4 }))).toBe(100);
  });

  it("has no percent when the load or the core count is unknown", () => {
    expect(cpuPercent(remote({ load: 3 }))).toBeNull();
    expect(cpuPercent(remote({ cores: 4 }))).toBeNull();
  });
});

describe("sessionsLabel", () => {
  it("shows the running count over the cap when the host has one", () => {
    expect(sessionsLabel(remote({ maxSessions: 6 }), 5)).toBe("5 / 6");
  });

  it("shows the running count alone when the host has no cap", () => {
    expect(sessionsLabel(remote({ maxSessions: 0 }), 2)).toBe("2");
  });
});

describe("memoryText", () => {
  it("states the total memory of the host in the chosen language", () => {
    expect(memoryText(remote({ memoryBytes: 32 * 1024 ** 3 }), "en")).toBe("32 GB");
    expect(memoryText(remote({ memoryBytes: 32 * 1024 ** 3 }), "fr")).toMatch(/^32\s/);
  });

  it("has no text when the daemon never read the memory", () => {
    expect(memoryText(remote(), "en")).toBeNull();
  });
});

describe("memoryUsageText", () => {
  it("writes the unit once, after the total", () => {
    const measured = remote({ memoryBytes: 64 * 1024 ** 3, memoryUsedBytes: 41 * 1024 ** 3 });
    expect(memoryUsageText(measured, "en")).toBe("41 / 64 GB");
  });

  it("has no text while one of the two sizes is unknown", () => {
    expect(memoryUsageText(remote({ memoryBytes: 64 * 1024 ** 3 }), "en")).toBeNull();
  });
});

describe("memoryUsedPercent", () => {
  it("rounds the used share of the total memory", () => {
    const total = 16 * 1024 ** 3;
    expect(memoryUsedPercent(remote({ memoryBytes: total, memoryUsedBytes: total * 0.48 }))).toBe(
      48,
    );
  });

  it("caps the share at 100 when the used memory exceeds the total", () => {
    expect(memoryUsedPercent(remote({ memoryBytes: 100, memoryUsedBytes: 150 }))).toBe(100);
  });

  it("has no share when the used memory or the total is unknown or empty", () => {
    expect(memoryUsedPercent(remote({ memoryBytes: 100 }))).toBeNull();
    expect(memoryUsedPercent(remote({ memoryUsedBytes: 10 }))).toBeNull();
    expect(memoryUsedPercent(remote({ memoryBytes: 0, memoryUsedBytes: 0 }))).toBeNull();
  });
});

const now = Date.parse("2026-12-16T12:00:00Z");
const checkedAt = Date.parse("2026-12-15T08:00:00Z");
const threeDaysAgo = now - 3 * 24 * 60 * 60 * 1000;

describe("hostStanding", () => {
  it.each([
    ["the local machine", localHost(), "hosts.state.online", true],
    [
      "a reachable host",
      remote({ reachable: true, reachableAt: checkedAt }),
      "fleet.hosts.reachable",
      true,
    ],
    [
      "a host whose last probe is old",
      remote({ reachable: true, reachableAt: threeDaysAgo }),
      "fleet.hosts.reachable",
      true,
    ],
    [
      "an unreachable host",
      remote({ reachable: false, reachableAt: checkedAt }),
      "fleet.hosts.unreachable",
      false,
    ],
    ["a host never probed", remote(), "hosts.state.unchecked", true],
    [
      "a host whose probe carries no date",
      remote({ reachable: false }),
      "hosts.state.unchecked",
      true,
    ],
    [
      "a host whose key changed",
      remote({ keyChanged: true, reachable: true, reachableAt: checkedAt }),
      "hosts.state.keyChanged",
      false,
    ],
    [
      "an ephemeral host that is not started",
      remote({ ephemeral: true }),
      "fleet.hosts.offline",
      false,
    ],
    [
      "an ephemeral host that runs",
      remote({ ephemeral: true, startAt: checkedAt, reachable: true, reachableAt: checkedAt }),
      "fleet.hosts.reachable",
      true,
    ],
  ])("states %s", (_name, host, key, up) => {
    expect(hostStanding(host, true)).toMatchObject({ key, up });
  });

  it("shows the local machine down while the daemon does not answer", () => {
    expect(hostStanding(localHost(), false)).toMatchObject({
      key: "fleet.hosts.offline",
      up: false,
    });
  });
});

describe("hosts started on demand", () => {
  it("reads the price, the start and the right to start an ephemeral host", () => {
    const [host] =
      parseHostRows(
        remoteJson({
          ephemeral: true,
          hourlyprice: { amount: "0.31", currency: "USD" },
          startat: "2026-12-15T08:00:00Z",
          startable: true,
        }),
      ) ?? [];
    expect(host).toMatchObject({
      ephemeral: true,
      hourlyPrice: { amount: 0.31, currency: "USD" },
      startAt: checkedAt,
      startable: true,
    });
  });

  it("keeps the price unknown when its amount or its currency is unreadable", () => {
    for (const hourlyprice of [
      { amount: "", currency: "USD" },
      { amount: "x", currency: "USD" },
      { amount: "0.31", currency: "dollars" },
    ]) {
      expect(parseHostRows(remoteJson({ hourlyprice }))?.[0]?.hourlyPrice).toBeNull();
    }
  });

  it("writes the hourly price in its own currency", () => {
    const priced = (currency: string) => remote({ hourlyPrice: { amount: 0.31, currency } });
    expect(hostPriceText(priced("USD"), "fr")).toBe("$0.31");
    expect(hostPriceText(priced("EUR"), "en")).toBe("€0.31");
    expect(hostPriceText(remote(), "fr")).toBeNull();
  });

  it("counts a host only once it runs", () => {
    const hosts = [
      remote(),
      remote({ name: "asleep", ephemeral: true }),
      remote({ name: "awake", ephemeral: true, startAt: checkedAt }),
    ];
    expect(awakeHosts(hosts).map((host) => host.name)).toEqual(["local", "awake", "build1"]);
  });

  it("starts a host by its name", () => {
    expect(argvOfCall(hostStartCall("runner-eu"))).toEqual(["host", "start", "--name=runner-eu"]);
  });
});

describe("measuredAgoText", () => {
  it("has no text when the measure was never dated", () => {
    expect(measuredAgoText(null, now, translator("fr"))).toBeNull();
  });

  it("states how long ago an old measure was taken", () => {
    expect(measuredAgoText(threeDaysAgo, now, translator("fr"))).toBe("vérifié il y a 3 j");
    expect(measuredAgoText(threeDaysAgo, now, translator("en"))).toBe("checked 3 d ago");
  });

  it("says yesterday for a measure taken the day before", () => {
    expect(measuredAgoText(now - 24 * 60 * 60 * 1000, now, translator("fr"))).toBe("vérifié hier");
  });
});

describe("measuredRamPercent", () => {
  it("shows no RAM use when the daemon never dated the resources, even with figures", () => {
    expect(
      measuredRamPercent(remote({ memoryBytes: 100, memoryUsedBytes: 50, resourcesAt: null })),
    ).toBeNull();
  });

  it("keeps an old RAM measure visible, so its date can say how old it is", () => {
    expect(
      measuredRamPercent(
        remote({ memoryBytes: 100, memoryUsedBytes: 50, resourcesAt: threeDaysAgo }),
      ),
    ).toBe(50);
    expect(measuredAgoText(threeDaysAgo, now, translator("fr"))).toBe("vérifié il y a 3 j");
  });
});

describe("measuredLoadRatio", () => {
  it("shows no load when the daemon never dated the load, even with figures", () => {
    const undated = remote({ load: 2.4, cores: 8, loadAt: null });
    expect(measuredLoadRatio(undated)).toBeNull();
  });

  it("keeps an old load measure visible, so its date can say how old it is", () => {
    const dated = remote({ load: 2.4, cores: 8, loadAt: threeDaysAgo });
    expect(measuredLoadRatio(dated)).toBe(0.3);
    expect(measuredAgoText(threeDaysAgo, now, translator("en"))).toBe("checked 3 d ago");
  });
});

describe("parseHostRows reachability and memory use", () => {
  it("reads the used memory and the probe outcome", () => {
    const [host] =
      parseHostRows(
        remoteJson({
          memorybytes: 8_589_934_592,
          memoryusedbytes: 4_294_967_296,
          reachable: false,
        }),
      ) ?? [];
    expect(host).toEqual(
      expect.objectContaining({
        memoryUsedBytes: 4_294_967_296,
        reachable: false,
      }),
    );
  });

  it("leaves the probe outcome unknown when the daemon omits it", () => {
    const [host] = parseHostRows(remoteJson({})) ?? [];
    expect(host).toEqual(expect.objectContaining({ memoryUsedBytes: null, reachable: null }));
  });
});

describe("remoteHostsOf", () => {
  it("keeps the remote hosts and drops the local machine, which has no cap", () => {
    const hosts = [localHost(), remote({ name: "build1" })];
    expect(remoteHostsOf(hosts).map((host) => host.name)).toEqual(["build1"]);
  });
});

describe("hostTrustCommands", () => {
  it("lists the fingerprint step first, then the step that pins the compared key", () => {
    expect(hostTrustCommands("build1", translator("fr"))).toBe(
      "herrscher host trust --name=build1\nherrscher host trust --name=build1 --host-key=<empreinte>",
    );
  });

  it("fills the placeholder of the pinned key in the chosen language", () => {
    expect(hostTrustCommands("build1", translator("en"))).toBe(
      "herrscher host trust --name=build1\nherrscher host trust --name=build1 --host-key=<fingerprint>",
    );
  });
});

describe("hostAddCommand", () => {
  it("fills every placeholder in the chosen language", () => {
    expect(hostAddCommand(translator("fr"))).toBe(
      "herrscher host add --name=<nom> --ssh=<cible> --workspace=<chemin absolu> --allow-project=<projet>",
    );
    expect(hostAddCommand(translator("en"))).toBe(
      "herrscher host add --name=<name> --ssh=<target> --workspace=<absolute path> --allow-project=<project>",
    );
  });
});

describe("loadRatio", () => {
  const host = (load: number | null, cores: number | null): HostRow => ({
    ...localHost(),
    name: "build1",
    local: false,
    load,
    cores,
  });

  it("divides the load by the core count", () => {
    expect(loadRatio(host(2, 8))).toBe(0.25);
  });

  it("bounds the bar at full capacity when the load exceeds the cores", () => {
    expect(loadRatio(host(6, 4))).toBe(1);
  });

  it("draws no bar without both a load and a core count", () => {
    expect(loadRatio(host(null, 4))).toBeNull();
    expect(loadRatio(host(2, null))).toBeNull();
    expect(loadRatio(host(2, 0))).toBeNull();
  });
});

describe("isHostMissing", () => {
  const hosts = [{ ...localHost(), local: false, name: "build1" }];

  it("accepts the local machine and a host still listed", () => {
    expect(isHostMissing("", hosts)).toBe(false);
    expect(isHostMissing("build1", hosts)).toBe(false);
  });

  it("flags a chosen host the daemon no longer lists", () => {
    expect(isHostMissing("build1", [])).toBe(true);
  });
});

describe("projects and session cap", () => {
  it("reads the projects the host allows and the all-projects flag", () => {
    const hosts = parseHostRows(remoteJson({ projects: ["api", "web"], allprojects: false }));
    expect(hosts?.[0]).toMatchObject({ projects: ["api", "web"], allProjects: false });
    expect(parseHostRows(remoteJson({ allprojects: true }))?.[0]).toMatchObject({
      projects: [],
      allProjects: true,
    });
  });

  it("sends the project list trimmed to the host set verb", () => {
    expect(allowProjectsCall("build1", " api,web ").input).toEqual({
      name: "build1",
      "allow-project": "api,web",
    });
  });

  it("sends the all-projects flag as a switch on", () => {
    expect(allowAllProjectsCall("build1").input).toEqual({
      name: "build1",
      "allow-all-projects": true,
    });
  });

  it("sends the max-sessions value trimmed and not validated here", () => {
    expect(setMaxSessionsCall("build1", " 4 ").input).toEqual({
      name: "build1",
      "max-sessions": "4",
    });
    expect(setMaxSessionsCall("build1", "x").input).toEqual({
      name: "build1",
      "max-sessions": "x",
    });
  });
});

describe("when_full", () => {
  it("reads wait and defaults to refuse", () => {
    expect(parseHostRows(remoteJson({ whenfull: "wait" }))?.[0]?.whenFull).toBe("wait");
    expect(parseHostRows(remoteJson({ whenfull: "refuse" }))?.[0]?.whenFull).toBe("refuse");
    expect(parseHostRows(remoteJson({}))?.[0]?.whenFull).toBe("refuse");
  });

  it("sends the policy to the host set verb", () => {
    expect(setWhenFullCall("build1", "wait").input).toEqual({
      name: "build1",
      "when-full": "wait",
    });
  });
});

const draft: HostDraft = {
  name: " build1 ",
  ssh: "deploy@build1",
  workspace: "/srv/herrscher",
  projects: "api, web",
};

describe("hostDraftReady", () => {
  it("needs every field filled once trimmed", () => {
    expect(hostDraftReady(draft)).toBe(true);
    expect(hostDraftReady({ ...draft, ssh: "   " })).toBe(false);
    expect(hostDraftReady({ ...draft, projects: "" })).toBe(false);
  });
});

describe("hostAddCall", () => {
  it("builds the first step, which presents the host key for checking", () => {
    expect(hostAddCall(draft, null).input).toEqual({
      name: "build1",
      ssh: "deploy@build1",
      workspace: "/srv/herrscher",
      "allow-project": "api, web",
    });
  });

  it("builds the second step, which registers the host with the checked key", () => {
    expect(hostAddCall(draft, " SHA256:abc ").input).toEqual({
      name: "build1",
      ssh: "deploy@build1",
      workspace: "/srv/herrscher",
      "allow-project": "api, web",
      "host-key": "SHA256:abc",
    });
  });
});

describe("hostCheckCall", () => {
  it("names the host to check", () => {
    expect(checkHostCall("build1").input).toEqual({ name: "build1" });
  });
});

describe("draftFingerprint", () => {
  const draft: HostDraft = {
    name: "build1",
    ssh: "deploy@build1",
    workspace: "/srv/herrscher",
    projects: "herrscher",
  };

  it("is the same for the same draft", () => {
    expect(draftFingerprint({ ...draft })).toBe(draftFingerprint(draft));
  });

  it("changes when any field of the draft changes after the key was presented", () => {
    const changes: Partial<HostDraft>[] = [
      { name: "build2" },
      { ssh: "deploy@build2" },
      { workspace: "/srv/other" },
      { projects: "vogt" },
    ];
    for (const change of changes) {
      expect(draftFingerprint({ ...draft, ...change })).not.toBe(draftFingerprint(draft));
    }
  });
});

describe("hostProvisionCall", () => {
  it("names the host to provision", () => {
    expect(hostProvisionCall("build1").input).toEqual({ name: "build1" });
  });
});

describe("hostRemoveCall", () => {
  it("names the host to forget", () => {
    expect(hostRemoveCall("build1").input).toEqual({ name: "build1" });
  });
});

describe("hostAddCall without projects", () => {
  it("leaves the allow-project input out when no project is typed", () => {
    expect(hostAddCall({ ...draft, projects: "  " }, null).input).toEqual({
      name: "build1",
      ssh: "deploy@build1",
      workspace: "/srv/herrscher",
    });
  });
});

describe("argv", () => {
  const allowAllProjectsArgv = (...args: Parameters<typeof allowAllProjectsCall>) =>
    argvOfCall(allowAllProjectsCall(...args));
  const allowProjectsArgv = (...args: Parameters<typeof allowProjectsCall>) =>
    argvOfCall(allowProjectsCall(...args));
  const setWhenFullArgv = (...args: Parameters<typeof setWhenFullCall>) =>
    argvOfCall(setWhenFullCall(...args));
  const setMaxSessionsArgv = (...args: Parameters<typeof setMaxSessionsCall>) =>
    argvOfCall(setMaxSessionsCall(...args));
  const checkHostArgv = (...args: Parameters<typeof checkHostCall>) =>
    argvOfCall(checkHostCall(...args));
  const hostAddArgv = (...args: Parameters<typeof hostAddCall>) => argvOfCall(hostAddCall(...args));

  it("builds the allow-all-projects argv as a bare flag", () => {
    expect(allowAllProjectsArgv("build1")).toEqual([
      "host",
      "set",
      "--name=build1",
      "--allow-all-projects",
    ]);
  });

  it("builds the allow-project argv with the list as the daemon reads it", () => {
    expect(allowProjectsArgv("build1", " api,web ")).toEqual([
      "host",
      "set",
      "--name=build1",
      "--allow-project=api,web",
    ]);
  });

  it("builds the host set argv", () => {
    expect(setWhenFullArgv("build1", "wait")).toEqual([
      "host",
      "set",
      "--name=build1",
      "--when-full=wait",
    ]);
  });

  it("builds the max-sessions argv with the value typed, trimmed and not validated here", () => {
    expect(setMaxSessionsArgv("build1", " 4 ")).toEqual([
      "host",
      "set",
      "--name=build1",
      "--max-sessions=4",
    ]);
    expect(setMaxSessionsArgv("build1", "x")).toEqual([
      "host",
      "set",
      "--name=build1",
      "--max-sessions=x",
    ]);
  });

  it("names the host to check with the --name flag", () => {
    expect(checkHostArgv("build1")).toEqual(["host", "check", "--name=build1"]);
  });

  it("omits the allow-project flag when no project is typed", () => {
    expect(hostAddArgv({ ...draft, projects: "  " }, null)).toEqual([
      "host",
      "add",
      "--name=build1",
      "--ssh=deploy@build1",
      "--workspace=/srv/herrscher",
    ]);
  });
});
