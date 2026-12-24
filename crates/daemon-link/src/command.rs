use std::fmt;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use herrscher_protocol::{CommandRequest as WireRequest, CommandResponse};
use serde::{Deserialize, Serialize};
use specta::Type;
use tokio::sync::Mutex as AsyncMutex;
use tokio::sync::MutexGuard as AsyncMutexGuard;
use tokio::time;

use crate::error::LinkError;
use crate::language::Language;
use crate::protocol;
use crate::proxy::{Channel, ProxyProgram};

const VERB_WORDS: usize = 2;

const REDACTED: &str = "<redacted>";

const DEFAULT_BOUND: Duration = Duration::from_secs(60);

const TRANSPORT_MARGIN: Duration = Duration::from_secs(5);

const LISTING_WORDS: &[&str] = &["commands", "--json"];

/// One operator command for the daemon: its arguments and the language of the answer.
#[derive(Clone, PartialEq, Eq)]
pub struct CommandRequest {
    argv: Vec<String>,
    lang: Language,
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
            .finish()
    }
}

impl CommandRequest {
    /// A command made of `argv`, answered in `lang`.
    pub fn new(argv: Vec<String>, lang: Language) -> Self {
        Self { argv, lang }
    }

    fn to_wire(&self) -> WireRequest {
        WireRequest {
            argv: self.argv.clone(),
            lang: Some(self.lang.tag().to_owned()),
            token: None,
        }
    }
}

/// What the daemon answered to a command.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Type)]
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
struct WireVerb {
    path: Vec<String>,
    bound_seconds: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct VerbBound {
    path: Vec<String>,
    patience: Duration,
}

impl From<WireVerb> for VerbBound {
    fn from(wire: WireVerb) -> Self {
        Self {
            path: wire.path,
            patience: patience_after(Duration::from_secs(wire.bound_seconds)),
        }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct VerbBounds(Vec<VerbBound>);

impl VerbBounds {
    fn from_listing(listing: &str) -> Result<Self, serde_json::Error> {
        let verbs: Vec<WireVerb> = serde_json::from_str(listing)?;
        Ok(Self(
            verbs
                .into_iter()
                .filter(|verb| !verb.path.is_empty())
                .map(VerbBound::from)
                .collect(),
        ))
    }

    fn patience_for(&self, argv: &[String]) -> Duration {
        self.0
            .iter()
            .filter(|bound| starts_with_path(argv, &bound.path))
            .max_by_key(|bound| bound.path.len())
            .map_or_else(default_patience, |bound| bound.patience)
    }

    #[cfg(test)]
    fn single(path: &[&str], patience: Duration) -> Self {
        Self(vec![VerbBound {
            path: path.iter().map(|word| (*word).to_owned()).collect(),
            patience,
        }])
    }
}

#[derive(Debug, Default)]
enum Table {
    #[default]
    Unread,
    Absent,
    Read(Arc<VerbBounds>),
}

#[derive(Debug, Default)]
struct BoundsState {
    generation: u64,
    table: Table,
}

#[derive(Debug, Default)]
struct BoundsShared {
    state: Mutex<BoundsState>,
    turn: AsyncMutex<()>,
}

#[derive(Debug, Clone, Default)]
pub(crate) struct BoundsCache(Arc<BoundsShared>);

impl BoundsCache {
    fn state(&self) -> MutexGuard<'_, BoundsState> {
        self.0.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn known(&self) -> Option<Arc<VerbBounds>> {
        match &self.state().table {
            Table::Unread => None,
            Table::Absent => Some(Arc::default()),
            Table::Read(table) => Some(Arc::clone(table)),
        }
    }

    fn generation(&self) -> u64 {
        self.state().generation
    }

    fn store(&self, generation: u64, table: Option<Arc<VerbBounds>>) {
        let mut state = self.state();
        if state.generation == generation {
            state.table = table.map_or(Table::Absent, Table::Read);
        }
    }

    fn clear(&self) {
        let mut state = self.state();
        state.generation = state.generation.saturating_add(1);
        state.table = Table::Unread;
    }

    async fn turn(&self) -> AsyncMutexGuard<'_, ()> {
        self.0.turn.lock().await
    }
}

fn patience_after(bound: Duration) -> Duration {
    bound.saturating_add(TRANSPORT_MARGIN)
}

fn default_patience() -> Duration {
    patience_after(DEFAULT_BOUND)
}

fn starts_with_path(argv: &[String], path: &[String]) -> bool {
    argv.len() >= path.len() && argv.iter().zip(path).all(|(arg, word)| arg == word)
}

fn present(text: Option<String>) -> Option<String> {
    text.filter(|text| !text.is_empty())
}

impl TryFrom<CommandResponse> for CommandReply {
    type Error = LinkError;

    fn try_from(response: CommandResponse) -> Result<Self, LinkError> {
        match (response.err, response.ok) {
            (Some(reason), _) => Ok(Self::Refused {
                reason,
                notice: present(response.notice),
            }),
            (None, Some(text)) => Ok(Self::Done {
                text,
                notice: present(response.notice),
                output: present(response.output),
            }),
            (None, None) => Err(LinkError::EmptyReply),
        }
    }
}

impl ProxyProgram {
    /// Runs one command on the daemon and waits for its reply, for as long as its verb declares.
    ///
    /// # Errors
    ///
    /// Fails when the proxy cannot start, the daemon does not answer in time, or the reply cannot be read.
    pub async fn run_command(&self, request: &CommandRequest) -> Result<CommandReply, LinkError> {
        let started = time::Instant::now();
        let patience = self.verb_bounds(started).await?.patience_for(&request.argv);
        let outcome = match time::timeout(
            patience.saturating_sub(started.elapsed()),
            self.exchange(request),
        )
        .await
        {
            Ok(outcome) => outcome,
            Err(_elapsed) => Err(LinkError::CommandSilent {
                seconds: patience.as_secs(),
            }),
        };
        if outcome.is_err() {
            self.forget_verb_bounds();
        }
        outcome
    }

    /// Forgets the verb table read from the daemon, so the next command reads it again.
    pub fn forget_verb_bounds(&self) {
        self.bounds.clear();
    }

    async fn verb_bounds(&self, started: time::Instant) -> Result<Arc<VerbBounds>, LinkError> {
        if let Some(table) = self.bounds.known() {
            return Ok(table);
        }
        let _turn = self.bounds.turn().await;
        if let Some(table) = self.bounds.known() {
            return Ok(table);
        }
        let generation = self.bounds.generation();
        let budget = default_patience().saturating_sub(started.elapsed());
        let table = self.read_verb_bounds(budget).await?.map(Arc::new);
        self.bounds.store(generation, table.clone());
        Ok(table.unwrap_or_default())
    }

    async fn read_verb_bounds(&self, budget: Duration) -> Result<Option<VerbBounds>, LinkError> {
        let request = CommandRequest::new(
            LISTING_WORDS
                .iter()
                .map(|word| (*word).to_owned())
                .collect(),
            Language::En,
        );
        let reply = match time::timeout(budget, self.exchange(&request)).await {
            Ok(Ok(reply)) => reply,
            Ok(Err(error @ LinkError::ProtocolUnsupported { .. })) => return Err(error),
            Ok(Err(_)) | Err(_) => return Ok(None),
        };
        Ok(match reply {
            CommandReply::Done { text, .. } => VerbBounds::from_listing(&text).ok(),
            CommandReply::Refused { .. } => None,
        })
    }

    async fn exchange(&self, request: &CommandRequest) -> Result<CommandReply, LinkError> {
        let mut session = self.open(Channel::Command)?;
        if let Err(error) = session.send_line(&request.to_wire()).await {
            return Err(session.explain(error).await);
        }
        session.close_input();
        let Some(line) = session.next_line().await? else {
            return Err(session.failure().await);
        };
        protocol::check_reply(&line)?;
        let response: CommandResponse =
            serde_json::from_str(&line).map_err(LinkError::Malformed)?;
        CommandReply::try_from(response)
    }
}

#[cfg(test)]
impl ProxyProgram {
    pub(crate) fn with_verb_bounds(self, bounds: VerbBounds) -> Self {
        self.bounds
            .store(self.bounds.generation(), Some(Arc::new(bounds)));
        self
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    use super::*;
    use crate::FailureCode;
    use crate::fixtures::{
        LISTING_REFUSED, SESSION_LIST_TWO_SECONDS, counting_daemon, reads, session_list, wait_until,
    };
    use crate::scratch::Scratch;

    const REAL_LISTING: &str = r#"[{"path":["session","list"],"help":"lister les sessions actives","bound_seconds":60},{"path":["session","merge"],"help":"fusionner la branche commitée d'un worker dans le worktree de cette session","params":[{"Name":"worker","Help":"session worker dont la branche est fusionnée","Required":true,"ValueRequired":true}],"bound_seconds":120},{"path":["session","move"],"help":"déplacer une session entre deux tours vers un autre hôte","params":[{"Name":"name","Help":"nom de la session à déplacer","Required":true,"ValueRequired":true},{"Name":"host","Help":"hôte de destination (local pour cette machine)","Required":true,"ValueRequired":true},{"Name":"wait","Help":"attendre que la session soit entre deux tours au lieu de refuser pendant qu'elle travaille","Required":false,"ValueRequired":false}],"bound_seconds":3600},{"path":["commands"],"help":"lister toutes les commandes que ce démon route, avec leurs paramètres","bound_seconds":60},{"path":["mcp","connect"],"help":"connecte un serveur MCP par son serveur d'autorisation OAuth, puis le sonde","params":[{"Name":"name","Help":"le nom du serveur MCP","Required":false,"ValueRequired":true}],"bound_seconds":720}]"#;

    fn owned(words: &[&str]) -> Vec<String> {
        words.iter().map(|word| (*word).to_owned()).collect()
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
        let proxy = ProxyProgram::shell(&script).with_verb_bounds(VerbBounds::single(
            &["session", "list"],
            Duration::from_secs(2),
        ));
        let outcome = time::timeout(Duration::from_secs(10), proxy.run_command(&session_list()))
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
    fn the_daemon_listing_gives_each_verb_its_bound_plus_the_transport_margin() {
        let bounds = VerbBounds::from_listing(REAL_LISTING).unwrap();
        assert_eq!(
            bounds.patience_for(&owned(&["session", "list"])),
            Duration::from_secs(65)
        );
        assert_eq!(
            bounds.patience_for(&owned(&["session", "merge", "--worker=w"])),
            Duration::from_secs(125)
        );
        assert_eq!(
            bounds.patience_for(&owned(&["session", "move", "--name=a", "--host=b"])),
            Duration::from_secs(3605)
        );
        assert_eq!(
            bounds.patience_for(&owned(&["mcp", "connect", "--name=m"])),
            Duration::from_secs(725)
        );
    }

    #[test]
    fn the_longest_matching_path_gives_the_bound() {
        let bounds = VerbBounds::from_listing(
            r#"[{"path":["session"],"bound_seconds":10},{"path":["session","merge"],"bound_seconds":120}]"#,
        )
        .unwrap();
        assert_eq!(
            bounds.patience_for(&owned(&["session", "merge", "--worker=w"])),
            Duration::from_secs(125)
        );
        assert_eq!(
            bounds.patience_for(&owned(&["session", "list"])),
            Duration::from_secs(15)
        );
    }

    #[test]
    fn an_unknown_verb_gets_the_default_bound_plus_the_margin() {
        let bounds = VerbBounds::from_listing(REAL_LISTING).unwrap();
        assert_eq!(
            bounds.patience_for(&owned(&["vanished", "now"])),
            Duration::from_secs(65)
        );
        assert_eq!(
            bounds.patience_for(&owned(&["session"])),
            Duration::from_secs(65)
        );
        assert_eq!(
            VerbBounds::default().patience_for(&owned(&["session", "list"])),
            Duration::from_secs(65)
        );
    }

    #[test]
    fn a_listing_that_is_not_json_is_no_table() {
        VerbBounds::from_listing("commands: ok").unwrap_err();
    }

    #[tokio::test]
    async fn the_verb_table_is_read_once_until_the_link_is_forgotten() {
        let scratch = Scratch::new("command-table-cache");
        let log = scratch.path().join("reads");
        let proxy = counting_daemon(&log, SESSION_LIST_TWO_SECONDS, "exit 0");
        proxy.run_command(&session_list()).await.unwrap();
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 1);
        proxy.forget_verb_bounds();
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 2);
    }

    #[tokio::test]
    async fn concurrent_first_commands_share_one_verb_table_read() {
        let scratch = Scratch::new("command-table-shared");
        let log = scratch.path().join("reads");
        let proxy = counting_daemon(&log, SESSION_LIST_TWO_SECONDS, "exit 0");
        let request = session_list();
        let (first, second) =
            tokio::join!(proxy.run_command(&request), proxy.run_command(&request),);
        first.unwrap();
        second.unwrap();
        assert_eq!(reads(&log), 1);
    }

    #[tokio::test]
    async fn a_verb_table_read_in_flight_during_a_forget_is_not_kept() {
        let scratch = Scratch::new("command-table-generation");
        let log = scratch.path().join("reads");
        let proxy = counting_daemon(&log, SESSION_LIST_TWO_SECONDS, "exit 0");
        let in_flight = tokio::spawn({
            let proxy = proxy.clone();
            async move { proxy.run_command(&session_list()).await }
        });
        wait_until("the first table read", || reads(&log) == 1).await;
        proxy.forget_verb_bounds();
        in_flight.await.unwrap().unwrap();
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 2);
    }

    #[tokio::test]
    async fn an_unreadable_verb_table_is_remembered_until_the_link_is_forgotten() {
        let scratch = Scratch::new("command-table-refused");
        let log = scratch.path().join("reads");
        let proxy = counting_daemon(&log, LISTING_REFUSED, "exit 0");
        for _ in 0..2 {
            let reply = proxy.run_command(&session_list()).await.unwrap();
            assert_eq!(
                reply,
                CommandReply::Done {
                    text: "fait".to_owned(),
                    notice: None,
                    output: None,
                }
            );
        }
        assert_eq!(reads(&log), 1);
        proxy.forget_verb_bounds();
        proxy.run_command(&session_list()).await.unwrap();
        assert_eq!(reads(&log), 2);
    }

    #[tokio::test(start_paused = true)]
    async fn a_silent_daemon_is_given_up_on_within_one_bound_including_the_table_read() {
        let proxy = ProxyProgram::shell("read line; exec sleep 30");
        let started = time::Instant::now();
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::CommandSilent);
        assert!(
            started.elapsed() <= Duration::from_secs(65),
            "the command waited {:?}",
            started.elapsed()
        );
    }

    #[tokio::test]
    async fn sends_the_request_on_the_command_channel_and_reads_the_result() {
        let proxy = ProxyProgram::shell(
            r#"read line; if [ "$1" = command ] && [ "$line" = '{"argv":["session","list"],"lang":"fr"}' ]; then printf '{"protocol":2,"ok":"2 sessions","output":"a\\nb"}\n'; else printf '{"protocol":2,"err":"unexpected"}\n'; fi"#,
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
            r#"read line; printf '{"protocol":2,"err":"session inconnue","notice":"voir session list"}\n'"#,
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
        let proxy = ProxyProgram::shell("read line; exec sleep 30").with_verb_bounds(
            VerbBounds::single(&["session", "list"], Duration::from_secs(2)),
        );
        let outcome = time::timeout(Duration::from_secs(10), proxy.run_command(&session_list()))
            .await
            .expect("run_command must give up before the test bound");
        let error = outcome.unwrap_err();
        assert_eq!(error.code(), FailureCode::CommandSilent);
    }

    #[tokio::test]
    async fn a_reply_with_neither_result_nor_error_is_unreadable() {
        let proxy = ProxyProgram::shell(r#"read line; printf '{"protocol":2,"notice":"rien"}\n'"#);
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::ReplyUnreadable);
    }

    #[tokio::test]
    async fn a_command_reply_of_another_version_is_refused() {
        let proxy = ProxyProgram::shell(r#"read line; printf '{"protocol":3,"ok":"fait"}\n'"#)
            .with_verb_bounds(VerbBounds::single(
                &["session", "list"],
                Duration::from_secs(2),
            ));
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert!(
            matches!(
                error,
                LinkError::ProtocolUnsupported {
                    daemon: Some(3),
                    supported: 2
                }
            ),
            "{error:?}"
        );
        assert_eq!(error.code(), FailureCode::ProtocolUnsupported);
    }

    #[tokio::test]
    async fn a_command_reply_without_a_protocol_is_refused() {
        let proxy = ProxyProgram::shell(r#"read line; printf '{"ok":"fait"}\n'"#).with_verb_bounds(
            VerbBounds::single(&["session", "list"], Duration::from_secs(2)),
        );
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert!(
            matches!(
                error,
                LinkError::ProtocolUnsupported {
                    daemon: None,
                    supported: 2
                }
            ),
            "{error:?}"
        );
    }

    #[tokio::test]
    async fn a_refused_version_on_the_verb_table_reaches_the_caller() {
        let proxy = ProxyProgram::shell(
            r#"read line; case "$line" in *'"commands"'*) printf '{"protocol":3,"err":"commandes absentes"}\n';; *) printf '{"protocol":2,"ok":"[]"}\n';; esac"#,
        );
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::ProtocolUnsupported);
    }

    #[tokio::test]
    async fn a_missing_binary_is_reported_as_such() {
        let proxy = ProxyProgram::herrscher("/nonexistent/herrscher");
        let error = proxy.run_command(&session_list()).await.unwrap_err();
        assert_eq!(error.code(), FailureCode::ProxyMissing);
    }
}
