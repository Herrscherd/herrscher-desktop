use std::fs;
use std::path::Path;
use std::time::Duration;

use tokio::time;

use crate::command::CommandRequest;
use crate::language::Language;
use crate::proxy::ProxyProgram;

pub(crate) const SESSION_LIST_TWO_SECONDS: &str =
    r#"{"protocol":2,"ok":"[{\"path\":[\"session\",\"list\"],\"bound_seconds\":2}]"}"#;

pub(crate) const LISTING_REFUSED: &str = r#"{"protocol":2,"err":"commandes absentes"}"#;

pub(crate) fn session_list() -> CommandRequest {
    CommandRequest::new(vec!["session".to_owned(), "list".to_owned()], Language::Fr)
}

pub(crate) fn counting_daemon(log: &Path, listing_reply: &str, events: &str) -> ProxyProgram {
    let script = format!(
        r#"if [ "$1" = events ]; then {events}; fi; read line; case "$line" in *'"commands"'*) echo read >> '{log}'; sleep 0.3; printf '%s\n' '{listing}';; *) printf '%s\n' '{{"protocol":2,"ok":"fait"}}';; esac"#,
        log = log.display(),
        listing = listing_reply,
    );
    ProxyProgram::shell(&script)
}

pub(crate) fn reads(log: &Path) -> usize {
    fs::read_to_string(log).unwrap_or_default().lines().count()
}

pub(crate) async fn wait_until(what: &str, mut ready: impl FnMut() -> bool) {
    let started = time::Instant::now();
    while !ready() {
        assert!(
            started.elapsed() < Duration::from_secs(5),
            "{what} never happened"
        );
        time::sleep(Duration::from_millis(10)).await;
    }
}
