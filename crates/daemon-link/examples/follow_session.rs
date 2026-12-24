//! Lists the sessions of the daemon, then prints the typed event stream of one of them.

use std::env;
use std::error::Error;
use std::io::{self, Write};
use std::ops::ControlFlow;
use std::path::PathBuf;

use daemon_link::{
    CommandReply, CommandRequest, EventCursor, FailureCode, Language, ProxyProgram,
    locate_herrscher,
};
use herrscher_protocol::{ContentPayload, EventCursorSession, EventFrame, SessionList};

type Failure = Box<dyn Error + Send + Sync>;

#[tokio::main]
async fn main() -> Result<(), Failure> {
    let mut arguments = env::args().skip(1);
    let session = arguments
        .next()
        .ok_or("usage: follow_session <session> [path to herrscher]")?;
    let herrscher = arguments
        .next()
        .map(PathBuf::from)
        .or_else(default_herrscher)
        .ok_or("herrscher not found: pass its path as the second argument")?;
    run(
        &ProxyProgram::herrscher(herrscher),
        &session,
        &mut io::stdout(),
    )
    .await
}

fn default_herrscher() -> Option<PathBuf> {
    let home = env::var_os("HOME").map(PathBuf::from);
    locate_herrscher(env::var_os("PATH").as_deref(), home.as_deref())
}

pub(crate) async fn run(
    proxy: &ProxyProgram,
    session: &str,
    out: &mut (impl Write + Send),
) -> Result<(), Failure> {
    list_sessions(proxy, out).await?;
    follow(proxy, session, out).await
}

async fn list_sessions(proxy: &ProxyProgram, out: &mut impl Write) -> Result<(), Failure> {
    let request = CommandRequest::new(
        vec!["session".to_owned(), "list".to_owned(), "--json".to_owned()],
        Language::En,
    );
    let output = match proxy.run_command(&request).await? {
        CommandReply::Done {
            output: Some(output),
            ..
        } => output,
        CommandReply::Done { output: None, .. } => {
            return Err("the daemon sent no session list".into());
        }
        CommandReply::Refused { reason, .. } => return Err(reason.into()),
    };
    let sessions: SessionList = serde_json::from_str(&output)?;
    for session in sessions.iter() {
        writeln!(
            out,
            "{} [{}, {}] {}",
            session.name, session.agent, session.status, session.project
        )?;
    }
    Ok(())
}

async fn follow(
    proxy: &ProxyProgram,
    session: &str,
    out: &mut (impl Write + Send),
) -> Result<(), Failure> {
    let cursor = EventCursor {
        session: EventCursorSession::try_from(session.to_owned())?,
        since: None,
    };
    let mut failure = None;
    let stop = proxy
        .follow_events(Some(&cursor), |line| match print_event(out, &line) {
            Ok(()) => ControlFlow::Continue(()),
            Err(error) => {
                failure = Some(error);
                ControlFlow::Break(())
            }
        })
        .await;
    if let Some(error) = failure {
        return Err(error);
    }
    if stop.code() == FailureCode::StreamEnded {
        Ok(())
    } else {
        Err(stop.to_string().into())
    }
}

fn print_event(out: &mut impl Write, line: &str) -> Result<(), Failure> {
    let frame: EventFrame = serde_json::from_str(line)?;
    let event = frame.t.to_string();
    match frame.text.as_deref() {
        Some(text) => writeln!(out, "{event}: {text}")?,
        None => writeln!(out, "{event}")?,
    }
    if let Some(value) = frame.value.as_deref()
        && let Some(payload) = ContentPayload::decode(&event, value)
    {
        writeln!(out, "  {}", describe(&payload?))?;
    }
    Ok(())
}

fn describe(payload: &ContentPayload) -> String {
    match payload {
        ContentPayload::Menu(menu) => {
            format!("menu {:?} with {} options", menu.prompt, menu.options.len())
        }
        ContentPayload::CompactionDone(_) => "compaction done".to_owned(),
        ContentPayload::CompactionFailed(_) => "compaction failed".to_owned(),
        ContentPayload::OutboundFiles(_) => "outbound files".to_owned(),
    }
}
