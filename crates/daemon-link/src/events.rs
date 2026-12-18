use std::ops::ControlFlow;

use serde::{Deserialize, Serialize};

use crate::error::LinkError;
use crate::proxy::{Channel, ProxyProgram};

/// Where to resume a session's events: the session, and the last sequence number already seen.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EventCursor {
    session: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    since: Option<u64>,
}

impl EventCursor {
    /// Resume `session` after `since`, or from the turn in progress when `since` is `None`.
    pub fn new(session: String, since: Option<u64>) -> Self {
        Self { session, since }
    }
}

struct VerbTableScope<'proxy>(&'proxy ProxyProgram);

impl<'proxy> VerbTableScope<'proxy> {
    fn enter(proxy: &'proxy ProxyProgram) -> Self {
        proxy.forget_verb_bounds();
        Self(proxy)
    }
}

impl Drop for VerbTableScope<'_> {
    fn drop(&mut self) {
        self.0.forget_verb_bounds();
    }
}

impl ProxyProgram {
    /// Hands each raw NDJSON event line to `on_line` until the stream stops, and returns why.
    pub async fn follow_events(
        &self,
        cursor: Option<&EventCursor>,
        mut on_line: impl FnMut(String) -> ControlFlow<()> + Send,
    ) -> LinkError {
        let _table = VerbTableScope::enter(self);
        let mut session = match self.open(Channel::Events) {
            Ok(session) => session,
            Err(error) => return error,
        };
        if let Some(cursor) = cursor
            && let Err(error) = session.send_line(cursor).await
        {
            return session.explain(error).await;
        }
        let mut started = false;
        loop {
            match session.next_line().await {
                Ok(Some(line)) => {
                    started = true;
                    if on_line(line).is_break() {
                        return LinkError::ListenerGone;
                    }
                }
                Ok(None) if started => return LinkError::StreamEnded,
                Ok(None) => return session.failure().await,
                Err(error) => return error,
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::FailureCode;
    use crate::fixtures::{
        LISTING_REFUSED, SESSION_LIST_TWO_SECONDS, counting_daemon, reads, session_list, wait_until,
    };
    use crate::scratch::Scratch;

    #[tokio::test]
    async fn sends_the_cursor_then_relays_every_line() {
        let proxy = ProxyProgram::shell(
            r#"read cursor; printf '%s\n' "$1" "$cursor"; printf '{"t":"text","session":"api"}\n'"#,
        );
        let cursor = EventCursor::new("api".to_owned(), Some(41));
        let mut lines = Vec::new();
        let stop = proxy
            .follow_events(Some(&cursor), |line| {
                lines.push(line);
                ControlFlow::Continue(())
            })
            .await;
        assert_eq!(stop.code(), FailureCode::StreamEnded);
        assert_eq!(
            lines,
            [
                "events",
                r#"{"session":"api","since":41}"#,
                r#"{"t":"text","session":"api"}"#,
            ]
        );
    }

    #[tokio::test]
    async fn a_cursor_without_sequence_leaves_since_out() {
        let proxy = ProxyProgram::shell(r#"read cursor; printf '%s\n' "$cursor""#);
        let cursor = EventCursor::new("api".to_owned(), None);
        let mut lines = Vec::new();
        proxy
            .follow_events(Some(&cursor), |line| {
                lines.push(line);
                ControlFlow::Continue(())
            })
            .await;
        assert_eq!(lines, [r#"{"session":"api"}"#]);
    }

    #[tokio::test]
    async fn a_listener_that_leaves_stops_the_stream() {
        let proxy = ProxyProgram::shell(r#"while true; do printf '{"t":"text"}\n'; done"#);
        let mut seen = 0_u8;
        let stop = proxy
            .follow_events(None, |_| {
                seen = seen.saturating_add(1);
                if seen == 3 {
                    ControlFlow::Break(())
                } else {
                    ControlFlow::Continue(())
                }
            })
            .await;
        assert_eq!(stop.code(), FailureCode::ListenerGone);
        assert_eq!(seen, 3);
    }

    #[tokio::test]
    async fn the_verb_table_is_read_again_after_the_event_stream_ends() {
        let scratch = Scratch::new("events-ends");
        let log = scratch.path().join("reads");
        let opened = scratch.path().join("opened");
        let release = scratch.path().join("release");
        let events = format!(
            "echo up > '{}'; while [ ! -f '{}' ]; do sleep 0.05; done; echo '{{\"t\":\"text\"}}'; exit 0",
            opened.display(),
            release.display()
        );
        let proxy = counting_daemon(&log, SESSION_LIST_TWO_SECONDS, &events);
        let follow = tokio::spawn({
            let proxy = proxy.clone();
            async move {
                proxy
                    .follow_events(None, |_| ControlFlow::Continue(()))
                    .await
            }
        });
        wait_until("the event stream opening", || opened.exists()).await;
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 1);
        fs::write(&release, "").unwrap();
        let stop = follow.await.unwrap();
        assert_eq!(stop.code(), FailureCode::StreamEnded);
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 2);
    }

    #[tokio::test]
    async fn the_verb_table_is_read_again_when_the_event_stream_is_dropped() {
        let scratch = Scratch::new("events-dropped");
        let log = scratch.path().join("reads");
        let opened = scratch.path().join("opened");
        let events = format!("echo up > '{}'; exec sleep 30", opened.display());
        let proxy = counting_daemon(&log, SESSION_LIST_TWO_SECONDS, &events);
        let follow = tokio::spawn({
            let proxy = proxy.clone();
            async move {
                proxy
                    .follow_events(None, |_| ControlFlow::Continue(()))
                    .await
            }
        });
        wait_until("the event stream opening", || opened.exists()).await;
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 1);
        follow.abort();
        assert!(follow.await.unwrap_err().is_cancelled());
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 2);
    }

    #[tokio::test]
    async fn the_verb_table_is_read_again_when_the_event_stream_opens() {
        let scratch = Scratch::new("events-opens");
        let log = scratch.path().join("reads");
        let opened = scratch.path().join("opened");
        let events = format!("echo up > '{}'; exec sleep 30", opened.display());
        let proxy = counting_daemon(&log, LISTING_REFUSED, &events);
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 1);
        let follow = tokio::spawn({
            let proxy = proxy.clone();
            async move {
                proxy
                    .follow_events(None, |_| ControlFlow::Continue(()))
                    .await
            }
        });
        wait_until("the event stream opening", || opened.exists()).await;
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 2);
        follow.abort();
        assert!(follow.await.unwrap_err().is_cancelled());
    }

    #[tokio::test]
    async fn a_stream_that_never_starts_reports_the_proxy_error() {
        let proxy = ProxyProgram::shell("echo 'daemon absent' >&2; exit 1");
        let stop = proxy
            .follow_events(None, |_| ControlFlow::Continue(()))
            .await;
        assert_eq!(stop.code(), FailureCode::DaemonUnreachable);
    }
}
