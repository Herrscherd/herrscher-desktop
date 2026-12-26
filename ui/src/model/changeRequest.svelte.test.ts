import { describe, expect, it } from "vitest";
import { ChangeRequest } from "./changeRequest.svelte";
import type { ReviewedHead } from "./pr";

const first: ReviewedHead = { kind: "shown", sha: "43501bf" };
const second: ReviewedHead = { kind: "shown", sha: "9e9c77d" };
const moved: ReviewedHead = { kind: "locked", lock: "headMoved" };

function writtenOn(opening: ReviewedHead) {
  let head = $state.raw(opening);
  const request = new ChangeRequest(() => head);
  request.open();
  request.body = "  Renommer Kind  ";
  return {
    request,
    show(next: ReviewedHead) {
      head = next;
    },
  };
}

describe("ChangeRequest", () => {
  it("part sur la tête affichée, puis se ferme", () => {
    const { request } = writtenOn(first);
    expect(request.lock).toBeNull();
    expect(request.send()).toEqual({ headSha: first.sha, body: "Renommer Kind" });
    expect(request.opened).toBe(false);
  });

  it.each([
    ["un autre diff", second, "diffChanged"],
    ["un diff en retard", moved, "headMoved"],
  ] as const)("ne part plus quand l'écran passe à %s, et garde son texte", (_, next, lock) => {
    const { request, show } = writtenOn(first);
    show(next);
    expect(request.lock).toBe(lock);
    expect(request.send()).toBeNull();
    expect(request.opened).toBe(true);
    expect(request.body).toBe("  Renommer Kind  ");
  });

  it("repart sur le nouveau diff une fois rouverte", () => {
    const { request, show } = writtenOn(first);
    show(second);
    request.close();
    request.open();
    expect(request.send()).toEqual({ headSha: second.sha, body: "Renommer Kind" });
  });

  it("ne s'ouvre pas sur un diff verrouillé", () => {
    expect(writtenOn(moved).request.opened).toBe(false);
  });

  it("ne part pas sans texte", () => {
    const { request } = writtenOn(first);
    request.body = "  ";
    expect(request.send()).toBeNull();
  });
});
