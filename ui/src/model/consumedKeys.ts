export function ignoreConsumed<E extends Event>(handler: (event: E) => void): (event: E) => void {
  return (event) => {
    if (!event.defaultPrevented) {
      handler(event);
    }
  };
}
