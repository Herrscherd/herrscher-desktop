import { describe, expect, it } from "vitest";
import { NavigationHistory, type Place } from "./navigation.svelte";
import { sessionsRoute, subagentsRoute } from "./registry";

const list: Place = { route: sessionsRoute, session: "protocole" };
const salon: Place = { route: subagentsRoute("protocole"), session: "protocole" };
const thread: Place = { route: subagentsRoute("protocole", "schema", "fil"), session: "protocole" };

function visited(...places: Place[]): NavigationHistory {
  const history = new NavigationHistory();
  for (const place of places) {
    history.visit(place);
  }
  return history;
}

describe("NavigationHistory", () => {
  it("walks back and forth between the visited places", () => {
    const history = visited(list, salon, thread);
    expect(history.previous()).toEqual(salon);
    expect(history.previous()).toEqual(list);
    expect(history.hasPrevious).toBe(false);
    expect(history.previous()).toBeNull();
    expect(history.next()).toEqual(salon);
    expect(history.next()).toEqual(thread);
    expect(history.hasNext).toBe(false);
  });

  it("does not record the place it has just moved to", () => {
    const history = visited(list, salon, thread);
    history.previous();
    history.visit(salon);
    expect(history.hasNext).toBe(true);
    expect(history.next()).toEqual(thread);
  });

  it("forgets the places ahead once another one is opened", () => {
    const history = visited(list, salon);
    history.previous();
    history.visit(thread);
    expect(history.hasNext).toBe(false);
    expect(history.previous()).toEqual(list);
  });

  it("does not count the first automatic selection as a move", () => {
    const history = visited({ route: sessionsRoute, session: null }, list);
    expect(history.hasPrevious).toBe(false);
  });
});
