import type { Environment } from "vitest/runtime";

export default {
  name: "svelte-client",
  viteEnvironment: "client",
  setup: () => ({ teardown: () => {} }),
} satisfies Environment;
