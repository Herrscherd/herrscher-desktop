# herrscher-desktop

The desktop app for [herrscher](https://github.com/Herrscherd/herrscher). A native window built with Tauri 2, an interface in Svelte 5 and TypeScript, and no Electron.

## How it talks to the daemon

The webview cannot open the daemon's unix socket, so the Rust shell runs `herrscher proxy command` and `herrscher proxy events` as child processes and relays them to the interface through Tauri commands and channels. The proxy finds the socket the same way the CLI does, so the app works with any running `herrscher serve`, local or reached through ssh.

| Tauri command                   | Proxy channel | Returns                                                             |
| ------------------------------- | ------------- | ------------------------------------------------------------------- |
| `daemon_command(argv, lang)`    | `command`     | the daemon reply, done or refused                                   |
| `daemon_events(cursor, events)` | `events`      | how the stream ended; each NDJSON line goes to the `events` channel |
| `daemon_events_stop(followId)`  |               | whether a follow was stopped                                        |

Every failure reaches the interface as `{ code, detail }`. The interface shows the code through its message catalog and keeps the detail for diagnosis.

## Layout

| Path                       | What                                                                         |
| -------------------------- | ---------------------------------------------------------------------------- |
| `crates/daemon-link`       | the proxy client: requests, replies, event stream, failure codes             |
| `crates/herrscher-desktop` | the Tauri shell, its configuration, capabilities and icons                   |
| `ui/`                      | the interface: Vite, Svelte, the theme tokens and the `fr` and `en` catalogs |

## Develop

Needs Rust (the toolchain is pinned in `rust-toolchain.toml`), Node 24, pnpm, and the WebKitGTK 4.1 development packages on Linux.

The interface relies on the CSS `light-dark()` function, so the system web engine must support it: WebKitGTK 2.44 or later on Linux (2.44 is the first release published after WebKit enabled `light-dark()` by default, so this minimum is deduced from that date and not checked on a system), and macOS 14.5 (Sonoma) or later on macOS, whose WebKit (Safari 17.5) is the one WKWebView uses.

```sh
pnpm install
pnpm tauri dev
```

`scripts/check.sh` runs the whole chain that CI runs: Biome, svelte-check, Vitest, the Vite build, rustfmt, Clippy with warnings denied, the tests, rustdoc, cargo deny and cargo machete.

## Rules

The Rust follows the house rust book: no `unsafe`, typed errors without anyhow, no panics outside tests, rustdoc as the only comment, and the workspace lint set. Clippy's `unreachable` lint is left out because the `#[tauri::command]` macro expands to `unreachable!()`. Interface text never lives in components: every string is a key of the message catalog.

On Linux with the NVIDIA driver, the app restarts itself with `WEBKIT_DISABLE_DMABUF_RENDERER=1`, which WebKitGTK needs to draw there.

## License

MIT
