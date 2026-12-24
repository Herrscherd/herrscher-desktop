# herrscher-desktop

The desktop app for [herrscher](https://github.com/Herrscherd/herrscher). A native window built with Tauri 2, an interface in Svelte 5 and TypeScript, and no Electron.

## How it talks to the daemon

The webview cannot open the daemon's unix socket, so the Rust shell runs `herrscher proxy command` and `herrscher proxy events` as child processes and relays them to the interface through Tauri commands and channels. The proxy finds the socket the same way the CLI does, so the app works with any running `herrscher serve`, local or reached through ssh.

| Tauri command                   | Proxy channel | Returns                                                             |
| ------------------------------- | ------------- | ------------------------------------------------------------------- |
| `daemon_command(argv, lang)`    | `command`     | the daemon reply, done or refused                                   |
| `daemon_events(cursor, events)` | `events`      | how the stream ended; each NDJSON line goes to the `events` channel |
| `daemon_events_stop(followId)`  |               | whether a follow was stopped                                        |

To see that exchange outside the app, run the demo in `crates/daemon-link/examples/follow_session.rs` against a running `herrscher serve`: `cargo run -p daemon-link --example follow_session -- <session>`. It finds `herrscher` on the `PATH` (or takes its path as a second argument), lists the sessions with `session list --json`, decodes the list with the types generated from the protocol schema, then follows the event stream of the session and prints each event with its typed payload. The integration test in `crates/daemon-link/tests` replays the same demo against a fake proxy that answers with schema-conformant lines, so it runs without a daemon.

Every failure reaches the interface as `{ code, detail }`. The interface shows the code through its message catalog and keeps the detail for diagnosis.

## Layout

| Path                       | What                                                                         |
| -------------------------- | ---------------------------------------------------------------------------- |
| `crates/daemon-link`       | the proxy client: requests, replies, event stream, failure codes             |
| `crates/herrscher-desktop` | the Tauri shell, its configuration, capabilities and icons                   |
| `ui/`                      | the interface: Vite, Svelte, the theme tokens and the `fr` and `en` catalogs |

## Develop

Needs Rust (the toolchain is pinned in `rust-toolchain.toml`), Node 24, pnpm, and the WebKitGTK 4.1 development packages on Linux.

The interface relies on the CSS `light-dark()` function, so the system web engine must support it. Both minimums are deduced and were not checked on a system. On Linux, WebKitGTK 2.44 or later: WebKit enabled `light-dark()` by default in January 2024, and WebKitGTK 2.44.0 was released on 16 March 2024. On macOS, 14.5 (Sonoma) or later: Safari 17.5 introduced `light-dark()`, and WKWebView uses the WebKit of the system, so 14.5 is deduced as the first Sonoma release shipped with Safari 17.5 (to verify).

```sh
pnpm install
pnpm tauri dev
```

The Tauri commands are declared once, in `crates/herrscher-desktop/src/bindings.rs`: one tauri-specta builder registers them with the webview and is the source of their TypeScript bindings in `ui/src/bridge/commands.ts`. The generator is a dev-dependency, so the app binary does not carry it. After changing a command or a type it carries, run `pnpm bindings:generate` and commit the regenerated file. The test `the_committed_bindings_are_the_output_of_the_commands` and `scripts/check.sh` fail while the committed file is stale. Outside `ui/src/bridge`, no file names `@tauri-apps/api` or `__TAURI`, tests included: `ui/src/lib/ui/boundary.test.ts` enforces it, so the interface reaches Tauri only through the bridge modules.

`scripts/check.sh` runs the whole chain that CI runs: Biome, svelte-check, Vitest, the Vite build, rustfmt, Clippy with warnings denied, the tests, rustdoc, cargo deny and cargo machete.

## Rules

The Rust follows the house rust book: no `unsafe`, typed errors without anyhow, no panics outside tests, rustdoc as the only comment, and the workspace lint set. Clippy's `unreachable` lint is left out because the `#[tauri::command]` macro expands to `unreachable!()`. Interface text never lives in components: every string is a key of the message catalog.

On Linux with the NVIDIA driver, the app restarts itself with `WEBKIT_DISABLE_DMABUF_RENDERER=1`, which WebKitGTK needs to draw there.

## License

MIT
