use std::fmt;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tokio::time;

use crate::error::LinkError;
use crate::language::Language;
use crate::proxy::{Channel, ProxyProgram};

const VERB_WORDS: usize = 2;

const REDACTED: &str = "<redacted>";

const DEFAULT_COMMAND_PATIENCE: Duration = Duration::from_secs(60);

/// One operator command for the daemon: its arguments, the language of the answer and how long to wait for it.
#[derive(Clone, PartialEq, Eq, Serialize)]
pub struct CommandRequest {
    argv: Vec<String>,
    lang: Language,
    #[serde(skip)]
    patience: Duration,
}

impl fmt::Debug for CommandRequest {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let shown: Vec<&str> = self
            .argv
            .iter()
            .enumerate()
            .map(|(index, arg)| {
                if index < VERB_WORDS {
                    arg.as_str()
                } else {
                    REDACTED
                }
            })
            .collect();
        f.debug_struct("CommandRequest")
            .field("argv", &shown)
            .field("lang", &self.lang)
            .field("patience", &self.patience)
            .finish()
    }
}

impl CommandRequest {
    /// A command made of `argv`, answered in `lang`, given up on after the default patience.
    pub fn new(argv: Vec<String>, lang: Language) -> Self {
        Self {
            argv,
            lang,
            patience: DEFAULT_COMMAND_PATIENCE,
        }
    }

    /// The same command, given up on when the daemon has not answered after `patience`.
    #[must_use]
    pub fn with_patience(self, patience: Duration) -> Self {
        Self { patience, ..self }
    }
}

/// What the daemon answered to a command.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum CommandReply {
    /// The command ran.
    Done {
        /// The short result line.
        text: String,
        /// A notice the daemon attached, if any.
        notice: Option<String>,
        /// The full output of a verb that prints one, if any.
        output: Option<String>,
    },
    /// The daemon refused or failed the command.
    Refused {
        /// Why, in the requested language.
        reason: String,
        /// A notice the daemon attached, if any.
        notice: Option<String>,
    },
}

#[derive(Deserialize)]
struct WireReply {
    ok: Option<String>,
    err: Option<String>,
    #[serde(default)]
    notice: String,
    #[serde(default)]
    output: String,
}

fn present(text: String) -> Option<String> {
    (!text.is_empty()).then_some(text)
}

impl TryFrom<WireReply> for CommandReply {
    type Error = LinkError;

    fn try_from(wire: WireReply) -> Result<Self, LinkError> {
        match (wire.err, wire.ok) {
            (Some(reason), _) => Ok(Self::Refused {
                reason,
                notice: present(wire.notice),
            }),
            (None, Some(text)) => Ok(Self::Done {
                text,
                notice: present(wire.notice),
                output: present(wire.output),
            }),
            (None, None) => Err(LinkError::EmptyReply),
        }
    }
}

impl ProxyProgram {
    /// Runs one command on the daemon and waits for its reply.
    ///
    /// # Errors
    ///
    /// Fails when the proxy cannot start, the daemon does not answer in time, or the reply cannot be read.
    pub async fn run_command(&self, request: &CommandRequest) -> Result<CommandReply, LinkError> {
        time::timeout(request.patience, self.exchange(request))
            .await
            .map_err(|_elapsed| LinkError::CommandSilent {
                seconds: request.patience.as_secs(),
            })?
    }

    async fn exchange(&self, request: &CommandRequest) -> Result<CommandReply, LinkError> {
        let mut session = self.open(Channel::Command)?;
        if let Err(error) = session.send_line(request).await {
            return Err(session.explain(error).await);
        }
        session.close_input();
        let Some(line) = session.next_line().await? else {
            return Err(session.failure().await);
        };
        let wire: WireReply = serde_json::from_str(&line).map_err(LinkError::Malformed)?;
        CommandReply::try_from(wire)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::FailureCode;

    fn session_list() -> CommandRequest {
        CommandRequest::new(vec!["session".to_owned(), "list".to_owned()], Language::Fr)
    }

    #[tokio::test]
    async fn sends_the_request_on_the_command_channel_and_reads_the_result() {
        let proxy = ProxyProgram::shell(
            r#"read line; if [ "$1" = command ] && [ "$line" = '{"argv":["session","list"],"lang":"fr"}' ]; then printf '{"ok":"2 sessions","output":"a\\nb"}\n'; else printf '{"err":"unexpected"}\n'; fi"#,
        );
        let reply = proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(
            reply,
            CommandReply::Done {
                text: "2 sessions".to_owned(),
                notice: None,
                output: Some("a\nb".to_owned()),
            }
        );
    }

    #[test]
    fn debug_hides_the_arguments_after_the_verb() {
        let request = CommandRequest::new(
            vec![
                "settings".to_owned(),
                "set".to_owned(),
                "plugin".to_owned(),
                "KEY".to_owned(),
                "hunter2".to_owned(),
            ],
            Language::Fr,
        );
        let shown = format!("{request:?}");
        assert!(!shown.contains("hunter2"), "{shown}");
        assert!(
            shown.contains(r#"["settings", "set", "<redacted>", "<redacted>", "<redacted>"]"#),
            "{shown}"
        );
    }

    #[tokio::test]
    async fn a_daemon_error_is_a_refusal() {
        let proxy = ProxyProgram::shell(
            r#"read line; printf '{"err":"session inconnue","notice":"voir session list"}\n'"#,
        );
        let reply = proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(
            reply,
            CommandReply::Refused {
                reason: "session inconnue".to_owned(),
                notice: Some("voir session list".to_owned()),
            }
        );
    }

    #[tokio::test]
    async fn a_proxy_that_closes_without_reply_reports_its_error_output() {
        let proxy = ProxyProgram::shell("echo 'daemon absent' >&2; exit 1");
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::DaemonUnreachable);
        assert_eq!(
            error.to_string(),
            "the herrscher daemon did not answer: daemon absent"
        );
    }

    #[tokio::test]
    async fn a_proxy_gone_before_the_request_reports_its_error_output() {
        let proxy = ProxyProgram::shell("exec 0<&-; sleep 0.2; echo 'daemon absent' >&2; exit 1");
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::DaemonUnreachable);
        assert_eq!(
            error.to_string(),
            "the herrscher daemon did not answer: daemon absent"
        );
    }

    #[tokio::test]
    async fn a_daemon_that_never_answers_is_given_up_on_at_the_patience() {
        let proxy = ProxyProgram::shell("read line; exec sleep 30");
        let request = session_list().with_patience(Duration::from_millis(200));
        let outcome = time::timeout(Duration::from_secs(10), proxy.run_command(&request))
            .await
            .expect("run_command must give up before the test bound");
        let error = outcome.unwrap_err();
        assert_eq!(error.code(), FailureCode::CommandSilent);
    }

    #[tokio::test]
    async fn a_reply_with_neither_result_nor_error_is_unreadable() {
        let proxy = ProxyProgram::shell(r#"read line; printf '{"notice":"rien"}\n'"#);
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::ReplyUnreadable);
    }

    #[tokio::test]
    async fn a_missing_binary_is_reported_as_such() {
        let proxy = ProxyProgram::herrscher("/nonexistent/herrscher");
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::ProxyMissing);
    }
}
