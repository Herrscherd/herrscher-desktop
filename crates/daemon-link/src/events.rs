use std::ops::ControlFlow;

use herrscher_protocol::EventCursor;

use crate::error::LinkError;
use crate::protocol;
use crate::proxy::{Channel, ProxyProgram};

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
                    if let Err(error) = protocol::check_event(&line) {
                        return error;
                    }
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

    use herrscher_protocol::EventCursorSession;

    use super::*;
    use crate::FailureCode;
    use crate::fixtures::{
        LISTING_REFUSED, SESSION_LIST_TWO_SECONDS, counting_daemon, reads, session_list, wait_until,
    };
    use crate::scratch::Scratch;

    const CHUNK: &str = r#"{"protocol":2,"t":"chunk","session":"api"}"#;

    fn cursor(session: &str, since: Option<i64>) -> EventCursor {
        EventCursor {
            session: EventCursorSession::try_from(session.to_owned()).expect("a session name"),
            since,
        }
    }

    #[tokio::test]
    async fn sends_the_cursor_then_relays_every_line() {
        let scratch = Scratch::new("events-cursor");
        let sent = scratch.path().join("cursor");
        let proxy = ProxyProgram::shell(&format!(
            r#"read cursor; printf '%s' "$cursor" > '{}'; printf '{}\n'"#,
            sent.display(),
            CHUNK
        ));
        let mut lines = Vec::new();
        let stop = proxy
            .follow_events(Some(&cursor("api", Some(41))), |line| {
                lines.push(line);
                ControlFlow::Continue(())
            })
            .await;
        assert_eq!(stop.code(), FailureCode::StreamEnded);
        assert_eq!(
            fs::read_to_string(&sent).unwrap(),
            r#"{"session":"api","since":41}"#
        );
        assert_eq!(lines, [CHUNK]);
    }

    #[tokio::test]
    async fn a_cursor_without_sequence_leaves_since_out() {
        let scratch = Scratch::new("events-cursor-bare");
        let sent = scratch.path().join("cursor");
        let proxy = ProxyProgram::shell(&format!(
            r#"read cursor; printf '%s' "$cursor" > '{}'"#,
            sent.display()
        ));
        proxy
            .follow_events(Some(&cursor("api", None)), |_| ControlFlow::Continue(()))
            .await;
        assert_eq!(fs::read_to_string(&sent).unwrap(), r#"{"session":"api"}"#);
    }

    #[tokio::test]
    async fn an_event_of_another_version_stops_the_stream_before_the_listener() {
        let proxy = ProxyProgram::shell(
            r#"printf '{"protocol":3,"t":"chunk","session":"api"}\n'; printf '{"protocol":2,"t":"chunk","session":"api"}\n'"#,
        );
        let mut lines = Vec::new();
        let stop = proxy
            .follow_events(None, |line| {
                lines.push(line);
                ControlFlow::Continue(())
            })
            .await;
        assert!(
            matches!(
                stop,
                LinkError::ProtocolUnsupported {
                    daemon: Some(3),
                    supported: 2
                }
            ),
            "{stop:?}"
        );
        assert_eq!(stop.code(), FailureCode::ProtocolUnsupported);
        assert!(lines.is_empty(), "{lines:?}");
    }

    #[tokio::test]
    async fn an_event_without_a_protocol_stops_the_stream() {
        let proxy = ProxyProgram::shell(r#"printf '{"t":"chunk","session":"api"}\n'"#);
        let mut lines = Vec::new();
        let stop = proxy
            .follow_events(None, |line| {
                lines.push(line);
                ControlFlow::Continue(())
            })
            .await;
        assert!(
            matches!(
                stop,
                LinkError::ProtocolUnsupported {
                    daemon: None,
                    supported: 2
                }
            ),
            "{stop:?}"
        );
        assert!(lines.is_empty(), "{lines:?}");
    }

    #[tokio::test]
    async fn a_line_that_is_not_an_object_stops_the_stream_before_the_listener() {
        let proxy = ProxyProgram::shell(r"printf 'pas du json\n'");
        let mut lines = Vec::new();
        let stop = proxy
            .follow_events(None, |line| {
                lines.push(line);
                ControlFlow::Continue(())
            })
            .await;
        assert_eq!(stop.code(), FailureCode::ProtocolUnsupported);
        assert_eq!(lines, Vec::<String>::new());
    }

    #[tokio::test]
    async fn a_listener_that_leaves_stops_the_stream() {
        let proxy = ProxyProgram::shell(&format!("while true; do printf '{CHUNK}\\n'; done"));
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
            "echo up > '{}'; while [ ! -f '{}' ]; do sleep 0.05; done; echo '{}'; exit 0",
            opened.display(),
            release.display(),
            CHUNK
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
