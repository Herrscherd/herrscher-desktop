export const availabilityRowLimit = 2;

export interface AvailabilityView {
  visible: string[];
  withheld: string[];
}

export function availabilityView(
  agents: readonly string[],
  isAvailable: (agent: string) => boolean,
  expanded: boolean,
): AvailabilityView {
  const available = agents.filter(isAvailable);
  const unavailable = agents.filter((agent) => !isAvailable(agent));
  if (expanded) {
    return { visible: [...available, ...unavailable], withheld: [] };
  }
  const room = Math.max(0, availabilityRowLimit - available.length);
  return {
    visible: [...available, ...unavailable.slice(0, room)],
    withheld: unavailable.slice(room),
  };
}
