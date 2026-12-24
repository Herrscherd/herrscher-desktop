#![cfg(unix)]
//! Replays the demo against a fake herrscher proxy with schema-conformant lines.

#[path = "../examples/follow_session.rs"]
#[expect(dead_code, reason = "the test runs the demo's run, not its main")]
mod follow_session;

use std::env;
use std::fs;
use std::io;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process;

use daemon_link::ProxyProgram;
use serde_json::json;

const SCRIPT: &str = r#"#!/bin/sh
dir='__DIR__'
if [ "$2" = events ]; then
  read cursor
  printf '%s' "$cursor" > "$dir/cursor"
  cat "$dir/events"
  exit 0
fi
read line
case "$line" in
  *'"commands"'*) printf '%s\n' '{"protocol":2,"ok":"[]"}' ;;
  *) cat "$dir/session-list" ;;
esac
"#;

fn fake_herrscher(dir: &Path, session_list: &str, events: &str) -> io::Result<ProxyProgram> {
    fs::create_dir_all(dir)?;
    fs::write(dir.join("session-list"), session_list)?;
    fs::write(dir.join("events"), events)?;
    let script = dir.join("herrscher");
    fs::write(
        &script,
        SCRIPT.replace("__DIR__", &dir.display().to_string()),
    )?;
    fs::set_permissions(&script, fs::Permissions::from_mode(0o755))?;
    Ok(ProxyProgram::herrscher(script))
}

fn session_info() -> serde_json::Value {
    json!({
        "Name": "api",
        "Incarnation": "1",
        "ChannelID": "c1",
        "Type": "agent",
        "Gateways": ["discord"],
        "Backend": "claude",
        "Model": "opus",
        "Effort": "high",
        "Project": "herrscher",
        "Dir": "/work/herrscher",
        "Archived": false,
        "Resumable": true,
        "ContextTokens": 1200,
        "AutoCompactPercent": 80,
        "ContextWindow": 200_000,
        "Language": 1
    })
}

fn session_list_reply() -> String {
    let output = json!([session_info()]).to_string();
    json!({"protocol": 2, "ok": "1 session", "output": output}).to_string() + "\n"
}

fn events() -> String {
    let chunk = json!({"protocol": 2, "t": "chunk", "session": "api", "seq": 1, "text": "bonjour"});
    let menu_value = json!({"prompt": "Pick", "options": []}).to_string();
    let menu = json!({"protocol": 2, "t": "menu", "session": "api", "seq": 2, "value": menu_value});
    format!("{chunk}\n{menu}\n")
}

#[tokio::test]
async fn the_demo_lists_sessions_then_prints_the_typed_stream() {
    let dir = env::temp_dir().join(format!("follow-session-demo-{}", process::id()));
    if dir.exists() {
        fs::remove_dir_all(&dir).unwrap();
    }
    let proxy = fake_herrscher(&dir, &session_list_reply(), &events()).unwrap();
    let mut out = Vec::new();

    follow_session::run(&proxy, "api", &mut out).await.unwrap();

    assert_eq!(
        String::from_utf8(out).unwrap(),
        "api [claude, opus] herrscher\nchunk: bonjour\nmenu\n  menu \"Pick\" with 0 options\n"
    );
    assert_eq!(
        fs::read_to_string(dir.join("cursor")).unwrap(),
        r#"{"session":"api"}"#
    );
    fs::remove_dir_all(&dir).unwrap();
}

#[tokio::test]
async fn the_demo_stops_on_a_daemon_of_another_version() {
    let dir = env::temp_dir().join(format!("follow-session-refused-{}", process::id()));
    if dir.exists() {
        fs::remove_dir_all(&dir).unwrap();
    }
    let refused = json!({"protocol": 3, "t": "chunk", "session": "api"}).to_string() + "\n";
    let proxy = fake_herrscher(&dir, &session_list_reply(), &refused).unwrap();
    let mut out = Vec::new();

    let error = follow_session::run(&proxy, "api", &mut out)
        .await
        .unwrap_err();

    assert!(error.to_string().contains("protocol"));
    assert_eq!(
        String::from_utf8(out).unwrap(),
        "api [claude, opus] herrscher\n"
    );
    fs::remove_dir_all(&dir).unwrap();
}
