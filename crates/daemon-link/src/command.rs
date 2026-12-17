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

const SLOW_COMMAND_PATIENCE: Duration = Duration::from_mins(15);

const LONG_COMMAND_PATIENCE: Duration = Duration::from_mins(35);

const FAMILY_ADD_WORD: &str = "add";

const LONG_VERBS: &[&[&str]] = &[&["session", "move"]];

const SLOW_VERBS: &[&[&str]] = &[
    &["session", "create"],
    &["session", "commit"],
    &["session", "push"],
    &["session", "end"],
    &["session", "compact"],
    &["session", "seed"],
    &["session", "handoff"],
    &["session", "pr", "open"],
    &["session", "pr", "status"],
    &["session", "pr", "checks"],
    &["session", "pr", "comments"],
    &["session", "pr", "reply"],
    &["session", "pr", "approve"],
    &["session", "pr", "request-changes"],
    &["session", "pr", "merge"],
    &["session", "pr", "ready"],
    &["session", "pr", "resolve"],
    &["session", "pr", "comment-line"],
    &["session", "issue", "list"],
    &["session", "issue", "show"],
    &["session", "issue", "open"],
    &["session", "issue", "comment"],
    &["session", "resume"],
    &["schedule", "run"],
    &["service", "update"],
    &["host", "check"],
    &["host", "provision"],
    &["mcp", "connect"],
    &["mcp", "restart"],
];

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
    /// A command made of `argv`, answered in `lang`, given the patience its verb needs.
    pub fn new(argv: Vec<String>, lang: Language) -> Self {
        let patience = patience_for(&argv);
        Self {
            argv,
            lang,
            patience,
        }
    }

    /// The same command, given up on when the daemon has not answered after `patience`.
    #[cfg(test)]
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

fn patience_for(argv: &[String]) -> Duration {
    if LONG_VERBS.iter().any(|verb| starts_with_verb(argv, verb)) {
        LONG_COMMAND_PATIENCE
    } else if SLOW_VERBS.iter().any(|verb| starts_with_verb(argv, verb)) || is_family_add(argv) {
        SLOW_COMMAND_PATIENCE
    } else {
        DEFAULT_COMMAND_PATIENCE
    }
}

fn is_family_add(argv: &[String]) -> bool {
    argv.get(1).is_some_and(|word| word == FAMILY_ADD_WORD)
}

fn starts_with_verb(argv: &[String], verb: &[&str]) -> bool {
    argv.len() >= verb.len()
        && argv
            .iter()
            .zip(verb)
            .all(|(arg, word)| arg.as_str() == *word)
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
    use std::fs;
    use std::path::Path;

    use super::*;
    use crate::FailureCode;
    use crate::scratch::Scratch;

    const SLOW_CALLS: &[&[&str]] = &[
        &["session", "create", "--name=a", "--project=p"],
        &["session", "commit", "--name=a", "--message=m", "--all"],
        &["session", "push", "--name=a"],
        &["session", "end", "--name=a"],
        &["session", "compact", "--name=a"],
        &["session", "seed", "--name=a", "--task=t"],
        &["session", "handoff", "--name=a"],
        &["session", "issue", "list", "--name=a"],
        &["session", "issue", "show", "--name=a", "--number=1"],
        &["session", "issue", "open", "--name=a", "--title=t"],
        &[
            "session",
            "issue",
            "comment",
            "--name=a",
            "--number=1",
            "--text=x",
        ],
        &["session", "pr", "open", "--name=a", "--title=t"],
        &["session", "pr", "status", "--name=a"],
        &["session", "pr", "checks", "--name=a"],
        &["session", "pr", "comments", "--name=a"],
        &[
            "session",
            "pr",
            "reply",
            "--name=a",
            "--thread=t",
            "--text=x",
        ],
        &["session", "pr", "resolve", "--name=a", "--thread=t"],
        &["session", "pr", "ready", "--name=a"],
        &["session", "pr", "approve", "--name=a"],
        &["session", "pr", "request-changes", "--name=a"],
        &["session", "pr", "merge", "--name=a"],
        &[
            "session",
            "pr",
            "comment-line",
            "--name=a",
            "--file=f",
            "--text=x",
        ],
        &["session", "resume", "--name=a"],
        &["schedule", "run", "--name=s"],
        &["service", "update"],
        &["host", "check", "--name=h"],
        &["host", "provision", "--name=h"],
        &["mcp", "connect", "--name=m"],
        &["mcp", "restart", "--name=m"],
    ];

    const LONG_CALLS: &[&[&str]] = &[&["session", "move", "--name=a", "--host=b"]];

    const QUICK_CALLS: &[&[&str]] = &[
        &["session", "list"],
        &["session", "pr", "show", "--name=a", "--json"],
        &["session", "send", "--name=a", "--text=bonjour"],
        &["session", "interrupt", "--name=a"],
        &["agent", "create", "--name=a"],
        &["host", "rm", "--name=h"],
        &["usage", "--json"],
    ];

    fn owned(words: &[&str]) -> Vec<String> {
        words.iter().map(|word| (*word).to_owned()).collect()
    }

    fn session_list() -> CommandRequest {
        CommandRequest::new(owned(&["session", "list"]), Language::Fr)
    }

    fn process_alive(pid: u32) -> bool {
        assert!(
            Path::new("/proc/self/stat").exists(),
            "procfs is needed to tell whether the daemon survived"
        );
        match fs::read_to_string(format!("/proc/{pid}/stat")) {
            Ok(stat) => {
                let state = stat
                    .rsplit_once(')')
                    .and_then(|(_, fields)| fields.trim_start().chars().next())
                    .expect("a stat line carries the state after the command name");
                state != 'Z'
            }
            Err(_) => false,
        }
    }

    async fn wait_for_pid(file: &Path) -> u32 {
        let started = time::Instant::now();
        loop {
            if let Some(pid) = fs::read_to_string(file)
                .ok()
                .and_then(|text| text.trim().parse().ok())
            {
                return pid;
            }
            assert!(
                started.elapsed() < Duration::from_secs(5),
                "the fake daemon never wrote its pid"
            );
            time::sleep(Duration::from_millis(10)).await;
        }
    }

    async fn wait_until_gone(pid: u32) -> bool {
        let started = time::Instant::now();
        while process_alive(pid) {
            if started.elapsed() >= Duration::from_secs(5) {
                return false;
            }
            time::sleep(Duration::from_millis(20)).await;
        }
        true
    }

    #[tokio::test]
    async fn a_proxy_given_up_on_is_killed() {
        let scratch = Scratch::new("command-killed");
        let pid_file = scratch.path().join("daemon.pid");
        let script = format!(
            "read line; echo $$ > '{}'; exec sleep 30",
            pid_file.display()
        );
        let proxy = ProxyProgram::shell(&script);
        let request = session_list().with_patience(Duration::from_secs(2));
        let outcome = time::timeout(Duration::from_secs(10), proxy.run_command(&request))
            .await
            .expect("run_command must give up before the test bound");
        assert_eq!(outcome.unwrap_err().code(), FailureCode::CommandSilent);
        let pid = wait_for_pid(&pid_file).await;
        assert!(
            wait_until_gone(pid).await,
            "daemon process {pid} outlived its proxy"
        );
    }

    #[test]
    fn every_slow_verb_gets_the_slow_patience() {
        for call in SLOW_CALLS {
            let request = CommandRequest::new(owned(call), Language::Fr);
            assert_eq!(request.patience, SLOW_COMMAND_PATIENCE, "{call:?}");
        }
    }

    #[test]
    fn every_slow_verb_has_a_call_in_the_table() {
        for verb in SLOW_VERBS {
            assert!(
                SLOW_CALLS
                    .iter()
                    .any(|call| starts_with_verb(&owned(call), verb)),
                "{verb:?} has no call in SLOW_CALLS"
            );
        }
    }

    #[test]
    fn every_long_verb_gets_the_long_patience() {
        for call in LONG_CALLS {
            let request = CommandRequest::new(owned(call), Language::Fr);
            assert_eq!(request.patience, LONG_COMMAND_PATIENCE, "{call:?}");
        }
    }

    #[test]
    fn a_connector_family_add_gets_the_slow_patience() {
        let request = CommandRequest::new(owned(&["gdrive", "add", "--name=g"]), Language::Fr);
        assert_eq!(request.patience, SLOW_COMMAND_PATIENCE);
    }

    #[test]
    fn a_quick_verb_gets_the_default_patience() {
        for call in QUICK_CALLS {
            let request = CommandRequest::new(owned(call), Language::Fr);
            assert_eq!(request.patience, DEFAULT_COMMAND_PATIENCE, "{call:?}");
        }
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
        let request = session_list().with_patience(Duration::from_secs(2));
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
