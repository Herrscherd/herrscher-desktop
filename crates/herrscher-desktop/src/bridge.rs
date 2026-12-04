use std::collections::HashMap;
use std::ops::ControlFlow;
use std::sync::{Mutex, MutexGuard, PoisonError};

use daemon_link::{
    CommandReply, CommandRequest, EventCursor, FailureCode, Language, LinkError, ProxyProgram,
};
use serde::Serialize;
use tauri::State;
use tauri::ipc::Channel;
use tokio::sync::oneshot;

#[derive(Debug)]
pub(crate) struct Link {
    proxy: ProxyProgram,
    follows: Mutex<HashMap<u32, oneshot::Sender<()>>>,
}

impl Default for Link {
    fn default() -> Self {
        Self {
            proxy: ProxyProgram::herrscher("herrscher"),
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

#[tauri::command]
pub(crate) async fn daemon_command(
    link: State<'_, Link>,
    argv: Vec<String>,
    lang: Language,
) -> Result<CommandReply, Failure> {
    let request = CommandRequest::new(argv, lang);
    Ok(link.proxy.run_command(&request).await?)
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
