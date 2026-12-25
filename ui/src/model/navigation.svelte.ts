import type { Route } from "./registry";

export interface Place {
  route: Route;
  session: string | null;
}

function paramsMatch(left: Record<string, string>, right: Record<string, string>): boolean {
  const names = new Set([...Object.keys(left), ...Object.keys(right)]);
  return [...names].every((name) => left[name] === right[name]);
}

function samePlace(left: Place, right: Place): boolean {
  return (
    left.session === right.session &&
    left.route.source === right.route.source &&
    left.route.view === right.route.view &&
    paramsMatch(left.route.params, right.route.params)
  );
}

export class NavigationHistory {
  #places = $state.raw<readonly Place[]>([]);
  #index = $state(-1);

  constructor(visited: readonly Place[] = []) {
    this.#places = visited;
    this.#index = visited.length - 1;
  }

  get hasPrevious(): boolean {
    return this.#index > 0;
  }

  get hasNext(): boolean {
    return this.#index < this.#places.length - 1;
  }

  visit(place: Place): void {
    const current = this.#places[this.#index];
    if (current !== undefined && samePlace(current, place)) {
      return;
    }
    const settlesSession = current !== undefined && samePlace({ ...place, session: null }, current);
    const kept = this.#places.slice(0, settlesSession ? this.#index : this.#index + 1);
    this.#places = [...kept, place];
    this.#index = kept.length;
  }

  previous(): Place | null {
    return this.#move(-1);
  }

  next(): Place | null {
    return this.#move(1);
  }

  #move(step: -1 | 1): Place | null {
    const place = this.#places[this.#index + step];
    if (place === undefined) {
      return null;
    }
    this.#index += step;
    return place;
  }
}
