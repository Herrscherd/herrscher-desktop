use std::ffi::OsString;
use std::io;
use std::process::Stdio;

use serde::Serialize;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStderr, ChildStdin, ChildStdout, Command};

use crate::command::BoundsCache;
use crate::error::LinkError;

#[derive(Debug, Clone, Copy)]
pub(crate) enum Channel {
    Command,
    Events,
}

impl Channel {
    const fn name(self) -> &'static str {
        match self {
            Self::Command => "command",
            Self::Events => "events",
        }
    }
}

/// The program that relays a daemon socket on its standard input and output.
#[derive(Debug, Clone)]
pub struct ProxyProgram {
    program: OsString,
    leading: Vec<OsString>,
    pub(crate) bounds: BoundsCache,
}

impl ProxyProgram {
    /// The `proxy` verb of the herrscher binary found at `program`.
    pub fn herrscher(program: impl Into<OsString>) -> Self {
        Self {
            program: program.into(),
            leading: vec![OsString::from("proxy")],
            bounds: BoundsCache::default(),
        }
    }

    #[cfg(test)]
    pub(crate) fn shell(script: &str) -> Self {
        Self {
            program: OsString::from("sh"),
            leading: ["-c", script, "sh"].map(OsString::from).to_vec(),
            bounds: BoundsCache::default(),
        }
    }

    pub(crate) fn open(&self, channel: Channel) -> Result<ProxySession, LinkError> {
        let mut child = Command::new(&self.program)
            .args(&self.leading)
            .arg(channel.name())
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(LinkError::Spawn)?;
        let input = child.stdin.take().ok_or_else(missing_pipe)?;
        let output = child.stdout.take().ok_or_else(missing_pipe)?;
        let errors = child.stderr.take().ok_or_else(missing_pipe)?;
        Ok(ProxySession {
            child,
            input: Some(input),
            output: BufReader::new(output),
            errors,
        })
    }
}

fn missing_pipe() -> LinkError {
    LinkError::Pipe(io::ErrorKind::BrokenPipe.into())
}

pub(crate) struct ProxySession {
    child: Child,
    input: Option<ChildStdin>,
    output: BufReader<ChildStdout>,
    errors: ChildStderr,
}

impl ProxySession {
    pub(crate) async fn send_line(&mut self, message: &impl Serialize) -> Result<(), LinkError> {
        let mut line = serde_json::to_vec(message).map_err(LinkError::Encode)?;
        line.push(b'\n');
        let input = self.input.as_mut().ok_or_else(missing_pipe)?;
        input.write_all(&line).await.map_err(LinkError::Pipe)?;
        input.flush().await.map_err(LinkError::Pipe)
    }

    pub(crate) fn close_input(&mut self) {
        self.input = None;
    }

    pub(crate) async fn next_line(&mut self) -> Result<Option<String>, LinkError> {
        let mut line = String::new();
        let read = self
            .output
            .read_line(&mut line)
            .await
            .map_err(LinkError::Pipe)?;
        if read == 0 {
            return Ok(None);
        }
        let trimmed_len = line.trim_end_matches(['\n', '\r']).len();
        line.truncate(trimmed_len);
        Ok(Some(line))
    }

    pub(crate) async fn explain(self, error: LinkError) -> LinkError {
        if let LinkError::Pipe(cause) = &error
            && cause.kind() == io::ErrorKind::BrokenPipe
        {
            return self.failure().await;
        }
        error
    }

    pub(crate) async fn failure(mut self) -> LinkError {
        let mut detail = String::new();
        if let Err(error) = self.errors.read_to_string(&mut detail).await {
            return LinkError::Pipe(error);
        }
        if let Err(error) = self.child.wait().await {
            return LinkError::Pipe(error);
        }
        LinkError::Unreachable {
            detail: detail.trim().to_owned(),
        }
    }
}
