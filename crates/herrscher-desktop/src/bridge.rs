use std::collections::HashMap;
use std::env;
use std::ffi::OsString;
use std::ops::ControlFlow;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use daemon_link::{
    CommandReply, CommandRequest, EventCursor, FailureCode, Language, LinkError, ProxyProgram,
    ServiceControl, locate_herrscher,
};
use serde::Serialize;
use tauri::State;
use tauri::ipc::Channel;
use tokio::sync::oneshot;

const COMMAND_PATIENCE: Duration = Duration::from_secs(60);

const SLOW_COMMAND_PATIENCE: Duration = Duration::from_secs(600);

const SLOW_VERBS: &[&[&str]] = &[
    &["session", "create"],
    &["session", "move"],
    &["session", "commit"],
    &["session", "push"],
    &["session", "pr", "open"],
    &["host", "check"],
    &["host", "provision"],
];

#[derive(Debug)]
pub(crate) struct Link {
    proxy: ProxyProgram,
    service: ServiceControl,
    follows: Mutex<HashMap<u32, oneshot::Sender<()>>>,
}

impl Default for Link {
    fn default() -> Self {
        let search_path = env::var_os("PATH");
        let home = env::home_dir();
        let herrscher = locate_herrscher(search_path.as_deref(), home.as_deref())
            .map_or_else(|| OsString::from("herrscher"), OsString::from);
        Self {
            proxy: ProxyProgram::herrscher(herrscher.clone()),
            service: ServiceControl::herrscher(herrscher),
            follows: Mutex::default(),
        }
    }
}

impl Link {
    fn follows(&self) -> MutexGuard<'_, HashMap<u32, oneshot::Sender<()>>> {
        self.follows.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

#[derive(Debug, Serialize)]
pub(crate) struct Failure {
    code: FailureCode,
    detail: String,
}

impl From<LinkError> for Failure {
    fn from(error: LinkError) -> Self {
        Self {
            code: error.code(),
            detail: error.to_string(),
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub(crate) enum FollowEnd {
    Stopped,
    Failed(Failure),
}

fn patience_of(argv: &[String]) -> Duration {
    if SLOW_VERBS.iter().any(|verb| starts_with_verb(argv, verb)) {
        SLOW_COMMAND_PATIENCE
    } else {
        COMMAND_PATIENCE
    }
}

fn starts_with_verb(argv: &[String], verb: &[&str]) -> bool {
    argv.len() >= verb.len()
        && argv
            .iter()
            .zip(verb)
            .all(|(arg, word)| arg.as_str() == *word)
}

#[tauri::command]
pub(crate) async fn daemon_command(
    link: State<'_, Link>,
    argv: Vec<String>,
    lang: Language,
) -> Result<CommandReply, Failure> {
    let patience = patience_of(&argv);
    let request = CommandRequest::new(argv, lang).with_patience(patience);
    Ok(link.proxy.run_command(&request).await?)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn argv(words: &[&str]) -> Vec<String> {
        words.iter().map(|word| (*word).to_owned()).collect()
    }

    #[test]
    fn a_short_verb_gets_the_default_patience() {
        assert_eq!(patience_of(&argv(&["session", "list"])), COMMAND_PATIENCE);
    }

    #[test]
    fn a_creating_verb_gets_the_slow_patience_whatever_its_flags() {
        assert_eq!(
            patience_of(&argv(&["session", "create", "--name=a"])),
            SLOW_COMMAND_PATIENCE
        );
        assert_eq!(
            patience_of(&argv(&["session", "pr", "open", "--name=a"])),
            SLOW_COMMAND_PATIENCE
        );
    }

    #[test]
    fn a_verb_is_not_matched_by_its_first_word_alone() {
        assert_eq!(
            patience_of(&argv(&["session", "pr", "show"])),
            COMMAND_PATIENCE
        );
        assert_eq!(patience_of(&argv(&["session"])), COMMAND_PATIENCE);
    }
}

#[tauri::command]
pub(crate) async fn daemon_start(link: State<'_, Link>) -> Result<(), Failure> {
    Ok(link.service.start().await?)
}

#[tauri::command]
pub(crate) async fn daemon_events(
    link: State<'_, Link>,
    cursor: Option<EventCursor>,
    events: Channel<String>,
) -> Result<FollowEnd, Failure> {
    let follow_id = events.id();
    let (stop, stopped) = oneshot::channel();
    link.follows().insert(follow_id, stop);
    let follow = link.proxy.follow_events(cursor.as_ref(), |line| {
        if events.send(line).is_ok() {
            ControlFlow::Continue(())
        } else {
            ControlFlow::Break(())
        }
    });
    let end = tokio::select! {
        error = follow => FollowEnd::Failed(error.into()),
        _ = stopped => FollowEnd::Stopped,
    };
    link.follows().remove(&follow_id);
    Ok(end)
}

#[tauri::command]
pub(crate) async fn daemon_events_stop(
    link: State<'_, Link>,
    follow_id: u32,
) -> Result<bool, Failure> {
    let stop = link.follows().remove(&follow_id);
    Ok(stop.is_some_and(|stop| stop.send(()).is_ok()))
}
